#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { startServer } from '../src/server.js';

const args = process.argv.slice(2);
if (args.includes('--version') || args.includes('-v')) {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  console.log(pkg.version);
  process.exit(0);
}
let dir = null;
let port = null;
let open = true;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--no-open') open = false;
  else if (a === '--port' || a.startsWith('--port=')) {
    const v = a.includes('=') ? a.split('=')[1] : args[++i];
    port = Number(v);
    if (!Number.isInteger(port) || port < 0 || port > 65535) fail(`Invalid port: ${v}`);
  } else if (a.startsWith('-')) fail(`Unknown option: ${a}`);
  else if (dir === null) dir = a;
  else fail('Only one directory argument is allowed');
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

const root = path.resolve(dir ?? process.cwd());
try {
  if (!fs.statSync(root).isDirectory()) fail(`Not a directory: ${root}`);
} catch {
  fail(`Directory not found: ${root}`);
}

function openBrowser(url) {
  const [cmd, cmdArgs] =
    process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : ['xdg-open', [url]];
  try {
    const child = spawn(cmd, cmdArgs, { stdio: 'ignore', detached: true });
    child.on('error', () => {});
    child.unref();
  } catch {}
}

try {
  const { url } = await startServer({ root, port: port ?? undefined, explicitPort: port !== null });
  console.log(`Serving ${root}\n${url}`);
  if (open) openBrowser(url);
} catch (err) {
  fail(err.code === 'EADDRINUSE' ? `Port ${port} is already in use` : err.message);
}
