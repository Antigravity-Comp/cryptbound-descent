// Zero-dependency local static HTTP server for Cryptbound Descent (`node serve.ts`).
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const portArgIdx = process.argv.indexOf('--port');
const parsedPort = portArgIdx >= 0 ? Number(process.argv[portArgIdx + 1]) : 8080;
const listenPort = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort < 65536 ? parsedPort : 8080;

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer((req, res) => {
  const parsed = new URL(req.url ?? '/', 'http://127.0.0.1');
  let reqPath = decodeURIComponent(parsed.pathname);
  if (reqPath.endsWith('/')) reqPath += 'index.html';
  const candidate = resolve(join(gameRoot, normalize(reqPath)));
  if (candidate !== gameRoot && !candidate.startsWith(gameRoot + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const info = statSync(candidate);
    if (!info.isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': CONTENT_TYPES[extname(candidate).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
    });
    createReadStream(candidate).pipe(res);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

server.listen(listenPort, '127.0.0.1', () => {
  console.log(`Cryptbound Descent serving game/ at http://127.0.0.1:${listenPort}`);
});
