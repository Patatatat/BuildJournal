import { z } from 'zod';
import { sanitizeExternalUrl } from './sanitize';

export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_ATTACHMENT_MIME_PREFIXES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
];

export const safeOptionalUrlSchema = z
  .string()
  .trim()
  .max(500, 'URL is too long')
  .refine(
    (val) => {
      if (!val) return true;
      return sanitizeExternalUrl(val) !== null;
    },
    { message: 'URL must start with http:// or https://' },
  );

export const projectStatusSchema = z.enum([
  'planning',
  'in_progress',
  'on_hold',
  'completed',
  'archived',
]);

export const entryTypeSchema = z.enum([
  'progress_update',
  'bug_report',
  'bug_fix',
  'technical_decision',
  'research',
  'learning',
  'feature_implementation',
  'general_notes',
]);

export const taskPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);
export const taskStatusSchema = z.enum(['todo', 'in_progress', 'completed']);
export const milestoneStatusSchema = z.enum(['upcoming', 'active', 'completed']);

export const codeSnippetSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().trim().min(1).max(160),
  language: z.string().trim().min(1).max(40),
  code: z.string().max(100_000),
});

export const projectInputSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(120),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().max(60).default('General'),
  status: projectStatusSchema.default('planning'),
  repoUrl: safeOptionalUrlSchema.default(''),
  goals: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color hex')
    .default('#6366f1'),
  progressOverride: z.number().int().min(0).max(100).nullable().default(null),
});

export const journalEntryInputSchema = z.object({
  projectId: z.string().min(1, 'Please select a project'),
  title: z.string().trim().min(1, 'Entry title is required').max(200),
  content: z.string().max(200_000).default(''),
  entryType: entryTypeSchema.default('progress_update'),
  category: z.string().trim().max(60).default('Development'),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  codeSnippets: z.array(codeSnippetSchema).max(30).default([]),
  linkedTaskIds: z.array(z.string().min(1)).max(100).default([]),
  date: z.string().min(1),
});

export const milestoneInputSchema = z.object({
  projectId: z.string().min(1, 'Please select a project'),
  title: z.string().trim().min(1, 'Milestone title is required').max(160),
  description: z.string().trim().max(1500).default(''),
  targetDate: z.string().trim().max(40).default(''),
  status: milestoneStatusSchema.default('upcoming'),
});

export const taskInputSchema = z.object({
  projectId: z.string().min(1, 'Please select a project'),
  milestoneId: z.string().nullable().default(null),
  title: z.string().trim().min(1, 'Task title is required').max(200),
  description: z.string().trim().max(2000).default(''),
  priority: taskPrioritySchema.default('medium'),
  status: taskStatusSchema.default('todo'),
  deadline: z.string().trim().max(40).default(''),
  linkedEntryIds: z.array(z.string().min(1)).max(100).default([]),
});

export const projectSchema = projectInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const journalEntrySchema = journalEntryInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const attachmentSchema = z.object({
  id: z.string().min(1),
  entryId: z.string().min(1),
  projectId: z.string().min(1),
  name: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120),
  size: z.number().int().min(0).max(MAX_ATTACHMENT_SIZE_BYTES),
  dataUrl: z.string().startsWith('data:'),
  createdAt: z.string().min(1),
});

export const milestoneSchema = milestoneInputSchema.extend({
  id: z.string().min(1),
  completedAt: z.string().nullable().default(null),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const taskSchema = taskInputSchema.extend({
  id: z.string().min(1),
  completedAt: z.string().nullable().default(null),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const aiInsightSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().nullable().default(null),
  action: z.enum([
    'summarize',
    'recurring_problems',
    'organize_docs',
    'next_steps',
    'weekly_summary',
    'progress_patterns',
    'explain_decision',
  ]),
  provider: z.enum(['ollama', 'openai_compatible', 'browser_ai']),
  model: z.string().min(1),
  promptSummary: z.string().max(500),
  output: z.string().max(200_000),
  createdAt: z.string().min(1),
});

export const backupSchema = z.object({
  app: z.literal('BuildJournal'),
  schemaVersion: z.number().int().min(1).max(10),
  scope: z.enum(['full', 'project']).default('full'),
  exportedAt: z.string().min(1),
  data: z.object({
    projects: z.array(projectSchema),
    entries: z.array(journalEntrySchema).default([]),
    attachments: z.array(attachmentSchema).default([]),
    milestones: z.array(milestoneSchema).default([]),
    tasks: z.array(taskSchema).default([]),
    aiInsights: z.array(aiInsightSchema).default([]),
  }),
});

export function validateAttachmentFile(file: { name: string; size: number; type: string }): {
  valid: boolean;
  error?: string;
} {
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return { valid: false, error: `"${file.name}" exceeds the 5 MB per-file limit.` };
  }
  const lowerName = file.name.toLowerCase();
  const isKnownTextExt = /\.(md|txt|log|csv|json|yaml|yml)$/.test(lowerName);
  const mimeAllowed =
    ALLOWED_ATTACHMENT_MIME_PREFIXES.includes(file.type) ||
    file.type.startsWith('text/') ||
    isKnownTextExt;
  if (!mimeAllowed) {
    return {
      valid: false,
      error: `"${file.name}" has an unsupported file type (${file.type || 'unknown'}). Allowed: images, PDF, TXT, MD, CSV, JSON, LOG.`,
    };
  }
  return { valid: true };
}
