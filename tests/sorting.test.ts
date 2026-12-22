import { describe, expect, it } from 'vitest';
import { PRIORITY_RANK, compareTasks, sortTasks } from '../src/domain/sorting.ts';
import { task } from './helpers.ts';

const ids = (tasks: { id: string }[]) => tasks.map((item) => item.id);

describe('deterministic task sorting', () => {
  it('orders by priority: critical, high, medium, low', () => {
    const items = [task({ id: 'L', priority: 'low' }), task({ id: 'M', priority: 'medium' }), task({ id: 'C', priority: 'critical' }), task({ id: 'H', priority: 'high' })];
    expect(ids(sortTasks(items))).toEqual(['C', 'H', 'M', 'L']);
  });

  it('puts medium before low even though "low" sorts first alphabetically', () => {
    expect(compareTasks(task({ priority: 'medium' }), task({ priority: 'low' }))).toBeLessThan(0);
  });

  it('orders equal priorities by the earlier due date', () => {
    const items = [task({ id: 'late', dueDate: '2026-05-02' }), task({ id: 'soon', dueDate: '2026-04-30' })];
    expect(ids(sortTasks(items))).toEqual(['soon', 'late']);
  });

  it('places tasks without a due date after dated tasks of the same priority', () => {
    const items = [task({ id: 'none', dueDate: null }), task({ id: 'dated', dueDate: '2030-01-01' })];
    expect(ids(sortTasks(items))).toEqual(['dated', 'none']);
  });

  it('ranks priority above due date', () => {
    const items = [task({ id: 'low-soon', priority: 'low', dueDate: '2026-01-02' }), task({ id: 'high-late', priority: 'high', dueDate: '2027-01-01' })];
    expect(ids(sortTasks(items))).toEqual(['high-late', 'low-soon']);
  });

  it('breaks remaining ties by creation time, then by ID', () => {
    const items = [
      task({ id: 'b', createdAt: '2026-01-01T00:00:01.000Z' }), task({ id: 'c', createdAt: '2026-01-01T00:00:00.000Z' }), task({ id: 'a', createdAt: '2026-01-01T00:00:01.000Z' }),
    ];
    expect(ids(sortTasks(items))).toEqual(['c', 'a', 'b']);
  });

  it('produces the same order for every input permutation', () => {
    const items = [task({ id: 'x', priority: 'high' }), task({ id: 'y', priority: 'high', dueDate: '2026-03-01' }), task({ id: 'z', priority: 'critical' }), task({ id: 'w', priority: 'low' })];
    const expected = ids(sortTasks(items));
    for (const permutation of [[3, 2, 1, 0], [1, 3, 0, 2], [2, 0, 3, 1]]) expect(ids(sortTasks(permutation.map((index) => items[index]!)))).toEqual(expected);
    expect(expected).toEqual(['z', 'y', 'x', 'w']);
  });

  it('does not mutate the input list', () => {
    const items = [task({ id: 'b', priority: 'low' }), task({ id: 'a', priority: 'critical' })];
    sortTasks(items);
    expect(ids(items)).toEqual(['b', 'a']);
  });

  it('uses strictly increasing ranks from critical to low', () => {
    expect(PRIORITY_RANK.critical).toBeLessThan(PRIORITY_RANK.high);
    expect(PRIORITY_RANK.high).toBeLessThan(PRIORITY_RANK.medium);
    expect(PRIORITY_RANK.medium).toBeLessThan(PRIORITY_RANK.low);
  });
});
