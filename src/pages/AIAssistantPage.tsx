import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  BookPlus,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { db } from '../db/database';
import { createJournalEntry, deleteAIInsight, saveAIInsight } from '../db/repository';
import {
  AI_ACTIONS,
  isLocalEndpoint,
  loadAIConfig,
  runAIAction,
  saveAIConfig,
  testProviderConnection,
  type AIConfig,
  type AIConnectionResult,
} from '../services/ai';
import type { AIActionType, AIProviderType } from '../types/models';
import { formatDateTime } from '../utils/dates';
import { Badge, Button, Card, inputClass, labelClass } from '../components/ui/primitives';
import { MarkdownRenderer } from '../components/ui/MarkdownRenderer';
import { useToast } from '../context/ToastContext';

export function AIAssistantPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], []);
  const savedInsights = useLiveQuery(
    () => db.aiInsights.orderBy('createdAt').reverse().toArray(),
    [],
    [],
  );

  const [config, setConfig] = useState<AIConfig>(loadAIConfig);
  const [connection, setConnection] = useState<AIConnectionResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [showSetup, setShowSetup] = useState(false);

  const [action, setAction] = useState<AIActionType>(
    (params.get('action') as AIActionType) || 'summarize',
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    params.get('project') || 'all',
  );
  const [selectedEntryId, setSelectedEntryId] = useState<string>(
    params.get('entry') || '',
  );
  const [roughNotes, setRoughNotes] = useState('');

  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState('');
  const [outputMeta, setOutputMeta] = useState<{ provider: string; model: string; summary: string } | null>(null);
  const [runError, setRunError] = useState('');
  const [copied, setCopied] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const activeAction = AI_ACTIONS.find((a) => a.id === action) ?? AI_ACTIONS[0];

  const scopedEntries = useMemo(() => {
    const list =
      selectedProjectId === 'all'
        ? entries
        : entries.filter((e) => e.projectId === selectedProjectId);
    return [...list].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [entries, selectedProjectId]);

  const activeEndpointUrl =
    config.provider === 'ollama'
      ? config.ollamaUrl
      : config.provider === 'openai_compatible'
        ? config.openaiCompatUrl
        : '';

  const nonLocalWarning =
    activeEndpointUrl.trim() && !isLocalEndpoint(activeEndpointUrl);

  const updateConfig = (patch: Partial<AIConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAIConfig(next);
      return next;
    });
  };

  const handleTest = async (cfg = config) => {
    setTesting(true);
    try {
      const res = await testProviderConnection(cfg);
      setConnection(res);
      if (res.available && res.models.length > 0) {
        if (cfg.provider === 'ollama' && !cfg.ollamaModel) {
          updateConfig({ ollamaModel: res.models[0] });
        } else if (cfg.provider === 'openai_compatible' && !cfg.openaiCompatModel) {
          updateConfig({ openaiCompatModel: res.models[0] });
        }
      }
    } finally {
      setTesting(false);
    }
  };

  useEffect(() => {
    handleTest(config);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.provider]);

  const handleRun = async () => {
    setRunError('');
    setOutput('');
    setOutputMeta(null);

    if (action === 'organize_docs' && !roughNotes.trim() && !selectedEntryId) {
      setRunError('Paste rough notes or choose an existing entry to organize.');
      return;
    }

    const project =
      selectedProjectId !== 'all' ? projects.find((p) => p.id === selectedProjectId) ?? null : null;
    const selectedEntry = selectedEntryId
      ? entries.find((e) => e.id === selectedEntryId) ?? null
      : null;
    const scopedTasks =
      selectedProjectId !== 'all'
        ? tasks.filter((t) => t.projectId === selectedProjectId)
        : tasks;
    const scopedMilestones =
      selectedProjectId !== 'all'
        ? milestones.filter((m) => m.projectId === selectedProjectId)
        : milestones;

    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);

    try {
      const res = await runAIAction(
        config,
        {
          action,
          project,
          entries: scopedEntries,
          selectedEntry,
          tasks: scopedTasks,
          milestones: scopedMilestones,
          roughNotes,
        },
        controller.signal,
      );

      setOutput(res.text);
      setOutputMeta({
        provider: res.provider,
        model: res.model,
        summary: res.promptSummary,
      });

      await saveAIInsight({
        projectId: project?.id ?? null,
        action,
        provider: res.provider,
        model: res.model,
        promptSummary: res.promptSummary,
        output: res.text,
      });

      notify('Local AI insight generated', 'success', res.model);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setRunError('Generation cancelled.');
      } else {
        setRunError(err instanceof Error ? err.message : 'Local AI request failed.');
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  };

  const handleSaveAsEntry = async () => {
    if (!output) return;
    const targetProject =
      selectedProjectId !== 'all' ? selectedProjectId : projects[0]?.id;
    if (!targetProject) {
      notify('Create a project first before saving as a journal entry', 'error');
      return;
    }
    const saved = await createJournalEntry({
      projectId: targetProject,
      title: `AI: ${outputMeta?.summary || activeAction.label}`,
      content: `${output}\n\n---\n*Generated locally via ${outputMeta?.provider} (${outputMeta?.model}).*`,
      entryType: action === 'organize_docs' ? 'general_notes' : 'research',
      category: 'AI Insight',
      tags: ['ai-generated', action.replace(/_/g, '-')],
      codeSnippets: [],
      linkedTaskIds: [],
      date: new Date().toISOString(),
    });
    notify('Saved as journal entry', 'success');
    navigate(`/journal/${saved.id}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-primary">Local AI Assistant</h2>
          <p className="mt-1 text-sm text-secondary">
            100% optional, $0 local inference powered by Ollama, LM Studio / llama.cpp, or Browser Built-in AI.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setShowSetup((v) => !v)}>
          <Cpu className="h-4 w-4" />
          {showSetup ? 'Hide Provider Setup' : 'Configure Local AI'}
        </Button>
      </div>

      {/* Honest Provider Status Bar */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`mt-1 h-2.5 w-2.5 rounded-full shrink-0 ${
              connection?.available ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-primary">
                {connection?.available ? 'Local AI Connected' : 'Local AI Offline (Optional)'}
              </span>
              <Badge className="bg-surface-elevated border-subtle text-secondary">
                {config.provider === 'ollama'
                  ? 'Ollama'
                  : config.provider === 'openai_compatible'
                    ? 'OpenAI-Compatible Local'
                    : 'Browser Built-in AI'}
              </Badge>
            </div>
            <p className="text-xs text-secondary mt-0.5">
              {testing
                ? 'Probing local provider…'
                : connection?.message || 'Click "Test Connection" to check your local model runtime.'}
            </p>
            {connection?.hint && (
              <p className="text-[11px] font-mono text-muted mt-1">{connection.hint}</p>
            )}
          </div>
        </div>

        <Button variant="secondary" size="sm" onClick={() => handleTest()} disabled={testing}>
          <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
          Test Connection
        </Button>
      </Card>

      {/* Setup Drawer */}
      {showSetup && (
        <Card className="p-5 space-y-4 border-indigo-500/30">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            Zero paid APIs · No cloud API keys · BuildJournal never fakes AI responses
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { id: 'ollama', title: 'Ollama (Recommended)', desc: 'Free local CLI & model runner' },
              {
                id: 'openai_compatible',
                title: 'LM Studio / llama.cpp',
                desc: 'Any local /v1 server',
              },
              {
                id: 'browser_ai',
                title: 'Browser Built-in AI',
                desc: 'On-device Chrome/Edge Prompt API',
              },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => updateConfig({ provider: p.id as AIProviderType })}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  config.provider === p.id
                    ? 'bg-indigo-600/15 border-indigo-500/40'
                    : 'bg-surface-elevated border-subtle hover:border-strong'
                }`}
              >
                <div className="text-sm font-semibold text-primary">{p.title}</div>
                <div className="text-xs text-muted mt-0.5">{p.desc}</div>
              </button>
            ))}
          </div>

          {config.provider === 'ollama' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ollama-url" className={labelClass}>
                  Ollama Base URL
                </label>
                <input
                  id="ollama-url"
                  type="url"
                  value={config.ollamaUrl}
                  onChange={(e) => updateConfig({ ollamaUrl: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="ollama-model" className={labelClass}>
                  Model Name
                </label>
                {connection?.provider === 'ollama' && connection.models.length > 0 ? (
                  <select
                    id="ollama-model"
                    value={config.ollamaModel}
                    onChange={(e) => updateConfig({ ollamaModel: e.target.value })}
                    className={inputClass}
                  >
                    {connection.models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="ollama-model"
                    type="text"
                    value={config.ollamaModel}
                    onChange={(e) => updateConfig({ ollamaModel: e.target.value })}
                    placeholder="e.g., llama3.2 or qwen2.5-coder:7b"
                    className={inputClass}
                  />
                )}
              </div>
            </div>
          )}

          {config.provider === 'openai_compatible' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="oai-url" className={labelClass}>
                  Local Server Base URL
                </label>
                <input
                  id="oai-url"
                  type="url"
                  value={config.openaiCompatUrl}
                  onChange={(e) => updateConfig({ openaiCompatUrl: e.target.value })}
                  placeholder="http://localhost:1234/v1"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="oai-model" className={labelClass}>
                  Loaded Model ID
                </label>
                {connection?.provider === 'openai_compatible' && connection.models.length > 0 ? (
                  <select
                    id="oai-model"
                    value={config.openaiCompatModel}
                    onChange={(e) => updateConfig({ openaiCompatModel: e.target.value })}
                    className={inputClass}
                  >
                    {connection.models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="oai-model"
                    type="text"
                    value={config.openaiCompatModel}
                    onChange={(e) => updateConfig({ openaiCompatModel: e.target.value })}
                    placeholder="local-model"
                    className={inputClass}
                  />
                )}
              </div>
            </div>
          )}

          {nonLocalWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 light:text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                This endpoint is not localhost. Only use endpoints you own and trust, so your journal entries stay private.
              </span>
            </div>
          )}

          <div className="rounded-lg bg-surface-elevated border border-subtle p-3 text-[11px] font-mono text-secondary space-y-1">
            <p className="font-sans font-semibold text-primary text-xs">
              Quick Ollama CORS Setup (run once in your terminal):
            </p>
            <p className="break-all">
              OLLAMA_ORIGINS="https://patatatat.github.io,http://localhost:5173" ollama serve
            </p>
            <p className="break-all text-muted">
              # Windows PowerShell: $env:OLLAMA_ORIGINS="https://patatatat.github.io,http://localhost:5173"; ollama serve
            </p>
          </div>
        </Card>
      )}

      {/* Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Action picker */}
        <div className="lg:col-span-4 space-y-2">
          {AI_ACTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAction(item.id)}
              className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                action === item.id
                  ? 'bg-indigo-600/15 border-indigo-500/40 text-primary'
                  : 'bg-surface border-subtle hover:border-strong text-secondary'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles
                  className={`h-3.5 w-3.5 shrink-0 ${
                    action === item.id ? 'text-indigo-400' : 'text-muted'
                  }`}
                />
                <span className="text-xs font-semibold text-primary">{item.label}</span>
              </div>
              <p className="mt-1 text-[11px] text-secondary leading-snug">{item.description}</p>
            </button>
          ))}
        </div>

        {/* Runner & Output */}
        <div className="lg:col-span-8 space-y-4">
          <Card className="p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-primary">{activeAction.label}</h3>
              <p className="text-xs text-secondary mt-0.5">{activeAction.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ai-project" className={labelClass}>
                  Project Scope
                </label>
                <select
                  id="ai-project"
                  value={selectedProjectId}
                  onChange={(e) => {
                    setSelectedProjectId(e.target.value);
                    setSelectedEntryId('');
                  }}
                  className={inputClass}
                >
                  <option value="all">All Projects</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {(activeAction.needsEntry || action === 'organize_docs') && (
                <div>
                  <label htmlFor="ai-entry" className={labelClass}>
                    {action === 'explain_decision'
                      ? 'Decision Entry'
                      : 'Specific Entry (optional)'}
                  </label>
                  <select
                    id="ai-entry"
                    value={selectedEntryId}
                    onChange={(e) => setSelectedEntryId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">
                      {action === 'explain_decision'
                        ? 'Latest Technical Decision'
                        : 'Use recent project entries'}
                    </option>
                    {scopedEntries.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {action === 'organize_docs' && (
              <div>
                <label htmlFor="ai-notes" className={labelClass}>
                  Rough Development Notes
                </label>
                <textarea
                  id="ai-notes"
                  rows={5}
                  value={roughNotes}
                  onChange={(e) => setRoughNotes(e.target.value)}
                  placeholder="Paste messy bullet points, debug notes, or thoughts to convert into structured Markdown docs…"
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!running ? (
                <Button
                  variant="primary"
                  onClick={handleRun}
                  disabled={!connection?.available && config.provider === 'browser_ai'}
                >
                  <Play className="h-4 w-4" />
                  Run Locally
                </Button>
              ) : (
                <Button
                  variant="danger"
                  onClick={() => abortRef.current?.abort()}
                >
                  <Square className="h-4 w-4" />
                  Stop
                </Button>
              )}
              {!connection?.available && (
                <span className="text-[11px] text-muted">
                  Connect a local AI provider above to run this action. Rest of BuildJournal works normally offline.
                </span>
              )}
            </div>

            {runError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300 light:text-rose-700">
                {runError}
              </div>
            )}

            {output && (
              <div className="space-y-3 pt-3 border-t border-subtle">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Generated by {outputMeta?.provider} ({outputMeta?.model})
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await navigator.clipboard.writeText(output);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={handleSaveAsEntry}>
                      <BookPlus className="h-3.5 w-3.5" />
                      Save as Entry
                    </Button>
                  </div>
                </div>
                <div className="rounded-xl border border-subtle bg-surface-elevated/50 p-4">
                  <MarkdownRenderer content={output} />
                </div>
              </div>
            )}
          </Card>

          {/* Saved Insights History */}
          {savedInsights.length > 0 && (
            <Card className="p-4 space-y-3">
              <h3 className="text-sm font-semibold text-primary">
                Saved Local AI Insights ({savedInsights.length})
              </h3>
              <div className="space-y-2">
                {savedInsights.slice(0, 6).map((ins) => (
                  <div
                    key={ins.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-surface-elevated/60 px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOutput(ins.output);
                        setOutputMeta({
                          provider: ins.provider,
                          model: ins.model,
                          summary: ins.promptSummary,
                        });
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-medium text-primary truncate">
                        {ins.promptSummary}
                      </p>
                      <p className="text-[10px] text-muted">
                        {ins.provider} · {ins.model} · {formatDateTime(ins.createdAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAIInsight(ins.id)}
                      className="text-muted hover:text-rose-400 p-1 cursor-pointer"
                      aria-label="Delete insight"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
