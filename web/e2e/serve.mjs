// Minimal static file server for the smoke test: serves web/ so the stand-in
// host page (e2e/host.html) can load dist-lib/ and dev-config/.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
};
const port = Number(process.env.PORT ?? 4174);

createServer(async (request, response) => {
  const path = normalize(
    decodeURIComponent(new URL(request.url, 'http://x').pathname),
  );
  const file = join(root, path);
  if (!file.startsWith(root)) return response.writeHead(403).end();
  try {
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, () =>
  console.log(`Serving ${root} on http://localhost:${port}`),
);
