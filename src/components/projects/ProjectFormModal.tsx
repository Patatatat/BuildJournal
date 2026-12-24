import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  PROJECT_COLORS,
  PROJECT_STATUS_META,
  type Project,
  type ProjectStatus,
} from '../../types/models';
import { createProject, updateProject } from '../../db/repository';
import { projectInputSchema } from '../../utils/validation';
import { Button, Modal, inputClass, labelClass } from '../ui/primitives';
import { useToast } from '../../context/ToastContext';

export function ProjectFormModal({
  open,
  onClose,
  project,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  project?: Project | null;
  onSaved?: (project: Project) => void;
}) {
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Web App');
  const [status, setStatus] = useState<ProjectStatus>('in_progress');
  const [repoUrl, setRepoUrl] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [goals, setGoals] = useState<string[]>([]);
  const [newGoal, setNewGoal] = useState('');
  const [manualProgress, setManualProgress] = useState(false);
  const [progressOverride, setProgressOverride] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (project) {
      setName(project.name);
      setDescription(project.description);
      setCategory(project.category);
      setStatus(project.status);
      setRepoUrl(project.repoUrl);
      setColor(project.color);
      setGoals(project.goals);
      setManualProgress(project.progressOverride !== null);
      setProgressOverride(project.progressOverride ?? 0);
    } else {
      setName('');
      setDescription('');
      setCategory('Web App');
      setStatus('in_progress');
      setRepoUrl('');
      setColor(PROJECT_COLORS[0]);
      setGoals([]);
      setManualProgress(false);
      setProgressOverride(0);
    }
    setNewGoal('');
    setError('');
  }, [open, project]);

  const addGoal = () => {
    const trimmed = newGoal.trim();
    if (!trimmed) return;
    setGoals((prev) => [...prev, trimmed]);
    setNewGoal('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const payload = {
      name,
      description,
      category: category.trim() || 'General',
      status,
      repoUrl,
      color,
      goals,
      progressOverride: manualProgress ? progressOverride : null,
    };

    const validation = projectInputSchema.safeParse(payload);
    if (!validation.success) {
      setError(validation.error.issues[0]?.message ?? 'Please check the form fields.');
      return;
    }

    setSaving(true);
    try {
      const saved = project
        ? await updateProject(project.id, validation.data)
        : await createProject(validation.data);
      notify(project ? 'Project updated' : 'Project created', 'success', saved.name);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? 'Edit Project' : 'Create Project'}
      description="Organize journal entries, tasks, milestones, and technical decisions."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 light:text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="proj-name" className={labelClass}>
            Project Name *
          </label>
          <input
            id="proj-name"
            type="text"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., PulseKV Storage Engine"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="proj-desc" className={labelClass}>
            Description
          </label>
          <textarea
            id="proj-desc"
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What are you building and why?"
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="proj-category" className={labelClass}>
              Category
            </label>
            <input
              id="proj-category"
              type="text"
              maxLength={60}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Systems, Web App, CLI, AI..."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="proj-status" className={labelClass}>
              Status
            </label>
            <select
              id="proj-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className={inputClass}
            >
              {(Object.keys(PROJECT_STATUS_META) as ProjectStatus[]).map((key) => (
                <option key={key} value={key}>
                  {PROJECT_STATUS_META[key].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="proj-repo" className={labelClass}>
            GitHub Repository URL
          </label>
          <input
            id="proj-repo"
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/username/repository"
            className={inputClass}
          />
        </div>

        <div>
          <span className={labelClass}>Accent Color</span>
          <div className="flex flex-wrap gap-2">
            {PROJECT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                aria-label={`Select color ${hex}`}
                className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                  color === hex ? 'ring-2 ring-offset-2 ring-indigo-400 scale-110 ring-offset-[var(--bg-surface)]' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        <div>
          <span className={labelClass}>Project Goals</span>
          <div className="flex gap-2">
            <input
              type="text"
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addGoal();
                }
              }}
              placeholder="Add a goal and press Enter…"
              className={inputClass}
            />
            <Button type="button" variant="secondary" onClick={addGoal}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
          {goals.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {goals.map((goal, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-lg bg-surface-elevated border border-subtle px-3 py-1.5 text-xs text-primary"
                >
                  <span className="truncate">{goal}</span>
                  <button
                    type="button"
                    onClick={() => setGoals((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-muted hover:text-rose-400 cursor-pointer shrink-0"
                    aria-label="Remove goal"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-subtle bg-surface-elevated/60 p-3">
          <label className="flex items-center gap-2 text-xs text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={manualProgress}
              onChange={(e) => setManualProgress(e.target.checked)}
              className="rounded accent-indigo-500"
            />
            Override automatic progress calculation
          </label>
          {manualProgress && (
            <div className="mt-3 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                value={progressOverride}
                onChange={(e) => setProgressOverride(Number(e.target.value))}
                className="flex-1 accent-indigo-500"
              />
              <span className="text-xs font-mono text-primary w-10 text-right">
                {progressOverride}%
              </span>
            </div>
          )}
          {!manualProgress && (
            <p className="mt-1 text-[11px] text-muted">
              Progress is automatically computed from completed tasks (or milestones if no tasks exist).
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-subtle">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : project ? 'Save Changes' : 'Create Project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
