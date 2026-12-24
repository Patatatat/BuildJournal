import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Bold,
  CheckSquare,
  Code,
  Code2,
  Columns2,
  Eye,
  FileCode2,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  Paperclip,
  PenLine,
  Plus,
  Quote,
  Save,
  Table,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db } from '../db/database';
import {
  addAttachment,
  createJournalEntry,
  deleteAttachment,
  updateJournalEntry,
} from '../db/repository';
import {
  CODE_LANGUAGES,
  ENTRY_TYPE_META,
  JOURNAL_TEMPLATES,
  type Attachment,
  type CodeSnippet,
  type EntryType,
} from '../types/models';
import {
  estimateReadingTime,
  formatFileSize,
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from '../utils/dates';
import { createId } from '../utils/ids';
import { journalEntryInputSchema, validateAttachmentFile } from '../utils/validation';
import { Button, Card, inputClass, labelClass } from '../components/ui/primitives';
import { CodeBlock, MarkdownRenderer } from '../components/ui/MarkdownRenderer';
import { useToast } from '../context/ToastContext';

interface PendingAttachment {
  tempId: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
}

export function JournalEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const allTasks = useLiveQuery(() => db.tasks.toArray(), [], []);
  const existingEntries = useLiveQuery(() => db.entries.toArray(), [], []);
  const existingEntry = useLiveQuery(
    () => (id ? db.entries.get(id) : undefined),
    [id],
  );
  const existingAttachments = useLiveQuery(
    () => (id ? db.attachments.where('entryId').equals(id).toArray() : []),
    [id],
    [],
  );

  const [hydrated, setHydrated] = useState(false);
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState(params.get('project') || '');
  const [entryType, setEntryType] = useState<EntryType>('progress_update');
  const [category, setCategory] = useState('Development');
  const [dateLocal, setDateLocal] = useState(() =>
    toDateTimeLocalValue(new Date().toISOString()),
  );
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [content, setContent] = useState('');
  const [codeSnippets, setCodeSnippets] = useState<CodeSnippet[]>([]);
  const [linkedTaskIds, setLinkedTaskIds] = useState<string[]>([]);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>('split');
  const [snippetTitle, setSnippetTitle] = useState('');
  const [snippetLang, setSnippetLang] = useState('typescript');
  const [snippetCode, setSnippetCode] = useState('');
  const [showSnippetForm, setShowSnippetForm] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (isEditing && existingEntry && !hydrated) {
      setTitle(existingEntry.title);
      setProjectId(existingEntry.projectId);
      setEntryType(existingEntry.entryType);
      setCategory(existingEntry.category);
      setDateLocal(toDateTimeLocalValue(existingEntry.date));
      setTags(existingEntry.tags);
      setContent(existingEntry.content);
      setCodeSnippets(existingEntry.codeSnippets);
      setLinkedTaskIds(existingEntry.linkedTaskIds);
      setHydrated(true);
    }
  }, [isEditing, existingEntry, hydrated]);

  useEffect(() => {
    if (!isEditing && !projectId && projects.length > 0) {
      setProjectId(params.get('project') || projects[0].id);
    }
  }, [isEditing, projectId, projects, params]);

  const projectTasks = useMemo(
    () => allTasks.filter((t) => t.projectId === projectId),
    [allTasks, projectId],
  );

  const suggestedTags = useMemo(() => {
    const set = new Set<string>();
    for (const e of existingEntries) {
      for (const t of e.tags) set.add(t);
    }
    return Array.from(set).filter((t) => !tags.includes(t)).slice(0, 12);
  }, [existingEntries, tags]);

  const wordCount = useMemo(
    () => content.trim().split(/\s+/).filter(Boolean).length,
    [content],
  );

  const wrapSelection = (before: string, after = '', placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const updated =
      content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(updated);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  };

  const insertBlock = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}\n${snippet}`);
      return;
    }
    const start = el.selectionStart;
    const prefix = start > 0 && content[start - 1] !== '\n' ? '\n\n' : '';
    const updated = content.slice(0, start) + prefix + snippet + content.slice(start);
    setContent(updated);
    setTimeout(() => {
      el.focus();
      const pos = start + prefix.length + snippet.length;
      el.setSelectionRange(pos, pos);
    }, 0);
  };

  const addTag = (raw?: string) => {
    const clean = (raw ?? tagInput).trim().toLowerCase().replace(/^#+/, '');
    if (!clean || tags.includes(clean)) {
      setTagInput('');
      return;
    }
    setTags((prev) => [...prev, clean]);
    setTagInput('');
  };

  const handleAddSnippet = () => {
    if (!snippetTitle.trim() || !snippetCode.trim()) {
      notify('Enter both snippet title and code', 'error');
      return;
    }
    setCodeSnippets((prev) => [
      ...prev,
      {
        id: createId('snip'),
        title: snippetTitle.trim(),
        language: snippetLang,
        code: snippetCode,
      },
    ]);
    setSnippetTitle('');
    setSnippetCode('');
    setShowSnippetForm(false);
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    for (const file of Array.from(fileList)) {
      const check = validateAttachmentFile(file);
      if (!check.valid) {
        notify('Attachment rejected', 'error', check.error);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      }).catch(() => null);

      if (!dataUrl) {
        notify(`Could not read "${file.name}"`, 'error');
        continue;
      }

      if (isEditing && id) {
        await addAttachment({
          entryId: id,
          projectId,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl,
        });
        notify('Attachment saved', 'success', file.name);
      } else {
        setPendingAttachments((prev) => [
          ...prev,
          {
            tempId: createId('tmp'),
            name: file.name,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            dataUrl,
          },
        ]);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const payload = {
      projectId,
      title,
      content,
      entryType,
      category: category.trim() || 'Development',
      tags,
      codeSnippets,
      linkedTaskIds: linkedTaskIds.filter((tid) => projectTasks.some((t) => t.id === tid)),
      date: fromDateTimeLocalValue(dateLocal),
    };

    const validation = journalEntryInputSchema.safeParse(payload);
    if (!validation.success) {
      setError(validation.error.issues[0]?.message ?? 'Please check your entry fields.');
      return;
    }

    setSaving(true);
    try {
      const saved =
        isEditing && id
          ? await updateJournalEntry(id, validation.data)
          : await createJournalEntry(validation.data);

      for (const att of pendingAttachments) {
        await addAttachment({
          entryId: saved.id,
          projectId: saved.projectId,
          name: att.name,
          mimeType: att.mimeType,
          size: att.size,
          dataUrl: att.dataUrl,
        });
      }

      notify(isEditing ? 'Journal entry updated' : 'Journal entry saved', 'success', saved.title);
      navigate(`/journal/${saved.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  if (isEditing && existingEntry === undefined) {
    return <div className="py-12 text-center text-sm text-muted">Loading entry…</div>;
  }

  if (isEditing && existingEntry === null) {
    return (
      <div className="py-12 text-center space-y-3">
        <p className="text-sm text-secondary">Entry not found.</p>
        <Button variant="primary" onClick={() => navigate('/journal')}>
          Back to Journal
        </Button>
      </div>
    );
  }

  const allDisplayedAttachments: Array<{
    key: string;
    name: string;
    mimeType: string;
    size: number;
    dataUrl: string;
    existing?: Attachment;
  }> = [
    ...existingAttachments.map((a) => ({
      key: a.id,
      name: a.name,
      mimeType: a.mimeType,
      size: a.size,
      dataUrl: a.dataUrl,
      existing: a,
    })),
    ...pendingAttachments.map((a) => ({
      key: a.tempId,
      name: a.name,
      mimeType: a.mimeType,
      size: a.size,
      dataUrl: a.dataUrl,
    })),
  ];

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={isEditing && id ? `/journal/${id}` : '/journal'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isEditing ? 'Back to Entry' : 'Back to Journal'}
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-muted hidden sm:inline">
            {wordCount} words · {estimateReadingTime(content)}
          </span>
          <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving || projects.length === 0}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Publish Entry'}
          </Button>
        </div>
      </div>

      {projects.length === 0 && (
        <Card className="p-4 border-amber-500/35 bg-amber-500/10 text-xs text-amber-200 light:text-amber-800">
          Create a project first before publishing a journal entry.{' '}
          <Link to="/projects" className="underline font-medium">
            Go to My Projects
          </Link>
        </Card>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 light:text-rose-700">
          {error}
        </div>
      )}

      {/* Entry Title & Metadata */}
      <Card className="p-4 sm:p-5 space-y-4">
        <input
          type="text"
          required
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Entry title — e.g., Fixed race condition in WebSocket reconnect handler"
          className="w-full bg-transparent text-xl sm:text-2xl font-bold tracking-tight text-primary placeholder:text-muted focus:outline-none border-b border-subtle pb-3"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="entry-project" className={labelClass}>
              Project *
            </label>
            <select
              id="entry-project"
              required
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setLinkedTaskIds([]);
              }}
              className={inputClass}
            >
              <option value="">Select project…</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="entry-type" className={labelClass}>
              Entry Type
            </label>
            <select
              id="entry-type"
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as EntryType)}
              className={inputClass}
            >
              {(Object.keys(ENTRY_TYPE_META) as EntryType[]).map((key) => (
                <option key={key} value={key}>
                  {ENTRY_TYPE_META[key].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="entry-category" className={labelClass}>
              Category
            </label>
            <input
              id="entry-category"
              type="text"
              maxLength={60}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Backend, Architecture, Testing…"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="entry-date" className={labelClass}>
              Date &amp; Time
            </label>
            <input
              id="entry-date"
              type="datetime-local"
              value={dateLocal}
              onChange={(e) => setDateLocal(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Tags */}
        <div className="space-y-2">
          <span className={labelClass}>Tags</span>
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-subtle bg-surface-elevated px-2.5 py-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-xs font-mono text-indigo-300 light:text-indigo-700"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                  className="hover:text-rose-400 cursor-pointer"
                  aria-label={`Remove tag ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addTag();
                } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
                  setTags((prev) => prev.slice(0, -1));
                }
              }}
              onBlur={() => {
                if (tagInput.trim()) addTag();
              }}
              placeholder="Add tag and press Enter…"
              className="flex-1 min-w-[140px] bg-transparent py-1 text-xs text-primary placeholder:text-muted focus:outline-none"
            />
          </div>
          {suggestedTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-muted">Existing:</span>
              {suggestedTags.slice(0, 8).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => addTag(tag)}
                  className="text-[10px] font-mono text-muted hover:text-indigo-400 px-1.5 py-0.5 rounded border border-subtle hover:border-indigo-500/40 cursor-pointer"
                >
                  +{tag}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Markdown Editor Surface */}
      <Card className="overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-subtle bg-surface-elevated/70">
          <div className="flex flex-wrap items-center gap-0.5">
            {[
              { icon: Heading2, label: 'Heading 2', onClick: () => insertBlock('## Heading') },
              { icon: Heading3, label: 'Heading 3', onClick: () => insertBlock('### Subheading') },
              { icon: Bold, label: 'Bold', onClick: () => wrapSelection('**', '**', 'bold text') },
              { icon: Italic, label: 'Italic', onClick: () => wrapSelection('*', '*', 'italic') },
              { icon: Code, label: 'Inline code', onClick: () => wrapSelection('`', '`', 'code') },
              {
                icon: FileCode2,
                label: 'Code block',
                onClick: () => insertBlock('```typescript\n// code here\n```'),
              },
              { icon: List, label: 'Bullet list', onClick: () => insertBlock('- Item 1\n- Item 2') },
              {
                icon: CheckSquare,
                label: 'Checklist',
                onClick: () => insertBlock('- [ ] Task 1\n- [x] Done task'),
              },
              { icon: Quote, label: 'Blockquote', onClick: () => insertBlock('> Note or quote') },
              {
                icon: Table,
                label: 'Table',
                onClick: () =>
                  insertBlock('| Option | Pros | Cons |\n| --- | --- | --- |\n| A | Fast | Complex |'),
              },
              {
                icon: Link2,
                label: 'Link',
                onClick: () => wrapSelection('[', '](https://example.com)', 'link text'),
              },
            ].map(({ icon: Icon, label, onClick }) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                title={label}
                aria-label={label}
                className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover cursor-pointer"
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}

            <span className="h-4 w-px bg-[var(--border-subtle)] mx-1.5" />

            <select
              defaultValue=""
              onChange={(e) => {
                const tpl = JOURNAL_TEMPLATES.find((t) => t.id === e.target.value);
                if (!tpl) return;
                setEntryType(tpl.entryType);
                setContent((prev) => (prev.trim() ? `${prev}\n\n${tpl.content}` : tpl.content));
                e.target.value = '';
              }}
              aria-label="Insert template"
              className="rounded-md border border-subtle bg-surface px-2 py-1 text-[11px] text-secondary focus:outline-none cursor-pointer"
            >
              <option value="" disabled>
                Insert template…
              </option>
              {JOURNAL_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.label}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-lg border border-subtle bg-surface p-0.5">
            {[
              { id: 'write', label: 'Write', icon: PenLine },
              { id: 'split', label: 'Split', icon: Columns2 },
              { id: 'preview', label: 'Preview', icon: Eye },
            ].map(({ id: m, label, icon: Icon }) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m as 'write' | 'split' | 'preview')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  mode === m
                    ? 'bg-indigo-600/20 text-indigo-300 light:text-indigo-700'
                    : 'text-muted hover:text-primary'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          className={`grid min-h-[380px] ${
            mode === 'split' ? 'grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]' : 'grid-cols-1'
          }`}
        >
          {mode !== 'preview' && (
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write in GitHub-flavored Markdown…&#10;&#10;Document what you built, what broke, how you fixed it, and what you learned."
              className="w-full min-h-[380px] resize-y bg-[var(--bg-surface)] p-4 sm:p-5 font-mono text-[13px] leading-relaxed text-primary placeholder:text-muted focus:outline-none"
            />
          )}
          {mode !== 'write' && (
            <div className="min-h-[380px] p-4 sm:p-5 overflow-y-auto bg-[var(--bg-surface-elevated)]/30">
              <MarkdownRenderer content={content} />
            </div>
          )}
        </div>
      </Card>

      {/* Snippets, Attachments & Linked Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Code Snippets Manager */}
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Code2 className="h-4 w-4 text-cyan-400" />
              Code Snippets ({codeSnippets.length})
            </h3>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowSnippetForm((v) => !v)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Snippet
            </Button>
          </div>

          {showSnippetForm && (
            <div className="rounded-xl border border-subtle bg-surface-elevated p-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={snippetTitle}
                  onChange={(e) => setSnippetTitle(e.target.value)}
                  placeholder="Snippet title"
                  className={`${inputClass} sm:col-span-2 py-1.5 text-xs`}
                />
                <select
                  value={snippetLang}
                  onChange={(e) => setSnippetLang(e.target.value)}
                  aria-label="Snippet language"
                  className={`${inputClass} py-1.5 text-xs`}
                >
                  {CODE_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={5}
                value={snippetCode}
                onChange={(e) => setSnippetCode(e.target.value)}
                placeholder="Paste code snippet here…"
                className={`${inputClass} font-mono text-xs`}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowSnippetForm(false)}
                >
                  Cancel
                </Button>
                <Button type="button" size="sm" variant="primary" onClick={handleAddSnippet}>
                  Save Snippet
                </Button>
              </div>
            </div>
          )}

          {codeSnippets.length === 0 ? (
            <p className="text-xs text-muted">
              Add reusable code snippets separately from prose for instant search in the Knowledge Base.
            </p>
          ) : (
            <div className="space-y-2">
              {codeSnippets.map((snip) => (
                <div key={snip.id} className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setCodeSnippets((prev) => prev.filter((s) => s.id !== snip.id))
                    }
                    className="absolute right-14 top-3.5 z-10 text-muted hover:text-rose-400 cursor-pointer"
                    aria-label={`Remove snippet ${snip.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <CodeBlock title={snip.title} language={snip.language} code={snip.code} />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Attachments + Linked Tasks */}
        <div className="space-y-5">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
                <Paperclip className="h-4 w-4 text-amber-400" />
                Images &amp; Attachments ({allDisplayedAttachments.length})
              </h3>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                accept="image/*,.pdf,.txt,.md,.csv,.json,.log"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Attach
              </Button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFiles(e.dataTransfer.files);
              }}
              className={`rounded-xl border border-dashed px-4 py-5 text-center text-xs transition-colors ${
                dragOver
                  ? 'border-indigo-400 bg-indigo-500/10 text-primary'
                  : 'border-subtle text-muted'
              }`}
            >
              Drag &amp; drop images, PDFs, logs, or Markdown files here (max 5 MB each, stored locally in IndexedDB).
            </div>

            {allDisplayedAttachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {allDisplayedAttachments.map((att) => {
                  const isImg = att.mimeType.startsWith('image/');
                  return (
                    <div
                      key={att.key}
                      className="flex items-center gap-2.5 rounded-lg border border-subtle bg-surface-elevated p-2"
                    >
                      {isImg ? (
                        <img
                          src={att.dataUrl}
                          alt={att.name}
                          className="h-10 w-10 rounded object-cover shrink-0 bg-canvas"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded bg-surface flex items-center justify-center shrink-0 text-muted">
                          <Paperclip className="h-4 w-4" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-primary truncate">{att.name}</p>
                        <p className="text-[10px] text-muted">{formatFileSize(att.size)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (att.existing) {
                            await deleteAttachment(att.existing.id);
                          } else {
                            setPendingAttachments((prev) =>
                              prev.filter((p) => p.tempId !== att.key),
                            );
                          }
                        }}
                        className="p-1 text-muted hover:text-rose-400 cursor-pointer"
                        aria-label={`Remove ${att.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Link2 className="h-4 w-4 text-emerald-400" />
              Connected Tasks ({linkedTaskIds.length})
            </h3>
            {projectTasks.length === 0 ? (
              <p className="text-xs text-muted">
                No tasks in this project yet. Create tasks to link them with journal entries.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {projectTasks.map((task) => {
                  const checked = linkedTaskIds.includes(task.id);
                  return (
                    <label
                      key={task.id}
                      className="flex items-center gap-2.5 rounded-lg border border-subtle bg-surface-elevated/60 px-3 py-2 text-xs cursor-pointer hover:border-strong"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setLinkedTaskIds((prev) =>
                            checked ? prev.filter((tid) => tid !== task.id) : [...prev, task.id],
                          )
                        }
                        className="accent-indigo-500"
                      />
                      <span
                        className={`flex-1 truncate ${
                          task.status === 'completed' ? 'line-through text-muted' : 'text-primary'
                        }`}
                      >
                        {task.title}
                      </span>
                      <span className="text-[10px] font-mono text-muted">{task.priority}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </form>
  );
}
