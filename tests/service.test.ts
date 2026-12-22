import { describe, expect, it } from 'vitest';
import { isCalendarDate } from '../src/domain/service.ts';
import { service } from './helpers.ts';

describe('task service', () => {
  it('creates a task with safe defaults and a project-scoped ID', () => {
    const { service: tasks } = service();
    const first = tasks.createTask('ada', 'apollo', { title: '  Ship v2  ' });
    expect(first).toMatchObject({ id: 'APO-1', title: 'Ship v2', status: 'todo', priority: 'medium', assigneeId: null, reporterId: 'ada', labels: [], dueDate: null, completedAt: null });
    expect(tasks.createTask('ken', 'borealis', { title: 'Invoices' }).id).toBe('BOR-1');
    expect(tasks.createTask('grace', 'apollo', { title: 'Second' }).id).toBe('APO-2');
  });

  it('rejects invalid task input with a specific code', () => {
    const { service: tasks } = service();
    const cases: [Record<string, unknown>, string][] = [
      [{ title: '' }, 'invalid_title'], [{ title: '   ' }, 'invalid_title'], [{ title: 'x'.repeat(121) }, 'invalid_title'], [{ title: 7 }, 'invalid_title'],
      [{ title: 'ok', priority: 'urgent' }, 'invalid_priority'], [{ title: 'ok', dueDate: '2026-02-30' }, 'invalid_due_date'],
      [{ title: 'ok', description: 'x'.repeat(2_001) }, 'invalid_description'], [{ title: 'ok', labels: ['no spaces'] }, 'invalid_labels'],
    ];
    for (const [input, code] of cases) expect(() => tasks.createTask('ada', 'apollo', input), code).toThrow(expect.objectContaining({ code, status: 400 }));
    expect(tasks.listTasks('ada', 'apollo')).toEqual([]);
  });

  it('accepts a 120-character title, the maximum', () => {
    const { service: tasks } = service();
    expect(tasks.createTask('ada', 'apollo', { title: 'x'.repeat(120) }).title).toHaveLength(120);
  });

  it('only assigns tasks to members who can edit', () => {
    const { service: tasks } = service();
    expect(tasks.createTask('ada', 'apollo', { title: 'ok', assigneeId: 'linus' }).assigneeId).toBe('linus');
    for (const assigneeId of ['margaret', 'ken', 'nobody']) {
      expect(() => tasks.createTask('ada', 'apollo', { title: 'ok', assigneeId })).toThrow(expect.objectContaining({ code: 'invalid_assignee' }));
    }
  });

  it('does not let viewers create tasks', () => {
    const { service: tasks } = service();
    expect(() => tasks.createTask('margaret', 'apollo', { title: 'nope' })).toThrow(expect.objectContaining({ status: 403 }));
  });

  it('hides projects from non-members as not found', () => {
    const { service: tasks } = service();
    expect(() => tasks.createTask('ada', 'borealis', { title: 'nope' })).toThrow(expect.objectContaining({ status: 404 }));
    expect(() => tasks.listTasks('ken', 'apollo')).toThrow(expect.objectContaining({ status: 404 }));
  });

  it('records completion time on done and clears it when reopened', () => {
    const { service: tasks } = service();
    const { id } = tasks.createTask('ada', 'apollo', { title: 'Flow', assigneeId: 'linus' });
    tasks.transitionTask('linus', id, 'in_progress');
    tasks.transitionTask('linus', id, 'in_review');
    const done = tasks.transitionTask('grace', id, 'done');
    expect(done.completedAt).toMatch(/^2026-03-01T09:00:/);
    expect(tasks.transitionTask('linus', id, 'in_progress').completedAt).toBeNull();
  });

  it("refuses to move another member's task", () => {
    const { service: tasks } = service();
    const { id } = tasks.createTask('ada', 'apollo', { title: 'Theirs', assigneeId: 'grace' });
    expect(() => tasks.transitionTask('linus', id, 'in_progress')).toThrow(expect.objectContaining({ status: 403 }));
  });

  it('refuses an invalid transition without changing the task', () => {
    const { service: tasks } = service();
    const { id } = tasks.createTask('ada', 'apollo', { title: 'Skip review' });
    expect(() => tasks.transitionTask('ada', id, 'done')).toThrow(expect.objectContaining({ code: 'invalid_transition' }));
    expect(tasks.getTask('ada', id).status).toBe('todo');
  });

  it('reassigns and unassigns tasks', () => {
    const { service: tasks } = service();
    const { id } = tasks.createTask('ada', 'apollo', { title: 'Hand over', assigneeId: 'linus' });
    expect(tasks.assignTask('grace', id, 'grace').assigneeId).toBe('grace');
    expect(tasks.assignTask('grace', id, null).assigneeId).toBeNull();
    expect(() => tasks.assignTask('margaret', id, 'linus')).toThrow(expect.objectContaining({ status: 403 }));
  });

  it('lists only the projects the caller belongs to, with their role', () => {
    const { service: tasks } = service();
    expect(tasks.listProjects('linus')).toEqual([
      { id: 'apollo', key: 'APO', name: 'Apollo Mobile App', role: 'member' }, { id: 'borealis', key: 'BOR', name: 'Borealis Billing', role: 'viewer' },
    ]);
    expect(tasks.listProjects('ken').map((item) => item.id)).toEqual(['borealis']);
  });

  it('validates real calendar dates', () => {
    expect(isCalendarDate('2028-02-29')).toBe(true);
    expect(isCalendarDate('2027-02-29')).toBe(false);
    expect(isCalendarDate('2026-3-1')).toBe(false);
  });
});
