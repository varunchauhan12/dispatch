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
