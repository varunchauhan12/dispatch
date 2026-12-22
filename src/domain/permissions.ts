import { forbidden } from './errors.ts';
import type { Project, Role, Task } from './model.ts';

export type Action = 'project:view' | 'project:manage' | 'task:create' | 'task:update' | 'task:transition' | 'task:assign';

const GRANTS: Record<Role, readonly Action[]> = {
  owner: ['project:view', 'project:manage', 'task:create', 'task:update', 'task:transition', 'task:assign'],
  maintainer: ['project:view', 'task:create', 'task:update', 'task:transition', 'task:assign'],
  member: ['project:view', 'task:create', 'task:update', 'task:transition', 'task:assign'],
  viewer: ['project:view'],
};

/** A user's role in this project. Invited users can start triaging as members before they accept. */
export function roleIn(project: Project, userId: string): Role | null {
  const role = project.members.find((membership) => membership.userId === userId)?.role;
  if (role) return role;
  return project.invites.includes(userId) ? 'member' : null;
}

export function can(project: Project, userId: string, action: Action): boolean {
  const role = roleIn(project, userId);
  return role !== null && GRANTS[role].includes(action);
}

/**
 * Task-level check. Owners and maintainers may act on any task in their project.
 * Members may only update or move tasks they reported or are assigned to.
 */
export function canActOnTask(project: Project, task: Task, userId: string, action: Action): boolean {
  if (task.projectId !== project.id || !can(project, userId, action)) return false;
  const role = roleIn(project, userId);
  if (role === 'member' && (action === 'task:update' || action === 'task:transition')) {
    return task.assigneeId === userId || task.reporterId === userId;
  }
  return true;
}

export function assertCan(allowed: boolean, message?: string): void {
  if (!allowed) throw forbidden(message);
}
