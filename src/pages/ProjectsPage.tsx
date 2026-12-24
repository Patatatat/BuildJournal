import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  ExternalLink,
  FolderKanban,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { db } from '../db/database';
import { calculateProjectProgress, deleteProject } from '../db/repository';
import { PROJECT_STATUS_META, type Project, type ProjectStatus } from '../types/models';
import { formatRelativeTime } from '../utils/dates';
import { sanitizeExternalUrl } from '../utils/sanitize';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ProgressBar,
  inputClass,
} from '../components/ui/primitives';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { useToast } from '../context/ToastContext';

export function ProjectsPage() {
  const { notify } = useToast();
  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], []);

  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);

  const categories = useMemo(() => {
    return Array.from(new Set(projects.map((p) => p.category))).sort();
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...projects]
      .filter((p) => statusFilter === 'all' || p.status === statusFilter)
      .filter((p) => categoryFilter === 'all' || p.category === categoryFilter)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [projects, statusFilter, categoryFilter, search]);

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteProject(deleting.id);
    notify('Project deleted', 'success', deleting.name);
    setDeleting(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-primary">My Projects</h2>
          <p className="mt-1 text-sm text-secondary">
            Manage active builds, repositories, goals, and lifecycle statuses.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-1.5">
        {(['all', ...(Object.keys(PROJECT_STATUS_META) as ProjectStatus[])] as const).map((st) => {
          const count =
            st === 'all' ? projects.length : projects.filter((p) => p.status === st).length;
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600/20 text-indigo-300 light:text-indigo-700 border-indigo-500/40'
                  : 'bg-surface border-subtle text-secondary hover:text-primary hover:bg-surface-hover'
              }`}
            >
              {st === 'all' ? 'All' : PROJECT_STATUS_META[st].label}{' '}
              <span className="font-mono text-[10px] opacity-75 ml-0.5">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Search & Controls */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter projects by name, description, or category…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className={`${inputClass} sm:w-44`}
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <div className="inline-flex rounded-lg border border-subtle bg-surface p-0.5 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            className={`rounded-md p-1.5 cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-surface-hover text-primary'
                : 'text-muted hover:text-primary'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="List view"
            className={`rounded-md p-1.5 cursor-pointer ${
              viewMode === 'list'
                ? 'bg-surface-hover text-primary'
                : 'text-muted hover:text-primary'
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create your first project to track its progress, journal entries, and milestones.'
              : 'Try adjusting your status, category, or search filter.'
          }
          action={
            projects.length === 0 ? (
              <Button
                variant="primary"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create Project
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((project) => {
            const progress = calculateProjectProgress(project, tasks, milestones);
            const entryCount = entries.filter((e) => e.projectId === project.id).length;
            const openTasks = tasks.filter(
              (t) => t.projectId === project.id && t.status !== 'completed',
            ).length;
            const safeRepo = sanitizeExternalUrl(project.repoUrl);
            const statusMeta = PROJECT_STATUS_META[project.status];

            return (
              <Card key={project.id} className="p-5 flex flex-col gap-3.5 hover:border-strong">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/projects/${project.id}`}
                      className="flex items-center gap-2 group"
                    >
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: project.color }}
                      />
                      <h3 className="text-base font-semibold text-primary group-hover:text-indigo-400 transition-colors truncate">
                        {project.name}
                      </h3>
                    </Link>
                    <p className="text-xs text-muted mt-0.5">{project.category}</p>
                  </div>
                  <Badge className={statusMeta.colorClass}>{statusMeta.label}</Badge>
                </div>

                <p className="text-xs text-secondary line-clamp-3 flex-1 min-h-[2.75rem]">
                  {project.description || 'No description provided.'}
                </p>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-muted">
                      {entryCount} entries · {openTasks} open task{openTasks === 1 ? '' : 's'}
                    </span>
                    <span className="font-mono text-primary">{progress}%</span>
                  </div>
                  <ProgressBar value={progress} color={project.color} />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-subtle">
                  <span className="text-[11px] text-muted">
                    Updated {formatRelativeTime(project.updatedAt)}
                  </span>
                  <div className="flex items-center gap-1">
                    {safeRepo && (
                      <a
                        href={safeRepo}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Open GitHub repository"
                        className="p-1.5 rounded-md text-muted hover:text-primary hover:bg-surface-hover"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(project);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${project.name}`}
                      className="p-1.5 rounded-md text-muted hover:text-primary hover:bg-surface-hover cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(project)}
                      aria-label={`Delete ${project.name}`}
                      className="p-1.5 rounded-md text-muted hover:text-rose-400 hover:bg-surface-hover cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
          {filtered.map((project) => {
            const progress = calculateProjectProgress(project, tasks, milestones);
            const entryCount = entries.filter((e) => e.projectId === project.id).length;
            const statusMeta = PROJECT_STATUS_META[project.status];
            return (
              <div
                key={project.id}
                className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 hover:bg-surface-hover/40 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: project.color }}
                    />
                    <Link
                      to={`/projects/${project.id}`}
                      className="text-sm font-semibold text-primary hover:text-indigo-400 truncate"
                    >
                      {project.name}
                    </Link>
                    <Badge className={statusMeta.colorClass}>{statusMeta.label}</Badge>
                    <span className="text-[11px] text-muted">{project.category}</span>
                  </div>
                  <p className="mt-1 text-xs text-secondary line-clamp-1">
                    {project.description || 'No description'}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="w-28 hidden md:block">
                    <div className="flex justify-between text-[10px] text-muted mb-1">
                      <span>{entryCount} logs</span>
                      <span className="font-mono text-primary">{progress}%</span>
                    </div>
                    <ProgressBar value={progress} color={project.color} />
                  </div>
                  <Link
                    to={`/journal/new?project=${project.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Log
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(project);
                      setModalOpen(true);
                    }}
                    className="p-1.5 rounded-md text-muted hover:text-primary hover:bg-surface-hover cursor-pointer"
                    aria-label={`Edit ${project.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(project)}
                    className="p-1.5 rounded-md text-muted hover:text-rose-400 hover:bg-surface-hover cursor-pointer"
                    aria-label={`Delete ${project.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      <ProjectFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        project={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete project?"
        message={`This permanently removes "${deleting?.name}" along with all its journal entries, attachments, tasks, milestones, and saved AI insights from IndexedDB.`}
        confirmLabel="Delete Project"
      />
    </div>
  );
}
