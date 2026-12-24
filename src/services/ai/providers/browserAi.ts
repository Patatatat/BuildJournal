import type {
  AIConnectionResult,
  AIGenerateRequest,
  AIGenerateResult,
  AIProviderAdapter,
} from '../types';

interface BuiltInSession {
  prompt(input: string, options?: { signal?: AbortSignal }): Promise<string>;
  destroy?: () => void;
}

interface BuiltInLanguageModel {
  availability?: () => Promise<string>;
  capabilities?: () => Promise<{ available?: string }>;
  create(options?: {
    systemPrompt?: string;
    initialPrompts?: Array<{ role: string; content: string }>;
  }): Promise<BuiltInSession>;
}

function getBrowserLanguageModel(): BuiltInLanguageModel | null {
  const g = globalThis as unknown as {
    LanguageModel?: BuiltInLanguageModel;
    ai?: { languageModel?: BuiltInLanguageModel };
  };
  return g.LanguageModel ?? g.ai?.languageModel ?? null;
}

export const browserAiProvider: AIProviderAdapter = {
  type: 'browser_ai',
  label: 'Browser Built-in AI (On-Device)',

  async testConnection(): Promise<AIConnectionResult> {
    const api = getBrowserLanguageModel();
    if (!api) {
      return {
        available: false,
        provider: 'browser_ai',
        models: [],
        message: 'Browser Built-in AI is not exposed in this browser.',
        hint: 'Supported in recent Chrome/Edge builds with the on-device Prompt API enabled.',
      };
    }

    try {
      let status = 'unavailable';
      if (typeof api.availability === 'function') {
        status = await api.availability();
      } else if (typeof api.capabilities === 'function') {
        const caps = await api.capabilities();
        status = caps.available ?? 'unavailable';
      }

      if (status === 'available' || status === 'readily') {
        return {
          available: true,
          provider: 'browser_ai',
          models: ['on-device-browser-model'],
          message: 'On-device Browser AI is ready to run offline.',
        };
      }

      if (status === 'downloadable' || status === 'after-download') {
        return {
          available: false,
          provider: 'browser_ai',
          models: [],
          message: 'On-device model is supported but needs to be downloaded by your browser.',
          hint: 'Open your browser AI settings or try Ollama for immediate local inference.',
        };
      }

      return {
        available: false,
        provider: 'browser_ai',
        models: [],
        message: `On-device model status: ${status}.`,
      };
    } catch {
      return {
        available: false,
        provider: 'browser_ai',
        models: [],
        message: 'Could not query Browser Built-in AI availability.',
      };
    }
  },

  async generate(request: AIGenerateRequest): Promise<AIGenerateResult> {
    const api = getBrowserLanguageModel();
    if (!api) {
      throw new Error('Browser Built-in AI is not available in this browser.');
    }

    const session = await api.create({
      systemPrompt: request.systemPrompt,
    });

    try {
      const output = await session.prompt(request.userPrompt, { signal: request.signal });
      const text = output.trim();
      if (!text) {
        throw new Error('On-device model returned an empty response.');
      }
      return {
        text,
        provider: 'browser_ai',
        model: 'on-device-browser-model',
      };
    } finally {
      session.destroy?.();
    }
  },
};
