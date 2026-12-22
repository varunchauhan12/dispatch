import { PRIORITIES, type Priority, type Task } from './model.ts';

export interface CompletionStats {
  total: number;
  open: number;
  done: number;
  cancelled: number;
  /** Done as a percentage of tasks that were not cancelled, rounded to one decimal. 0 when there are none. */
  completionRate: number;
  overdue: number;
  byPriority: Record<Priority, { total: number; done: number }>;
}

/** `today` is a YYYY-MM-DD calendar date, passed in so results are deterministic. */
export function completionStats(tasks: readonly Task[], today: string): CompletionStats {
  const done = tasks.filter((task) => task.status === 'done').length;
  const cancelled = tasks.filter((task) => task.status === 'cancelled').length;
  const counted = tasks.length - cancelled;
  const open = counted - done;
  const byPriority = Object.fromEntries(PRIORITIES.map((priority) => [priority, { total: 0, done: 0 }])) as CompletionStats['byPriority'];
  for (const task of tasks) {
    if (task.status === 'cancelled') continue;
    byPriority[task.priority].total++;
    if (task.status === 'done') byPriority[task.priority].done++;
  }
  const overdue = tasks.filter((task) => task.dueDate !== null && task.dueDate < today && task.status !== 'done' && task.status !== 'cancelled').length;
  return { total: tasks.length, open, done, cancelled, completionRate: counted ? Math.round((done / counted) * 1000) / 10 : 0, overdue, byPriority };
}
