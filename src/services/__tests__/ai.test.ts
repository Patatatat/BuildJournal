import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSampleData } from '../../db/seed';
import {
  AI_ACTIONS,
  DEFAULT_AI_CONFIG,
  buildPrompt,
  isLocalEndpoint,
  runAIAction,
  testProviderConnection,
} from '../ai';

describe('Local-Only AI Subsystem', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('correctly distinguishes localhost vs external endpoints', () => {
    expect(isLocalEndpoint('http://localhost:11434')).toBe(true);
    expect(isLocalEndpoint('http://127.0.0.1:1234/v1')).toBe(true);
    expect(isLocalEndpoint('https://api.openai.com/v1')).toBe(false);
    expect(isLocalEndpoint('invalid-url')).toBe(false);
  });

  it('builds grounded prompts for all 7 required AI actions', () => {
    const sample = buildSampleData();
    const project = sample.projects[0];
    const entries = sample.entries.filter((e) => e.projectId === project.id);

    expect(AI_ACTIONS).toHaveLength(7);
    for (const action of AI_ACTIONS) {
      const built = buildPrompt({
        action: action.id,
        project,
        entries,
        selectedEntry: entries[0],
        tasks: sample.tasks,
        milestones: sample.milestones,
        roughNotes: 'raw bullet points',
      });
      expect(built.systemPrompt).toContain('BuildJournal');
      expect(built.userPrompt.length).toBeGreaterThan(30);
      expect(built.summary.length).toBeGreaterThan(5);
    }
  });

  it('connects to Ollama and handles offline gracefully without fake output', async () => {
    const sample = buildSampleData();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new Error('Network unreachable')),
    );
    const offline = await testProviderConnection(DEFAULT_AI_CONFIG);
    expect(offline.available).toBe(false);
    expect(offline.hint).toContain('OLLAMA_ORIGINS');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ models: [{ name: 'llama3.2:latest' }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: { content: '## TL;DR\nReal model reply.' } }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const online = await testProviderConnection(DEFAULT_AI_CONFIG);
    expect(online.available).toBe(true);
    expect(online.models).toEqual(['llama3.2:latest']);

    const reply = await runAIAction(
      { ...DEFAULT_AI_CONFIG, ollamaModel: 'llama3.2:latest' },
      {
        action: 'summarize',
        project: sample.projects[0],
        entries: sample.entries.slice(0, 1),
        selectedEntry: sample.entries[0],
        tasks: [],
        milestones: [],
      },
    );
    expect(reply.text).toContain('Real model reply.');
    expect(reply.provider).toBe('ollama');
  });

  it('supports local OpenAI-compatible servers', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [{ id: 'qwen2.5-coder' }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await testProviderConnection({
      ...DEFAULT_AI_CONFIG,
      provider: 'openai_compatible',
    });
    expect(res.available).toBe(true);
    expect(res.models).toEqual(['qwen2.5-coder']);
  });
});
