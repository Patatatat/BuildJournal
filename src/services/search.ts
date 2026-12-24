import type { EntryType, JournalEntry, Project, Task } from '../types/models';
import { stripMarkdownForExcerpt } from '../utils/sanitize';

export type SearchScope =
  | 'all'
  | 'entries'
  | 'snippets'
  | 'decisions'
  | 'projects'
  | 'tasks';

export interface SearchFilters {
  query: string;
  scope: SearchScope;
  projectId: string;
  entryType: EntryType | 'all';
  tags: string[];
  dateFrom: string;
  dateTo: string;
}

export interface SearchResultItem {
  id: string;
  kind: 'project' | 'entry' | 'snippet' | 'decision' | 'task';
  title: string;
  excerpt: string;
  projectId: string;
  projectName: string;
  projectColor: string;
  date: string;
  route: string;
  tags?: string[];
  language?: string;
  entryType?: EntryType;
  code?: string;
  taskStatus?: Task['status'];
  taskPriority?: Task['priority'];
  matchScore: number;
}

function buildExcerpt(text: string, query: string, maxLen = 170): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!query) return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen - 1)}…`;
  const idx = clean.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen - 1)}…`;
  const start = Math.max(0, idx - 50);
  const end = Math.min(clean.length, idx + query.length + 110);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

function inDateRange(isoOrDate: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  const day = isoOrDate.slice(0, 10);
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

function scoreMatch(haystacks: Array<{ text: string; weight: number }>, tokens: string[]): number {
  if (tokens.length === 0) return 1;
  let score = 0;
  for (const token of tokens) {
    let tokenMatched = false;
    for (const h of haystacks) {
      const lower = h.text.toLowerCase();
      if (lower.includes(token)) {
        score += h.weight;
        if (lower.startsWith(token)) score += h.weight * 0.4;
        tokenMatched = true;
      }
    }
    if (!tokenMatched) return 0;
  }
  return score;
}

function extractFencedCodeBlocks(markdown: string): Array<{ language: string; code: string }> {
  const blocks: Array<{ language: string; code: string }> = [];
  const regex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    const code = match[2].trim();
    if (code) {
      blocks.push({ language: match[1] || 'plaintext', code });
    }
  }
  return blocks;
}

export function searchWorkspace(
  data: {
    projects: Project[];
    entries: JournalEntry[];
    tasks: Task[];
  },
  filters: SearchFilters,
): SearchResultItem[] {
  const tokens = filters.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const projectMap = new Map(data.projects.map((p) => [p.id, p]));
  const results: SearchResultItem[] = [];

  const allowProjects = filters.scope === 'all' || filters.scope === 'projects';
  const allowEntries = filters.scope === 'all' || filters.scope === 'entries';
  const allowDecisions = filters.scope === 'all' || filters.scope === 'decisions';
  const allowSnippets = filters.scope === 'all' || filters.scope === 'snippets';
  const allowTasks = filters.scope === 'all' || filters.scope === 'tasks';

  const hasEntryTypeFilter = filters.entryType !== 'all';
  const hasTagFilter = filters.tags.length > 0;

  if (allowProjects && !hasEntryTypeFilter && !hasTagFilter) {
    for (const project of data.projects) {
      if (filters.projectId !== 'all' && project.id !== filters.projectId) continue;
      if (!inDateRange(project.updatedAt, filters.dateFrom, filters.dateTo)) continue;
      const score = scoreMatch(
        [
          { text: project.name, weight: 5 },
          { text: project.category, weight: 2 },
          { text: project.description, weight: 2 },
          { text: project.goals.join(' '), weight: 1.5 },
        ],
        tokens,
      );
      if (score > 0) {
        results.push({
          id: `project:${project.id}`,
          kind: 'project',
          title: project.name,
          excerpt: buildExcerpt(project.description || project.category, filters.query),
          projectId: project.id,
          projectName: project.name,
          projectColor: project.color,
          date: project.updatedAt,
          route: `/projects/${project.id}`,
          matchScore: score,
        });
      }
    }
  }

  for (const entry of data.entries) {
    if (filters.projectId !== 'all' && entry.projectId !== filters.projectId) continue;
    if (hasEntryTypeFilter && entry.entryType !== filters.entryType) continue;
    if (!inDateRange(entry.date, filters.dateFrom, filters.dateTo)) continue;
    if (hasTagFilter && !filters.tags.every((t) => entry.tags.includes(t))) continue;

    const project = projectMap.get(entry.projectId);
    const projectName = project?.name ?? 'Unknown Project';
    const projectColor = project?.color ?? '#6366f1';

    const isDecision = entry.entryType === 'technical_decision';
    const shouldIncludeEntry =
      (isDecision && (allowDecisions || allowEntries)) || (!isDecision && allowEntries);

    if (shouldIncludeEntry) {
      const score = scoreMatch(
        [
          { text: entry.title, weight: 5 },
          { text: entry.tags.join(' '), weight: 3.5 },
          { text: entry.category, weight: 2 },
          { text: entry.content, weight: 1.5 },
          {
            text: entry.codeSnippets.map((s) => `${s.title} ${s.language} ${s.code}`).join(' '),
            weight: 1.2,
          },
        ],
        tokens,
      );

      if (score > 0) {
        const plain = stripMarkdownForExcerpt(entry.content, 400);
        results.push({
          id: `entry:${entry.id}`,
          kind: isDecision ? 'decision' : 'entry',
          title: entry.title,
          excerpt: buildExcerpt(plain || entry.title, filters.query),
          projectId: entry.projectId,
          projectName,
          projectColor,
          date: entry.date,
          route: `/journal/${entry.id}`,
          tags: entry.tags,
          entryType: entry.entryType,
          matchScore: score,
        });
      }
    }

    if (allowSnippets) {
      for (const snip of entry.codeSnippets) {
        const score = scoreMatch(
          [
            { text: snip.title, weight: 4.5 },
            { text: snip.language, weight: 3 },
            { text: snip.code, weight: 2.5 },
            { text: entry.tags.join(' '), weight: 1.5 },
          ],
          tokens,
        );
        if (score > 0) {
          results.push({
            id: `snippet:${entry.id}:${snip.id}`,
            kind: 'snippet',
            title: snip.title,
            excerpt: `From "${entry.title}"`,
            projectId: entry.projectId,
            projectName,
            projectColor,
            date: entry.date,
            route: `/journal/${entry.id}`,
            tags: entry.tags,
            language: snip.language,
            code: snip.code,
            matchScore: score,
          });
        }
      }

      if (filters.scope === 'snippets') {
        const inlineBlocks = extractFencedCodeBlocks(entry.content);
        inlineBlocks.forEach((block, idx) => {
          const score = scoreMatch(
            [
              { text: block.language, weight: 2.5 },
              { text: block.code, weight: 2.5 },
              { text: entry.title, weight: 2 },
            ],
            tokens,
          );
          if (score > 0) {
            results.push({
              id: `inline:${entry.id}:${idx}`,
              kind: 'snippet',
              title: `${entry.title} (inline block #${idx + 1})`,
              excerpt: `Inline code in "${entry.title}"`,
              projectId: entry.projectId,
              projectName,
              projectColor,
              date: entry.date,
              route: `/journal/${entry.id}`,
              tags: entry.tags,
              language: block.language,
              code: block.code,
              matchScore: score,
            });
          }
        });
      }
    }
  }

  if (allowTasks && !hasEntryTypeFilter && !hasTagFilter) {
    for (const task of data.tasks) {
      if (filters.projectId !== 'all' && task.projectId !== filters.projectId) continue;
      const relevantDate = task.completedAt || task.deadline || task.updatedAt;
      if (!inDateRange(relevantDate, filters.dateFrom, filters.dateTo)) continue;
      const project = projectMap.get(task.projectId);
      const score = scoreMatch(
        [
          { text: task.title, weight: 5 },
          { text: task.description, weight: 2 },
          { text: task.priority, weight: 1 },
        ],
        tokens,
      );
      if (score > 0) {
        results.push({
          id: `task:${task.id}`,
          kind: 'task',
          title: task.title,
          excerpt: buildExcerpt(task.description || `Priority: ${task.priority}`, filters.query),
          projectId: task.projectId,
          projectName: project?.name ?? 'Unknown Project',
          projectColor: project?.color ?? '#6366f1',
          date: task.updatedAt,
          route: `/tasks?project=${task.projectId}`,
          taskStatus: task.status,
          taskPriority: task.priority,
          matchScore: score,
        });
      }
    }
  }

  return results.sort((a, b) => {
    if (tokens.length > 0 && b.matchScore !== a.matchScore) {
      return b.matchScore - a.matchScore;
    }
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
}

export function collectAllTags(entries: JournalEntry[]): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const tag of entry.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
