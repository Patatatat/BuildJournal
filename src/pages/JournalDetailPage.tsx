import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Circle,
  Code2,
  Download,
  Paperclip,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../db/database';
import { deleteJournalEntry, toggleTaskComplete } from '../db/repository';
import { downloadEntryMarkdown } from '../services/exportImport';
import { ENTRY_TYPE_META, TASK_PRIORITY_META } from '../types/models';
import { estimateReadingTime, formatDateTime, formatFileSize } from '../utils/dates';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
} from '../components/ui/primitives';
import { CodeBlock, MarkdownRenderer } from '../components/ui/MarkdownRenderer';
import { useToast } from '../context/ToastContext';

export function JournalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; name: string } | null>(null);

  const entry = useLiveQuery(() => (id ? db.entries.get(id) : undefined), [id]);
  const project = useLiveQuery(
    () => (entry?.projectId ? db.projects.get(entry.projectId) : undefined),
    [entry?.projectId],
  );
  const attachments = useLiveQuery(
    () => (id ? db.attachments.where('entryId').equals(id).toArray() : []),
    [id],
    [],
  );
  const allTasks = useLiveQuery(
    () => (entry?.projectId ? db.tasks.where('projectId').equals(entry.projectId).toArray() : []),
    [entry?.projectId],
    [],
  );

  if (entry === undefined) {
    return <div className="py-12 text-center text-sm text-muted">Loading entry…</div>;
  }

  if (!entry) {
    return (
      <EmptyState
        icon={<Calendar className="h-5 w-5" />}
        title="Journal entry not found"
        description="It may have been deleted."
        action={
          <Button variant="primary" onClick={() => navigate('/journal')}>
            Back to Journal
          </Button>
        }
      />
    );
  }

  const meta = ENTRY_TYPE_META[entry.entryType];
  const linkedTasks = allTasks.filter((t) => entry.linkedTaskIds.includes(t.id));

  const handleDelete = async () => {
    await deleteJournalEntry(entry.id);
    notify('Journal entry deleted', 'success', entry.title);
    navigate('/journal');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/journal"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Journal
        </Link>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              navigate(
                `/ai?project=${entry.projectId}&entry=${entry.id}&action=${
                  entry.entryType === 'technical_decision' ? 'explain_decision' : 'summarize'
                }`,
              )
            }
          >
            <Sparkles className="h-3.5 w-3.5" />
            {entry.entryType === 'technical_decision' ? 'Explain ADR' : 'Summarize'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              downloadEntryMarkdown(entry, project, attachments, linkedTasks);
              notify('Exported entry as Markdown', 'success');
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/journal/${entry.id}/edit`)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Card className="p-5 sm:p-8 space-y-6">
        {/* Meta Header */}
        <header className="space-y-3 border-b border-subtle pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={meta.colorClass}>{meta.label}</Badge>
            {project && (
              <Link
                to={`/projects/${project.id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-elevated border border-subtle px-2.5 py-0.5 text-[11px] font-medium text-primary hover:border-indigo-500/40"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: project.color }}
                />
                {project.name}
              </Link>
            )}
            <span className="text-[11px] text-muted">{entry.category}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary leading-tight">
            {entry.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateTime(entry.date)}
            </span>
            <span>{estimateReadingTime(entry.content)}</span>
            {entry.updatedAt !== entry.createdAt && (
              <span>Edited {formatDateTime(entry.updatedAt)}</span>
            )}
          </div>

          {entry.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {entry.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/journal?tag=${encodeURIComponent(tag)}`}
                  className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-elevated border border-subtle text-secondary hover:text-indigo-400"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </header>

        {/* Markdown Body */}
        <article>
          <MarkdownRenderer content={entry.content} />
        </article>

        {/* Dedicated Code Snippets */}
        {entry.codeSnippets.length > 0 && (
          <section className="space-y-3 pt-4 border-t border-subtle">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Code2 className="h-4 w-4 text-cyan-400" />
              Code Snippets ({entry.codeSnippets.length})
            </h2>
            {entry.codeSnippets.map((snip) => (
              <CodeBlock key={snip.id} title={snip.title} language={snip.language} code={snip.code} />
            ))}
          </section>
        )}

        {/* Attachments */}
        {attachments.length > 0 && (
          <section className="space-y-3 pt-4 border-t border-subtle">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Paperclip className="h-4 w-4 text-amber-400" />
              Attachments ({attachments.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {attachments.map((att) => {
                const isImg = att.mimeType.startsWith('image/');
                return (
                  <div
                    key={att.id}
                    className="rounded-xl border border-subtle bg-surface-elevated overflow-hidden"
                  >
                    {isImg && (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl({ url: att.dataUrl, name: att.name })}
                        className="block w-full bg-canvas cursor-zoom-in"
                      >
                        <img
                          src={att.dataUrl}
                          alt={att.name}
                          className="w-full max-h-56 object-contain"
                        />
                      </button>
                    )}
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-primary truncate">{att.name}</p>
                        <p className="text-[10px] text-muted">{formatFileSize(att.size)}</p>
                      </div>
                      <a
                        href={att.dataUrl}
                        download={att.name}
                        className="inline-flex items-center gap-1 rounded-md border border-subtle bg-surface px-2 py-1 text-[11px] text-secondary hover:text-primary shrink-0"
                      >
                        <Download className="h-3 w-3" />
                        Download
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Linked Tasks */}
        {linkedTasks.length > 0 && (
          <section className="space-y-2.5 pt-4 border-t border-subtle">
            <h2 className="text-sm font-semibold text-primary">
              Linked Tasks ({linkedTasks.length})
            </h2>
            <div className="space-y-1.5">
              {linkedTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center gap-2.5 rounded-lg border border-subtle bg-surface-elevated/60 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(task.id)}
                    className="text-muted hover:text-emerald-400 cursor-pointer"
                    aria-label={`Toggle "${task.title}"`}
                  >
                    {task.status === 'completed' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                  <span
                    className={`flex-1 text-xs ${
                      task.status === 'completed' ? 'line-through text-muted' : 'text-primary'
                    }`}
                  >
                    {task.title}
                  </span>
                  <Badge className={TASK_PRIORITY_META[task.priority].colorClass}>
                    {TASK_PRIORITY_META[task.priority].label}
                  </Badge>
                </div>
              ))}
            </div>
          </section>
        )}
      </Card>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[80] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 rounded-full bg-surface/80 p-2 text-primary cursor-pointer"
            aria-label="Close image preview"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl.url}
            alt={lightboxUrl.name}
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete journal entry?"
        message={`Permanently remove "${entry.title}" and all attached files?`}
        confirmLabel="Delete Entry"
      />
    </div>
  );
}
