import type { Priority, Task } from './model.ts';

export const PRIORITY_RANK: Record<Priority, number> = { critical: 0, high: 1, medium: 2, low: 3 };

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Earlier due dates first; tasks without a due date come last. */
function compareDueDates(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return compareText(a, b);
}

/**
 * Deterministic task order: priority (critical first), then due date, then creation time, then ID.
 * Equal tasks never depend on input order, so lists are stable across requests.
 */
export function compareTasks(a: Task, b: Task): number {
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    || compareDueDates(a.dueDate, b.dueDate)
    || compareText(a.createdAt, b.createdAt)
    || compareText(a.id, b.id);
}

export function sortTasks(tasks: readonly Task[]): Task[] {
  return [...tasks].sort(compareTasks);
}
