import { describe, expect, it } from 'vitest';
import { createApp } from '../src/api/app.ts';
import { service } from './helpers.ts';

function app() {
  const handle = createApp(service().service, { today: () => '2026-03-01' });
  const call = async (method: string, path: string, options: { user?: string | null; body?: unknown; raw?: string; type?: string } = {}) => {
    const headers: Record<string, string> = {};
    if (options.user !== null) headers['x-dispatch-user'] = options.user ?? 'ada';
    const body = options.raw ?? (options.body === undefined ? undefined : JSON.stringify(options.body));
    if (body !== undefined) headers['content-type'] = options.type ?? 'application/json';
    const response = await handle(new Request(`http://dispatch.test${path}`, { method, headers, body }));
    return { status: response.status, body: await response.json() as any };
  };
  return call;
}

describe('REST API', () => {
  it('serves a health check without authentication', async () => {
    expect(await app()('GET', '/health', { user: null })).toEqual({ status: 200, body: { status: 'ok' } });
  });

  it('requires a known local account', async () => {
    const call = app();
    expect((await call('GET', '/projects', { user: null })).body.error.code).toBe('unauthorized');
    expect((await call('GET', '/projects', { user: 'mallory' })).status).toBe(401);
  });

  it('lists the caller’s projects', async () => {
    expect((await app()('GET', '/projects', { user: 'ken' })).body.projects.map((item: any) => item.id)).toEqual(['borealis']);
  });

  it('creates a task and returns 201 with the stored task', async () => {
    const created = await app()('POST', '/projects/apollo/tasks', { body: { title: 'Release notes', priority: 'high', labels: ['Docs'], dueDate: '2026-03-10' } });
    expect(created.status).toBe(201);
    expect(created.body.task).toMatchObject({ id: 'APO-1', title: 'Release notes', priority: 'high', labels: ['docs'], status: 'todo' });
  });

  it('returns validation errors as 400 with a code and message', async () => {
    const response = await app()('POST', '/projects/apollo/tasks', { body: { title: '' } });
    expect(response.status).toBe(400);
    expect(response.body.error).toEqual({ code: 'invalid_title', message: expect.any(String) });
  });

  it('rejects non-JSON, malformed and oversized bodies', async () => {
    const call = app();
    expect((await call('POST', '/projects/apollo/tasks', { raw: 'title=x', type: 'text/plain' })).status).toBe(415);
    expect((await call('POST', '/projects/apollo/tasks', { raw: '{"title":' })).body.error.code).toBe('invalid_json');
    expect((await call('POST', '/projects/apollo/tasks', { raw: '[]' })).body.error.code).toBe('invalid_json');
    expect((await call('POST', '/projects/apollo/tasks', { body: { title: 'x', description: 'y'.repeat(17_000) } })).status).toBe(413);
  });

  it('filters and sorts tasks through query parameters', async () => {
    const call = app();
    await call('POST', '/projects/apollo/tasks', { body: { title: 'Low docs', priority: 'low', labels: ['docs'] } });
    await call('POST', '/projects/apollo/tasks', { body: { title: 'Critical crash', priority: 'critical', assigneeId: 'linus', labels: ['bug'] } });
    await call('POST', '/projects/apollo/tasks', { body: { title: 'High crash report', priority: 'high', labels: ['bug'] } });
    expect((await call('GET', '/projects/apollo/tasks')).body.tasks.map((item: any) => item.id)).toEqual(['APO-2', 'APO-3', 'APO-1']);
    expect((await call('GET', '/projects/apollo/tasks?label=bug&q=CRASH')).body.tasks.map((item: any) => item.id)).toEqual(['APO-2', 'APO-3']);
    expect((await call('GET', '/projects/apollo/tasks?assignee=me', { user: 'linus' })).body.tasks.map((item: any) => item.id)).toEqual(['APO-2']);
    expect((await call('GET', '/projects/apollo/tasks?assignee=none&priority=low')).body.tasks.map((item: any) => item.id)).toEqual(['APO-1']);
  });

  it('rejects unknown filter values', async () => {
    expect((await app()('GET', '/projects/apollo/tasks?status=blocked')).body.error.code).toBe('invalid_query');
  });

  it('moves a task through the workflow and refuses invalid transitions with 409', async () => {
    const call = app();
    await call('POST', '/projects/apollo/tasks', { body: { title: 'Flow' } });
    expect((await call('POST', '/tasks/APO-1/transitions', { body: { to: 'done' } })).status).toBe(409);
    expect((await call('POST', '/tasks/APO-1/transitions', { body: { to: 'in_progress' } })).body.task.status).toBe('in_progress');
    expect((await call('POST', '/tasks/APO-1/transitions', { body: { to: 'shipped' } })).body.error.code).toBe('invalid_status');
  });

  it('enforces membership: viewers get 403 and outsiders get 404', async () => {
    const call = app();
    await call('POST', '/projects/apollo/tasks', { body: { title: 'Guarded' } });
    expect((await call('POST', '/projects/apollo/tasks', { user: 'margaret', body: { title: 'x' } })).status).toBe(403);
    expect((await call('POST', '/tasks/APO-1/transitions', { user: 'margaret', body: { to: 'in_progress' } })).status).toBe(403);
    expect((await call('GET', '/tasks/APO-1', { user: 'ken' })).status).toBe(404);
  });

  it('reassigns tasks and requires an explicit assigneeId', async () => {
    const call = app();
    await call('POST', '/projects/apollo/tasks', { body: { title: 'Owner' } });
    expect((await call('PUT', '/tasks/APO-1/assignee', { body: { assigneeId: 'grace' } })).body.task.assigneeId).toBe('grace');
    expect((await call('PUT', '/tasks/APO-1/assignee', { body: {} })).body.error.code).toBe('invalid_assignee');
  });

  it('reports completion statistics for a given day', async () => {
    const call = app();
    await call('POST', '/projects/apollo/tasks', { body: { title: 'Late', dueDate: '2026-02-01' } });
    const stats = await call('GET', '/projects/apollo/stats');
    expect(stats.body.stats).toMatchObject({ total: 1, open: 1, overdue: 1, completionRate: 0 });
    expect((await call('GET', '/projects/apollo/stats?today=2026-01-01')).body.stats.overdue).toBe(0);
    expect((await call('GET', '/projects/apollo/stats?today=tomorrow')).status).toBe(400);
  });

  it('returns 404 for unknown endpoints and 405 for unsupported methods', async () => {
    const call = app();
    expect((await call('GET', '/nope')).status).toBe(404);
    expect((await call('DELETE', '/projects')).body.error.code).toBe('method_not_allowed');
  });
});
