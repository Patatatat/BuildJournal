export type ProjectStatus =
  | 'planning'
  | 'in_progress'
  | 'on_hold'
  | 'completed'
  | 'archived';

export type EntryType =
  | 'progress_update'
  | 'bug_report'
  | 'bug_fix'
  | 'technical_decision'
  | 'research'
  | 'learning'
  | 'feature_implementation'
  | 'general_notes';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'in_progress' | 'completed';
export type MilestoneStatus = 'upcoming' | 'active' | 'completed';

export type AIProviderType = 'ollama' | 'openai_compatible' | 'browser_ai';

export type AIActionType =
  | 'summarize'
  | 'recurring_problems'
  | 'organize_docs'
  | 'next_steps'
  | 'weekly_summary'
  | 'progress_patterns'
  | 'explain_decision';

export interface CodeSnippet {
  id: string;
  title: string;
  language: string;
  code: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  category: string;
  status: ProjectStatus;
  repoUrl: string;
  goals: string[];
  color: string;
  progressOverride: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntry {
  id: string;
  projectId: string;
  title: string;
  content: string;
  entryType: EntryType;
  category: string;
  tags: string[];
  codeSnippets: CodeSnippet[];
  linkedTaskIds: string[];
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface Attachment {
  id: string;
  entryId: string;
  projectId: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  createdAt: string;
}

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  targetDate: string;
  status: MilestoneStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  milestoneId: string | null;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  deadline: string;
  linkedEntryIds: string[];
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AIInsight {
  id: string;
  projectId: string | null;
  action: AIActionType;
  provider: AIProviderType;
  model: string;
  promptSummary: string;
  output: string;
  createdAt: string;
}

export interface BuildJournalBackup {
  app: 'BuildJournal';
  schemaVersion: number;
  scope: 'full' | 'project';
  exportedAt: string;
  data: {
    projects: Project[];
    entries: JournalEntry[];
    attachments: Attachment[];
    milestones: Milestone[];
    tasks: Task[];
    aiInsights: AIInsight[];
  };
}

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; colorClass: string; dotClass: string }
> = {
  planning: {
    label: 'Planning',
    colorClass: 'bg-sky-500/12 text-sky-400 border-sky-500/25 light:text-sky-700 light:bg-sky-50',
    dotClass: 'bg-sky-400',
  },
  in_progress: {
    label: 'In Progress',
    colorClass:
      'bg-indigo-500/12 text-indigo-300 border-indigo-500/25 light:text-indigo-700 light:bg-indigo-50',
    dotClass: 'bg-indigo-400',
  },
  on_hold: {
    label: 'On Hold',
    colorClass:
      'bg-amber-500/12 text-amber-300 border-amber-500/25 light:text-amber-700 light:bg-amber-50',
    dotClass: 'bg-amber-400',
  },
  completed: {
    label: 'Completed',
    colorClass:
      'bg-emerald-500/12 text-emerald-300 border-emerald-500/25 light:text-emerald-700 light:bg-emerald-50',
    dotClass: 'bg-emerald-400',
  },
  archived: {
    label: 'Archived',
    colorClass:
      'bg-slate-500/12 text-slate-400 border-slate-500/25 light:text-slate-600 light:bg-slate-100',
    dotClass: 'bg-slate-400',
  },
};

export const ENTRY_TYPE_META: Record<
  EntryType,
  { label: string; shortLabel: string; colorClass: string; stripeClass: string; hex: string }
> = {
  progress_update: {
    label: 'Progress Update',
    shortLabel: 'Progress',
    colorClass: 'bg-indigo-500/12 text-indigo-300 border-indigo-500/25',
    stripeClass: 'bg-indigo-500',
    hex: '#6366f1',
  },
  bug_report: {
    label: 'Bug Report',
    shortLabel: 'Bug',
    colorClass: 'bg-rose-500/12 text-rose-300 border-rose-500/25',
    stripeClass: 'bg-rose-500',
    hex: '#f43f5e',
  },
  bug_fix: {
    label: 'Bug Fix',
    shortLabel: 'Fix',
    colorClass: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25',
    stripeClass: 'bg-emerald-500',
    hex: '#10b981',
  },
  technical_decision: {
    label: 'Technical Decision',
    shortLabel: 'ADR',
    colorClass: 'bg-violet-500/12 text-violet-300 border-violet-500/25',
    stripeClass: 'bg-violet-500',
    hex: '#8b5cf6',
  },
  research: {
    label: 'Research',
    shortLabel: 'Research',
    colorClass: 'bg-cyan-500/12 text-cyan-300 border-cyan-500/25',
    stripeClass: 'bg-cyan-500',
    hex: '#06b6d4',
  },
  learning: {
    label: 'Learning',
    shortLabel: 'Learning',
    colorClass: 'bg-amber-500/12 text-amber-300 border-amber-500/25',
    stripeClass: 'bg-amber-500',
    hex: '#f59e0b',
  },
  feature_implementation: {
    label: 'Feature Implementation',
    shortLabel: 'Feature',
    colorClass: 'bg-teal-500/12 text-teal-300 border-teal-500/25',
    stripeClass: 'bg-teal-500',
    hex: '#14b8a6',
  },
  general_notes: {
    label: 'General Notes',
    shortLabel: 'Notes',
    colorClass: 'bg-slate-500/12 text-slate-300 border-slate-500/25',
    stripeClass: 'bg-slate-500',
    hex: '#64748b',
  },
};

export const TASK_PRIORITY_META: Record<TaskPriority, { label: string; colorClass: string }> = {
  low: {
    label: 'Low',
    colorClass: 'bg-slate-500/12 text-slate-300 border-slate-500/25',
  },
  medium: {
    label: 'Medium',
    colorClass: 'bg-sky-500/12 text-sky-300 border-sky-500/25',
  },
  high: {
    label: 'High',
    colorClass: 'bg-amber-500/12 text-amber-300 border-amber-500/25',
  },
  urgent: {
    label: 'Urgent',
    colorClass: 'bg-rose-500/12 text-rose-300 border-rose-500/25',
  },
};

export const PROJECT_COLORS = [
  '#6366f1',
  '#06b6d4',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#f43f5e',
  '#14b8a6',
  '#3b82f6',
];

export const CODE_LANGUAGES = [
  'typescript',
  'javascript',
  'python',
  'rust',
  'go',
  'sql',
  'bash',
  'json',
  'yaml',
  'html',
  'css',
  'cpp',
  'java',
  'csharp',
  'markdown',
  'plaintext',
];

export const JOURNAL_TEMPLATES: Array<{
  id: string;
  label: string;
  entryType: EntryType;
  content: string;
}> = [
  {
    id: 'progress',
    label: 'Progress Update',
    entryType: 'progress_update',
    content: `## Summary
What did I build or move forward today?

## Completed
- 

## Blockers / Friction
- None yet.

## Next Steps
- `,
  },
  {
    id: 'bug_report',
    label: 'Bug Report',
    entryType: 'bug_report',
    content: `## Symptom
Describe the unexpected behavior.

## Reproduction Steps
1. 
2. 
3. 

## Expected vs Actual
- **Expected:** 
- **Actual:** 

## Hypotheses & Logs
\`\`\`
Paste relevant log output here
\`\`\``,
  },
  {
    id: 'bug_fix',
    label: 'Bug Fix Postmortem',
    entryType: 'bug_fix',
    content: `## Problem
What broke and how was it discovered?

## Root Cause
Explain the underlying technical reason.

## Fix Applied
Describe the solution and any tradeoffs.

## Prevention / Follow-up
- Regression test added:
- Monitoring or invariant added:`,
  },
  {
    id: 'adr',
    label: 'Technical Decision (ADR)',
    entryType: 'technical_decision',
    content: `## Context
What problem or constraint prompted this decision?

## Decision
What approach are we choosing?

## Options Considered
1. **Option A:** Pros / Cons
2. **Option B:** Pros / Cons

## Consequences
- Positive:
- Tradeoffs / Risks:`,
  },
  {
    id: 'feature',
    label: 'Feature Implementation',
    entryType: 'feature_implementation',
    content: `## Goal
What user or developer problem does this feature solve?

## Architecture & Changes
- Key modules touched:
- Data flow:

## Testing & Verification
- [ ] Unit tests
- [ ] Manual edge cases checked

## Notes & Follow-ups
- `,
  },
];
