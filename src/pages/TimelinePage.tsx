import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import {
  ProjectTimeline,
  type TimelineEventKind,
} from '../components/timeline/ProjectTimeline';
import { Card, inputClass } from '../components/ui/primitives';

const KIND_OPTIONS: Array<{ id: TimelineEventKind; label: string }> = [
  { id: 'milestone', label: 'Milestones' },
  { id: 'feature', label: 'Features' },
  { id: 'bug_fix', label: 'Bug Fixes' },
  { id: 'bug_report', label: 'Bug Reports' },
  { id: 'decision', label: 'Decisions (ADR)' },
  { id: 'task_completed', label: 'Completed Tasks' },
  { id: 'entry', label: 'Logs / Learning / Notes' },
];

export function TimelinePage() {
  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.toArray(), [], []);
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);

  const [projectFilter, setProjectFilter] = useState('all');
  const [enabledKinds, setEnabledKinds] = useState<Set<TimelineEventKind>>(
    () => new Set(KIND_OPTIONS.map((k) => k.id)),
  );

  const toggleKind = (kind: TimelineEventKind) => {
    setEnabledKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) {
        if (next.size > 1) next.delete(kind);
      } else {
        next.add(kind);
      }
      return next;
    });
  };

  const scoped = useMemo(() => {
    if (projectFilter === 'all') return { projects, entries, milestones, tasks };
    return {
      projects: projects.filter((p) => p.id === projectFilter),
      entries: entries.filter((e) => e.projectId === projectFilter),
      milestones: milestones.filter((m) => m.projectId === projectFilter),
      tasks: tasks.filter((t) => t.projectId === projectFilter),
    };
  }, [projectFilter, projects, entries, milestones, tasks]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-primary">Timeline &amp; History</h2>
        <p className="mt-1 text-sm text-secondary">
          Trace how every project evolved across milestones, features, bug fixes, decisions, and completed tasks.
        </p>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter timeline by project"
            className={`${inputClass} sm:w-64`}
          >
            <option value="all">All Projects ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-1.5">
            {KIND_OPTIONS.map((opt) => {
              const active = enabledKinds.has(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleKind(opt.id)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600/20 text-indigo-300 light:text-indigo-700 border-indigo-500/40'
                      : 'bg-surface-elevated border-subtle text-muted hover:text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <ProjectTimeline
        projects={scoped.projects}
        entries={scoped.entries}
        milestones={scoped.milestones}
        tasks={scoped.tasks}
        enabledKinds={enabledKinds}
      />
    </div>
  );
}
