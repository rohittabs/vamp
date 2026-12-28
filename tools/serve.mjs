// A small web server to try Vamp on your own computer: `npm start`, then open http://localhost:8080
// Any other one will do as well. This one is here so that there is nothing to install.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

async function answer(req, res) {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = normalize(join(ROOT, path.endsWith('/') ? `${path}index.html` : path));
  // Nothing outside this folder.
  if (!file.startsWith(ROOT + sep)) {
    return res.writeHead(403).end('Forbidden');
  }
  const info = await stat(file).catch(() => null);
  if (!info || !info.isFile()) {
    return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
  const body = await readFile(file);
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': body.length,
    'Cache-Control': 'no-cache',
    // As on GitHub Pages. A frame without an address of its own needs it.
    'Access-Control-Allow-Origin': '*',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

// port 0: any free one. Gives back the server.
export function startServer(port = 8080, host = '127.0.0.1') {
  const server = createServer((req, res) => {
    answer(req, res).catch(() => res.writeHead(500).end('Server error'));
  });
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, host, () => done(server));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  startServer(port).then(() => console.log(`Vamp is running at http://localhost:${port}/  (Ctrl+C stops it)`));
}
