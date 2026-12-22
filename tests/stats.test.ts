import { describe, expect, it } from 'vitest';
import { completionStats } from '../src/domain/stats.ts';
import { task } from './helpers.ts';

describe('completion statistics', () => {
  it('reports zeros for an empty project', () => {
    expect(completionStats([], '2026-03-01')).toMatchObject({ total: 0, open: 0, done: 0, cancelled: 0, completionRate: 0, overdue: 0 });
  });

  it('excludes cancelled tasks from the completion rate', () => {
    const stats = completionStats([task({ status: 'done' }), task({ status: 'todo' }), task({ status: 'cancelled' })], '2026-03-01');
    expect(stats).toMatchObject({ total: 3, open: 1, done: 1, cancelled: 1, completionRate: 50 });
  });

  it('rounds the completion rate to one decimal place', () => {
    const stats = completionStats([task({ status: 'done' }), task({ status: 'todo' }), task({ status: 'in_review' })], '2026-03-01');
    expect(stats.completionRate).toBe(33.3);
  });

  it('counts unfinished tasks due before today as overdue', () => {
    const stats = completionStats([
      task({ dueDate: '2026-02-28' }), task({ dueDate: '2026-03-01' }), task({ dueDate: '2026-02-01', status: 'done' }),
      task({ dueDate: '2026-02-01', status: 'cancelled' }), task({ dueDate: null }),
    ], '2026-03-01');
    expect(stats.overdue).toBe(1);
  });

  it('breaks totals down by priority, ignoring cancelled tasks', () => {
    const stats = completionStats([
      task({ priority: 'high', status: 'done' }), task({ priority: 'high' }), task({ priority: 'low', status: 'cancelled' }), task({ priority: 'critical', status: 'done' }),
    ], '2026-03-01');
    expect(stats.byPriority).toEqual({ critical: { total: 1, done: 1 }, high: { total: 2, done: 1 }, medium: { total: 0, done: 0 }, low: { total: 0, done: 0 } });
  });
});
