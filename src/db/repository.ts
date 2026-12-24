import { db } from './database';
import { createId } from '../utils/ids';
import {
  journalEntryInputSchema,
  milestoneInputSchema,
  projectInputSchema,
  taskInputSchema,
} from '../utils/validation';
import type {
  AIInsight,
  Attachment,
  JournalEntry,
  Milestone,
  Project,
  Task,
} from '../types/models';
import type { z } from 'zod';

export type ProjectInput = z.input<typeof projectInputSchema>;
export type JournalEntryInput = z.input<typeof journalEntryInputSchema>;
export type MilestoneInput = z.input<typeof milestoneInputSchema>;
export type TaskInput = z.input<typeof taskInputSchema>;

function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    const clean = tag.trim().toLowerCase().replace(/^#+/, '');
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export async function createProject(input: ProjectInput): Promise<Project> {
  const parsed = projectInputSchema.parse(input);
  const now = new Date().toISOString();
  const project: Project = {
    id: createId('proj'),
    ...parsed,
    createdAt: now,
    updatedAt: now,
  };
  await db.projects.add(project);
  return project;
}

export async function updateProject(id: string, input: Partial<ProjectInput>): Promise<Project> {
  const existing = await db.projects.get(id);
  if (!existing) throw new Error('Project not found');
  const merged = projectInputSchema.parse({ ...existing, ...input });
  const updated: Project = {
    ...existing,
    ...merged,
    updatedAt: new Date().toISOString(),
  };
  await db.projects.put(updated);
  return updated;
}

export async function deleteProject(id: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.projects, db.entries, db.attachments, db.milestones, db.tasks, db.aiInsights],
    async () => {
      await db.attachments.where('projectId').equals(id).delete();
      await db.entries.where('projectId').equals(id).delete();
      await db.tasks.where('projectId').equals(id).delete();
      await db.milestones.where('projectId').equals(id).delete();
      await db.aiInsights.where('projectId').equals(id).delete();
      await db.projects.delete(id);
    },
  );
}

export async function createJournalEntry(input: JournalEntryInput): Promise<JournalEntry> {
  const parsed = journalEntryInputSchema.parse(input);
  const now = new Date().toISOString();
  const entry: JournalEntry = {
    id: createId('entry'),
    ...parsed,
    tags: normalizeTags(parsed.tags),
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', [db.entries, db.tasks, db.projects], async () => {
    await db.entries.add(entry);
    for (const taskId of entry.linkedTaskIds) {
      const task = await db.tasks.get(taskId);
      if (task && !task.linkedEntryIds.includes(entry.id)) {
        await db.tasks.update(taskId, {
          linkedEntryIds: [...task.linkedEntryIds, entry.id],
          updatedAt: now,
        });
      }
    }
    await db.projects.update(entry.projectId, { updatedAt: now });
  });

  return entry;
}

export async function updateJournalEntry(
  id: string,
  input: Partial<JournalEntryInput>,
): Promise<JournalEntry> {
  const existing = await db.entries.get(id);
  if (!existing) throw new Error('Journal entry not found');
  const merged = journalEntryInputSchema.parse({ ...existing, ...input });
  const now = new Date().toISOString();
  const updated: JournalEntry = {
    ...existing,
    ...merged,
    tags: normalizeTags(merged.tags),
    updatedAt: now,
  };

  await db.transaction('rw', [db.entries, db.tasks, db.projects], async () => {
    await db.entries.put(updated);

    const prevLinked = new Set(existing.linkedTaskIds);
    const nextLinked = new Set(updated.linkedTaskIds);

    for (const removedTaskId of prevLinked) {
      if (!nextLinked.has(removedTaskId)) {
        const task = await db.tasks.get(removedTaskId);
        if (task) {
          await db.tasks.update(removedTaskId, {
            linkedEntryIds: task.linkedEntryIds.filter((eid) => eid !== id),
            updatedAt: now,
          });
        }
      }
    }

    for (const addedTaskId of nextLinked) {
      if (!prevLinked.has(addedTaskId)) {
        const task = await db.tasks.get(addedTaskId);
        if (task && !task.linkedEntryIds.includes(id)) {
          await db.tasks.update(addedTaskId, {
            linkedEntryIds: [...task.linkedEntryIds, id],
            updatedAt: now,
          });
        }
      }
    }

    await db.projects.update(updated.projectId, { updatedAt: now });
  });

  return updated;
}

export async function deleteJournalEntry(id: string): Promise<void> {
  await db.transaction('rw', [db.entries, db.attachments, db.tasks], async () => {
    const existing = await db.entries.get(id);
    if (!existing) return;
    await db.attachments.where('entryId').equals(id).delete();
    for (const taskId of existing.linkedTaskIds) {
      const task = await db.tasks.get(taskId);
      if (task) {
        await db.tasks.update(taskId, {
          linkedEntryIds: task.linkedEntryIds.filter((eid) => eid !== id),
        });
      }
    }
    await db.entries.delete(id);
  });
}

export async function addAttachment(attachment: Omit<Attachment, 'id' | 'createdAt'>): Promise<Attachment> {
  const saved: Attachment = {
    ...attachment,
    id: createId('att'),
    createdAt: new Date().toISOString(),
  };
  await db.attachments.add(saved);
  return saved;
}

export async function deleteAttachment(id: string): Promise<void> {
  await db.attachments.delete(id);
}

export async function createMilestone(input: MilestoneInput): Promise<Milestone> {
  const parsed = milestoneInputSchema.parse(input);
  const now = new Date().toISOString();
  const milestone: Milestone = {
    id: createId('ms'),
    ...parsed,
    completedAt: parsed.status === 'completed' ? now : null,
    createdAt: now,
    updatedAt: now,
  };
  await db.milestones.add(milestone);
  await db.projects.update(milestone.projectId, { updatedAt: now });
  return milestone;
}

export async function updateMilestone(
  id: string,
  input: Partial<MilestoneInput>,
): Promise<Milestone> {
  const existing = await db.milestones.get(id);
  if (!existing) throw new Error('Milestone not found');
  const merged = milestoneInputSchema.parse({ ...existing, ...input });
  const now = new Date().toISOString();
  const updated: Milestone = {
    ...existing,
    ...merged,
    completedAt:
      merged.status === 'completed'
        ? existing.completedAt ?? now
        : null,
    updatedAt: now,
  };
  await db.milestones.put(updated);
  await db.projects.update(updated.projectId, { updatedAt: now });
  return updated;
}

export async function deleteMilestone(id: string): Promise<void> {
  await db.transaction('rw', [db.milestones, db.tasks], async () => {
    const tasks = await db.tasks.where('milestoneId').equals(id).toArray();
    for (const task of tasks) {
      await db.tasks.update(task.id, { milestoneId: null });
    }
    await db.milestones.delete(id);
  });
}

export async function createTask(input: TaskInput): Promise<Task> {
  const parsed = taskInputSchema.parse(input);
  const now = new Date().toISOString();
  const task: Task = {
    id: createId('task'),
    ...parsed,
    completedAt: parsed.status === 'completed' ? now : null,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', [db.tasks, db.entries, db.projects], async () => {
    await db.tasks.add(task);
    for (const entryId of task.linkedEntryIds) {
      const entry = await db.entries.get(entryId);
      if (entry && !entry.linkedTaskIds.includes(task.id)) {
        await db.entries.update(entryId, {
          linkedTaskIds: [...entry.linkedTaskIds, task.id],
          updatedAt: now,
        });
      }
    }
    await db.projects.update(task.projectId, { updatedAt: now });
  });

  return task;
}

export async function updateTask(id: string, input: Partial<TaskInput>): Promise<Task> {
  const existing = await db.tasks.get(id);
  if (!existing) throw new Error('Task not found');
  const merged = taskInputSchema.parse({ ...existing, ...input });
  const now = new Date().toISOString();
  const updated: Task = {
    ...existing,
    ...merged,
    completedAt:
      merged.status === 'completed'
        ? existing.completedAt ?? now
        : null,
    updatedAt: now,
  };

  await db.transaction('rw', [db.tasks, db.entries, db.projects], async () => {
    await db.tasks.put(updated);
    const prevLinked = new Set(existing.linkedEntryIds);
    const nextLinked = new Set(updated.linkedEntryIds);

    for (const removedEntryId of prevLinked) {
      if (!nextLinked.has(removedEntryId)) {
        const entry = await db.entries.get(removedEntryId);
        if (entry) {
          await db.entries.update(removedEntryId, {
            linkedTaskIds: entry.linkedTaskIds.filter((tid) => tid !== id),
          });
        }
      }
    }

    for (const addedEntryId of nextLinked) {
      if (!prevLinked.has(addedEntryId)) {
        const entry = await db.entries.get(addedEntryId);
        if (entry && !entry.linkedTaskIds.includes(id)) {
          await db.entries.update(addedEntryId, {
            linkedTaskIds: [...entry.linkedTaskIds, id],
          });
        }
      }
    }

    await db.projects.update(updated.projectId, { updatedAt: now });
  });

  return updated;
}

export async function toggleTaskComplete(id: string): Promise<Task> {
  const existing = await db.tasks.get(id);
  if (!existing) throw new Error('Task not found');
  return updateTask(id, {
    status: existing.status === 'completed' ? 'todo' : 'completed',
  });
}

export async function deleteTask(id: string): Promise<void> {
  await db.transaction('rw', [db.tasks, db.entries], async () => {
    const existing = await db.tasks.get(id);
    if (!existing) return;
    for (const entryId of existing.linkedEntryIds) {
      const entry = await db.entries.get(entryId);
      if (entry) {
        await db.entries.update(entryId, {
          linkedTaskIds: entry.linkedTaskIds.filter((tid) => tid !== id),
        });
      }
    }
    await db.tasks.delete(id);
  });
}

export async function saveAIInsight(
  insight: Omit<AIInsight, 'id' | 'createdAt'>,
): Promise<AIInsight> {
  const saved: AIInsight = {
    ...insight,
    id: createId('ai'),
    createdAt: new Date().toISOString(),
  };
  await db.aiInsights.add(saved);
  return saved;
}

export async function deleteAIInsight(id: string): Promise<void> {
  await db.aiInsights.delete(id);
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.projects, db.entries, db.attachments, db.milestones, db.tasks, db.aiInsights],
    async () => {
      await db.attachments.clear();
      await db.entries.clear();
      await db.tasks.clear();
      await db.milestones.clear();
      await db.aiInsights.clear();
      await db.projects.clear();
    },
  );
}

export function calculateProjectProgress(
  project: Project,
  tasks: Task[],
  milestones: Milestone[],
): number {
  if (project.progressOverride !== null && project.progressOverride !== undefined) {
    return Math.min(100, Math.max(0, project.progressOverride));
  }
  if (project.status === 'completed') return 100;

  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  if (projectTasks.length > 0) {
    const completed = projectTasks.filter((t) => t.status === 'completed').length;
    return Math.round((completed / projectTasks.length) * 100);
  }

  const projectMilestones = milestones.filter((m) => m.projectId === project.id);
  if (projectMilestones.length > 0) {
    const completed = projectMilestones.filter((m) => m.status === 'completed').length;
    return Math.round((completed / projectMilestones.length) * 100);
  }

  return 0;
}

export async function getStorageStats(): Promise<{
  projects: number;
  entries: number;
  attachments: number;
  milestones: number;
  tasks: number;
  aiInsights: number;
  usageBytes: number | null;
  quotaBytes: number | null;
}> {
  const [projects, entries, attachments, milestones, tasks, aiInsights] = await Promise.all([
    db.projects.count(),
    db.entries.count(),
    db.attachments.count(),
    db.milestones.count(),
    db.tasks.count(),
    db.aiInsights.count(),
  ]);

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      usageBytes = estimate.usage ?? null;
      quotaBytes = estimate.quota ?? null;
    } catch {
      // ignore storage estimate errors in restricted contexts
    }
  }

  return {
    projects,
    entries,
    attachments,
    milestones,
    tasks,
    aiInsights,
    usageBytes,
    quotaBytes,
  };
}
