import { spawn } from 'node:child_process';

const api = spawn('npm', ['run', 'start:api'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

const web = spawn('npm', ['run', 'preview:web'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

function shutdown() {
  api.kill();
  web.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
