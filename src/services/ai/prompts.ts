import {
  ENTRY_TYPE_META,
  type AIActionType,
  type JournalEntry,
  type Milestone,
  type Project,
  type Task,
} from '../../types/models';

export interface AIPromptContext {
  action: AIActionType;
  project?: Project | null;
  entries: JournalEntry[];
  selectedEntry?: JournalEntry | null;
  tasks: Task[];
  milestones: Milestone[];
  roughNotes?: string;
}

const SYSTEM_PROMPT = `You are a concise, pragmatic senior software engineering assistant embedded inside BuildJournal (a local-first developer journaling tool).
Format responses in clean GitHub-flavored Markdown.
Base every statement strictly on the provided journal context. Never fabricate commits, metrics, or events that are not present in the context. If information is missing, explicitly state it.`;

function formatEntryContext(entry: JournalEntry): string {
  const snippetText = entry.codeSnippets
    .map((s) => `Snippet (${s.title}, ${s.language}):\n\`\`\`${s.language}\n${s.code}\n\`\`\``)
    .join('\n\n');
  return [
    `### [${ENTRY_TYPE_META[entry.entryType].label}] ${entry.title}`,
    `Date: ${entry.date.slice(0, 10)} | Category: ${entry.category} | Tags: ${entry.tags.join(', ') || 'none'}`,
    entry.content.trim().slice(0, 3000),
    snippetText,
  ]
    .filter(Boolean)
    .join('\n');
}

function formatTasksAndMilestones(tasks: Task[], milestones: Milestone[]): string {
  const msText = milestones
    .slice(0, 15)
    .map((m) => `- [${m.status}] ${m.title}${m.targetDate ? ` (target: ${m.targetDate})` : ''}`)
    .join('\n');
  const taskText = tasks
    .slice(0, 30)
    .map(
      (t) =>
        `- [${t.status}] (${t.priority}) ${t.title}${t.deadline ? ` [due ${t.deadline}]` : ''}`,
    )
    .join('\n');
  return `Milestones:\n${msText || '(none)'}\n\nTasks:\n${taskText || '(none)'}`;
}

export function buildPrompt(ctx: AIPromptContext): {
  systemPrompt: string;
  userPrompt: string;
  summary: string;
} {
  const projectLabel = ctx.project ? `project "${ctx.project.name}"` : 'all projects';
  const sortedEntries = [...ctx.entries].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  switch (ctx.action) {
    case 'summarize': {
      if (ctx.selectedEntry) {
        return {
          systemPrompt: SYSTEM_PROMPT,
          summary: `Summarize "${ctx.selectedEntry.title}"`,
          userPrompt: `Summarize the following development journal entry into:
1. **TL;DR** (2-3 sentences)
2. **Key Takeaways / Changes**
3. **Open Questions or Risks** (only if present)

${formatEntryContext(ctx.selectedEntry)}`,
        };
      }
      const recent = sortedEntries.slice(0, 10);
      return {
        systemPrompt: SYSTEM_PROMPT,
        summary: `Summarize recent entries for ${projectLabel}`,
        userPrompt: `Summarize the last ${recent.length} journal entries for ${projectLabel}. Highlight accomplishments, problems solved, decisions made, and open threads.

${recent.map(formatEntryContext).join('\n\n---\n\n') || '(No entries yet)'}`,
      };
    }

    case 'recurring_problems': {
      const relevant = sortedEntries
        .filter((e) => e.entryType === 'bug_report' || e.entryType === 'bug_fix' || e.content.length > 0)
        .slice(0, 20);
      return {
        systemPrompt: SYSTEM_PROMPT,
        summary: `Recurring problem analysis for ${projectLabel}`,
        userPrompt: `Analyze the following journal entries for ${projectLabel} and identify recurring bugs, blockers, architectural friction, or repeated failure themes. For each pattern, cite the entry titles involved and suggest a concrete prevention step.

${relevant.map(formatEntryContext).join('\n\n---\n\n') || '(No entries available)'}`,
      };
    }

    case 'organize_docs': {
      const source = ctx.roughNotes?.trim() || ctx.selectedEntry?.content || '';
      return {
        systemPrompt: SYSTEM_PROMPT,
        summary: ctx.selectedEntry
          ? `Organize docs from "${ctx.selectedEntry.title}"`
          : 'Organize rough notes into documentation',
        userPrompt: `Transform these rough development notes into clear, well-structured technical documentation in Markdown (with appropriate headings, concise bullet points, and code blocks preserved verbatim). Do not invent facts not present in the notes.

--- RAW NOTES ---
${source || '(No notes provided)'}`,
      };
    }

    case 'next_steps': {
      const recent = sortedEntries.slice(0, 8);
      const goals = ctx.project?.goals.length
        ? ctx.project.goals.map((g) => `- ${g}`).join('\n')
        : '(none)';
      return {
        systemPrompt: SYSTEM_PROMPT,
        summary: `Next steps for ${projectLabel}`,
        userPrompt: `Based on the project goals, milestones, tasks, and recent journal entries for ${projectLabel}, recommend 4–6 concrete, prioritized next steps. Explain briefly why each step matters right now.

Project description: ${ctx.project?.description || 'N/A'}
Goals:
${goals}

${formatTasksAndMilestones(ctx.tasks, ctx.milestones)}

Recent entries:
${recent.map(formatEntryContext).join('\n\n---\n\n') || '(none)'}`,
      };
    }

    case 'weekly_summary': {
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const weeklyEntries = sortedEntries.filter((e) => new Date(e.date).getTime() >= weekAgo);
      const weeklyDoneTasks = ctx.tasks.filter(
        (t) => t.completedAt && new Date(t.completedAt).getTime() >= weekAgo,
      );
      return {
        systemPrompt: SYSTEM_PROMPT,
        summary: `Weekly development summary (${projectLabel})`,
        userPrompt: `Generate a concise weekly engineering digest covering the last 7 days for ${projectLabel}. Include sections for:
- **Highlights & Completed Work**
- **Bugs & Technical Decisions**
- **What Was Learned**
- **Recommended Focus for Next Week**

Entries from the last 7 days (${weeklyEntries.length}):
${weeklyEntries.map(formatEntryContext).join('\n\n---\n\n') || '(No entries recorded in the past 7 days)'}

Completed tasks in the last 7 days (${weeklyDoneTasks.length}):
${weeklyDoneTasks.map((t) => `- ${t.title}`).join('\n') || '(None)'}`,
      };
    }

    case 'progress_patterns': {
      const countsByType: Record<string, number> = {};
      for (const entry of sortedEntries) {
        countsByType[entry.entryType] = (countsByType[entry.entryType] ?? 0) + 1;
      }
      const completedTasks = ctx.tasks.filter((t) => t.status === 'completed').length;
      const openTasks = ctx.tasks.length - completedTasks;
      return {
        systemPrompt: SYSTEM_PROMPT,
        summary: `Progress patterns (${projectLabel})`,
        userPrompt: `Analyze development patterns for ${projectLabel} using the activity stats and recent entries below. Highlight cadence, balance between feature work vs bug fixes vs documentation/learning, and one actionable workflow improvement.

Total entries: ${sortedEntries.length}
Entry breakdown: ${JSON.stringify(countsByType)}
Tasks: ${completedTasks} completed, ${openTasks} open
Milestones: ${ctx.milestones.filter((m) => m.status === 'completed').length}/${ctx.milestones.length} completed

Recent entry titles & dates:
${sortedEntries
  .slice(0, 25)
  .map((e) => `- ${e.date.slice(0, 10)} [${ENTRY_TYPE_META[e.entryType].label}] ${e.title}`)
  .join('\n') || '(none)'}`,
      };
    }

    case 'explain_decision': {
      const target =
        ctx.selectedEntry ?? sortedEntries.find((e) => e.entryType === 'technical_decision');
      return {
        systemPrompt: SYSTEM_PROMPT,
        summary: target ? `Explain decision "${target.title}"` : 'Explain technical decision',
        userPrompt: `Explain this documented technical decision clearly to another developer joining the project. Structure the response into:
1. **Why this decision was made**
2. **Core mechanism / choice**
3. **Trade-offs accepted**
4. **When we should revisit it**

${target ? formatEntryContext(target) : '(No technical decision entry selected)'}`,
      };
    }
  }
}
