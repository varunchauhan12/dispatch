import { describe, expect, it } from 'vitest';
import { createApp } from '../src/api/app.ts';
import { applyLabelChange, labelUsage } from '../src/domain/labels.ts';
import { service } from './helpers.ts';

describe('label changes', () => {
  it('appends new labels and keeps the existing order', () => {
    expect(applyLabelChange(['bug', 'ui'], { add: ['Backend', 'bug'] })).toEqual(['bug', 'ui', 'backend']);
  });

  it('removes labels, and a removal wins over an addition of the same label', () => {
    expect(applyLabelChange(['bug', 'triage'], { remove: ['TRIAGE'] })).toEqual(['bug']);
    expect(applyLabelChange(['bug'], { add: ['ui'], remove: ['ui'] })).toEqual(['bug']);
  });

  it('applies the five-label limit to the result, not the request', () => {
    expect(applyLabelChange(['a', 'b', 'c', 'd', 'e'], { add: ['f'], remove: ['a'] })).toEqual(['b', 'c', 'd', 'e', 'f']);
    expect(() => applyLabelChange(['a', 'b', 'c', 'd', 'e'], { add: ['f'] })).toThrow(/at most 5/);
  });

  it('requires add or remove', () => {
    expect(() => applyLabelChange(['bug'], {})).toThrow(expect.objectContaining({ code: 'invalid_labels' }));
  });

  it('counts label usage, most used first, then alphabetically', () => {
    expect(labelUsage([{ labels: ['ui', 'bug'] }, { labels: ['bug'] }, { labels: ['api'] }]))
      .toEqual([{ label: 'bug', tasks: 2 }, { label: 'api', tasks: 1 }, { label: 'ui', tasks: 1 }]);
  });
});

describe('label management API', () => {
  const setup = () => {
    const handle = createApp(service().service);
    return async (method: string, path: string, user: string, body?: unknown) => {
      const response = await handle(new Request(`http://dispatch.test${path}`, { method, headers: { 'x-dispatch-user': user, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body) }));
      return { status: response.status, body: await response.json() as any };
    };
  };

  it('updates labels on a task and reports project label usage', async () => {
    const call = setup();
    await call('POST', '/projects/apollo/tasks', 'ada', { title: 'One', labels: ['bug'] });
    await call('POST', '/projects/apollo/tasks', 'ada', { title: 'Two' });
    expect((await call('PATCH', '/tasks/APO-2/labels', 'ada', { add: ['Bug', 'ui'] })).body.task.labels).toEqual(['bug', 'ui']);
    expect((await call('GET', '/projects/apollo/labels', 'margaret')).body.labels).toEqual([{ label: 'bug', tasks: 2 }, { label: 'ui', tasks: 1 }]);
  });

  it('lets members relabel only their own tasks and never lets viewers', async () => {
    const call = setup();
    await call('POST', '/projects/apollo/tasks', 'ada', { title: 'Mine', assigneeId: 'linus' });
    await call('POST', '/projects/apollo/tasks', 'ada', { title: 'Not mine', assigneeId: 'grace' });
    expect((await call('PATCH', '/tasks/APO-1/labels', 'linus', { add: ['ready'] })).status).toBe(200);
    expect((await call('PATCH', '/tasks/APO-2/labels', 'linus', { add: ['ready'] })).status).toBe(403);
    expect((await call('PATCH', '/tasks/APO-1/labels', 'margaret', { add: ['ready'] })).status).toBe(403);
    expect((await call('PATCH', '/tasks/APO-1/labels', 'ken', { add: ['ready'] })).status).toBe(404);
  });

  it('rejects unknown fields and invalid labels', async () => {
    const call = setup();
    await call('POST', '/projects/apollo/tasks', 'ada', { title: 'Strict' });
    expect((await call('PATCH', '/tasks/APO-1/labels', 'ada', { labels: ['x'] })).body.error.code).toBe('invalid_labels');
    expect((await call('PATCH', '/tasks/APO-1/labels', 'ada', { add: ['has space'] })).status).toBe(400);
  });
});
