import { db } from './database';
import type { JournalEntry, Milestone, Project, Task } from '../types/models';

export const SEED_FLAG_KEY = 'buildjournal_seeded_v1';

function daysAgoIso(daysAgo: number, hour = 14, minute = 30): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function daysFromNowDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export function buildSampleData(): {
  projects: Project[];
  milestones: Milestone[];
  tasks: Task[];
  entries: JournalEntry[];
} {
  const projects: Project[] = [
    {
      id: 'proj_sample_pulsekv',
      name: 'PulseKV',
      description:
        'A lightweight embedded log-structured merge-tree (LSM) key-value store written to learn storage engine internals, WAL recovery, and compaction trade-offs.',
      category: 'Systems',
      status: 'in_progress',
      repoUrl: 'https://github.com/example/pulsekv',
      goals: [
        'Implement crash-safe Write-Ahead Log with CRC32 checksums',
        'Support SSTable generation and bloom filter lookups',
        'Benchmark 100k sequential and random writes/sec',
      ],
      color: '#6366f1',
      progressOverride: null,
      createdAt: daysAgoIso(28, 10, 0),
      updatedAt: daysAgoIso(0, 16, 15),
    },
    {
      id: 'proj_sample_loglens',
      name: 'LogLens',
      description:
        'Zero-dependency CLI & local web viewer for inspecting structured JSONL application logs with instant regex filtering and latency histograms.',
      category: 'Developer Tools',
      status: 'completed',
      repoUrl: 'https://github.com/example/loglens',
      goals: [
        'Stream multi-GB JSONL files with constant memory usage',
        'Render p50/p95/p99 latency breakdown from structured fields',
        'Publish clean single-binary release instructions',
      ],
      color: '#10b981',
      progressOverride: null,
      createdAt: daysAgoIso(45, 9, 0),
      updatedAt: daysAgoIso(5, 18, 0),
    },
  ];

  const milestones: Milestone[] = [
    {
      id: 'ms_sample_wal',
      projectId: 'proj_sample_pulsekv',
      title: 'v0.1 Storage Core & WAL',
      description: 'In-memory memtable backed by an append-only write-ahead log with replay on restart.',
      targetDate: daysFromNowDate(-6),
      status: 'completed',
      completedAt: daysAgoIso(7, 17, 0),
      createdAt: daysAgoIso(26, 9, 0),
      updatedAt: daysAgoIso(7, 17, 0),
    },
    {
      id: 'ms_sample_sstable',
      projectId: 'proj_sample_pulsekv',
      title: 'v0.2 SSTables & Bloom Filters',
      description: 'Flush sorted runs to immutable SSTable segments and skip missing keys using bloom filters.',
      targetDate: daysFromNowDate(12),
      status: 'active',
      completedAt: null,
      createdAt: daysAgoIso(12, 9, 0),
      updatedAt: daysAgoIso(1, 15, 0),
    },
    {
      id: 'ms_sample_loglens_v1',
      projectId: 'proj_sample_loglens',
      title: 'v1.0 Public Release',
      description: 'Streaming parser, latency histogram view, and keyboard-first log search.',
      targetDate: daysFromNowDate(-5),
      status: 'completed',
      completedAt: daysAgoIso(5, 18, 0),
      createdAt: daysAgoIso(40, 10, 0),
      updatedAt: daysAgoIso(5, 18, 0),
    },
  ];

  const tasks: Task[] = [
    {
      id: 'task_sample_1',
      projectId: 'proj_sample_pulsekv',
      milestoneId: 'ms_sample_wal',
      title: 'Add CRC32 checksum validation during WAL replay',
      description: 'Detect truncated tail frames cleanly after abrupt process termination.',
      priority: 'high',
      status: 'completed',
      deadline: daysFromNowDate(-8),
      linkedEntryIds: ['entry_sample_2', 'entry_sample_3'],
      completedAt: daysAgoIso(8, 16, 0),
      createdAt: daysAgoIso(22, 11, 0),
      updatedAt: daysAgoIso(8, 16, 0),
    },
    {
      id: 'task_sample_2',
      projectId: 'proj_sample_pulsekv',
      milestoneId: 'ms_sample_wal',
      title: 'Replace HashMap memtable with sorted skip list',
      description: 'Enables O(n) sequential SSTable flushes without full-table sorting pauses.',
      priority: 'medium',
      status: 'completed',
      deadline: daysFromNowDate(-6),
      linkedEntryIds: ['entry_sample_1'],
      completedAt: daysAgoIso(7, 15, 30),
      createdAt: daysAgoIso(20, 10, 0),
      updatedAt: daysAgoIso(7, 15, 30),
    },
    {
      id: 'task_sample_3',
      projectId: 'proj_sample_pulsekv',
      milestoneId: 'ms_sample_sstable',
      title: 'Implement sparse key index block in SSTable footer',
      description: 'Sample every 64th key to bound binary search disk seeks.',
      priority: 'high',
      status: 'in_progress',
      deadline: daysFromNowDate(3),
      linkedEntryIds: ['entry_sample_4'],
      completedAt: null,
      createdAt: daysAgoIso(6, 10, 0),
      updatedAt: daysAgoIso(1, 14, 0),
    },
    {
      id: 'task_sample_4',
      projectId: 'proj_sample_pulsekv',
      milestoneId: 'ms_sample_sstable',
      title: 'Wire Bloom filter false-positive benchmark',
      description: 'Measure lookup savings at 10 bits/key across 500k missing key probes.',
      priority: 'medium',
      status: 'todo',
      deadline: daysFromNowDate(8),
      linkedEntryIds: [],
      completedAt: null,
      createdAt: daysAgoIso(4, 12, 0),
      updatedAt: daysAgoIso(4, 12, 0),
    },
    {
      id: 'task_sample_5',
      projectId: 'proj_sample_pulsekv',
      milestoneId: 'ms_sample_sstable',
      title: 'Document compaction strategy trade-offs (size-tiered vs leveled)',
      description: 'Capture write amplification notes before coding the background compactor.',
      priority: 'low',
      status: 'todo',
      deadline: daysFromNowDate(11),
      linkedEntryIds: [],
      completedAt: null,
      createdAt: daysAgoIso(2, 17, 0),
      updatedAt: daysAgoIso(2, 17, 0),
    },
    {
      id: 'task_sample_6',
      projectId: 'proj_sample_loglens',
      milestoneId: 'ms_sample_loglens_v1',
      title: 'Stream NDJSON lines via incremental chunk decoder',
      description: 'Keep heap usage flat under 64 MB when scanning 2 GB log archives.',
      priority: 'high',
      status: 'completed',
      deadline: daysFromNowDate(-14),
      linkedEntryIds: ['entry_sample_5'],
      completedAt: daysAgoIso(15, 19, 0),
      createdAt: daysAgoIso(32, 9, 0),
      updatedAt: daysAgoIso(15, 19, 0),
    },
    {
      id: 'task_sample_7',
      projectId: 'proj_sample_loglens',
      milestoneId: 'ms_sample_loglens_v1',
      title: 'Add p50 / p95 / p99 latency histogram buckets',
      description: 'Auto-detect numeric durationMs fields and plot logarithmic buckets.',
      priority: 'medium',
      status: 'completed',
      deadline: daysFromNowDate(-9),
      linkedEntryIds: [],
      completedAt: daysAgoIso(9, 14, 0),
      createdAt: daysAgoIso(24, 10, 0),
      updatedAt: daysAgoIso(9, 14, 0),
    },
    {
      id: 'task_sample_8',
      projectId: 'proj_sample_loglens',
      milestoneId: 'ms_sample_loglens_v1',
      title: 'Finalize CLI flag reference and usage examples',
      description: 'Document stdin piping and saved filter presets.',
      priority: 'low',
      status: 'completed',
      deadline: daysFromNowDate(-5),
      linkedEntryIds: ['entry_sample_6'],
      completedAt: daysAgoIso(5, 17, 30),
      createdAt: daysAgoIso(10, 11, 0),
      updatedAt: daysAgoIso(5, 17, 30),
    },
  ];

  const entries: JournalEntry[] = [
    {
      id: 'entry_sample_1',
      projectId: 'proj_sample_pulsekv',
      title: 'ADR-001: Choose Skip List over Red-Black Tree for Memtable',
      content: `## Context
The memtable needs fast inserts, point lookups, and ordered iteration when flushing an immutable SSTable to disk.

## Decision
Use a **probabilistic skip list** with geometric level promotion (\`p = 0.25\`, max level 16).

## Options Considered
1. **HashMap + sort on flush:** Fastest single writes, but causes latency spikes during flush when sorting millions of keys.
2. **Red-Black tree:** Deterministic O(log n), but rotation logic is intricate and harder to evolve toward lock-free concurrency.
3. **Skip List:** Clean implementation, ordered iteration out of the box, straightforward future CAS concurrency.

## Consequences
- Predictable flush latency with zero sorting pass.
- ~20% extra pointer overhead per node compared to a compact array.`,
      entryType: 'technical_decision',
      category: 'Architecture',
      tags: ['adr', 'data-structures', 'lsm-tree', 'memtable'],
      codeSnippets: [
        {
          id: 'snip_sample_1',
          title: 'Geometric level generator',
          language: 'rust',
          code: `fn random_level(max_level: usize) -> usize {
    let mut level = 1;
    while level < max_level && fastrand::u8(0..4) == 0 {
        level += 1;
    }
    level
}`,
        },
      ],
      linkedTaskIds: ['task_sample_2'],
      date: daysAgoIso(14, 15, 10),
      createdAt: daysAgoIso(14, 15, 10),
      updatedAt: daysAgoIso(14, 15, 10),
    },
    {
      id: 'entry_sample_2',
      projectId: 'proj_sample_pulsekv',
      title: 'WAL recovery silently skipped truncated tail entries',
      content: `## Symptom
When simulating a kill mid-write, restarting PulseKV returned an empty database instead of recovering previously committed frames.

## Reproduction Steps
1. Write 1,000 sequential keys.
2. Append 5 corrupted bytes to the end of \`wal.log\`.
3. Reopen the store.

## Root Cause
The decoder caught \`UnexpectedEof\` inside the outer loop and dropped the partially populated batch before committing valid preceding records.`,
      entryType: 'bug_report',
      category: 'Reliability',
      tags: ['wal', 'crash-recovery', 'bug'],
      codeSnippets: [],
      linkedTaskIds: ['task_sample_1'],
      date: daysAgoIso(10, 11, 20),
      createdAt: daysAgoIso(10, 11, 20),
      updatedAt: daysAgoIso(10, 11, 20),
    },
    {
      id: 'entry_sample_3',
      projectId: 'proj_sample_pulsekv',
      title: 'Fixed WAL Replay with Length-Prefixed CRC32 Frames',
      content: `## Fix Applied
Every WAL record is now framed as:

\`\`\`
[crc32: u32][key_len: u32][val_len: u32][tombstone: u8][key][value]
\`\`\`

During replay we validate the CRC32 **per frame**, commit every valid record encountered before a torn tail, and truncate the log file back to \`last_valid_offset\`.

## Verification
- Added fault-injection test truncating a 200-entry log at every single byte offset.
- Verified zero data loss for all committed writes prior to the torn frame.`,
      entryType: 'bug_fix',
      category: 'Reliability',
      tags: ['wal', 'crc32', 'crash-recovery', 'testing'],
      codeSnippets: [
        {
          id: 'snip_sample_2',
          title: 'Frame checksum verification',
          language: 'rust',
          code: `pub fn verify_frame(expected_crc: u32, payload: &[u8]) -> Result<(), WalError> {
    let actual = crc32fast::hash(payload);
    if actual != expected_crc {
        return Err(WalError::ChecksumMismatch { expected: expected_crc, actual });
    }
    Ok(())
}`,
        },
      ],
      linkedTaskIds: ['task_sample_1'],
      date: daysAgoIso(8, 16, 40),
      createdAt: daysAgoIso(8, 16, 40),
      updatedAt: daysAgoIso(8, 16, 40),
    },
    {
      id: 'entry_sample_4',
      projectId: 'proj_sample_pulsekv',
      title: 'Implemented Sparse Index & Binary Search Skeleton for SSTables',
      content: `## Goal
Avoid scanning an entire SSTable file on point reads by maintaining a small in-memory index of every 64th key.

## Notes
- Data blocks target ~4 KB uncompressed.
- Footer stores fixed 16-byte offsets for the index block and bloom filter block.
- Next up: benchmark cache hit ratios with and without bloom filters enabled.`,
      entryType: 'feature_implementation',
      category: 'Storage',
      tags: ['sstable', 'indexing', 'performance'],
      codeSnippets: [],
      linkedTaskIds: ['task_sample_3'],
      date: daysAgoIso(1, 14, 25),
      createdAt: daysAgoIso(1, 14, 25),
      updatedAt: daysAgoIso(1, 14, 25),
    },
    {
      id: 'entry_sample_5',
      projectId: 'proj_sample_loglens',
      title: 'Streaming JSONL Decoder Cuts Peak Memory by 91%',
      content: `## Learning
Reading an entire log file with \`fs.readFile\` spiked memory over 1.8 GB on a 650 MB test archive. Switching to a chunked UTF-8 line decoder kept resident memory flat at ~48 MB regardless of file size.

## Key Takeaway
Always track the trailing incomplete line buffer across chunk boundaries to avoid splitting multi-byte characters or JSON objects.`,
      entryType: 'learning',
      category: 'Performance',
      tags: ['streaming', 'nodejs', 'memory', 'jsonl'],
      codeSnippets: [
        {
          id: 'snip_sample_3',
          title: 'Chunk boundary line splitter',
          language: 'typescript',
          code: `export async function* readLines(stream: ReadableStream<Uint8Array>) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let remainder = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const parts = (remainder + value).split('\\n');
    remainder = parts.pop() ?? '';
    for (const line of parts) {
      if (line.trim()) yield line;
    }
  }
  if (remainder.trim()) yield remainder;
}`,
        },
      ],
      linkedTaskIds: ['task_sample_6'],
      date: daysAgoIso(15, 19, 10),
      createdAt: daysAgoIso(15, 19, 10),
      updatedAt: daysAgoIso(15, 19, 10),
    },
    {
      id: 'entry_sample_6',
      projectId: 'proj_sample_loglens',
      title: 'Shipped LogLens v1.0 & Retrospective Notes',
      content: `## Summary
Wrapped up v1.0 documentation, tested stdin piping across macOS/Linux/Windows, and tagged the release.

## What Went Well
- Keeping the parser strictly zero-dependency made installation instant.
- Recording latency decisions early prevented scope creep.

## What I Would Do Differently
- Start writing synthetic large-file benchmarks on day 2 instead of week 3.`,
      entryType: 'progress_update',
      category: 'Release',
      tags: ['release', 'retrospective', 'cli'],
      codeSnippets: [],
      linkedTaskIds: ['task_sample_8'],
      date: daysAgoIso(5, 18, 0),
      createdAt: daysAgoIso(5, 18, 0),
      updatedAt: daysAgoIso(5, 18, 0),
    },
  ];

  return { projects, milestones, tasks, entries };
}

export async function seedIfEmpty(): Promise<boolean> {
  try {
    if (localStorage.getItem(SEED_FLAG_KEY) === '1') {
      return false;
    }
  } catch {
    // ignore localStorage restrictions
  }

  const count = await db.projects.count();
  if (count > 0) {
    try {
      localStorage.setItem(SEED_FLAG_KEY, '1');
    } catch {
      // ignore
    }
    return false;
  }

  await loadSampleData();
  try {
    localStorage.setItem(SEED_FLAG_KEY, '1');
  } catch {
    // ignore
  }
  return true;
}

export async function loadSampleData(): Promise<void> {
  const { projects, milestones, tasks, entries } = buildSampleData();
  await db.transaction(
    'rw',
    [db.projects, db.milestones, db.tasks, db.entries],
    async () => {
      await db.projects.bulkPut(projects);
      await db.milestones.bulkPut(milestones);
      await db.tasks.bulkPut(tasks);
      await db.entries.bulkPut(entries);
    },
  );
}
