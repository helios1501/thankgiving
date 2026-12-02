import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDotEnv } from '../apps/api/src/env.mjs';
import { handleApiRequest } from '../apps/api/src/router.mjs';

await loadDotEnv();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..', 'apps', 'web');
const port = Number(process.env.WEB_PORT || 8080);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  try {
    const apiHandled = await handleApiRequest(req, res);
    if (apiHandled) return;

    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    const cleanPath = decodeURIComponent(reqUrl.pathname).replace(/\.\.+/g, '');
    let targetPath = path.join(webDir, cleanPath);

    try {
      const stat = await fs.stat(targetPath);
      if (stat.isDirectory()) {
        targetPath = path.join(targetPath, 'index.html');
      }
    } catch {
      if (!path.extname(targetPath)) {
        targetPath = path.join(targetPath, 'index.html');
      }
    }

    if (!targetPath.startsWith(webDir)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    try {
      const data = await fs.readFile(targetPath);
      const ext = path.extname(targetPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(data);
    } catch {
      const notFoundHtml = await fs.readFile(path.join(webDir, '404.html'));
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(notFoundHtml);
    }
  } catch (err) {
    res.writeHead(500);
    res.end('Internal Server Error');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Merry & Gather preview running at http://127.0.0.1:${port}`);
});
