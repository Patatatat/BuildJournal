import { describe, expect, it } from 'vitest';
import { db } from '../../db/database';
import { loadSampleData } from '../../db/seed';
import {
  createFullBackup,
  createProjectBackup,
  entryToMarkdown,
  importBackup,
  parseBackupJson,
  projectToMarkdown,
} from '../exportImport';

describe('Export & Import', () => {
  it('round-trips a full backup JSON via replace and merge', async () => {
    await loadSampleData();
    const backup = await createFullBackup();
    const serialized = JSON.stringify(backup);
    const parsed = parseBackupJson(serialized);

    expect(parsed.data.projects).toHaveLength(2);
    expect(parsed.data.entries).toHaveLength(6);

    await db.projects.clear();
    await db.entries.clear();
    await db.tasks.clear();
    await db.milestones.clear();

    const imported = await importBackup(parsed, 'replace');
    expect(imported.projects).toBe(2);
    expect(await db.entries.count()).toBe(6);
    expect(await db.tasks.count()).toBe(8);
  });

  it('exports project-specific backup and markdown', async () => {
    await loadSampleData();
    const projBackup = await createProjectBackup('proj_sample_pulsekv');
    expect(projBackup.scope).toBe('project');
    expect(projBackup.data.projects).toHaveLength(1);
    expect(projBackup.data.entries.every((e) => e.projectId === 'proj_sample_pulsekv')).toBe(true);

    const project = projBackup.data.projects[0];
    const md = projectToMarkdown(
      project,
      projBackup.data.entries,
      projBackup.data.milestones,
      projBackup.data.tasks,
    );
    expect(md).toContain('# PulseKV');
    expect(md).toContain('## Journal Entries');
    expect(md).toContain('```rust');

    const entryMd = entryToMarkdown(projBackup.data.entries[0], project);
    expect(entryMd).toContain('---');
    expect(entryMd).toContain('project: "PulseKV"');
  });

  it('rejects malformed or tampered backup JSON', () => {
    expect(() => parseBackupJson('not json')).toThrow(/Invalid JSON/);
    expect(() => parseBackupJson(JSON.stringify({ app: 'OtherApp' }))).toThrow(/validation failed/);
    expect(() =>
      parseBackupJson(
        JSON.stringify({
          app: 'BuildJournal',
          schemaVersion: 1,
          exportedAt: '2026-01-01T00:00:00.000Z',
          data: {
            projects: [
              {
                id: 'p1',
                name: 'Evil',
                repoUrl: 'javascript:alert(1)',
                createdAt: '2026-01-01T00:00:00.000Z',
                updatedAt: '2026-01-01T00:00:00.000Z',
              },
            ],
          },
        }),
      ),
    ).toThrow(/http/);
  });
});
