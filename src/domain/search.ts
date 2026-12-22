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

function matchesText(task: Task, text: string): boolean {
  const needle = text.trim().toLowerCase();
  if (!needle) return true;
  return task.title.toLowerCase().includes(needle) || task.description.toLowerCase().includes(needle);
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
