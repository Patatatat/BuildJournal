import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CheckSquare,
  Code2,
  FolderKanban,
  GitBranch,
  History,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Sparkles,
  Scale,
  ArrowRight,
} from 'lucide-react';
import { db } from '../../db/database';
import { searchWorkspace } from '../../services/search';
import { formatShortDate } from '../../utils/dates';

interface QuickAction {
  id: string;
  label: string;
  hint: string;
  route: string;
  icon: React.ReactNode;
}

const QUICK_ACTIONS: QuickAction[] = [
  { id: 'act-new-entry', label: 'New Journal Entry', hint: 'Write', route: '/journal/new', icon: <Plus className="h-4 w-4" /> },
  { id: 'act-dashboard', label: 'Go to Dashboard', hint: 'Nav', route: '/', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'act-projects', label: 'My Projects', hint: 'Nav', route: '/projects', icon: <FolderKanban className="h-4 w-4" /> },
  { id: 'act-journal', label: 'Development Journal', hint: 'Nav', route: '/journal', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'act-timeline', label: 'Project Timeline', hint: 'Nav', route: '/timeline', icon: <History className="h-4 w-4" /> },
  { id: 'act-tasks', label: 'Tasks & Milestones', hint: 'Nav', route: '/tasks', icon: <CheckSquare className="h-4 w-4" /> },
  { id: 'act-kb', label: 'Knowledge Base', hint: 'Nav', route: '/knowledge-base', icon: <Search className="h-4 w-4" /> },
  { id: 'act-ai', label: 'Local AI Assistant', hint: 'Nav', route: '/ai', icon: <Sparkles className="h-4 w-4" /> },
  { id: 'act-settings', label: 'Settings & Backup', hint: 'Nav', route: '/settings', icon: <Settings className="h-4 w-4" /> },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    return searchWorkspace(
      { projects, entries, tasks },
      {
        query,
        scope: 'all',
        projectId: 'all',
        entryType: 'all',
        tags: [],
        dateFrom: '',
        dateTo: '',
      },
    ).slice(0, 10);
  }, [query, projects, entries, tasks]);

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_ACTIONS;
    return QUICK_ACTIONS.filter((a) => a.label.toLowerCase().includes(q));
  }, [query]);

  const flatItems = useMemo(() => {
    const items: Array<{ id: string; route: string }> = [];
    for (const r of searchResults) items.push({ id: r.id, route: r.route });
    for (const a of filteredActions) items.push({ id: a.id, route: a.route });
    return items;
  }, [searchResults, filteredActions]);

  useEffect(() => {
    if (activeIndex >= flatItems.length) setActiveIndex(0);
  }, [flatItems.length, activeIndex]);

  if (!open) return null;

  const go = (route: string) => {
    onClose();
    navigate(route);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (flatItems.length ? (prev + 1) % flatItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        flatItems.length ? (prev - 1 + flatItems.length) % flatItems.length : 0,
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatItems[activeIndex];
      if (target) go(target.route);
    }
  };

  const kindIcon = (kind: string) => {
    switch (kind) {
      case 'project':
        return <GitBranch className="h-4 w-4 text-indigo-400" />;
      case 'snippet':
        return <Code2 className="h-4 w-4 text-cyan-400" />;
      case 'decision':
        return <Scale className="h-4 w-4 text-violet-400" />;
      case 'task':
        return <CheckSquare className="h-4 w-4 text-emerald-400" />;
      default:
        return <BookOpen className="h-4 w-4 text-slate-400" />;
    }
  };

  let cursor = -1;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[10vh] px-4 bg-black/60 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Global Search"
    >
      <div className="animate-fade-in w-full max-w-2xl rounded-2xl bg-surface border border-strong shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-subtle">
          <Search className="h-4 w-4 text-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search projects, entries, code snippets, tags, ADRs, tasks..."
            className="flex-1 bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded border border-subtle bg-surface-elevated px-1.5 py-0.5 text-[10px] font-mono text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {searchResults.length > 0 && (
            <div className="mb-2">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                Matches ({searchResults.length})
              </div>
              {searchResults.map((item) => {
                cursor += 1;
                const isSelected = cursor === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(cursor)}
                    onClick={() => go(item.route)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-indigo-600/15 text-primary' : 'hover:bg-surface-hover'
                    }`}
                  >
                    <div className="shrink-0">{kindIcon(item.kind)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-primary truncate">{item.title}</span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded bg-surface-elevated border border-subtle text-secondary shrink-0"
                        >
                          {item.projectName}
                        </span>
                      </div>
                      <p className="text-xs text-muted truncate mt-0.5">{item.excerpt}</p>
                    </div>
                    <span className="text-[11px] text-muted shrink-0 hidden sm:inline">
                      {formatShortDate(item.date)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {query.trim() && searchResults.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-muted">
              No direct workspace matches for "{query}".
              <button
                type="button"
                onClick={() => go(`/knowledge-base?q=${encodeURIComponent(query)}`)}
                className="ml-1 text-indigo-400 hover:underline cursor-pointer"
              >
                Open full search
              </button>
            </div>
          )}

          {filteredActions.length > 0 && (
            <div>
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                Quick Actions
              </div>
              {filteredActions.map((action) => {
                cursor += 1;
                const isSelected = cursor === activeIndex;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(cursor)}
                    onClick={() => go(action.route)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-indigo-600/15 text-primary' : 'text-secondary hover:bg-surface-hover'
                    }`}
                  >
                    <span className="text-muted shrink-0">{action.icon}</span>
                    <span className="flex-1 text-sm font-medium text-primary">{action.label}</span>
                    <span className="text-[11px] text-muted flex items-center gap-1">
                      {action.hint}
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-subtle bg-surface-elevated/60 px-4 py-2 text-[11px] text-muted">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
          </div>
          <span>100% local index · zero external queries</span>
        </div>
      </div>
    </div>
  );
}
