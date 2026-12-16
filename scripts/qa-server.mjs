/**
 * Explicit preview/static server runner with strict port enforcement,
 * live readiness polling, early-exit diagnostics, and reliable teardown.
 *
 * Usage:
 *   node scripts/qa-server.mjs --mode=vite --port=4173 --check=/ --log=test-results/preview.log -- <cmd> [args...]
 *   node scripts/qa-server.mjs --mode=static --dir=site --port=4174 --check=/versions/manifest.json -- <cmd> [args...]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
};

export function createStaticServer(rootDir, { host = '127.0.0.1', port = 0 } = {}) {
  const absRoot = path.resolve(rootDir);
  if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) {
    throw new Error(`Static root directory does not exist: ${absRoot}`);
  }
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${host}`);
    const decoded = decodeURIComponent(reqUrl.pathname);
    let target = path.resolve(absRoot, '.' + decoded);
    if (target !== absRoot && !target.startsWith(absRoot + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      target = path.join(target, 'index.html');
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.removeListener('error', reject);
      resolve(server);
    });
  });
}

export async function waitForHttpReady(url, { timeoutMs = 60000, intervalMs = 250, isAlive = () => true, label = url } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    if (!isAlive()) {
      throw new Error(`Server process exited before ${label} became ready`);
    }
    try {
      const response = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(5000) });
      if (response.ok) return response.status;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Timed out waiting for ${label} after ${timeoutMs}ms: ${lastError?.message || lastError}`);
}

export function terminateProcessTree(child, signal = 'SIGTERM') {
  if (!child?.pid) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      process.kill(-child.pid, signal);
    }
  } catch {
    try {
      child.kill(signal);
    } catch {
      // Already exited.
    }
  }
}

function processGroupExists(pid) {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (error) {
    if (error?.code === 'ESRCH') return false;
    if (error?.code === 'EPERM') return true;
    throw error;
  }
}

export async function gracefulStopProcessTree(child, graceMs = 3000) {
  if (!child?.pid) return;
  if (process.platform === 'win32') {
    terminateProcessTree(child, 'SIGTERM');
    const deadline = Date.now() + Math.max(0, Math.min(graceMs || 1000, 1000));
    while (child.exitCode === null && child.signalCode === null && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    return;
  }
  if (!processGroupExists(child.pid)) return;
  terminateProcessTree(child, 'SIGTERM');
  const deadline = Date.now() + Math.max(0, graceMs);
  while (processGroupExists(child.pid) && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  if (processGroupExists(child.pid)) {
    terminateProcessTree(child, 'SIGKILL');
    const killDeadline = Date.now() + 1000;
    while (processGroupExists(child.pid) && Date.now() < killDeadline) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
  }
}

function parseArgs(argv) {
  const separator = argv.indexOf('--');
  const flagArgs = separator >= 0 ? argv.slice(0, separator) : argv;
  const cmdArgs = separator >= 0 ? argv.slice(separator + 1) : [];
  const options = {
    mode: 'vite',
    host: '127.0.0.1',
    port: 4173,
    dir: 'dist',
    cwd: process.cwd(),
    check: '/',
    log: '',
    timeoutMs: 60000,
    cmd: cmdArgs,
  };
  for (const arg of flagArgs) {
    if (arg.startsWith('--mode=')) options.mode = arg.slice(7);
    else if (arg.startsWith('--host=')) options.host = arg.slice(7);
    else if (arg.startsWith('--port=')) options.port = Number(arg.slice(7));
    else if (arg.startsWith('--dir=')) options.dir = arg.slice(6);
    else if (arg.startsWith('--cwd=')) options.cwd = arg.slice(6);
    else if (arg.startsWith('--check=')) options.check = arg.slice(8);
    else if (arg.startsWith('--log=')) options.log = arg.slice(6);
    else if (arg.startsWith('--timeout=')) options.timeoutMs = Number(arg.slice(10));
    else throw new Error(`Unknown qa-server option: ${arg}`);
  }
  if (!['vite', 'static'].includes(options.mode)) throw new Error(`Invalid --mode: ${options.mode}`);
  if (!Number.isSafeInteger(options.port) || options.port < 1 || options.port > 65535) {
    throw new Error(`Invalid --port: ${options.port}`);
  }
  if (!options.cmd.length) throw new Error('Expected command after "--"');
  return options;
}

function logTail(filePath, lines = 40) {
  if (!filePath || !fs.existsSync(filePath)) return '';
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).slice(-lines).join('\n');
}

async function runCli() {
  const options = parseArgs(process.argv.slice(2));
  const checkUrl = `http://${options.host}:${options.port}${options.check.startsWith('/') ? options.check : '/' + options.check}`;
  let logStream = null;
  if (options.log) {
    fs.mkdirSync(path.dirname(path.resolve(options.log)), { recursive: true });
    logStream = fs.openSync(options.log, 'w');
  }

  let viteChild = null;
  let staticServer = null;
  let commandChild = null;
  let cleanupPromise = null;

  const cleanup = () => {
    if (cleanupPromise) return cleanupPromise;
    cleanupPromise = (async () => {
      await gracefulStopProcessTree(commandChild, 3000);
      await gracefulStopProcessTree(viteChild, 1500);
      if (staticServer) {
        staticServer.closeAllConnections?.();
        staticServer.close();
        staticServer = null;
      }
      if (logStream !== null) {
        try { fs.closeSync(logStream); } catch { /* ignore */ }
        logStream = null;
      }
    })();
    return cleanupPromise;
  };

  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => {
      void cleanup().finally(() => {
        process.exit(128 + (sig === 'SIGINT' ? 2 : 15));
      });
    });
  }

  try {
    if (options.mode === 'vite') {
      const viteBin = path.resolve(options.cwd, 'node_modules/vite/bin/vite.js');
      if (!fs.existsSync(viteBin)) throw new Error(`Missing Vite binary: ${viteBin}`);
      let childExited = false;
      viteChild = spawn(
        process.execPath,
        [viteBin, 'preview', '--host', options.host, '--port', String(options.port), '--strictPort'],
        {
          cwd: options.cwd,
          detached: process.platform !== 'win32',
          stdio: logStream !== null ? ['ignore', logStream, logStream] : ['ignore', 'pipe', 'pipe'],
        }
      );
      viteChild.on('exit', () => { childExited = true; });
      await waitForHttpReady(checkUrl, {
        timeoutMs: options.timeoutMs,
        isAlive: () => !childExited && viteChild.exitCode === null,
        label: checkUrl,
      });
    } else {
      staticServer = await createStaticServer(options.dir, { host: options.host, port: options.port });
      await waitForHttpReady(checkUrl, { timeoutMs: options.timeoutMs, label: checkUrl });
    }

    const command = process.platform === 'win32' && options.cmd[0] === 'npm' ? 'npm.cmd' : options.cmd[0];
    const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(command);
    commandChild = spawn(command, options.cmd.slice(1), {
      stdio: 'inherit',
      shell: useShell,
      detached: process.platform !== 'win32',
    });
    const code = await new Promise((resolve, reject) => {
      commandChild.once('error', reject);
      commandChild.once('exit', (exitCode, signal) => {
        if (signal) resolve(128 + 15);
        else resolve(exitCode ?? 1);
      });
    });
    await cleanup();
    process.exitCode = code;
  } catch (error) {
    const tail = logTail(options.log);
    await cleanup();
    console.error(`QA SERVER ERROR (${checkUrl}): ${error.message}`);
    if (tail) console.error(`--- SERVER LOG TAIL ---\n${tail}\n--- END SERVER LOG ---`);
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  await runCli();
}
