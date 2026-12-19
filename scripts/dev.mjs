#!/usr/bin/env node
// `npm run dev` — game server (:2567) and Vite client (:5173) together, one terminal.
// No dependencies: two child processes with prefixed, coloured output. Ctrl+C stops both;
// if either exits on its own, the other is stopped too.
import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const env = { ...process.env, FATE_DEV: process.env.FATE_DEV ?? '1' };
const tasks = [
  { name: 'server', color: 35, args: ['run', 'dev:server'] },
  { name: 'client', color: 36, args: ['run', 'dev:client'] },
];

const children = [];
let stopping = false;

function pipe(stream, prefix) {
  let buf = '';
  stream.on('data', (chunk) => {
    buf += chunk;
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) process.stdout.write(`${prefix} ${line}\n`);
  });
  stream.on('end', () => { if (buf) process.stdout.write(`${prefix} ${buf}\n`); });
}

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM');
  setTimeout(() => process.exit(code), 1500).unref();
}

for (const t of tasks) {
  const prefix = `\x1b[${t.color}m[${t.name}]\x1b[0m`;
  const child = spawn(npm, t.args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
  pipe(child.stdout, prefix);
  pipe(child.stderr, prefix);
  child.on('exit', (code, signal) => {
    if (!stopping) {
      process.stdout.write(`${prefix} exited (${signal ?? code}) — stopping the other process\n`);
      stopAll(code ?? 1);
    }
  });
  children.push(child);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
