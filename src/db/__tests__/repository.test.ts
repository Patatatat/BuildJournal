import { describe, expect, it } from 'vitest';
import { db } from '../database';
import {
  addAttachment,
  calculateProjectProgress,
  createJournalEntry,
  createMilestone,
  createProject,
  createTask,
  deleteJournalEntry,
  deleteProject,
  toggleTaskComplete,
  updateJournalEntry,
  updateProject,
} from '../repository';

describe('IndexedDB Repository', () => {
  it('supports full project CRUD and cascade delete', async () => {
    const project = await createProject({
      name: 'Alpha Engine',
      description: 'Test project',
      category: 'Systems',
      status: 'in_progress',
      repoUrl: 'https://github.com/example/alpha',
      goals: ['Ship v1'],
      color: '#6366f1',
      progressOverride: null,
    });

    const updated = await updateProject(project.id, { status: 'on_hold', name: 'Alpha v2' });
    expect(updated.status).toBe('on_hold');
    expect(updated.name).toBe('Alpha v2');

    const ms = await createMilestone({
      projectId: project.id,
      title: 'M1',
      description: '',
      targetDate: '2026-12-31',
      status: 'active',
    });

    const task = await createTask({
      projectId: project.id,
      milestoneId: ms.id,
      title: 'Implement parser',
      description: '',
      priority: 'high',
      status: 'todo',
      deadline: '',
      linkedEntryIds: [],
    });

    const entry = await createJournalEntry({
      projectId: project.id,
      title: 'Parser design',
      content: 'Initial thoughts',
      entryType: 'technical_decision',
      category: 'Architecture',
      tags: ['Parser', '#ADR', 'parser'],
      codeSnippets: [],
      linkedTaskIds: [task.id],
      date: new Date().toISOString(),
    });

    await addAttachment({
      entryId: entry.id,
      projectId: project.id,
      name: 'diagram.png',
      mimeType: 'image/png',
      size: 128,
      dataUrl: 'data:image/png;base64,AAAA',
    });

    expect(entry.tags).toEqual(['parser', 'adr']);
    const linkedTask = await db.tasks.get(task.id);
    expect(linkedTask?.linkedEntryIds).toContain(entry.id);

    await deleteProject(project.id);
    expect(await db.projects.count()).toBe(0);
    expect(await db.entries.count()).toBe(0);
    expect(await db.attachments.count()).toBe(0);
    expect(await db.tasks.count()).toBe(0);
    expect(await db.milestones.count()).toBe(0);
  });

  it('maintains bidirectional entry <-> task links and unlinks on delete', async () => {
    const project = await createProject({
      name: 'LinkTest',
      description: '',
      category: 'Web',
      status: 'in_progress',
      repoUrl: '',
      goals: [],
      color: '#10b981',
      progressOverride: null,
    });
    const t1 = await createTask({
      projectId: project.id,
      milestoneId: null,
      title: 'Task 1',
      description: '',
      priority: 'medium',
      status: 'todo',
      deadline: '',
      linkedEntryIds: [],
    });
    const entry = await createJournalEntry({
      projectId: project.id,
      title: 'Entry 1',
      content: 'Body',
      entryType: 'progress_update',
      category: 'Dev',
      tags: [],
      codeSnippets: [],
      linkedTaskIds: [t1.id],
      date: new Date().toISOString(),
    });

    expect((await db.tasks.get(t1.id))?.linkedEntryIds).toEqual([entry.id]);

    await updateJournalEntry(entry.id, { linkedTaskIds: [] });
    expect((await db.tasks.get(t1.id))?.linkedEntryIds).toEqual([]);

    await updateJournalEntry(entry.id, { linkedTaskIds: [t1.id] });
    await deleteJournalEntry(entry.id);
    expect((await db.tasks.get(t1.id))?.linkedEntryIds).toEqual([]);
  });

  it('calculates project progress accurately from tasks and manual override', async () => {
    const project = await createProject({
      name: 'ProgressTest',
      description: '',
      category: 'CLI',
      status: 'in_progress',
      repoUrl: '',
      goals: [],
      color: '#06b6d4',
      progressOverride: null,
    });

    const t1 = await createTask({
      projectId: project.id,
      milestoneId: null,
      title: 'Done task',
      description: '',
      priority: 'low',
      status: 'todo',
      deadline: '',
      linkedEntryIds: [],
    });
    const t2 = await createTask({
      projectId: project.id,
      milestoneId: null,
      title: 'Open task',
      description: '',
      priority: 'low',
      status: 'todo',
      deadline: '',
      linkedEntryIds: [],
    });

    await toggleTaskComplete(t1.id);
    const allTasks = await db.tasks.toArray();
    expect(calculateProjectProgress(project, allTasks, [])).toBe(50);

    const toggled = await db.tasks.get(t1.id);
    expect(toggled?.completedAt).not.toBeNull();
    expect(t2.status).toBe('todo');

    const overridden = await updateProject(project.id, { progressOverride: 88 });
    expect(calculateProjectProgress(overridden, allTasks, [])).toBe(88);
  });
});
