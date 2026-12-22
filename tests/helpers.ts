import type { Project, Task } from '../src/domain/model.ts';
import { TaskService } from '../src/domain/service.ts';
import { seededStore } from '../src/domain/store.ts';

let sequence = 0;
export function task(overrides: Partial<Task> = {}): Task {
  sequence++;
  return {
    id: `T-${String(sequence).padStart(3, '0')}`, projectId: 'apollo', title: `Task ${sequence}`, description: '', status: 'todo', priority: 'medium',
    assigneeId: null, reporterId: 'ada', labels: [], dueDate: null, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    completedAt: null, ...overrides,
  };
}

export function project(overrides: Partial<Project> = {}): Project {
  return { id: 'apollo', key: 'APO', name: 'Apollo', invites: ['ken'], members: [
    { userId: 'ada', role: 'owner' }, { userId: 'grace', role: 'maintainer' }, { userId: 'linus', role: 'member' }, { userId: 'margaret', role: 'viewer' },
  ], ...overrides };
}

/** A service over the seeded store with a fixed, advancing clock. */
export function service() {
  let tick = 0;
  const store = seededStore();
  const clock = () => new Date(Date.UTC(2026, 2, 1, 9, 0, tick++));
  return { store, service: new TaskService(store, clock) };
}
