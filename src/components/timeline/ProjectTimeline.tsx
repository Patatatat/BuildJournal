import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Bug,
  CheckCircle2,
  Circle,
  Flag,
  Lightbulb,
  Rocket,
  Scale,
  Wrench,
  FileText,
  GraduationCap,
} from 'lucide-react';
import {
  ENTRY_TYPE_META,
  type EntryType,
  type JournalEntry,
  type Milestone,
  type Project,
  type Task,
} from '../../types/models';
import { formatShortDate } from '../../utils/dates';
import { stripMarkdownForExcerpt } from '../../utils/sanitize';
import { Badge, Card, EmptyState } from '../ui/primitives';

export type TimelineEventKind =
  | 'milestone'
  | 'feature'
  | 'bug_fix'
  | 'bug_report'
  | 'decision'
  | 'task_completed'
  | 'entry';

interface TimelineEvent {
  id: string;
  kind: TimelineEventKind;
  date: string;
  title: string;
  subtitle: string;
  projectId: string;
  projectName: string;
  projectColor: string;
  badgeLabel: string;
  badgeClass: string;
  nodeClass: string;
  route: string;
  entryType?: EntryType;
}

function getEntryKind(type: EntryType): TimelineEventKind {
  switch (type) {
    case 'feature_implementation':
      return 'feature';
    case 'bug_fix':
      return 'bug_fix';
    case 'bug_report':
      return 'bug_report';
    case 'technical_decision':
      return 'decision';
    default:
      return 'entry';
  }
}

function renderNodeIcon(kind: TimelineEventKind, entryType?: EntryType) {
  switch (kind) {
    case 'milestone':
      return <Flag className="h-3.5 w-3.5" />;
    case 'feature':
      return <Rocket className="h-3.5 w-3.5" />;
    case 'bug_fix':
      return <Wrench className="h-3.5 w-3.5" />;
    case 'bug_report':
      return <Bug className="h-3.5 w-3.5" />;
    case 'decision':
      return <Scale className="h-3.5 w-3.5" />;
    case 'task_completed':
      return <CheckCircle2 className="h-3.5 w-3.5" />;
    default:
      if (entryType === 'learning') return <GraduationCap className="h-3.5 w-3.5" />;
      if (entryType === 'research') return <Lightbulb className="h-3.5 w-3.5" />;
      if (entryType === 'general_notes') return <FileText className="h-3.5 w-3.5" />;
      return <BookOpen className="h-3.5 w-3.5" />;
  }
}

export function ProjectTimeline({
  projects,
  entries,
  milestones,
  tasks,
  enabledKinds,
}: {
  projects: Project[];
  entries: JournalEntry[];
  milestones: Milestone[];
  tasks: Task[];
  enabledKinds?: Set<TimelineEventKind>;
}) {
  const [expandedMonth, setExpandedMonth] = useState<Record<string, boolean>>({});

  const grouped = useMemo(() => {
    const projectMap = new Map(projects.map((p) => [p.id, p]));
    const events: TimelineEvent[] = [];

    for (const ms of milestones) {
      const p = projectMap.get(ms.projectId);
      const dateStr = ms.completedAt || (ms.targetDate ? `${ms.targetDate}T12:00:00` : ms.createdAt);
      events.push({
        id: `ms:${ms.id}`,
        kind: 'milestone',
        date: dateStr,
        title: ms.title,
        subtitle: ms.description || `Milestone status: ${ms.status}`,
        projectId: ms.projectId,
        projectName: p?.name ?? 'Project',
        projectColor: p?.color ?? '#6366f1',
        badgeLabel: ms.status === 'completed' ? 'Milestone Completed' : 'Milestone Target',
        badgeClass:
          ms.status === 'completed'
            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
            : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
        nodeClass:
          ms.status === 'completed'
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
            : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50',
        route: `/tasks?view=milestones&project=${ms.projectId}`,
      });
    }

    for (const entry of entries) {
      const p = projectMap.get(entry.projectId);
      const meta = ENTRY_TYPE_META[entry.entryType];
      const kind = getEntryKind(entry.entryType);
      const nodeColors: Record<TimelineEventKind, string> = {
        feature: 'bg-teal-500/20 text-teal-300 border-teal-500/50',
        bug_fix: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
        bug_report: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
        decision: 'bg-violet-500/20 text-violet-300 border-violet-500/50',
        milestone: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50',
        task_completed: 'bg-sky-500/20 text-sky-300 border-sky-500/50',
        entry: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
      };
      events.push({
        id: `entry:${entry.id}`,
        kind,
        entryType: entry.entryType,
        date: entry.date,
        title: entry.title,
        subtitle: stripMarkdownForExcerpt(entry.content, 160),
        projectId: entry.projectId,
        projectName: p?.name ?? 'Project',
        projectColor: p?.color ?? '#6366f1',
        badgeLabel: meta.label,
        badgeClass: meta.colorClass,
        nodeClass: nodeColors[kind],
        route: `/journal/${entry.id}`,
      });
    }

    for (const task of tasks) {
      if (task.status !== 'completed' || !task.completedAt) continue;
      const p = projectMap.get(task.projectId);
      events.push({
        id: `task:${task.id}`,
        kind: 'task_completed',
        date: task.completedAt,
        title: task.title,
        subtitle: task.description || `Completed (${task.priority} priority)`,
        projectId: task.projectId,
        projectName: p?.name ?? 'Project',
        projectColor: p?.color ?? '#6366f1',
        badgeLabel: 'Task Completed',
        badgeClass: 'bg-sky-500/12 text-sky-300 border-sky-500/25',
        nodeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
        route: `/tasks?project=${task.projectId}`,
      });
    }

    const filtered = enabledKinds
      ? events.filter((ev) => enabledKinds.has(ev.kind))
      : events;

    filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const months = new Map<string, TimelineEvent[]>();
    for (const ev of filtered) {
      const d = new Date(ev.date);
      const label = Number.isNaN(d.getTime())
        ? 'Undated'
        : d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      const list = months.get(label) ?? [];
      list.push(ev);
      months.set(label, list);
    }

    return Array.from(months.entries());
  }, [projects, entries, milestones, tasks, enabledKinds]);

  if (grouped.length === 0) {
    return (
      <EmptyState
        icon={<Circle className="h-5 w-5" />}
        title="No timeline events yet"
        description="Log journal entries, complete tasks, or add milestones to watch your project history unfold."
      />
    );
  }

  return (
    <div className="space-y-6">
      {grouped.map(([monthLabel, events]) => {
        const collapsed = expandedMonth[monthLabel] === false;
        return (
          <section key={monthLabel} className="space-y-3">
            <button
              type="button"
              onClick={() =>
                setExpandedMonth((prev) => ({
                  ...prev,
                  [monthLabel]: collapsed,
                }))
              }
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted hover:text-primary cursor-pointer"
            >
              <span>{monthLabel}</span>
              <span className="rounded-full bg-surface-elevated border border-subtle px-2 py-0.5 text-[10px] font-mono">
                {events.length}
              </span>
            </button>

            {!collapsed && (
              <div className="relative pl-6 sm:pl-8 space-y-3 before:absolute before:left-[11px] sm:before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-[var(--border-subtle)]">
                {events.map((ev) => (
                  <div key={ev.id} className="relative">
                    <div
                      className={`absolute -left-6 sm:-left-8 top-3 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full border ${ev.nodeClass} bg-surface`}
                    >
                      {renderNodeIcon(ev.kind, ev.entryType)}
                    </div>

                    <Link to={ev.route} className="block group">
                      <Card className="p-3.5 sm:p-4 hover:border-strong transition-colors">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <Badge className={ev.badgeClass}>{ev.badgeLabel}</Badge>
                          <span className="inline-flex items-center gap-1 text-[11px] text-secondary">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: ev.projectColor }}
                            />
                            {ev.projectName}
                          </span>
                          <span className="ml-auto text-[11px] font-mono text-muted">
                            {formatShortDate(ev.date)}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-primary group-hover:text-indigo-400 transition-colors">
                          {ev.title}
                        </h4>
                        {ev.subtitle && (
                          <p className="mt-1 text-xs text-secondary line-clamp-2">{ev.subtitle}</p>
                        )}
                      </Card>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
