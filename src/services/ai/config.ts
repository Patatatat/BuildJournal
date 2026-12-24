import type { AIConfig } from './types';

export const AI_CONFIG_STORAGE_KEY = 'buildjournal_ai_config_v1';

const defaultOllamaUrl =
  (import.meta.env?.VITE_DEFAULT_OLLAMA_URL as string | undefined) || 'http://localhost:11434';

export const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'ollama',
  ollamaUrl: defaultOllamaUrl,
  ollamaModel: '',
  openaiCompatUrl: 'http://localhost:1234/v1',
  openaiCompatModel: '',
  temperature: 0.3,
};

export function loadAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AIConfig>;
    return {
      ...DEFAULT_AI_CONFIG,
      ...parsed,
      temperature:
        typeof parsed.temperature === 'number'
          ? Math.min(1, Math.max(0, parsed.temperature))
          : DEFAULT_AI_CONFIG.temperature,
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAIConfig(config: AIConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function isLocalEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.local');
  } catch {
    return false;
  }
}

export function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}
