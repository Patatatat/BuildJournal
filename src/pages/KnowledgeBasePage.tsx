import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CheckSquare,
  Code2,
  FolderKanban,
  Scale,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { db } from '../db/database';
import {
  collectAllTags,
  searchWorkspace,
  type SearchScope,
} from '../services/search';
import { ENTRY_TYPE_META, type EntryType } from '../types/models';
import { formatShortDate } from '../utils/dates';
import { Badge, Button, Card, EmptyState, inputClass } from '../components/ui/primitives';
import { CodeBlock } from '../components/ui/MarkdownRenderer';

const SCOPES: Array<{ id: SearchScope; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'entries', label: 'Journal Entries' },
  { id: 'snippets', label: 'Code Snippets' },
  { id: 'decisions', label: 'Technical Decisions' },
  { id: 'projects', label: 'Projects' },
  { id: 'tasks', label: 'Tasks' },
];

export function KnowledgeBasePage() {
  const [params] = useSearchParams();
  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);

  const [query, setQuery] = useState(params.get('q') || '');
  const [scope, setScope] = useState<SearchScope>('all');
  const [projectId, setProjectId] = useState('all');
  const [entryType, setEntryType] = useState<EntryType | 'all'>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const allTags = useMemo(() => collectAllTags(entries), [entries]);

  const results = useMemo(
    () =>
      searchWorkspace(
        { projects, entries, tasks },
        { query, scope, projectId, entryType, tags: selectedTags, dateFrom, dateTo },
      ),
    [projects, entries, tasks, query, scope, projectId, entryType, selectedTags, dateFrom, dateTo],
  );

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const resetAll = () => {
    setQuery('');
    setScope('all');
    setProjectId('all');
    setEntryType('all');
    setSelectedTags([]);
    setDateFrom('');
    setDateTo('');
  };

  const hasActiveFilters =
    Boolean(query) ||
    scope !== 'all' ||
    projectId !== 'all' ||
    entryType !== 'all' ||
    selectedTags.length > 0 ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const kindBadge = (kind: string) => {
    switch (kind) {
      case 'project':
        return {
          icon: <FolderKanban className="h-3 w-3" />,
          label: 'Project',
          cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
        };
      case 'snippet':
        return {
          icon: <Code2 className="h-3 w-3" />,
          label: 'Code Snippet',
          cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
        };
      case 'decision':
        return {
          icon: <Scale className="h-3 w-3" />,
          label: 'Decision (ADR)',
          cls: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
        };
      case 'task':
        return {
          icon: <CheckSquare className="h-3 w-3" />,
          label: 'Task',
          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        };
      default:
        return {
          icon: <BookOpen className="h-3 w-3" />,
          label: 'Entry',
          cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
        };
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-primary">
          Search &amp; Knowledge Base
        </h2>
        <p className="mt-1 text-sm text-secondary">
          Instant local search across projects, entries, code snippets, tags, ADRs, and tasks.
        </p>
      </div>

      {/* Main Search Panel */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search className="h-4.5 w-4.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search anything — function names, error messages, architectural tradeoffs, tags…"
            className={`${inputClass} pl-10 py-2.5 text-sm`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Scope Pills */}
        <div className="flex flex-wrap gap-1.5">
          {SCOPES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                scope === s.id
                  ? 'bg-indigo-600/20 text-indigo-300 light:text-indigo-700 border-indigo-500/40'
                  : 'bg-surface-elevated border-subtle text-secondary hover:text-primary'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Facets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            aria-label="Filter by project"
            className={`${inputClass} py-1.5 text-xs`}
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={entryType}
            onChange={(e) => setEntryType(e.target.value as EntryType | 'all')}
            aria-label="Filter by entry type"
            className={`${inputClass} py-1.5 text-xs`}
          >
            <option value="all">All Entry Types</option>
            {(Object.keys(ENTRY_TYPE_META) as EntryType[]).map((t) => (
              <option key={t} value={t}>
                {ENTRY_TYPE_META[t].label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Date from"
            className={`${inputClass} py-1.5 text-xs`}
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Date to"
            className={`${inputClass} py-1.5 text-xs`}
          />
        </div>

        {/* Tag Cloud */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-subtle">
            <span className="inline-flex items-center gap-1 text-[11px] text-muted mr-1">
              <Tag className="h-3 w-3" />
              Tags:
            </span>
            {allTags.slice(0, 20).map(({ tag, count }) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-mono cursor-pointer transition-colors ${
                    active
                      ? 'bg-indigo-600/25 text-indigo-200 light:text-indigo-800 border-indigo-500/50'
                      : 'bg-surface-elevated border-subtle text-secondary hover:text-primary'
                  }`}
                >
                  #{tag} <span className="opacity-60">{count}</span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Results Header */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-secondary">
          Found <span className="font-mono font-semibold text-primary">{results.length}</span>{' '}
          result{results.length === 1 ? '' : 's'}
        </p>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={resetAll}>
            <X className="h-3.5 w-3.5" />
            Clear all filters
          </Button>
        )}
      </div>

      {/* Results List */}
      {results.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching knowledge found"
          description="Try fewer keywords, switch the search scope to All, or remove tag/date filters."
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={resetAll}>
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {results.map((item) => {
            const kb = kindBadge(item.kind);
            return (
              <Card key={item.id} className="p-4 hover:border-strong transition-colors">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <Badge className={kb.cls}>
                    {kb.icon}
                    {kb.label}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-[11px] text-secondary">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: item.projectColor }}
                    />
                    {item.projectName}
                  </span>
                  {item.entryType && item.kind === 'entry' && (
                    <Badge className={ENTRY_TYPE_META[item.entryType].colorClass}>
                      {ENTRY_TYPE_META[item.entryType].shortLabel}
                    </Badge>
                  )}
                  <span className="ml-auto text-[11px] font-mono text-muted">
                    {formatShortDate(item.date)}
                  </span>
                </div>

                <Link
                  to={item.route}
                  className="text-sm font-semibold text-primary hover:text-indigo-400 transition-colors"
                >
                  {item.title}
                </Link>

                <p className="mt-1 text-xs text-secondary leading-relaxed">{item.excerpt}</p>

                {item.kind === 'snippet' && item.code && (
                  <div className="mt-2">
                    <CodeBlock language={item.language} code={item.code} />
                  </div>
                )}

                {item.tags && item.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {item.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-elevated border border-subtle text-muted hover:text-indigo-400 cursor-pointer"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
