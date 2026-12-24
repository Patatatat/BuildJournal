import { normalizeBaseUrl } from '../config';
import type {
  AIConfig,
  AIConnectionResult,
  AIGenerateRequest,
  AIGenerateResult,
  AIProviderAdapter,
} from '../types';

export const openaiCompatibleProvider: AIProviderAdapter = {
  type: 'openai_compatible',
  label: 'Local OpenAI-Compatible (LM Studio / llama.cpp)',

  async testConnection(config: AIConfig): Promise<AIConnectionResult> {
    const base = normalizeBaseUrl(config.openaiCompatUrl);
    if (!base) {
      return {
        available: false,
        provider: 'openai_compatible',
        models: [],
        message: 'Enter a local endpoint URL (e.g., http://localhost:1234/v1).',
      };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${base}/models`, { signal: controller.signal });
      clearTimeout(timeout);

      if (!res.ok) {
        return {
          available: false,
          provider: 'openai_compatible',
          models: [],
          message: `Endpoint responded with HTTP ${res.status}.`,
        };
      }

      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const models = (data.data ?? [])
        .map((m) => m.id)
        .filter((id): id is string => Boolean(id));

      return {
        available: true,
        provider: 'openai_compatible',
        models,
        message:
          models.length > 0
            ? `Connected — ${models.length} model${models.length === 1 ? '' : 's'} available.`
            : 'Connected to local server, enter the loaded model ID manually.',
      };
    } catch {
      return {
        available: false,
        provider: 'openai_compatible',
        models: [],
        message: `Could not reach local server at ${base}.`,
        hint: 'Start LM Studio, llama.cpp server, or LocalAI with CORS enabled.',
      };
    }
  },

  async generate(request: AIGenerateRequest): Promise<AIGenerateResult> {
    const base = normalizeBaseUrl(request.config.openaiCompatUrl);
    const model = request.config.openaiCompatModel.trim() || 'local-model';

    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: request.signal,
      body: JSON.stringify({
        model,
        temperature: request.config.temperature,
        messages: [
          { role: 'system', content: request.systemPrompt },
          { role: 'user', content: request.userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `Local server returned HTTP ${res.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`,
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
    };
    const text = (data.choices?.[0]?.message?.content ?? '').trim();
    if (!text) {
      throw new Error('Local server returned an empty completion.');
    }

    return {
      text,
      provider: 'openai_compatible',
      model: data.model || model,
    };
  },
};
