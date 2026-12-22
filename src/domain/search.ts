import type { Priority, Status, Task } from './model.ts';
import { sortTasks } from './sorting.ts';

export interface TaskQuery {
  status?: readonly Status[];
  priority?: readonly Priority[];
  /** A user ID, or null for unassigned tasks. */
  assigneeId?: string | null;
  label?: string;
  text?: string;
}

/** Lowercase, accents removed ("Café" → "cafe"), whitespace collapsed. */
export function normalizeText(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Splits a query into terms. "Quoted phrases" stay together; everything else splits on whitespace.
 * An unmatched quote is treated as an ordinary character boundary.
 */
export function searchTerms(text: string): string[] {
  const terms: string[] = [];
  for (const match of normalizeText(text).matchAll(/"([^"]*)"|(\S+)/g)) {
    const term = (match[1] ?? match[2] ?? '').replace(/"/g, '').trim();
    if (term) terms.push(term);
  }
  return terms;
}

/** Every term must appear in the title, the description or a label (AND across terms). */
function matchesText(task: Task, text: string): boolean {
  const terms = searchTerms(text);
  if (!terms.length) return true;
  const haystack = [task.title, task.description, ...task.labels].map(normalizeText).join('\n');
  return terms.every((term) => haystack.includes(term));
}

export function matchesQuery(task: Task, query: TaskQuery): boolean {
  if (query.status?.length && !query.status.includes(task.status)) return false;
  if (query.priority?.length && !query.priority.includes(task.priority)) return false;
  if (query.assigneeId !== undefined && task.assigneeId !== query.assigneeId) return false;
  if (query.label !== undefined && !task.labels.includes(query.label.trim().toLowerCase())) return false;
  return query.text === undefined || matchesText(task, query.text);
}

/** Filters, then returns matches in the standard deterministic order. */
export function searchTasks(tasks: readonly Task[], query: TaskQuery): Task[] {
  return sortTasks(tasks.filter((task) => matchesQuery(task, query)));
}
