export const STATUSES = ['todo', 'in_progress', 'in_review', 'done', 'cancelled'] as const;
export type Status = (typeof STATUSES)[number];

export const PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const ROLES = ['owner', 'maintainer', 'member', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export interface User {
  id: string;
  name: string;
}

export interface Membership {
  userId: string;
  role: Role;
}

export interface Project {
  id: string;
  key: string;
  name: string;
  members: Membership[];
  /** Users who were invited but have not accepted yet. Invitations grant no access. */
  invites: string[];
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  assigneeId: string | null;
  reporterId: string;
  labels: string[];
  /** Calendar date, YYYY-MM-DD. */
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export const isStatus = (value: unknown): value is Status => typeof value === 'string' && (STATUSES as readonly string[]).includes(value);
export const isPriority = (value: unknown): value is Priority => typeof value === 'string' && (PRIORITIES as readonly string[]).includes(value);
