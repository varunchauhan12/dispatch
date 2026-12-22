import { describe, expect, it } from 'vitest';
import { searchTasks } from '../src/domain/search.ts';
import { task } from './helpers.ts';

const tasks = [
  task({ id: 'login', title: 'Fix login timeout', description: 'Sessions expire after 5 minutes', status: 'in_progress', priority: 'high', assigneeId: 'linus', labels: ['bug', 'auth'] }),
  task({ id: 'onboarding', title: 'Design onboarding', description: 'New welcome flow for LOGIN screen', status: 'todo', priority: 'medium', labels: ['design'] }),
  task({ id: 'billing', title: 'Billing export', description: 'CSV export for invoices', status: 'done', priority: 'low', assigneeId: 'grace', labels: ['feature'] }),
  task({ id: 'crash', title: 'Crash on launch', description: '', status: 'in_review', priority: 'critical', assigneeId: 'linus', labels: ['bug'] }),
];
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe('task search and filtering', () => {
  it('returns every task, sorted, for an empty query', () => {
    expect(ids(searchTasks(tasks, {}))).toEqual(['crash', 'login', 'onboarding', 'billing']);
  });

  it('filters by one or more statuses', () => {
    expect(ids(searchTasks(tasks, { status: ['todo', 'done'] }))).toEqual(['onboarding', 'billing']);
  });

  it('filters by priority', () => {
    expect(ids(searchTasks(tasks, { priority: ['critical', 'high'] }))).toEqual(['crash', 'login']);
  });

  it('filters by assignee, and by unassigned with null', () => {
    expect(ids(searchTasks(tasks, { assigneeId: 'linus' }))).toEqual(['crash', 'login']);
    expect(ids(searchTasks(tasks, { assigneeId: null }))).toEqual(['onboarding']);
  });

  it('filters by label, ignoring case', () => {
    expect(ids(searchTasks(tasks, { label: 'BUG' }))).toEqual(['crash', 'login']);
  });

  it('matches text in titles and descriptions, ignoring case', () => {
    expect(ids(searchTasks(tasks, { text: 'login' }))).toEqual(['login', 'onboarding']);
    expect(ids(searchTasks(tasks, { text: 'csv EXPORT' }))).toEqual(['billing']);
  });

  it('treats a whitespace-only text query as no text filter', () => {
    expect(searchTasks(tasks, { text: '   ' })).toHaveLength(4);
  });

  it('combines filters with AND', () => {
    expect(ids(searchTasks(tasks, { label: 'bug', status: ['in_progress'], text: 'timeout' }))).toEqual(['login']);
    expect(searchTasks(tasks, { label: 'bug', priority: ['low'] })).toEqual([]);
  });

  it('returns nothing when no task matches the text', () => {
    expect(searchTasks(tasks, { text: 'kubernetes' })).toEqual([]);
  });
});
