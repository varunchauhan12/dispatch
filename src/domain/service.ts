import { badRequest, notFound } from './errors.ts';
import { applyLabelChange, labelUsage, normalizeLabels, type LabelChange } from './labels.ts';
import { isPriority, type Priority, type Project, type Status, type Task } from './model.ts';
import { assertCan, can, canActOnTask, roleIn } from './permissions.ts';
import { searchTasks, type TaskQuery } from './search.ts';
import { completionStats } from './stats.ts';
import type { Store } from './store.ts';
import { assertTransition } from './transitions.ts';

export interface NewTask {
  title?: unknown;
  description?: unknown;
  priority?: unknown;
  assigneeId?: unknown;
  labels?: unknown;
  dueDate?: unknown;
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = DATE.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toISOString().slice(0, 10) === value;
}

export class TaskService {
  private readonly store: Store;
  private readonly now: () => Date;

  constructor(store: Store, now: () => Date = () => new Date()) {
    this.store = store;
    this.now = now;
  }

  user(userId: string) {
    return this.store.users.get(userId) ?? null;
  }

  private project(projectId: string, actorId: string): Project {
    const project = this.store.projects.get(projectId);
    // A project the actor cannot see is reported as missing, so IDs do not leak.
    if (!project || !can(project, actorId, 'project:view')) throw notFound('Project');
    return project;
  }

  private task(taskId: string, actorId: string): { task: Task; project: Project } {
    const task = this.store.tasks.get(taskId);
    const project = task && this.store.projects.get(task.projectId);
    if (!task || !project || !can(project, actorId, 'project:view')) throw notFound('Task');
    return { task, project };
  }

  private assignee(project: Project, value: unknown): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') throw badRequest('invalid_assignee', 'assigneeId must be a user ID or null.');
    const role = roleIn(project, value);
    if (role === null || role === 'viewer') throw badRequest('invalid_assignee', 'Tasks can only be assigned to project members who can edit.');
    return value;
  }

  listProjects(actorId: string) {
    return [...this.store.projects.values()].filter((project) => can(project, actorId, 'project:view'))
      .map((project) => ({ id: project.id, key: project.key, name: project.name, role: roleIn(project, actorId) }))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  createTask(actorId: string, projectId: string, input: NewTask): Task {
    const project = this.project(projectId, actorId);
    assertCan(can(project, actorId, 'task:create'), 'Viewers cannot create tasks.');
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (!title || title.length > 120) throw badRequest('invalid_title', 'title is required and must be at most 120 characters.');
    if (input.description !== undefined && (typeof input.description !== 'string' || input.description.length > 2_000)) {
      throw badRequest('invalid_description', 'description must be a string of at most 2000 characters.');
    }
    if (input.priority !== undefined && !isPriority(input.priority)) throw badRequest('invalid_priority', 'priority must be critical, high, medium or low.');
    if (input.dueDate !== undefined && input.dueDate !== null && !isCalendarDate(input.dueDate)) throw badRequest('invalid_due_date', 'dueDate must be a YYYY-MM-DD date.');
    const assigneeId = this.assignee(project, input.assigneeId);
    if (assigneeId !== null) assertCan(can(project, actorId, 'task:assign'));
    const timestamp = this.now().toISOString();
    const task: Task = {
      id: this.store.nextTaskId(project), projectId: project.id, title, description: (input.description as string | undefined) ?? '',
      status: 'todo', priority: (input.priority as Priority | undefined) ?? 'medium', assigneeId, reporterId: actorId,
      labels: normalizeLabels(input.labels), dueDate: (input.dueDate as string | null | undefined) ?? null,
      createdAt: timestamp, updatedAt: timestamp, completedAt: null,
    };
    this.store.tasks.set(task.id, task);
    return task;
  }

  getTask(actorId: string, taskId: string): Task {
    return this.task(taskId, actorId).task;
  }

  assignTask(actorId: string, taskId: string, assigneeId: unknown): Task {
    const { task, project } = this.task(taskId, actorId);
    assertCan(canActOnTask(project, task, actorId, 'task:assign'), 'You cannot assign tasks in this project.');
    const next = this.assignee(project, assigneeId);
    return this.save({ ...task, assigneeId: next });
  }

  transitionTask(actorId: string, taskId: string, to: Status): Task {
    const { task, project } = this.task(taskId, actorId);
    assertCan(canActOnTask(project, task, actorId, 'task:transition'), 'Only the assignee, the reporter or a maintainer can move this task.');
    assertTransition(task.status, to);
    const completedAt = to === 'done' ? this.now().toISOString() : null;
    return this.save({ ...task, status: to, completedAt });
  }

  /** Members may relabel tasks they reported or are assigned to; owners and maintainers any task. */
  updateLabels(actorId: string, taskId: string, change: LabelChange): Task {
    const { task, project } = this.task(taskId, actorId);
    assertCan(canActOnTask(project, task, actorId, 'task:update'), 'Only the assignee, the reporter or a maintainer can change labels.');
    return this.save({ ...task, labels: applyLabelChange(task.labels, change) });
  }

  labels(actorId: string, projectId: string) {
    const project = this.project(projectId, actorId);
    return labelUsage([...this.store.tasks.values()].filter((task) => task.projectId === project.id));
  }

  listTasks(actorId: string, projectId: string, query: TaskQuery = {}): Task[] {
    const project = this.project(projectId, actorId);
    return searchTasks([...this.store.tasks.values()].filter((task) => task.projectId === project.id), query);
  }

  stats(actorId: string, projectId: string, today: string) {
    const project = this.project(projectId, actorId);
    return completionStats([...this.store.tasks.values()].filter((task) => task.projectId === project.id), today);
  }

  private save(task: Task): Task {
    const saved = { ...task, updatedAt: this.now().toISOString() };
    this.store.tasks.set(saved.id, saved);
    return saved;
  }
}
