import { describe, expect, it } from 'vitest';
import { DispatchError } from '../src/domain/errors.ts';
import { STATUSES, type Status } from '../src/domain/model.ts';
import { allowedTransitions, assertTransition, canTransition } from '../src/domain/transitions.ts';

describe('task status transitions', () => {
  it('allows the normal workflow, stepping back and reopening', () => {
    const allowed: [Status, Status][] = [['todo', 'in_progress'], ['in_progress', 'in_review'], ['in_review', 'done'], ['in_progress', 'todo'], ['in_review', 'in_progress'], ['done', 'in_progress']];
    for (const [from, to] of allowed) expect(canTransition(from, to), `${from} → ${to}`).toBe(true);
  });

  it('requires review before a task is done', () => {
    for (const from of ['todo', 'in_progress'] as const) expect(canTransition(from, 'done'), `${from} → done`).toBe(false);
    expect(canTransition('todo', 'in_review')).toBe(false);
  });

  it('lets any unfinished task be cancelled', () => {
    expect((['todo', 'in_progress', 'in_review'] as const).every((from) => canTransition(from, 'cancelled'))).toBe(true);
    expect(canTransition('done', 'cancelled')).toBe(false);
  });

  it('treats cancellation as final', () => {
    expect(allowedTransitions('cancelled')).toEqual([]);
    expect(STATUSES.some((to) => canTransition('cancelled', to))).toBe(false);
  });

  it('never allows a transition to the same status', () => {
    expect(STATUSES.some((status) => canTransition(status, status))).toBe(false);
  });

  it('allows exactly nine transitions in the whole workflow', () => {
    const allowed = STATUSES.flatMap((from) => STATUSES.filter((to) => canTransition(from, to)).map((to) => `${from}->${to}`));
    expect(allowed).toHaveLength(9);
  });

  it('reports a refused transition as a 409 conflict with a stable code', () => {
    let error: unknown;
    try { assertTransition('todo', 'done'); } catch (caught) { error = caught; }
    expect(error).toBeInstanceOf(DispatchError);
    expect(error).toMatchObject({ code: 'invalid_transition', status: 409 });
    expect(() => assertTransition('todo', 'in_progress')).not.toThrow();
  });
});
