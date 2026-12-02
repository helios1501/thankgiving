import http from 'node:http';
import { loadDotEnv } from './src/env.mjs';
import { handleApiRequest } from './src/router.mjs';
import { csvStorage } from './src/csv-storage.mjs';

await loadDotEnv();
await csvStorage.readAll();

const port = Number(process.env.PORT || 3000);
const server = http.createServer(async (req, res) => {
  const handled = await handleApiRequest(req, res);
  if (!handled) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not found' }));
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Merry & Gather pure Node.js API listening on port ${port}`);
});
