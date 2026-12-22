import { conflict } from './errors.ts';
import type { Status } from './model.ts';

/**
 * The task workflow. Work must pass review before it is done, a done task can be reopened,
 * and cancellation is final.
 */
const ALLOWED: Record<Status, readonly Status[]> = {
  todo: ['in_progress', 'cancelled'],
  in_progress: ['todo', 'in_review', 'cancelled'],
  in_review: ['in_progress', 'done', 'cancelled'],
  done: ['in_progress'],
  cancelled: [],
};

export function allowedTransitions(from: Status): readonly Status[] {
  return ALLOWED[from];
}

export function canTransition(from: Status, to: Status): boolean {
  return from !== to && ALLOWED[from].includes(to);
}

export function assertTransition(from: Status, to: Status): void {
  if (!canTransition(from, to)) throw conflict('invalid_transition', `A task cannot move from ${from} to ${to}.`);
}
