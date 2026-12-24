import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Database,
  Download,
  HardDrive,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { db } from '../db/database';
import { clearAllData, getStorageStats } from '../db/repository';
import { loadSampleData, SEED_FLAG_KEY } from '../db/seed';
import {
  downloadFullBackupJson,
  downloadProjectJson,
  downloadProjectMarkdown,
  importBackup,
  parseBackupJson,
} from '../services/exportImport';
import type { BuildJournalBackup } from '../types/models';
import { formatFileSize } from '../utils/dates';
import { useTheme, type ThemePreference } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  Button,
  Card,
  ConfirmDialog,
  Modal,
  inputClass,
} from '../components/ui/primitives';

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const [selectedExportProject, setSelectedExportProject] = useState('');
  const [stats, setStats] = useState<Awaited<ReturnType<typeof getStorageStats>> | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BuildJournalBackup | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const refreshStats = async () => {
    setStats(await getStorageStats());
  };

  useEffect(() => {
    refreshStats();
  }, [projects.length]);

  useEffect(() => {
    if (!selectedExportProject && projects.length > 0) {
      setSelectedExportProject(projects[0].id);
    }
  }, [selectedExportProject, projects]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseBackupJson(text);
      setPendingBackup(backup);
      setImportMode(backup.scope === 'full' ? 'merge' : 'merge');
    } catch (err) {
      notify(
        'Invalid backup file',
        'error',
        err instanceof Error ? err.message : 'Could not parse JSON backup.',
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingBackup) return;
    try {
      const summary = await importBackup(pendingBackup, importMode);
      notify(
        `Backup ${importMode === 'replace' ? 'restored' : 'merged'}`,
        'success',
        `${summary.projects} projects, ${summary.entries} entries, ${summary.tasks} tasks.`,
      );
      setPendingBackup(null);
      await refreshStats();
    } catch (err) {
      notify('Import failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleClearAll = async () => {
    await clearAllData();
    try {
      localStorage.setItem(SEED_FLAG_KEY, '1');
    } catch {
      // ignore
    }
    notify('All local data cleared', 'info');
    await refreshStats();
  };

  const handleReloadSample = async () => {
    await loadSampleData();
    notify('Sample data loaded', 'success');
    await refreshStats();
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-primary">Settings &amp; Data</h2>
        <p className="mt-1 text-sm text-secondary">
          Customize appearance, export/import your data, and inspect local browser storage.
        </p>
      </div>

      {/* Appearance */}
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-semibold text-primary">Appearance</h3>
        <div className="grid grid-cols-3 gap-2.5 max-w-md">
          {(
            [
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'system', label: 'System', icon: Monitor },
            ] as Array<{ id: ThemePreference; label: string; icon: typeof Moon }>
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id)}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors ${
                theme === id
                  ? 'bg-indigo-600/15 border-indigo-500/40 text-indigo-300 light:text-indigo-700'
                  : 'bg-surface-elevated border-subtle text-secondary hover:text-primary'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* Local-First Privacy & Storage */}
      <Card className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <HardDrive className="h-4 w-4 text-emerald-400" />
              Local Storage &amp; Privacy
            </h3>
            <p className="text-xs text-secondary mt-0.5">
              All projects, journal entries, attachments, tasks, and milestones live exclusively inside your browser&apos;s IndexedDB. Nothing is transmitted to any external server.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={refreshStats}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {[
            { label: 'Projects', value: stats?.projects ?? 0 },
            { label: 'Entries', value: stats?.entries ?? 0 },
            { label: 'Attachments', value: stats?.attachments ?? 0 },
            { label: 'Milestones', value: stats?.milestones ?? 0 },
            { label: 'Tasks', value: stats?.tasks ?? 0 },
            { label: 'AI Insights', value: stats?.aiInsights ?? 0 },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg bg-surface-elevated border border-subtle p-3 text-center"
            >
              <div className="text-lg font-bold font-mono text-primary">{item.value}</div>
              <div className="text-[10px] text-muted uppercase tracking-wider mt-0.5">
                {item.label}
              </div>
            </div>
          ))}
        </div>

        {stats?.usageBytes !== null && stats?.usageBytes !== undefined && (
          <p className="text-xs text-muted">
            Estimated browser storage used:{' '}
            <span className="font-mono text-primary">{formatFileSize(stats.usageBytes)}</span>
            {stats.quotaBytes ? ` of ${formatFileSize(stats.quotaBytes)}` : ''}
          </p>
        )}

        <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          $0 infrastructure · Zero tracking analytics · Zero cloud accounts required
        </div>
      </Card>

      {/* Export, Backup & Import */}
      <Card className="p-5 space-y-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Database className="h-4 w-4 text-indigo-400" />
            Export, Backup &amp; Import
          </h3>
          <p className="text-xs text-secondary mt-0.5">
            You own your data. Export individual projects as Markdown or JSON, or create a full database backup you can restore anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-subtle bg-surface-elevated/60 p-4 space-y-3">
            <h4 className="text-xs font-semibold text-primary uppercase tracking-wider">
              Full Database Backup
            </h4>
            <p className="text-xs text-secondary">
              Downloads every project, entry, attachment, task, milestone, and insight as a single JSON file.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={async () => {
                  await downloadFullBackupJson();
                  notify('Full backup downloaded', 'success');
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Export Full Backup (.json)
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileSelect}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Import Backup (.json)
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-subtle bg-surface-elevated/60 p-4 space-y-3">
            <h4 className="text-xs font-semibold text-primary uppercase tracking-wider">
              Project-Specific Export
            </h4>
            <select
              value={selectedExportProject}
              onChange={(e) => setSelectedExportProject(e.target.value)}
              aria-label="Select project to export"
              className={`${inputClass} py-1.5 text-xs`}
              disabled={projects.length === 0}
            >
              {projects.length === 0 ? (
                <option value="">No projects available</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!selectedExportProject}
                onClick={async () => {
                  const p = projects.find((item) => item.id === selectedExportProject);
                  if (!p) return;
                  await downloadProjectMarkdown(p);
                  notify('Project exported as Markdown', 'success', p.name);
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Markdown (.md)
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!selectedExportProject}
                onClick={async () => {
                  const p = projects.find((item) => item.id === selectedExportProject);
                  if (!p) return;
                  await downloadProjectJson(p);
                  notify('Project exported as JSON', 'success', p.name);
                }}
              >
                <Download className="h-3.5 w-3.5" />
                JSON (.json)
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* AI Config shortcut */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            Local AI Provider Settings
          </h3>
          <p className="text-xs text-secondary mt-0.5">
            Configure Ollama, LM Studio / llama.cpp, or Browser Built-in AI directly in the AI Assistant workspace.
          </p>
        </div>
        <Link to="/ai">
          <Button variant="secondary" size="sm">
            Open AI Setup
          </Button>
        </Link>
      </Card>

      {/* Data Management */}
      <Card className="p-5 space-y-3 border-rose-500/20">
        <h3 className="text-sm font-semibold text-primary">Sample Data &amp; Reset</h3>
        <p className="text-xs text-secondary">
          Load demo developer projects to explore BuildJournal, or wipe your local database to start fresh.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleReloadSample}>
            Load Sample Projects
          </Button>
          <Button variant="danger" size="sm" onClick={() => setClearConfirmOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" />
            Clear All Local Data
          </Button>
        </div>
      </Card>

      {/* Import Preview Modal */}
      <Modal
        open={Boolean(pendingBackup)}
        onClose={() => setPendingBackup(null)}
        title="Confirm Backup Import"
        description="Preview backup contents before writing to IndexedDB."
        size="md"
      >
        {pendingBackup && (
          <div className="space-y-4">
            <div className="rounded-lg bg-surface-elevated border border-subtle p-3 text-xs space-y-1">
              <p className="text-primary font-medium">
                Scope: {pendingBackup.scope === 'full' ? 'Full Database Backup' : 'Project Export'}
              </p>
              <p className="text-muted">Exported: {pendingBackup.exportedAt}</p>
              <div className="pt-2 grid grid-cols-2 gap-1 text-secondary font-mono">
                <span>Projects: {pendingBackup.data.projects.length}</span>
                <span>Entries: {pendingBackup.data.entries.length}</span>
                <span>Milestones: {pendingBackup.data.milestones.length}</span>
                <span>Tasks: {pendingBackup.data.tasks.length}</span>
                <span>Attachments: {pendingBackup.data.attachments.length}</span>
                <span>Insights: {pendingBackup.data.aiInsights.length}</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-start gap-2.5 rounded-lg border border-subtle p-3 cursor-pointer">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="mt-0.5 accent-indigo-500"
                />
                <div className="text-xs">
                  <div className="font-medium text-primary">Merge with existing data (Recommended)</div>
                  <div className="text-muted">Adds new items and updates records with matching IDs.</div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 p-3 cursor-pointer">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="mt-0.5 accent-rose-500"
                />
                <div className="text-xs">
                  <div className="font-medium text-rose-400">Replace all local data</div>
                  <div className="text-muted">Wipes current IndexedDB records before importing.</div>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-subtle">
              <Button variant="secondary" onClick={() => setPendingBackup(null)}>
                Cancel
              </Button>
              <Button
                variant={importMode === 'replace' ? 'danger' : 'primary'}
                onClick={handleConfirmImport}
              >
                {importMode === 'replace' ? 'Replace & Import' : 'Merge Backup'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={handleClearAll}
        title="Clear all local data?"
        message="This permanently removes every project, journal entry, attachment, milestone, task, and AI insight from your browser. Export a backup first if you want to keep your records."
        confirmLabel="Clear Everything"
      />
    </div>
  );
}
