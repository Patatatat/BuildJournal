import Dexie, { type Table } from 'dexie';
import type {
  AIInsight,
  Attachment,
  JournalEntry,
  Milestone,
  Project,
  Task,
} from '../types/models';

export class BuildJournalDB extends Dexie {
  projects!: Table<Project, string>;
  entries!: Table<JournalEntry, string>;
  attachments!: Table<Attachment, string>;
  milestones!: Table<Milestone, string>;
  tasks!: Table<Task, string>;
  aiInsights!: Table<AIInsight, string>;

  constructor(name = 'BuildJournalDB') {
    super(name);
    this.version(1).stores({
      projects: 'id, status, category, createdAt, updatedAt',
      entries: 'id, projectId, entryType, category, date, createdAt, updatedAt, *tags',
      attachments: 'id, entryId, projectId, createdAt',
      milestones: 'id, projectId, status, targetDate, createdAt',
      tasks: 'id, projectId, milestoneId, priority, status, deadline, createdAt, updatedAt',
      aiInsights: 'id, projectId, action, provider, createdAt',
    });
  }
}

export const db = new BuildJournalDB();
