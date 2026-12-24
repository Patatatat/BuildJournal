import { db } from '../db/database';
import {
  ENTRY_TYPE_META,
  PROJECT_STATUS_META,
  type Attachment,
  type BuildJournalBackup,
  type JournalEntry,
  type Milestone,
  type Project,
  type Task,
} from '../types/models';
import { backupSchema } from '../utils/validation';
import { formatDateTime, formatShortDate, slugify } from '../utils/dates';

export const BACKUP_SCHEMA_VERSION = 1;

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function entryToMarkdown(
  entry: JournalEntry,
  project?: Project,
  attachments: Attachment[] = [],
  linkedTasks: Task[] = [],
): string {
  const lines: string[] = [
    '---',
    `title: "${entry.title.replace(/"/g, '\\"')}"`,
    `project: "${(project?.name ?? 'Unknown').replace(/"/g, '\\"')}"`,
    `type: ${ENTRY_TYPE_META[entry.entryType].label}`,
    `category: "${entry.category.replace(/"/g, '\\"')}"`,
    `date: ${entry.date}`,
    `tags: [${entry.tags.map((t) => `"${t}"`).join(', ')}]`,
    '---',
    '',
    `# ${entry.title}`,
    '',
    `> **Project:** ${project?.name ?? 'Unknown'} | **Type:** ${ENTRY_TYPE_META[entry.entryType].label} | **Date:** ${formatDateTime(entry.date)}`,
    '',
    entry.content.trim(),
  ];

  if (entry.codeSnippets.length > 0) {
    lines.push('', '## Code Snippets');
    for (const snip of entry.codeSnippets) {
      lines.push('', `### ${snip.title}`, '', `\`\`\`${snip.language}`, snip.code, '\`\`\`');
    }
  }

  if (linkedTasks.length > 0) {
    lines.push('', '## Linked Tasks');
    for (const task of linkedTasks) {
      const check = task.status === 'completed' ? 'x' : ' ';
      lines.push(`- [${check}] ${task.title} *(priority: ${task.priority})*`);
    }
  }

  if (attachments.length > 0) {
    lines.push('', '## Attachments');
    for (const att of attachments) {
      lines.push(`- ${att.name} (${att.mimeType}, ${att.size} bytes)`);
    }
  }

  return lines.join('\n') + '\n';
}

export function projectToMarkdown(
  project: Project,
  entries: JournalEntry[],
  milestones: Milestone[],
  tasks: Task[],
): string {
  const sortedEntries = [...entries].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
  const lines: string[] = [
    `# ${project.name}`,
    '',
    `- **Status:** ${PROJECT_STATUS_META[project.status].label}`,
    `- **Category:** ${project.category}`,
    `- **Repository:** ${project.repoUrl || 'Not specified'}`,
    `- **Created:** ${formatShortDate(project.createdAt)}`,
    `- **Last Updated:** ${formatShortDate(project.updatedAt)}`,
    '',
  ];

  if (project.description) {
    lines.push('## Overview', '', project.description, '');
  }

  if (project.goals.length > 0) {
    lines.push('## Goals', '');
    for (const goal of project.goals) {
      lines.push(`- ${goal}`);
    }
    lines.push('');
  }

  if (milestones.length > 0) {
    lines.push('## Milestones', '');
    for (const ms of milestones) {
      const check = ms.status === 'completed' ? 'x' : ' ';
      const target = ms.targetDate ? ` (target: ${ms.targetDate})` : '';
      lines.push(`- [${check}] **${ms.title}**${target}`);
      if (ms.description) lines.push(`  - ${ms.description}`);
    }
    lines.push('');
  }

  if (tasks.length > 0) {
    lines.push('## Tasks', '');
    for (const task of tasks) {
      const check = task.status === 'completed' ? 'x' : ' ';
      const due = task.deadline ? ` · due ${task.deadline}` : '';
      lines.push(`- [${check}] ${task.title} *(${task.priority}${due})*`);
    }
    lines.push('');
  }

  lines.push('## Journal Entries', '');
  if (sortedEntries.length === 0) {
    lines.push('*No journal entries recorded yet.*');
  } else {
    for (const entry of sortedEntries) {
      lines.push(
        `### ${entry.title}`,
        `*${ENTRY_TYPE_META[entry.entryType].label} · ${formatDateTime(entry.date)}*${
          entry.tags.length > 0 ? ` · Tags: ${entry.tags.map((t) => `#${t}`).join(' ')}` : ''
        }`,
        '',
        entry.content.trim(),
      );
      for (const snip of entry.codeSnippets) {
        lines.push('', `**Snippet: ${snip.title}**`, `\`\`\`${snip.language}`, snip.code, '\`\`\`');
      }
      lines.push('', '---', '');
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}

export async function createFullBackup(): Promise<BuildJournalBackup> {
  const [projects, entries, attachments, milestones, tasks, aiInsights] = await Promise.all([
    db.projects.toArray(),
    db.entries.toArray(),
    db.attachments.toArray(),
    db.milestones.toArray(),
    db.tasks.toArray(),
    db.aiInsights.toArray(),
  ]);

  return {
    app: 'BuildJournal',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    scope: 'full',
    exportedAt: new Date().toISOString(),
    data: {
      projects,
      entries,
      attachments,
      milestones,
      tasks,
      aiInsights,
    },
  };
}

export async function createProjectBackup(projectId: string): Promise<BuildJournalBackup> {
  const project = await db.projects.get(projectId);
  if (!project) throw new Error('Project not found');
  const [entries, attachments, milestones, tasks, aiInsights] = await Promise.all([
    db.entries.where('projectId').equals(projectId).toArray(),
    db.attachments.where('projectId').equals(projectId).toArray(),
    db.milestones.where('projectId').equals(projectId).toArray(),
    db.tasks.where('projectId').equals(projectId).toArray(),
    db.aiInsights.where('projectId').equals(projectId).toArray(),
  ]);

  return {
    app: 'BuildJournal',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    scope: 'project',
    exportedAt: new Date().toISOString(),
    data: {
      projects: [project],
      entries,
      attachments,
      milestones,
      tasks,
      aiInsights,
    },
  };
}

export function parseBackupJson(rawText: string): BuildJournalBackup {
  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Could not parse backup contents.');
  }
  const result = backupSchema.safeParse(json);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new Error(
      `Backup validation failed at "${firstIssue?.path.join('.') || 'root'}": ${firstIssue?.message ?? 'Invalid schema'}`,
    );
  }
  return result.data;
}

export async function importBackup(
  backup: BuildJournalBackup,
  mode: 'merge' | 'replace',
): Promise<{
  projects: number;
  entries: number;
  attachments: number;
  milestones: number;
  tasks: number;
  aiInsights: number;
}> {
  await db.transaction(
    'rw',
    [db.projects, db.entries, db.attachments, db.milestones, db.tasks, db.aiInsights],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.attachments.clear(),
          db.entries.clear(),
          db.tasks.clear(),
          db.milestones.clear(),
          db.aiInsights.clear(),
          db.projects.clear(),
        ]);
      }

      if (backup.data.projects.length > 0) await db.projects.bulkPut(backup.data.projects);
      if (backup.data.milestones.length > 0) await db.milestones.bulkPut(backup.data.milestones);
      if (backup.data.tasks.length > 0) await db.tasks.bulkPut(backup.data.tasks);
      if (backup.data.entries.length > 0) await db.entries.bulkPut(backup.data.entries);
      if (backup.data.attachments.length > 0) await db.attachments.bulkPut(backup.data.attachments);
      if (backup.data.aiInsights.length > 0) await db.aiInsights.bulkPut(backup.data.aiInsights);
    },
  );

  return {
    projects: backup.data.projects.length,
    entries: backup.data.entries.length,
    attachments: backup.data.attachments.length,
    milestones: backup.data.milestones.length,
    tasks: backup.data.tasks.length,
    aiInsights: backup.data.aiInsights.length,
  };
}

export async function downloadFullBackupJson(): Promise<void> {
  const backup = await createFullBackup();
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    `buildjournal-backup-${dateStamp}.json`,
    JSON.stringify(backup, null, 2),
    'application/json',
  );
}

export async function downloadProjectJson(project: Project): Promise<void> {
  const backup = await createProjectBackup(project.id);
  triggerFileDownload(
    `buildjournal-${slugify(project.name)}.json`,
    JSON.stringify(backup, null, 2),
    'application/json',
  );
}

export async function downloadProjectMarkdown(project: Project): Promise<void> {
  const [entries, milestones, tasks] = await Promise.all([
    db.entries.where('projectId').equals(project.id).toArray(),
    db.milestones.where('projectId').equals(project.id).toArray(),
    db.tasks.where('projectId').equals(project.id).toArray(),
  ]);
  const md = projectToMarkdown(project, entries, milestones, tasks);
  triggerFileDownload(`buildjournal-${slugify(project.name)}.md`, md, 'text/markdown');
}

export function downloadEntryMarkdown(
  entry: JournalEntry,
  project?: Project,
  attachments: Attachment[] = [],
  linkedTasks: Task[] = [],
): void {
  const md = entryToMarkdown(entry, project, attachments, linkedTasks);
  triggerFileDownload(
    `entry-${slugify(entry.title)}.md`,
    md,
    'text/markdown',
  );
}
