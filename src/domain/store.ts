import type { Project, Task, User } from './model.ts';

/** In-memory storage. Dispatch is a demo: data lives for the lifetime of the process. */
export class Store {
  readonly users = new Map<string, User>();
  readonly projects = new Map<string, Project>();
  readonly tasks = new Map<string, Task>();
  private readonly counters = new Map<string, number>();

  nextTaskId(project: Project): string {
    const next = (this.counters.get(project.id) ?? 0) + 1;
    this.counters.set(project.id, next);
    return `${project.key}-${next}`;
  }
}

/** Fictional local accounts and two projects. No real people, no passwords. */
export function seededStore(): Store {
  const store = new Store();
  for (const user of [
    { id: 'ada', name: 'Ada Quill' }, { id: 'grace', name: 'Grace Hopwood' }, { id: 'linus', name: 'Linus Brook' },
    { id: 'margaret', name: 'Margaret Vale' }, { id: 'ken', name: 'Ken Ortega' },
  ]) store.users.set(user.id, user);
  store.projects.set('apollo', { id: 'apollo', key: 'APO', name: 'Apollo Mobile App', invites: ['ken'], members: [
    { userId: 'ada', role: 'owner' }, { userId: 'grace', role: 'maintainer' }, { userId: 'linus', role: 'member' }, { userId: 'margaret', role: 'viewer' },
  ] });
  store.projects.set('borealis', { id: 'borealis', key: 'BOR', name: 'Borealis Billing', invites: [], members: [
    { userId: 'ken', role: 'owner' }, { userId: 'linus', role: 'viewer' },
  ] });
  return store;
}
