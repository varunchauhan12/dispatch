import { describe, expect, it } from 'vitest';
import { createApp } from '../src/api/app.ts';
import { normalizeText, searchTasks, searchTerms } from '../src/domain/search.ts';
import { service, task } from './helpers.ts';

const tasks = [
  task({ id: 'timeout', title: 'Fix login timeout', description: 'Sessions expire after five minutes', labels: ['auth'] }),
  task({ id: 'cafe', title: 'Café menu sync', description: 'Prices drift between POS and app' }),
  task({ id: 'export', title: 'Export report', description: 'Timeout on large login audit exports', labels: ['backend'] }),
];
const ids = (list: { id: string }[]) => list.map((item) => item.id).sort();

describe('search terms', () => {
  it('normalizes case, accents and whitespace', () => {
    expect(normalizeText('  Café   ÉCLAIR ')).toBe('cafe eclair');
  });

  it('splits words and keeps quoted phrases together', () => {
    expect(searchTerms('login "five minutes"  Timeout')).toEqual(['login', 'five minutes', 'timeout']);
    expect(searchTerms('"unterminated phrase')).toEqual(['unterminated', 'phrase']);
    expect(searchTerms('  ""  ')).toEqual([]);
  });

  it('matches every word in any order across title and description', () => {
    expect(ids(searchTasks(tasks, { text: 'timeout login' }))).toEqual(['export', 'timeout']);
    expect(ids(searchTasks(tasks, { text: 'timeout five' }))).toEqual(['timeout']);
  });

  it('requires quoted phrases to appear exactly', () => {
    expect(ids(searchTasks(tasks, { text: '"login timeout"' }))).toEqual(['timeout']);
    expect(searchTasks(tasks, { text: '"timeout login"' })).toEqual([]);
  });

  it('searches labels too', () => {
    expect(ids(searchTasks(tasks, { text: 'backend' }))).toEqual(['export']);
    expect(ids(searchTasks(tasks, { text: 'auth login' }))).toEqual(['timeout']);
  });

  it('ignores accents in both the query and the task', () => {
    expect(ids(searchTasks(tasks, { text: 'cafe' }))).toEqual(['cafe']);
    expect(ids(searchTasks(tasks, { text: 'CAFÉ MENU' }))).toEqual(['cafe']);
  });

  it('supports multi-word search through the API query string', async () => {
    const handle = createApp(service().service);
    const post = (title: string) => handle(new Request('http://dispatch.test/projects/apollo/tasks', { method: 'POST',
      headers: { 'x-dispatch-user': 'ada', 'content-type': 'application/json' }, body: JSON.stringify({ title }) }));
    await post('Payment retry crash');
    await post('Crash reporter opt-in');
    const response = await handle(new Request('http://dispatch.test/projects/apollo/tasks?q=crash%20payment', { headers: { 'x-dispatch-user': 'ada' } }));
    expect(((await response.json()) as any).tasks.map((item: any) => item.title)).toEqual(['Payment retry crash']);
  });
});
