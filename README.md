# Dispatch

A small issue and task tracker with a REST API, written in TypeScript for Node.js. Dispatch is a demonstration repository for [Tywin AI](https://github.com/varunchauhan12/tywin-ai): its pull requests are used to show multi-repository onboarding, discovery, automated repair and validation.

## Features

- **Projects and membership.** Roles are `owner`, `maintainer`, `member` and `viewer`. Pending invitations grant no access.
- **Tasks.** Each task has a title, a description, a priority (`critical`, `high`, `medium`, `low`), an assignee, a due date and labels.
- **Workflow.** Tasks move `todo → in_progress → in_review → done`. Work can step back, a done task can be reopened, and `cancelled` is final. A task cannot reach `done` without review.
- **Permissions.** Owners and maintainers act on any task in their project. Members act on tasks they reported or are assigned to. Viewers are read-only. Projects you don't belong to are reported as not found.
- **Deterministic sorting.** Tasks are ordered by priority, then due date (undated last), then creation time, then ID.
- **Search and filters.** Filter by status, priority, assignee (`me`, `none` or an ID) and label, plus case-insensitive text search over titles and descriptions.
- **Label management.** Add or remove labels on existing tasks (at most five per task) and see label usage per project.
- **Completion statistics.** Reports totals, the completion rate (cancelled tasks excluded), overdue tasks and a per-priority breakdown.

Data is kept in memory and seeded with fictional local accounts: `ada` and `ken` (project owners), `grace` (maintainer), `linus` (member) and `margaret` (viewer). There are no passwords. Requests identify their caller with an `X-Dispatch-User` header. This is a demo, not an authentication system.

## Run

Requires Node.js 22.18 or later.

```sh
npm ci
npm test          # Vitest: 70 deterministic tests
npm run typecheck
npm start         # http://127.0.0.1:3030
```

```sh
curl -s -H 'X-Dispatch-User: ada' -H 'Content-Type: application/json' \
  -d '{"title":"Write release notes","priority":"high","labels":["docs"]}' http://127.0.0.1:3030/projects/apollo/tasks
curl -s -H 'X-Dispatch-User: ada' 'http://127.0.0.1:3030/projects/apollo/tasks?label=docs&q=release'
```

## API

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Health check (no account needed) |
| `GET /projects` | Projects the caller belongs to, with their role |
| `GET /projects/:id/tasks?status=&priority=&assignee=&label=&q=` | Filtered, sorted tasks. `status` and `priority` accept comma-separated values. |
| `POST /projects/:id/tasks` | Create a task: `{ title, description?, priority?, assigneeId?, labels?, dueDate? }` |
| `GET /tasks/:id` | One task |
| `POST /tasks/:id/transitions` | Move a task: `{ "to": "in_progress" }` |
| `PATCH /tasks/:id/labels` | Add or remove labels: `{ "add": ["bug"], "remove": ["triage"] }` |
| `GET /projects/:id/labels` | Label usage counts, most used first |
| `PUT /tasks/:id/assignee` | Reassign: `{ "assigneeId": "grace" }`, or `null` to unassign |
| `GET /projects/:id/stats?today=YYYY-MM-DD` | Completion statistics |

Errors are JSON, `{ "error": { "code", "message" } }`, with status `400` (validation), `401` (unknown account), `403` (not permitted), `404`, `405`, `409` (invalid transition), `413` or `415`.

## Layout

```
src/domain/   model, workflow, sorting, permissions, labels, search, stats, service
src/api/      fetch-style request handler (tests call it in-process, no network)
src/server.ts node:http adapter
tests/        Vitest suites
```

## License

MIT
