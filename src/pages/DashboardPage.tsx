import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  Flag,
  FolderKanban,
  Plus,
  Sparkles,
  CheckSquare,
  Clock,
} from 'lucide-react';
import { db } from '../db/database';
import { calculateProjectProgress, toggleTaskComplete } from '../db/repository';
import {
  ENTRY_TYPE_META,
  PROJECT_STATUS_META,
  TASK_PRIORITY_META,
} from '../types/models';
import {
  formatRelativeTime,
  formatShortDate,
  isDueToday,
  isOverdue,
} from '../utils/dates';
import { sanitizeExternalUrl, stripMarkdownForExcerpt } from '../utils/sanitize';
import { Badge, Button, Card, EmptyState, ProgressBar } from '../components/ui/primitives';
import { ActivityHeatmap } from '../components/dashboard/ActivityHeatmap';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { useToast } from '../context/ToastContext';

export function DashboardPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [newProjectOpen, setNewProjectOpen] = useState(false);

  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.orderBy('date').reverse().toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], []);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const stats = useMemo(() => {
    const activeProjects = projects.filter((p) => p.status === 'in_progress').length;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const entriesThisWeek = entries.filter((e) => new Date(e.date).getTime() >= weekAgo).length;
    const openTasks = tasks.filter((t) => t.status !== 'completed').length;
    const completedTasks = tasks.filter((t) => t.status === 'completed').length;
    const completedMilestones = milestones.filter((m) => m.status === 'completed').length;
    return {
      activeProjects,
      totalProjects: projects.length,
      totalEntries: entries.length,
      entriesThisWeek,
      openTasks,
      completedTasks,
      completedMilestones,
      totalMilestones: milestones.length,
    };
  }, [projects, entries, tasks, milestones]);

  const featuredProjects = useMemo(() => {
    return [...projects]
      .filter((p) => p.status !== 'archived')
      .sort((a, b) => {
        if (a.status === 'in_progress' && b.status !== 'in_progress') return -1;
        if (b.status === 'in_progress' && a.status !== 'in_progress') return 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .slice(0, 4);
  }, [projects]);

  const pendingTasks = useMemo(() => {
    const priorityRank = { urgent: 0, high: 1, medium: 2, low: 3 };
    return tasks
      .filter((t) => t.status !== 'completed')
      .sort((a, b) => {
        if (priorityRank[a.priority] !== priorityRank[b.priority]) {
          return priorityRank[a.priority] - priorityRank[b.priority];
        }
        return (a.deadline || '9999').localeCompare(b.deadline || '9999');
      })
      .slice(0, 6);
  }, [tasks]);

  const recentMilestones = useMemo(() => {
    return [...milestones]
      .sort((a, b) => {
        if (a.status === 'active' && b.status !== 'active') return -1;
        if (b.status === 'active' && a.status !== 'active') return 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .slice(0, 4);
  }, [milestones]);

  const handleToggleTask = async (taskId: string) => {
    try {
      const updated = await toggleTaskComplete(taskId);
      notify(
        updated.status === 'completed' ? 'Task completed' : 'Task reopened',
        'success',
        updated.title,
      );
    } catch {
      notify('Could not update task', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-indigo-400">Workspace Overview</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-primary">
            Build, document, keep what you learn.
          </h2>
          <p className="mt-1 text-sm text-secondary">
            Track project evolution, decisions, fixes, and milestones — stored privately in your browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setNewProjectOpen(true)}>
            <FolderKanban className="h-4 w-4" />
            New Project
          </Button>
          <Button variant="primary" onClick={() => navigate('/journal/new')}>
            <Plus className="h-4 w-4" />
            Write Entry
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-secondary">Active Projects</span>
            <FolderKanban className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary">{stats.activeProjects}</span>
            <span className="text-xs text-muted">of {stats.totalProjects} total</span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-secondary">Journal Entries</span>
            <BookOpen className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary">{stats.totalEntries}</span>
            <span className="text-xs text-emerald-400">+{stats.entriesThisWeek} this week</span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-secondary">Pending Tasks</span>
            <CheckSquare className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary">{stats.openTasks}</span>
            <span className="text-xs text-muted">{stats.completedTasks} done</span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-secondary">Milestones Hit</span>
            <Flag className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary">{stats.completedMilestones}</span>
            <span className="text-xs text-muted">of {stats.totalMilestones} total</span>
          </div>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Left 2 Columns */}
        <div className="xl:col-span-2 space-y-5">
          {/* Activity Heatmap */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-primary">Development Activity</h3>
                <p className="text-xs text-muted">Journal entries &amp; completed tasks over time</p>
              </div>
              <Link
                to="/timeline"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Timeline <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <ActivityHeatmap entries={entries} tasks={tasks} />
          </Card>

          {/* Active Projects */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-primary">Active Projects</h3>
              <Link
                to="/projects"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                View all ({projects.length}) <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {featuredProjects.length === 0 ? (
              <EmptyState
                icon={<FolderKanban className="h-5 w-5" />}
                title="No projects yet"
                description="Create your first project to organize journal entries, milestones, and technical decisions."
                action={
                  <Button variant="primary" onClick={() => setNewProjectOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Create Project
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {featuredProjects.map((project) => {
                  const progress = calculateProjectProgress(project, tasks, milestones);
                  const entryCount = entries.filter((e) => e.projectId === project.id).length;
                  const statusMeta = PROJECT_STATUS_META[project.status];
                  const safeRepo = sanitizeExternalUrl(project.repoUrl);

                  return (
                    <Card
                      key={project.id}
                      className="p-4 hover:border-strong flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/projects/${project.id}`}
                            className="flex items-center gap-2 group"
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: project.color }}
                            />
                            <h4 className="text-sm font-semibold text-primary group-hover:text-indigo-400 transition-colors truncate">
                              {project.name}
                            </h4>
                          </Link>
                          <p className="text-[11px] text-muted mt-0.5">{project.category}</p>
                        </div>
                        <Badge className={statusMeta.colorClass}>{statusMeta.label}</Badge>
                      </div>

                      <p className="text-xs text-secondary line-clamp-2 min-h-[2rem]">
                        {project.description || 'No description added yet.'}
                      </p>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-muted">Progress</span>
                          <span className="font-mono text-primary">{progress}%</span>
                        </div>
                        <ProgressBar value={progress} color={project.color} />
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-subtle text-[11px] text-muted">
                        <span>
                          {entryCount} entr{entryCount === 1 ? 'y' : 'ies'} · updated{' '}
                          {formatRelativeTime(project.updatedAt)}
                        </span>
                        <div className="flex items-center gap-2">
                          {safeRepo && (
                            <a
                              href={safeRepo}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open repository"
                              className="text-muted hover:text-primary"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <Link
                            to={`/journal/new?project=${project.id}`}
                            className="text-indigo-400 hover:text-indigo-300 font-medium"
                          >
                            + Log
                          </Link>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Journal Entries */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-primary">Recent Journal Entries</h3>
              <Link
                to="/journal"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Open journal <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {entries.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="Start documenting your work"
                description="Capture bugs, fixes, architectural choices, and breakthroughs while they're fresh."
                action={
                  <Button variant="primary" onClick={() => navigate('/journal/new')}>
                    <Plus className="h-4 w-4" />
                    Write First Entry
                  </Button>
                }
              />
            ) : (
              <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
                {entries.slice(0, 5).map((entry) => {
                  const project = projectMap.get(entry.projectId);
                  const typeMeta = ENTRY_TYPE_META[entry.entryType];
                  return (
                    <Link
                      key={entry.id}
                      to={`/journal/${entry.id}`}
                      className="flex gap-3.5 p-4 hover:bg-surface-hover/50 transition-colors group"
                    >
                      <div
                        className={`w-1 rounded-full shrink-0 ${typeMeta.stripeClass}`}
                        aria-hidden="true"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <Badge className={typeMeta.colorClass}>{typeMeta.shortLabel}</Badge>
                          {project && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-secondary">
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: project.color }}
                              />
                              {project.name}
                            </span>
                          )}
                          <span className="text-[11px] text-muted ml-auto">
                            {formatRelativeTime(entry.date)}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-primary group-hover:text-indigo-400 transition-colors truncate">
                          {entry.title}
                        </h4>
                        <p className="text-xs text-secondary line-clamp-1 mt-0.5">
                          {stripMarkdownForExcerpt(entry.content, 140)}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </Card>
            )}
          </section>
        </div>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Pending Tasks */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-primary">Pending Tasks</h3>
              <Link
                to="/tasks"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                All tasks
              </Link>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                All caught up! No pending tasks.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingTasks.map((task) => {
                  const project = projectMap.get(task.projectId);
                  const overdue = task.deadline && isOverdue(task.deadline);
                  const today = task.deadline && isDueToday(task.deadline);
                  return (
                    <div
                      key={task.id}
                      className="flex items-start gap-2.5 rounded-lg border border-subtle bg-surface-elevated/60 p-2.5 hover:border-strong transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task.id)}
                        aria-label={`Mark "${task.title}" complete`}
                        className="mt-0.5 text-muted hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
                      >
                        <Circle className="h-4 w-4" />
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-primary leading-snug">
                          {task.title}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Badge className={TASK_PRIORITY_META[task.priority].colorClass}>
                            {TASK_PRIORITY_META[task.priority].label}
                          </Badge>
                          {project && (
                            <span className="text-[10px] text-muted truncate">{project.name}</span>
                          )}
                          {task.deadline && (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-mono ${
                                overdue
                                  ? 'text-rose-400'
                                  : today
                                    ? 'text-amber-400'
                                    : 'text-muted'
                              }`}
                            >
                              <Clock className="h-2.5 w-2.5" />
                              {task.deadline}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Recent Milestones */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-primary">Milestones</h3>
              <Link
                to="/tasks?view=milestones"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Manage
              </Link>
            </div>

            {recentMilestones.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No milestones created yet.</p>
            ) : (
              <div className="space-y-3">
                {recentMilestones.map((ms) => {
                  const project = projectMap.get(ms.projectId);
                  const msTasks = tasks.filter((t) => t.milestoneId === ms.id);
                  const doneCount = msTasks.filter((t) => t.status === 'completed').length;
                  const pct =
                    ms.status === 'completed'
                      ? 100
                      : msTasks.length > 0
                        ? Math.round((doneCount / msTasks.length) * 100)
                        : 0;

                  return (
                    <div key={ms.id} className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {ms.status === 'completed' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Flag className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                          )}
                          <span className="text-xs font-medium text-primary truncate">
                            {ms.title}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-muted shrink-0">
                          {msTasks.length > 0 ? `${doneCount}/${msTasks.length}` : `${pct}%`}
                        </span>
                      </div>
                      <ProgressBar
                        value={pct}
                        color={ms.status === 'completed' ? '#10b981' : project?.color}
                      />
                      <div className="flex items-center justify-between text-[10px] text-muted">
                        <span>{project?.name ?? 'Project'}</span>
                        <span>
                          {ms.status === 'completed' && ms.completedAt
                            ? `Hit ${formatShortDate(ms.completedAt)}`
                            : ms.targetDate
                              ? `Target ${ms.targetDate}`
                              : ms.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Local AI Callout */}
          <Card className="p-4 bg-gradient-to-br from-indigo-500/10 via-surface to-cyan-500/5 border-indigo-500/25">
            <div className="flex items-center gap-2 text-indigo-300 light:text-indigo-700">
              <Sparkles className="h-4 w-4" />
              <h3 className="text-sm font-semibold">Optional Local AI</h3>
            </div>
            <p className="mt-1.5 text-xs text-secondary leading-relaxed">
              Summarize entries, spot recurring bugs, organize rough notes, or explain ADRs using
              Ollama, LM Studio, or Browser Built-in AI — completely free and offline.
            </p>
            <Link
              to="/ai"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              Open AI Assistant <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>
        </div>
      </div>

      <ProjectFormModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onSaved={(project) => navigate(`/projects/${project.id}`)}
      />
    </div>
  );
}
