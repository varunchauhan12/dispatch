import { DispatchError, badRequest, unauthorized } from '../domain/errors.ts';
import { isPriority, isStatus, type Priority, type Status } from '../domain/model.ts';
import type { TaskQuery } from '../domain/search.ts';
import { isCalendarDate, type TaskService } from '../domain/service.ts';

const MAX_BODY_BYTES = 16 * 1024;
type Handler = (context: { actorId: string; params: string[]; url: URL; request: Request }) => Promise<unknown> | unknown;
interface Route { method: string; pattern: RegExp; status?: number; handler: Handler }

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const errorResponse = (error: DispatchError) => json(error.status, { error: { code: error.code, message: error.message } });

async function readJson(request: Request): Promise<Record<string, unknown>> {
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw new DispatchError('unsupported_media_type', 415, 'Send a JSON body with Content-Type: application/json.');
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw new DispatchError('payload_too_large', 413, 'Request bodies are limited to 16 KiB.');
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw badRequest('invalid_json', 'The request body is not valid JSON.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw badRequest('invalid_json', 'The request body must be a JSON object.');
  return value as Record<string, unknown>;
}

function list<T extends string>(raw: string | null, valid: (value: unknown) => value is T, name: string): T[] | undefined {
  if (raw === null) return undefined;
  const values = raw.split(',').map((value) => value.trim()).filter(Boolean);
  for (const value of values) if (!valid(value)) throw badRequest('invalid_query', `Unknown ${name} "${value}".`);
  return values as T[];
}

function taskQuery(url: URL, actorId: string): TaskQuery {
  const query: TaskQuery = {};
  const status = list<Status>(url.searchParams.get('status'), isStatus, 'status');
  const priority = list<Priority>(url.searchParams.get('priority'), isPriority, 'priority');
  if (status) query.status = status;
  if (priority) query.priority = priority;
  const assignee = url.searchParams.get('assignee');
  if (assignee !== null) query.assigneeId = assignee === 'me' ? actorId : assignee === 'none' ? null : assignee;
  const label = url.searchParams.get('label');
  if (label !== null) query.label = label;
  const text = url.searchParams.get('q');
  if (text !== null) {
    if (text.length > 200) throw badRequest('invalid_query', 'q must be at most 200 characters.');
    query.text = text;
  }
  return query;
}

/**
 * The Dispatch REST API as a fetch-style handler: Request in, Response out. Tests call it directly;
 * src/server.ts adapts it to node:http. Callers identify themselves with `X-Dispatch-User: <local account>`.
 */
export function createApp(service: TaskService, options: { today?: () => string } = {}) {
  const today = options.today ?? (() => new Date().toISOString().slice(0, 10));
  const routes: Route[] = [
    { method: 'GET', pattern: /^\/projects$/, handler: ({ actorId }) => ({ projects: service.listProjects(actorId) }) },
    { method: 'GET', pattern: /^\/projects\/([\w-]+)\/tasks$/, handler: ({ actorId, params, url }) => ({ tasks: service.listTasks(actorId, params[0]!, taskQuery(url, actorId)) }) },
    { method: 'POST', pattern: /^\/projects\/([\w-]+)\/tasks$/, status: 201, handler: async ({ actorId, params, request }) => ({ task: service.createTask(actorId, params[0]!, await readJson(request)) }) },
    { method: 'GET', pattern: /^\/projects\/([\w-]+)\/stats$/, handler: ({ actorId, params, url }) => {
      const date = url.searchParams.get('today') ?? today();
      if (!isCalendarDate(date)) throw badRequest('invalid_query', 'today must be a YYYY-MM-DD date.');
      return { stats: service.stats(actorId, params[0]!, date) };
    } },
    { method: 'GET', pattern: /^\/projects\/([\w-]+)\/labels$/, handler: ({ actorId, params }) => ({ labels: service.labels(actorId, params[0]!) }) },
    { method: 'PATCH', pattern: /^\/tasks\/([\w-]+)\/labels$/, handler: async ({ actorId, params, request }) => {
      const { add, remove, ...rest } = await readJson(request);
      if (Object.keys(rest).length) throw badRequest('invalid_labels', 'Only add and remove are accepted.');
      return { task: service.updateLabels(actorId, params[0]!, { add, remove }) };
    } },
    { method: 'GET', pattern: /^\/tasks\/([\w-]+)$/, handler: ({ actorId, params }) => ({ task: service.getTask(actorId, params[0]!) }) },
    { method: 'POST', pattern: /^\/tasks\/([\w-]+)\/transitions$/, handler: async ({ actorId, params, request }) => {
      const { to } = await readJson(request);
      if (!isStatus(to)) throw badRequest('invalid_status', 'to must be todo, in_progress, in_review, done or cancelled.');
      return { task: service.transitionTask(actorId, params[0]!, to) };
    } },
    { method: 'PUT', pattern: /^\/tasks\/([\w-]+)\/assignee$/, handler: async ({ actorId, params, request }) => {
      const body = await readJson(request);
      if (!Object.hasOwn(body, 'assigneeId')) throw badRequest('invalid_assignee', 'assigneeId is required (a user ID or null).');
      return { task: service.assignTask(actorId, params[0]!, body.assigneeId) };
    } },
  ];

  return async function handle(request: Request): Promise<Response> {
    try {
      const url = new URL(request.url);
      if (url.pathname === '/health') return json(200, { status: 'ok' });
      const matches = routes.filter((route) => route.pattern.test(url.pathname));
      if (!matches.length) return json(404, { error: { code: 'not_found', message: 'No such endpoint.' } });
      const route = matches.find((item) => item.method === request.method);
      if (!route) return json(405, { error: { code: 'method_not_allowed', message: `Use ${matches.map((item) => item.method).join(' or ')}.` } });
      const actorId = request.headers.get('x-dispatch-user')?.trim() ?? '';
      if (!actorId || !service.user(actorId)) throw unauthorized();
      const params = route.pattern.exec(url.pathname)!.slice(1);
      return json(route.status ?? 200, await route.handler({ actorId, params, url, request }));
    } catch (error) {
      if (error instanceof DispatchError) return errorResponse(error);
      return json(500, { error: { code: 'internal_error', message: 'Something went wrong.' } });
    }
  };
}
