import { useMemo } from 'react';
import { ENTRY_TYPE_META, type EntryType, type JournalEntry, type Task } from '../../types/models';
import { toDayKey } from '../../utils/dates';

export function ActivityHeatmap({
  entries,
  tasks,
  weeks = 16,
}: {
  entries: JournalEntry[];
  tasks: Task[];
  weeks?: number;
}) {
  const { columns, totalEvents, maxCount, breakdown } = useMemo(() => {
    const counts = new Map<string, { entries: number; tasks: number }>();

    for (const entry of entries) {
      const key = toDayKey(entry.date);
      if (!key) continue;
      const cur = counts.get(key) ?? { entries: 0, tasks: 0 };
      cur.entries += 1;
      counts.set(key, cur);
    }
    for (const task of tasks) {
      if (task.completedAt) {
        const key = toDayKey(task.completedAt);
        if (!key) continue;
        const cur = counts.get(key) ?? { entries: 0, tasks: 0 };
        cur.tasks += 1;
        counts.set(key, cur);
      }
    }

    const totalDays = weeks * 7;
    const end = new Date();
    end.setHours(0, 0, 0, 0);
    const start = new Date(end);
    start.setDate(end.getDate() - (totalDays - 1));

    const cols: Array<Array<{ key: string; label: string; count: number; entries: number; tasks: number }>> = [];
    let total = 0;
    let peak = 0;
    let currentCol: Array<{ key: string; label: string; count: number; entries: number; tasks: number }> = [];

    for (let i = 0; i < totalDays; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = toDayKey(d.toISOString());
      const item = counts.get(key) ?? { entries: 0, tasks: 0 };
      const sum = item.entries + item.tasks;
      total += sum;
      if (sum > peak) peak = sum;

      currentCol.push({
        key,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
        count: sum,
        entries: item.entries,
        tasks: item.tasks,
      });

      if (currentCol.length === 7) {
        cols.push(currentCol);
        currentCol = [];
      }
    }
    if (currentCol.length > 0) cols.push(currentCol);

    const typeCounts: Partial<Record<EntryType, number>> = {};
    for (const e of entries) {
      typeCounts[e.entryType] = (typeCounts[e.entryType] ?? 0) + 1;
    }
    const sortedBreakdown = (Object.entries(typeCounts) as Array<[EntryType, number]>).sort(
      (a, b) => b[1] - a[1],
    );

    return { columns: cols, totalEvents: total, maxCount: peak, breakdown: sortedBreakdown };
  }, [entries, tasks, weeks]);

  const cellClass = (count: number) => {
    if (count === 0) return 'bg-surface-hover/80';
    const ratio = maxCount > 0 ? count / maxCount : 0;
    if (ratio <= 0.25) return 'bg-indigo-500/30';
    if (ratio <= 0.55) return 'bg-indigo-500/55';
    if (ratio <= 0.8) return 'bg-indigo-500/80';
    return 'bg-indigo-400';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-secondary">
          <span className="font-semibold text-primary">{totalEvents}</span> logged{' '}
          {totalEvents === 1 ? 'activity' : 'activities'} across the last {weeks} weeks
        </p>
        <div className="flex items-center gap-1.5 text-[10px] text-muted">
          <span>Less</span>
          <span className="h-2.5 w-2.5 rounded-[3px] bg-surface-hover/80" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-500/30" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-500/55" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-500/80" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-400" />
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex gap-1 min-w-max">
          {columns.map((col, colIdx) => (
            <div key={colIdx} className="flex flex-col gap-1">
              {col.map((cell) => (
                <div
                  key={cell.key}
                  title={`${cell.label}: ${cell.entries} entr${cell.entries === 1 ? 'y' : 'ies'}, ${cell.tasks} task${cell.tasks === 1 ? '' : 's'} completed`}
                  className={`h-3 w-3 rounded-[3px] transition-transform hover:scale-125 ${cellClass(cell.count)}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {breakdown.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-subtle">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-hover">
            {breakdown.map(([type, count]) => (
              <div
                key={type}
                title={`${ENTRY_TYPE_META[type].label}: ${count}`}
                style={{
                  width: `${(count / entries.length) * 100}%`,
                  backgroundColor: ENTRY_TYPE_META[type].hex,
                }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {breakdown.slice(0, 5).map(([type, count]) => (
              <span key={type} className="inline-flex items-center gap-1.5 text-[11px] text-secondary">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: ENTRY_TYPE_META[type].hex }}
                />
                {ENTRY_TYPE_META[type].shortLabel} ({count})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
