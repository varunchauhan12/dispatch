import { createServer } from 'node:http';
import { createApp } from './api/app.ts';
import { TaskService } from './domain/service.ts';
import { seededStore } from './domain/store.ts';

const handle = createApp(new TaskService(seededStore()));
const port = Number(process.env.PORT ?? 3030);

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
  const body = chunks.length && req.method !== 'GET' && req.method !== 'HEAD' ? Buffer.concat(chunks) : undefined;
  const response = await handle(new Request(`http://localhost${req.url ?? '/'}`, { method: req.method, headers, body }));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log(`Dispatch API on http://127.0.0.1:${port}`));
