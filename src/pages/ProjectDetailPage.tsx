import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Flag,
  Pencil,
  Plus,
  Scale,
  Code2,
  Target,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { db } from '../db/database';
import {
  calculateProjectProgress,
  deleteProject,
  toggleTaskComplete,
} from '../db/repository';
import {
  ENTRY_TYPE_META,
  PROJECT_STATUS_META,
  TASK_PRIORITY_META,
} from '../types/models';
import { downloadProjectJson, downloadProjectMarkdown } from '../services/exportImport';
import { formatDateTime } from '../utils/dates';
import { sanitizeExternalUrl, stripMarkdownForExcerpt } from '../utils/sanitize';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ProgressBar,
} from '../components/ui/primitives';
import { CodeBlock } from '../components/ui/MarkdownRenderer';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { ProjectTimeline } from '../components/timeline/ProjectTimeline';
import { useToast } from '../context/ToastContext';

type Tab = 'entries' | 'timeline' | 'milestones' | 'knowledge';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [tab, setTab] = useState<Tab>('entries');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const project = useLiveQuery(() => (id ? db.projects.get(id) : undefined), [id]);
  const entries = useLiveQuery(
    () => (id ? db.entries.where('projectId').equals(id).toArray() : []),
    [id],
    [],
  );
  const tasks = useLiveQuery(
    () => (id ? db.tasks.where('projectId').equals(id).toArray() : []),
    [id],
    [],
  );
  const milestones = useLiveQuery(
    () => (id ? db.milestones.where('projectId').equals(id).toArray() : []),
    [id],
    [],
  );

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [entries],
  );

  const decisions = useMemo(
    () => sortedEntries.filter((e) => e.entryType === 'technical_decision'),
    [sortedEntries],
  );

  const snippets = useMemo(
    () =>
      sortedEntries.flatMap((entry) =>
        entry.codeSnippets.map((snip) => ({ entry, snip })),
      ),
    [sortedEntries],
  );

  if (project === undefined) {
    return (
      <div className="py-12 text-center text-sm text-muted">Loading project…</div>
    );
  }

  if (!project) {
    return (
      <EmptyState
        icon={<Flag className="h-5 w-5" />}
        title="Project not found"
        description="This project may have been deleted or the URL is invalid."
        action={
          <Button variant="primary" onClick={() => navigate('/projects')}>
            Back to Projects
          </Button>
        }
      />
    );
  }

  const progress = calculateProjectProgress(project, tasks, milestones);
  const statusMeta = PROJECT_STATUS_META[project.status];
  const safeRepo = sanitizeExternalUrl(project.repoUrl);

  const handleDelete = async () => {
    await deleteProject(project.id);
    notify('Project deleted', 'success', project.name);
    navigate('/projects');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/projects" className="inline-flex items-center gap-1 hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" />
          My Projects
        </Link>
        <span>/</span>
        <span className="text-primary font-medium truncate">{project.name}</span>
      </div>

      {/* Header Card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="h-3.5 w-3.5 rounded-full shrink-0"
                style={{ backgroundColor: project.color }}
              />
              <h2 className="text-2xl font-bold tracking-tight text-primary">{project.name}</h2>
              <Badge className={statusMeta.colorClass}>{statusMeta.label}</Badge>
              <span className="text-xs text-muted px-2 py-0.5 rounded-md bg-surface-elevated border border-subtle">
                {project.category}
              </span>
            </div>
            <p className="text-sm text-secondary max-w-3xl leading-relaxed">
              {project.description || 'No description added yet.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted">
              {safeRepo && (
                <a
                  href={safeRepo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {safeRepo.replace(/^https?:\/\//, '')}
                </a>
              )}
              <span>{entries.length} journal entries</span>
              <span>
                {tasks.filter((t) => t.status === 'completed').length}/{tasks.length} tasks done
              </span>
              <span>{milestones.length} milestones</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/journal/new?project=${project.id}`)}
            >
              <Plus className="h-3.5 w-3.5" />
              New Entry
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/ai?project=${project.id}`)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Insights
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await downloadProjectMarkdown(project);
                notify('Exported project Markdown', 'success');
              }}
            >
              <Download className="h-3.5 w-3.5" />
              .md
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await downloadProjectJson(project);
                notify('Exported project JSON', 'success');
              }}
            >
              <Download className="h-3.5 w-3.5" />
              .json
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Progress & Goals */}
        <div className="mt-5 pt-4 border-t border-subtle grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-secondary">Overall Progress</span>
              <span className="font-mono text-primary font-semibold">{progress}%</span>
            </div>
            <ProgressBar value={progress} color={project.color} className="h-2" />
            <p className="text-[11px] text-muted">
              {project.progressOverride !== null
                ? 'Manual progress override active'
                : 'Auto-computed from tasks & milestones'}
            </p>
          </div>

          <div className="lg:col-span-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-secondary mb-2">
              <Target className="h-3.5 w-3.5 text-indigo-400" />
              Goals
            </div>
            {project.goals.length === 0 ? (
              <p className="text-xs text-muted italic">No goals defined yet. Click Edit to add goals.</p>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {project.goals.map((goal, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-primary">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: project.color }}
                    />
                    <span>{goal}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-subtle overflow-x-auto">
        {(
          [
            { id: 'entries', label: `Journal Entries (${entries.length})` },
            { id: 'timeline', label: 'Timeline' },
            { id: 'milestones', label: `Milestones & Tasks (${tasks.length})` },
            { id: 'knowledge', label: `Decisions & Snippets (${decisions.length + snippets.length})` },
          ] as Array<{ id: Tab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              tab === t.id
                ? 'border-indigo-500 text-primary'
                : 'border-transparent text-secondary hover:text-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'entries' && (
        <div className="space-y-3">
          {sortedEntries.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No entries for this project"
              description="Document your first update, technical decision, or bug fix."
              action={
                <Button
                  variant="primary"
                  onClick={() => navigate(`/journal/new?project=${project.id}`)}
                >
                  <Plus className="h-4 w-4" />
                  Write Entry
                </Button>
              }
            />
          ) : (
            sortedEntries.map((entry) => {
              const typeMeta = ENTRY_TYPE_META[entry.entryType];
              return (
                <Link key={entry.id} to={`/journal/${entry.id}`} className="block group">
                  <Card className="p-4 flex gap-3.5 hover:border-strong">
                    <div className={`w-1 rounded-full shrink-0 ${typeMeta.stripeClass}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge className={typeMeta.colorClass}>{typeMeta.label}</Badge>
                        {entry.tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] font-mono text-muted bg-surface-elevated border border-subtle px-1.5 py-0.5 rounded"
                          >
                            #{tag}
                          </span>
                        ))}
                        <span className="ml-auto text-[11px] text-muted">
                          {formatDateTime(entry.date)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-primary group-hover:text-indigo-400">
                        {entry.title}
                      </h3>
                      <p className="mt-1 text-xs text-secondary line-clamp-2">
                        {stripMarkdownForExcerpt(entry.content, 200)}
                      </p>
                    </div>
                  </Card>
                </Link>
              );
            })
          )}
        </div>
      )}

      {tab === 'timeline' && (
        <ProjectTimeline
          projects={[project]}
          entries={entries}
          milestones={milestones}
          tasks={tasks}
        />
      )}

      {tab === 'milestones' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-primary">Milestones</h3>
              <Link
                to={`/tasks?view=milestones&project=${project.id}`}
                className="text-xs text-indigo-400 hover:underline"
              >
                Manage milestones
              </Link>
            </div>
            {milestones.length === 0 ? (
              <p className="text-xs text-muted py-4">No milestones yet.</p>
            ) : (
              milestones.map((ms) => {
                const msTasks = tasks.filter((t) => t.milestoneId === ms.id);
                const done = msTasks.filter((t) => t.status === 'completed').length;
                const pct =
                  ms.status === 'completed'
                    ? 100
                    : msTasks.length
                      ? Math.round((done / msTasks.length) * 100)
                      : 0;
                return (
                  <div
                    key={ms.id}
                    className="rounded-lg border border-subtle bg-surface-elevated/60 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-primary">{ms.title}</span>
                      <Badge
                        className={
                          ms.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                        }
                      >
                        {ms.status}
                      </Badge>
                    </div>
                    {ms.description && <p className="text-xs text-secondary">{ms.description}</p>}
                    <ProgressBar value={pct} color={ms.status === 'completed' ? '#10b981' : project.color} />
                    <p className="text-[11px] text-muted">
                      {done}/{msTasks.length} tasks done
                      {ms.targetDate ? ` · target ${ms.targetDate}` : ''}
                    </p>
                  </div>
                );
              })
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-primary">Tasks</h3>
              <Link
                to={`/tasks?project=${project.id}`}
                className="text-xs text-indigo-400 hover:underline"
              >
                Manage tasks
              </Link>
            </div>
            {tasks.length === 0 ? (
              <p className="text-xs text-muted py-4">No tasks yet.</p>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start gap-2.5 rounded-lg border border-subtle bg-surface-elevated/60 p-2.5"
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleTaskComplete(task.id);
                      }}
                      className="mt-0.5 text-muted hover:text-emerald-400 cursor-pointer shrink-0"
                      aria-label={`Toggle "${task.title}"`}
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-xs font-medium ${
                          task.status === 'completed'
                            ? 'line-through text-muted'
                            : 'text-primary'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Badge className={TASK_PRIORITY_META[task.priority].colorClass}>
                          {TASK_PRIORITY_META[task.priority].label}
                        </Badge>
                        {task.deadline && (
                          <span className="text-[10px] font-mono text-muted">{task.deadline}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'knowledge' && (
        <div className="space-y-5">
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Scale className="h-4 w-4 text-violet-400" />
              Technical Decisions ({decisions.length})
            </h3>
            {decisions.length === 0 ? (
              <p className="text-xs text-muted">No Technical Decision entries logged yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {decisions.map((entry) => (
                  <Link key={entry.id} to={`/journal/${entry.id}`}>
                    <Card className="p-4 hover:border-strong h-full">
                      <h4 className="text-sm font-semibold text-primary">{entry.title}</h4>
                      <p className="mt-1 text-xs text-secondary line-clamp-2">
                        {stripMarkdownForExcerpt(entry.content, 160)}
                      </p>
                      <p className="mt-2 text-[11px] text-muted">{formatDateTime(entry.date)}</p>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Code2 className="h-4 w-4 text-cyan-400" />
              Code Snippets ({snippets.length})
            </h3>
            {snippets.length === 0 ? (
              <p className="text-xs text-muted">No dedicated code snippets attached yet.</p>
            ) : (
              <div className="space-y-3">
                {snippets.map(({ entry, snip }) => (
                  <Card key={snip.id} className="p-4">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <Link
                        to={`/journal/${entry.id}`}
                        className="text-indigo-400 hover:underline font-medium"
                      >
                        From: {entry.title}
                      </Link>
                      <span className="text-muted">{formatDateTime(entry.date)}</span>
                    </div>
                    <CodeBlock title={snip.title} language={snip.language} code={snip.code} />
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ProjectFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete project?"
        message={`Delete "${project.name}" and all associated entries, tasks, milestones, attachments, and insights?`}
        confirmLabel="Delete Project"
      />
    </div>
  );
}
