import { normalizeBaseUrl } from '../config';
import type {
  AIConfig,
  AIConnectionResult,
  AIGenerateRequest,
  AIGenerateResult,
  AIProviderAdapter,
} from '../types';

export const ollamaProvider: AIProviderAdapter = {
  type: 'ollama',
  label: 'Ollama (Local)',

  async testConnection(config: AIConfig): Promise<AIConnectionResult> {
    const base = normalizeBaseUrl(config.ollamaUrl);
    if (!base) {
      return {
        available: false,
        provider: 'ollama',
        models: [],
        message: 'Enter an Ollama endpoint URL (default: http://localhost:11434).',
      };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${base}/api/tags`, { signal: controller.signal });
      clearTimeout(timeout);

      if (!res.ok) {
        return {
          available: false,
          provider: 'ollama',
          models: [],
          message: `Ollama responded with HTTP ${res.status}.`,
        };
      }

      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      const models = (data.models ?? [])
        .map((m) => m.name)
        .filter((name): name is string => Boolean(name));

      if (models.length === 0) {
        return {
          available: true,
          provider: 'ollama',
          models: [],
          message: 'Connected to Ollama, but no models are pulled yet.',
          hint: 'Run: ollama pull llama3.2 (or qwen2.5-coder:7b)',
        };
      }

      return {
        available: true,
        provider: 'ollama',
        models,
        message: `Connected — ${models.length} local model${models.length === 1 ? '' : 's'} detected.`,
      };
    } catch {
      return {
        available: false,
        provider: 'ollama',
        models: [],
        message: `Could not reach Ollama at ${base}.`,
        hint:
          'Make sure Ollama is running locally and allows this origin via OLLAMA_ORIGINS="https://patatatat.github.io,http://localhost:5173".',
      };
    }
  },

  async generate(request: AIGenerateRequest): Promise<AIGenerateResult> {
    const base = normalizeBaseUrl(request.config.ollamaUrl);
    const model = request.config.ollamaModel.trim();
    if (!model) {
      throw new Error('Select a local Ollama model before running an AI action.');
    }

    const res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: request.signal,
      body: JSON.stringify({
        model,
        stream: false,
        options: { temperature: request.config.temperature },
        messages: [
          { role: 'system', content: request.systemPrompt },
          { role: 'user', content: request.userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Ollama returned HTTP ${res.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`);
    }

    const data = (await res.json()) as { message?: { content?: string }; response?: string };
    const text = (data.message?.content ?? data.response ?? '').trim();
    if (!text) {
      throw new Error('Ollama returned an empty response.');
    }

    return {
      text,
      provider: 'ollama',
      model,
    };
  },
};
