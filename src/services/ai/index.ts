import { buildPrompt, type AIPromptContext } from './prompts';
import { browserAiProvider } from './providers/browserAi';
import { ollamaProvider } from './providers/ollama';
import { openaiCompatibleProvider } from './providers/openaiCompatible';
import type { AIProviderType } from '../../types/models';
import type {
  AIConfig,
  AIConnectionResult,
  AIGenerateResult,
  AIProviderAdapter,
} from './types';

export const AI_PROVIDERS: Record<AIProviderType, AIProviderAdapter> = {
  ollama: ollamaProvider,
  openai_compatible: openaiCompatibleProvider,
  browser_ai: browserAiProvider,
};

export function getProviderAdapter(type: AIProviderType): AIProviderAdapter {
  return AI_PROVIDERS[type];
}

export async function testProviderConnection(config: AIConfig): Promise<AIConnectionResult> {
  return getProviderAdapter(config.provider).testConnection(config);
}

export async function runAIAction(
  config: AIConfig,
  ctx: AIPromptContext,
  signal?: AbortSignal,
): Promise<AIGenerateResult & { promptSummary: string }> {
  const prompt = buildPrompt(ctx);
  const adapter = getProviderAdapter(config.provider);
  const result = await adapter.generate({
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    config,
    signal,
  });
  return {
    ...result,
    promptSummary: prompt.summary,
  };
}

export * from './types';
export * from './config';
export * from './prompts';
