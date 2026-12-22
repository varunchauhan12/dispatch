import { conflict } from './errors.ts';
import type { Status } from './model.ts';

/** The delivery flow, in order. Cancellation sits outside it. */
const FLOW: readonly Status[] = ['todo', 'in_progress', 'in_review', 'done'];

/**
 * Workflow rules, expressed on the flow instead of a hand-maintained table: a task may move forward,
 * step back one stage, or be cancelled until it is done. Cancellation is final.
 */
export function canTransition(from: Status, to: Status): boolean {
  if (from === to || from === 'cancelled') return false;
  if (to === 'cancelled') return from !== 'done';
  const position = FLOW.indexOf(from);
  const target = FLOW.indexOf(to);
  return target > position || position - target === 1;
}

export function allowedTransitions(from: Status): readonly Status[] {
  return [...FLOW, 'cancelled' as const].filter((to) => canTransition(from, to));
}

export function assertTransition(from: Status, to: Status): void {
  if (!canTransition(from, to)) throw conflict('invalid_transition', `A task cannot move from ${from} to ${to}.`);
}
