import { describe, expect, it } from 'vitest';
import { can, canActOnTask, roleIn } from '../src/domain/permissions.ts';
import { project, task } from './helpers.ts';

const apollo = project();
const borealis = project({ id: 'borealis', key: 'BOR', invites: [], members: [{ userId: 'ken', role: 'owner' }, { userId: 'linus', role: 'viewer' }] });

describe('project membership and permissions', () => {
  it('lets only the owner manage the project', () => {
    expect(can(apollo, 'ada', 'project:manage')).toBe(true);
    expect(can(apollo, 'grace', 'project:manage')).toBe(false);
    expect(can(apollo, 'linus', 'project:manage')).toBe(false);
  });

  it('lets viewers see the project but not create or move tasks', () => {
    expect(can(apollo, 'margaret', 'project:view')).toBe(true);
    expect(can(apollo, 'margaret', 'task:create')).toBe(false);
    expect(canActOnTask(apollo, task({ assigneeId: 'margaret' }), 'margaret', 'task:transition')).toBe(false);
  });

  it('grants nothing to a pending invitation', () => {
    expect(roleIn(apollo, 'ken')).toBeNull();
    expect(can(apollo, 'ken', 'project:view')).toBe(false);
  });

  it('grants nothing to strangers', () => {
    expect(can(apollo, 'mallory', 'project:view')).toBe(false);
  });

  it('does not let a role in one project grant access to another', () => {
    expect(can(borealis, 'ada', 'project:view')).toBe(false);
    expect(can(apollo, 'ken', 'task:create')).toBe(false);
    expect(canActOnTask(borealis, task({ projectId: 'borealis', reporterId: 'ken' }), 'linus', 'task:transition')).toBe(false);
  });

  it('lets members move tasks they are assigned to or reported', () => {
    expect(canActOnTask(apollo, task({ assigneeId: 'linus' }), 'linus', 'task:transition')).toBe(true);
    expect(canActOnTask(apollo, task({ reporterId: 'linus' }), 'linus', 'task:update')).toBe(true);
  });

  it("does not let members move someone else's task", () => {
    expect(canActOnTask(apollo, task({ assigneeId: 'grace', reporterId: 'ada' }), 'linus', 'task:transition')).toBe(false);
  });

  it('lets owners and maintainers move any task in their project', () => {
    const other = task({ assigneeId: 'linus', reporterId: 'linus' });
    expect(canActOnTask(apollo, other, 'ada', 'task:transition')).toBe(true);
    expect(canActOnTask(apollo, other, 'grace', 'task:transition')).toBe(true);
  });

  it('refuses a task that belongs to a different project than the one checked', () => {
    expect(canActOnTask(apollo, task({ projectId: 'borealis' }), 'ada', 'task:transition')).toBe(false);
  });
});
