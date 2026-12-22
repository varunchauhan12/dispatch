import { badRequest } from './errors.ts';

export const MAX_LABELS = 5;
const LABEL = /^[a-z0-9][a-z0-9-]{0,23}$/;

/** Labels are lowercase slugs ("bug", "needs-design"), at most five per task, without duplicates. */
export function normalizeLabels(input: unknown): string[] {
  if (input === undefined) return [];
  if (!Array.isArray(input)) throw badRequest('invalid_labels', 'Labels must be an array of strings.');
  const labels: string[] = [];
  for (const value of input) {
    if (typeof value !== 'string') throw badRequest('invalid_labels', 'Labels must be strings.');
    const label = value.trim().toLowerCase();
    if (!LABEL.test(label)) throw badRequest('invalid_labels', `"${value}" is not a valid label. Use 1–24 letters, digits or dashes.`);
    if (!labels.includes(label)) labels.push(label);
  }
  if (labels.length > MAX_LABELS) throw badRequest('invalid_labels', `A task can have at most ${MAX_LABELS} labels.`);
  return labels;
}

export interface LabelChange {
  add?: unknown;
  remove?: unknown;
}

/**
 * Applies additions and removals to a task's labels. Removals win over additions of the same label,
 * existing order is kept, new labels are appended, and the five-label limit applies to the result.
 */
export function applyLabelChange(current: readonly string[], change: LabelChange): string[] {
  if (change.add === undefined && change.remove === undefined) throw badRequest('invalid_labels', 'Send add, remove or both.');
  const add = normalizeLabels(change.add);
  const remove = new Set(normalizeLabels(change.remove));
  const next = [...current, ...add.filter((label) => !current.includes(label))].filter((label) => !remove.has(label));
  if (next.length > MAX_LABELS) throw badRequest('invalid_labels', `A task can have at most ${MAX_LABELS} labels.`);
  return next;
}

/** How many tasks use each label, most used first, then alphabetically. */
export function labelUsage(tasks: readonly { labels: readonly string[] }[]): { label: string; tasks: number }[] {
  const counts = new Map<string, number>();
  for (const task of tasks) for (const label of task.labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts].map(([label, count]) => ({ label, tasks: count }))
    .sort((a, b) => b.tasks - a.tasks || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
}
