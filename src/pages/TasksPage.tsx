import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Flag,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { db } from '../db/database';
import {
  createMilestone,
  createTask,
  deleteMilestone,
  deleteTask,
  toggleTaskComplete,
  updateMilestone,
  updateTask,
} from '../db/repository';
import {
  TASK_PRIORITY_META,
  type Milestone,
  type MilestoneStatus,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../types/models';
import { isDueToday, isOverdue } from '../utils/dates';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  ProgressBar,
  inputClass,
  labelClass,
} from '../components/ui/primitives';
import { useToast } from '../context/ToastContext';

export function TasksPage() {
  const [params] = useSearchParams();
  const { notify } = useToast();

  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.toArray(), [], []);

  const [view, setView] = useState<'tasks' | 'milestones'>(
    params.get('view') === 'milestones' ? 'milestones' : 'tasks',
  );
  const [projectFilter, setProjectFilter] = useState(params.get('project') || 'all');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all' | 'open'>('open');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');

  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);

  const [milestoneModalOpen, setMilestoneModalOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
  const [deletingMilestone, setDeletingMilestone] = useState<Milestone | null>(null);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const milestoneMap = useMemo(() => new Map(milestones.map((m) => [m.id, m])), [milestones]);
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const filteredTasks = useMemo(() => {
    const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
    return [...tasks]
      .filter((t) => projectFilter === 'all' || t.projectId === projectFilter)
      .filter((t) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'open') return t.status !== 'completed';
        return t.status === statusFilter;
      })
      .filter((t) => priorityFilter === 'all' || t.priority === priorityFilter)
      .sort((a, b) => {
        if (a.status === 'completed' && b.status !== 'completed') return 1;
        if (b.status === 'completed' && a.status !== 'completed') return -1;
        if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
        return (a.deadline || '9999').localeCompare(b.deadline || '9999');
      });
  }, [tasks, projectFilter, statusFilter, priorityFilter]);

  const filteredMilestones = useMemo(() => {
    return [...milestones]
      .filter((m) => projectFilter === 'all' || m.projectId === projectFilter)
      .sort((a, b) => {
        const order = { active: 0, upcoming: 1, completed: 2 };
        if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return (a.targetDate || '9999').localeCompare(b.targetDate || '9999');
      });
  }, [milestones, projectFilter]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProjectId = projectFilter !== 'all' ? projectFilter : projects[0]?.id;
    if (!quickTitle.trim() || !targetProjectId) {
      notify('Create a project first before adding tasks', 'error');
      return;
    }
    try {
      await createTask({
        projectId: targetProjectId,
        milestoneId: null,
        title: quickTitle.trim(),
        description: '',
        priority: quickPriority,
        status: 'todo',
        deadline: '',
        linkedEntryIds: [],
      });
      setQuickTitle('');
      notify('Task added', 'success');
    } catch (err) {
      notify('Could not add task', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-primary">Tasks &amp; Milestones</h2>
          <p className="mt-1 text-sm text-secondary">
            Lightweight tracking linked directly to your projects, milestones, and journal entries.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setEditingMilestone(null);
              setMilestoneModalOpen(true);
            }}
          >
            <Flag className="h-4 w-4" />
            New Milestone
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {/* View Toggle & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-subtle bg-surface p-0.5 self-start">
          <button
            type="button"
            onClick={() => setView('tasks')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              view === 'tasks'
                ? 'bg-indigo-600/20 text-indigo-300 light:text-indigo-700'
                : 'text-secondary hover:text-primary'
            }`}
          >
            Tasks ({tasks.filter((t) => t.status !== 'completed').length} open)
          </button>
          <button
            type="button"
            onClick={() => setView('milestones')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              view === 'milestones'
                ? 'bg-indigo-600/20 text-indigo-300 light:text-indigo-700'
                : 'text-secondary hover:text-primary'
            }`}
          >
            Milestones ({milestones.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
            className={`${inputClass} w-auto py-1.5 text-xs`}
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {view === 'tasks' && (
            <>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all' | 'open')}
                aria-label="Filter by status"
                className={`${inputClass} w-auto py-1.5 text-xs`}
              >
                <option value="open">Open tasks</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="all">All statuses</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
                aria-label="Filter by priority"
                className={`${inputClass} w-auto py-1.5 text-xs`}
              >
                <option value="all">All Priorities</option>
                {(Object.keys(TASK_PRIORITY_META) as TaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {view === 'tasks' ? (
        <div className="space-y-4">
          {/* Quick-add bar */}
          {projects.length > 0 && (
            <form onSubmit={handleQuickAdd} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={`Quick add task to ${
                  projectFilter !== 'all'
                    ? projectMap.get(projectFilter)?.name ?? 'project'
                    : projects[0]?.name ?? 'project'
                }…`}
                className={`${inputClass} flex-1`}
              />
              <select
                value={quickPriority}
                onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
                aria-label="Quick task priority"
                className={`${inputClass} sm:w-32`}
              >
                {(Object.keys(TASK_PRIORITY_META) as TaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="primary" disabled={!quickTitle.trim()}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </form>
          )}

          {filteredTasks.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="h-5 w-5" />}
              title="No tasks found"
              description={
                tasks.length === 0
                  ? 'Add lightweight tasks with priorities, deadlines, and links to your journal entries.'
                  : 'Try switching status or priority filters.'
              }
            />
          ) : (
            <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
              {filteredTasks.map((task) => {
                const project = projectMap.get(task.projectId);
                const milestone = task.milestoneId ? milestoneMap.get(task.milestoneId) : null;
                const overdue =
                  task.status !== 'completed' && task.deadline && isOverdue(task.deadline);
                const dueToday =
                  task.status !== 'completed' && task.deadline && isDueToday(task.deadline);

                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 p-4 hover:bg-surface-hover/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        const updated = await toggleTaskComplete(task.id);
                        notify(
                          updated.status === 'completed' ? 'Task completed' : 'Task reopened',
                          'success',
                        );
                      }}
                      aria-label={`Toggle "${task.title}"`}
                      className="mt-0.5 text-muted hover:text-emerald-400 cursor-pointer shrink-0"
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
                      ) : (
                        <Circle className="h-4.5 w-4.5" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-medium ${
                            task.status === 'completed'
                              ? 'line-through text-muted'
                              : 'text-primary'
                          }`}
                        >
                          {task.title}
                        </span>
                        <Badge className={TASK_PRIORITY_META[task.priority].colorClass}>
                          {TASK_PRIORITY_META[task.priority].label}
                        </Badge>
                        {task.status === 'in_progress' && (
                          <Badge className="bg-indigo-500/15 text-indigo-300 border-indigo-500/30">
                            In Progress
                          </Badge>
                        )}
                      </div>

                      {task.description && (
                        <p className="text-xs text-secondary">{task.description}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                        {project && (
                          <Link
                            to={`/projects/${project.id}`}
                            className="inline-flex items-center gap-1 hover:text-primary"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: project.color }}
                            />
                            {project.name}
                          </Link>
                        )}
                        {milestone && (
                          <span className="inline-flex items-center gap-1">
                            <Flag className="h-3 w-3 text-indigo-400" />
                            {milestone.title}
                          </span>
                        )}
                        {task.deadline && (
                          <span
                            className={`inline-flex items-center gap-1 font-mono ${
                              overdue
                                ? 'text-rose-400'
                                : dueToday
                                  ? 'text-amber-400'
                                  : 'text-muted'
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {overdue ? `Overdue (${task.deadline})` : dueToday ? 'Due today' : task.deadline}
                          </span>
                        )}
                        {task.linkedEntryIds.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Link2 className="h-3 w-3" />
                            {task.linkedEntryIds.map((eid, i) => {
                              const e = entryMap.get(eid);
                              if (!e) return null;
                              return (
                                <Link
                                  key={eid}
                                  to={`/journal/${eid}`}
                                  className="text-indigo-400 hover:underline truncate max-w-[160px]"
                                >
                                  {i > 0 ? ', ' : ''}
                                  {e.title}
                                </Link>
                              );
                            })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTask(task);
                          setTaskModalOpen(true);
                        }}
                        aria-label={`Edit ${task.title}`}
                        className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTask(task)}
                        aria-label={`Delete ${task.title}`}
                        className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </Card>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMilestones.length === 0 ? (
            <EmptyState
              icon={<Flag className="h-5 w-5" />}
              title="No milestones yet"
              description="Group related tasks under milestones to track meaningful releases and goals."
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    setEditingMilestone(null);
                    setMilestoneModalOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Create Milestone
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredMilestones.map((ms) => {
                const project = projectMap.get(ms.projectId);
                const msTasks = tasks.filter((t) => t.milestoneId === ms.id);
                const done = msTasks.filter((t) => t.status === 'completed').length;
                const pct =
                  ms.status === 'completed'
                    ? 100
                    : msTasks.length
                      ? Math.round((done / msTasks.length) * 100)
                      : 0;

                return (
                  <Card key={ms.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Flag className="h-4 w-4 text-indigo-400 shrink-0" />
                          <h3 className="text-base font-semibold text-primary truncate">
                            {ms.title}
                          </h3>
                          <Badge
                            className={
                              ms.status === 'completed'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : ms.status === 'active'
                                  ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                                  : 'bg-slate-500/15 text-slate-300 border-slate-500/30'
                            }
                          >
                            {ms.status}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {project?.name ?? 'Project'}
                          {ms.targetDate ? ` · Target ${ms.targetDate}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMilestone(ms);
                            setMilestoneModalOpen(true);
                          }}
                          className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer"
                          aria-label={`Edit ${ms.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingMilestone(ms)}
                          className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-rose-400 cursor-pointer"
                          aria-label={`Delete ${ms.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {ms.description && <p className="text-xs text-secondary">{ms.description}</p>}

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted">
                          {done}/{msTasks.length} tasks completed
                        </span>
                        <span className="font-mono text-primary">{pct}%</span>
                      </div>
                      <ProgressBar
                        value={pct}
                        color={ms.status === 'completed' ? '#10b981' : project?.color}
                      />
                    </div>

                    {msTasks.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-subtle">
                        {msTasks.map((task) => (
                          <div key={task.id} className="flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => toggleTaskComplete(task.id)}
                              className="text-muted hover:text-emerald-400 cursor-pointer shrink-0"
                            >
                              {task.status === 'completed' ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Circle className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <span
                              className={`truncate flex-1 ${
                                task.status === 'completed'
                                  ? 'line-through text-muted'
                                  : 'text-primary'
                              }`}
                            >
                              {task.title}
                            </span>
                            <span className="text-[10px] font-mono text-muted">
                              {task.priority}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Task Modal */}
      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        task={editingTask}
        defaultProjectId={projectFilter !== 'all' ? projectFilter : projects[0]?.id || ''}
        projects={projects}
        milestones={milestones}
        entries={entries}
      />

      {/* Milestone Modal */}
      <MilestoneFormModal
        open={milestoneModalOpen}
        onClose={() => setMilestoneModalOpen(false)}
        milestone={editingMilestone}
        defaultProjectId={projectFilter !== 'all' ? projectFilter : projects[0]?.id || ''}
        projects={projects}
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={async () => {
          if (!deletingTask) return;
          await deleteTask(deletingTask.id);
          notify('Task deleted', 'success');
          setDeletingTask(null);
        }}
        title="Delete task?"
        message={`Remove "${deletingTask?.title}"? Links from journal entries will be cleaned up automatically.`}
      />

      <ConfirmDialog
        open={Boolean(deletingMilestone)}
        onClose={() => setDeletingMilestone(null)}
        onConfirm={async () => {
          if (!deletingMilestone) return;
          await deleteMilestone(deletingMilestone.id);
          notify('Milestone deleted', 'success');
          setDeletingMilestone(null);
        }}
        title="Delete milestone?"
        message={`Remove "${deletingMilestone?.title}"? Tasks inside it will be kept but unassigned from the milestone.`}
      />
    </div>
  );
}

function TaskFormModal({
  open,
  onClose,
  task,
  defaultProjectId,
  projects,
  milestones,
  entries,
}: {
  open: boolean;
  onClose: () => void;
  task: Task | null;
  defaultProjectId: string;
  projects: Array<{ id: string; name: string }>;
  milestones: Milestone[];
  entries: Array<{ id: string; projectId: string; title: string }>;
}) {
  const { notify } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [milestoneId, setMilestoneId] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [deadline, setDeadline] = useState('');
  const [linkedEntryIds, setLinkedEntryIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setProjectId(task.projectId);
      setMilestoneId(task.milestoneId || '');
      setPriority(task.priority);
      setStatus(task.status);
      setDeadline(task.deadline);
      setLinkedEntryIds(task.linkedEntryIds);
    } else {
      setTitle('');
      setDescription('');
      setProjectId(defaultProjectId);
      setMilestoneId('');
      setPriority('medium');
      setStatus('todo');
      setDeadline('');
      setLinkedEntryIds([]);
    }
  }, [open, task, defaultProjectId]);

  const projectMilestones = milestones.filter((m) => m.projectId === projectId);
  const projectEntries = entries.filter((e) => e.projectId === projectId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectId) return;
    try {
      const payload = {
        title: title.trim(),
        description,
        projectId,
        milestoneId: milestoneId || null,
        priority,
        status,
        deadline,
        linkedEntryIds: linkedEntryIds.filter((eid) => projectEntries.some((pe) => pe.id === eid)),
      };
      if (task) {
        await updateTask(task.id, payload);
        notify('Task updated', 'success');
      } else {
        await createTask(payload);
        notify('Task created', 'success');
      }
      onClose();
    } catch (err) {
      notify('Failed to save task', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={task ? 'Edit Task' : 'New Task'} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="task-title" className={labelClass}>
            Title *
          </label>
          <input
            id="task-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Add integration test for WAL truncation"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="task-desc" className={labelClass}>
            Description
          </label>
          <textarea
            id="task-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="task-proj" className={labelClass}>
              Project *
            </label>
            <select
              id="task-proj"
              required
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setMilestoneId('');
                setLinkedEntryIds([]);
              }}
              className={inputClass}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-ms" className={labelClass}>
              Milestone
            </label>
            <select
              id="task-ms"
              value={milestoneId}
              onChange={(e) => setMilestoneId(e.target.value)}
              className={inputClass}
            >
              <option value="">No milestone</option>
              {projectMilestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="task-prio" className={labelClass}>
              Priority
            </label>
            <select
              id="task-prio"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className={inputClass}
            >
              {(Object.keys(TASK_PRIORITY_META) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_META[p].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-status" className={labelClass}>
              Status
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className={inputClass}
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label htmlFor="task-due" className={labelClass}>
              Deadline
            </label>
            <input
              id="task-due"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {projectEntries.length > 0 && (
          <div>
            <span className={labelClass}>Link Journal Entries</span>
            <div className="max-h-36 overflow-y-auto space-y-1 rounded-lg border border-subtle bg-surface-elevated p-2">
              {projectEntries.map((entry) => {
                const checked = linkedEntryIds.includes(entry.id);
                return (
                  <label
                    key={entry.id}
                    className="flex items-center gap-2 text-xs px-2 py-1 rounded hover:bg-surface-hover cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setLinkedEntryIds((prev) =>
                          checked ? prev.filter((id) => id !== entry.id) : [...prev, entry.id],
                        )
                      }
                      className="accent-indigo-500"
                    />
                    <span className="truncate text-primary">{entry.title}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-subtle">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={projects.length === 0}>
            {task ? 'Save Task' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function MilestoneFormModal({
  open,
  onClose,
  milestone,
  defaultProjectId,
  projects,
}: {
  open: boolean;
  onClose: () => void;
  milestone: Milestone | null;
  defaultProjectId: string;
  projects: Array<{ id: string; name: string }>;
}) {
  const { notify } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [targetDate, setTargetDate] = useState('');
  const [status, setStatus] = useState<MilestoneStatus>('upcoming');

  useEffect(() => {
    if (!open) return;
    if (milestone) {
      setTitle(milestone.title);
      setDescription(milestone.description);
      setProjectId(milestone.projectId);
      setTargetDate(milestone.targetDate);
      setStatus(milestone.status);
    } else {
      setTitle('');
      setDescription('');
      setProjectId(defaultProjectId);
      setTargetDate('');
      setStatus('active');
    }
  }, [open, milestone, defaultProjectId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectId) return;
    try {
      const payload = { title: title.trim(), description, projectId, targetDate, status };
      if (milestone) {
        await updateMilestone(milestone.id, payload);
        notify('Milestone updated', 'success');
      } else {
        await createMilestone(payload);
        notify('Milestone created', 'success');
      }
      onClose();
    } catch (err) {
      notify('Failed to save milestone', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={milestone ? 'Edit Milestone' : 'New Milestone'}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="ms-title" className={labelClass}>
            Milestone Title *
          </label>
          <input
            id="ms-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., v0.2 SSTables & Bloom Filters"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="ms-desc" className={labelClass}>
            Description
          </label>
          <textarea
            id="ms-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ms-proj" className={labelClass}>
              Project *
            </label>
            <select
              id="ms-proj"
              required
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className={inputClass}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ms-target" className={labelClass}>
              Target Date
            </label>
            <input
              id="ms-target"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <div>
          <label htmlFor="ms-status" className={labelClass}>
            Status
          </label>
          <select
            id="ms-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as MilestoneStatus)}
            className={inputClass}
          >
            <option value="upcoming">Upcoming</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-subtle">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={projects.length === 0}>
            {milestone ? 'Save Milestone' : 'Create Milestone'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
