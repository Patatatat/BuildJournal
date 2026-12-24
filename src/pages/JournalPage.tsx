import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Code2,
  Link2,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../db/database';
import { deleteJournalEntry } from '../db/repository';
import {
  ENTRY_TYPE_META,
  type EntryType,
  type JournalEntry,
} from '../types/models';
import { collectAllTags } from '../services/search';
import { formatDateTime } from '../utils/dates';
import { stripMarkdownForExcerpt } from '../utils/sanitize';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  inputClass,
} from '../components/ui/primitives';
import { useToast } from '../context/ToastContext';

export function JournalPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { notify } = useToast();

  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.toArray(), [], []);
  const attachments = useLiveQuery(() => db.attachments.toArray(), [], []);

  const [query, setQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState(params.get('project') || 'all');
  const [typeFilter, setTypeFilter] = useState<EntryType | 'all'>(
    (params.get('type') as EntryType) || 'all',
  );
  const [tagFilter, setTagFilter] = useState(params.get('tag') || 'all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'updated'>('newest');
  const [deleting, setDeleting] = useState<JournalEntry | null>(null);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const attachmentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const att of attachments) map.set(att.entryId, (map.get(att.entryId) ?? 0) + 1);
    return map;
  }, [attachments]);
  const allTags = useMemo(() => collectAllTags(entries), [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...entries]
      .filter((e) => projectFilter === 'all' || e.projectId === projectFilter)
      .filter((e) => typeFilter === 'all' || e.entryType === typeFilter)
      .filter((e) => tagFilter === 'all' || e.tags.includes(tagFilter))
      .filter((e) => !dateFrom || e.date.slice(0, 10) >= dateFrom)
      .filter((e) => !dateTo || e.date.slice(0, 10) <= dateTo)
      .filter((e) => {
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.tags.some((t) => t.includes(q)) ||
          e.codeSnippets.some(
            (s) => s.title.toLowerCase().includes(q) || s.code.toLowerCase().includes(q),
          )
        );
      })
      .sort((a, b) => {
        if (sortOrder === 'updated') {
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        }
        const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
        return sortOrder === 'newest' ? diff : -diff;
      });
  }, [entries, projectFilter, typeFilter, tagFilter, dateFrom, dateTo, query, sortOrder]);

  const hasFilters =
    Boolean(query) ||
    projectFilter !== 'all' ||
    typeFilter !== 'all' ||
    tagFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const clearFilters = () => {
    setQuery('');
    setProjectFilter('all');
    setTypeFilter('all');
    setTagFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-primary">Development Journal</h2>
          <p className="mt-1 text-sm text-secondary">
            Markdown entries, code snippets, attachments, bug fixes, and architectural decisions.
          </p>
        </div>
        <Button variant="primary" onClick={() => navigate('/journal/new')}>
          <Plus className="h-4 w-4" />
          New Entry
        </Button>
      </div>

      {/* Filters Card */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="relative md:col-span-5">
            <Search className="h-4 w-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, Markdown notes, code snippets, tags…"
              className={`${inputClass} pl-9`}
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
            className={`${inputClass} md:col-span-3`}
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as EntryType | 'all')}
            aria-label="Filter by entry type"
            className={`${inputClass} md:col-span-2`}
          >
            <option value="all">All Types</option>
            {(Object.keys(ENTRY_TYPE_META) as EntryType[]).map((type) => (
              <option key={type} value={type}>
                {ENTRY_TYPE_META[type].label}
              </option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'updated')}
            aria-label="Sort entries"
            className={`${inputClass} md:col-span-2`}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="updated">Recently updated</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            aria-label="Filter by tag"
            className={`${inputClass} w-auto min-w-[140px] py-1.5 text-xs`}
          >
            <option value="all">All Tags</option>
            {allTags.map(({ tag, count }) => (
              <option key={tag} value={tag}>
                #{tag} ({count})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span>From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className={`${inputClass} w-auto py-1.5 text-xs`}
            />
            <span>to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className={`${inputClass} w-auto py-1.5 text-xs`}
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-muted">
              Showing <span className="font-mono text-primary">{filtered.length}</span> of{' '}
              {entries.length}
            </span>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Entry List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={entries.length === 0 ? 'Your journal is empty' : 'No entries match these filters'}
          description={
            entries.length === 0
              ? 'Write your first development log with Markdown formatting, code snippets, and attachments.'
              : 'Try broadening your search query or clearing active filters.'
          }
          action={
            entries.length === 0 ? (
              <Button variant="primary" onClick={() => navigate('/journal/new')}>
                <Plus className="h-4 w-4" />
                Write Entry
              </Button>
            ) : (
              <Button variant="secondary" onClick={clearFilters}>
                Clear Filters
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => {
            const project = projectMap.get(entry.projectId);
            const meta = ENTRY_TYPE_META[entry.entryType];
            const attCount = attachmentCounts.get(entry.id) ?? 0;

            return (
              <Card key={entry.id} className="p-4 sm:p-5 hover:border-strong transition-colors">
                <div className="flex gap-3.5">
                  <div className={`w-1 rounded-full shrink-0 ${meta.stripeClass}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <Badge className={meta.colorClass}>{meta.label}</Badge>
                      {project && (
                        <Link
                          to={`/projects/${project.id}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-secondary hover:text-primary"
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: project.color }}
                          />
                          {project.name}
                        </Link>
                      )}
                      <span className="text-[11px] text-muted">{entry.category}</span>
                      <span className="ml-auto text-[11px] font-mono text-muted">
                        {formatDateTime(entry.date)}
                      </span>
                    </div>

                    <Link to={`/journal/${entry.id}`} className="group block">
                      <h3 className="text-base font-semibold text-primary group-hover:text-indigo-400 transition-colors">
                        {entry.title}
                      </h3>
                      <p className="mt-1 text-xs text-secondary line-clamp-2 leading-relaxed">
                        {stripMarkdownForExcerpt(entry.content, 240)}
                      </p>
                    </Link>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-subtle">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setTagFilter(tag)}
                            className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-surface-elevated border border-subtle text-secondary hover:text-indigo-400 cursor-pointer"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-muted">
                        {entry.codeSnippets.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Code2 className="h-3.5 w-3.5" />
                            {entry.codeSnippets.length}
                          </span>
                        )}
                        {attCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Paperclip className="h-3.5 w-3.5" />
                            {attCount}
                          </span>
                        )}
                        {entry.linkedTaskIds.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Link2 className="h-3.5 w-3.5" />
                            {entry.linkedTaskIds.length}
                          </span>
                        )}
                        <Link
                          to={`/journal/${entry.id}/edit`}
                          className="p-1 rounded hover:bg-surface-hover hover:text-primary"
                          aria-label={`Edit ${entry.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleting(entry)}
                          className="p-1 rounded hover:bg-surface-hover hover:text-rose-400 cursor-pointer"
                          aria-label={`Delete ${entry.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteJournalEntry(deleting.id);
          notify('Journal entry deleted', 'success', deleting.title);
          setDeleting(null);
        }}
        title="Delete journal entry?"
        message={`Permanently delete "${deleting?.title}" and its attachments?`}
        confirmLabel="Delete Entry"
      />
    </div>
  );
}
