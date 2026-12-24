import { describe, expect, it } from 'vitest';
import { buildSampleData } from '../../db/seed';
import { collectAllTags, searchWorkspace } from '../search';

describe('Knowledge Base Search', () => {
  const sample = buildSampleData();

  it('finds code snippets by body text and language', () => {
    const results = searchWorkspace(sample, {
      query: 'crc32fast',
      scope: 'snippets',
      projectId: 'all',
      entryType: 'all',
      tags: [],
      dateFrom: '',
      dateTo: '',
    });
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].kind).toBe('snippet');
    expect(results[0].language).toBe('rust');
  });

  it('filters technical decisions and tags accurately', () => {
    const results = searchWorkspace(sample, {
      query: '',
      scope: 'decisions',
      projectId: 'proj_sample_pulsekv',
      entryType: 'technical_decision',
      tags: ['adr'],
      dateFrom: '',
      dateTo: '',
    });
    expect(results).toHaveLength(1);
    expect(results[0].kind).toBe('decision');
    expect(results[0].title).toContain('Skip List');
  });

  it('searches projects and tasks', () => {
    const projResults = searchWorkspace(sample, {
      query: 'LogLens',
      scope: 'projects',
      projectId: 'all',
      entryType: 'all',
      tags: [],
      dateFrom: '',
      dateTo: '',
    });
    expect(projResults.length).toBe(1);

    const taskResults = searchWorkspace(sample, {
      query: 'Bloom filter',
      scope: 'tasks',
      projectId: 'all',
      entryType: 'all',
      tags: [],
      dateFrom: '',
      dateTo: '',
    });
    expect(taskResults.length).toBeGreaterThanOrEqual(1);
    expect(taskResults[0].kind).toBe('task');
  });

  it('collects sorted tag frequencies', () => {
    const tags = collectAllTags(sample.entries);
    expect(tags.some((t) => t.tag === 'wal' && t.count === 2)).toBe(true);
  });
});
