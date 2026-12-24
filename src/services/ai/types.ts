import type { AIActionType, AIProviderType } from '../../types/models';

export interface AIConfig {
  provider: AIProviderType;
  ollamaUrl: string;
  ollamaModel: string;
  openaiCompatUrl: string;
  openaiCompatModel: string;
  temperature: number;
}

export interface AIConnectionResult {
  available: boolean;
  provider: AIProviderType;
  models: string[];
  message: string;
  hint?: string;
}

export interface AIGenerateRequest {
  systemPrompt: string;
  userPrompt: string;
  config: AIConfig;
  signal?: AbortSignal;
}

export interface AIGenerateResult {
  text: string;
  provider: AIProviderType;
  model: string;
}

export interface AIProviderAdapter {
  type: AIProviderType;
  label: string;
  testConnection(config: AIConfig): Promise<AIConnectionResult>;
  generate(request: AIGenerateRequest): Promise<AIGenerateResult>;
}

export const AI_ACTIONS: Array<{
  id: AIActionType;
  label: string;
  description: string;
  needsEntry?: boolean;
  needsNotes?: boolean;
  needsProject?: boolean;
}> = [
  {
    id: 'summarize',
    label: 'Summarize Journal Entries',
    description: 'Produce a crisp technical summary of a single entry or recent project logs.',
    needsProject: true,
    needsEntry: true,
  },
  {
    id: 'recurring_problems',
    label: 'Identify Recurring Problems',
    description: 'Analyze bug reports, fixes, and friction logs to surface repeating root causes.',
    needsProject: true,
  },
  {
    id: 'organize_docs',
    label: 'Organize Rough Notes into Docs',
    description: 'Convert raw scratchpad notes into structured, publication-ready Markdown docs.',
    needsNotes: true,
  },
  {
    id: 'next_steps',
    label: 'Suggest Next Steps',
    description: 'Propose practical next actions grounded in your goals, open tasks, and history.',
    needsProject: true,
  },
  {
    id: 'weekly_summary',
    label: 'Weekly Development Summary',
    description: 'Generate a status digest of entries, fixes, and completed tasks from the past 7 days.',
    needsProject: false,
  },
  {
    id: 'progress_patterns',
    label: 'Identify Progress Patterns',
    description: 'Spot velocity trends, entry-type balance, and where your time is concentrated.',
    needsProject: false,
  },
  {
    id: 'explain_decision',
    label: 'Explain Technical Decision',
    description: 'Break down an ADR or decision entry into clear rationale, trade-offs, and risks.',
    needsProject: true,
    needsEntry: true,
  },
];
