// @ts-nocheck — exercises Node static server lifecycle helper.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { execFileSync, spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { createStaticServer, gracefulStopProcessTree, waitForHttpReady } from '../../../scripts/qa-server.mjs';

async function getFreePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

function waitForExit(child, timeoutMs = 5000) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Child did not exit within ${timeoutMs}ms`)), timeoutMs);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
    child.once('error', error => { clearTimeout(timer); reject(error); });
  });
}

async function expectPortClosed(port) {
  await expect(fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(250) })).rejects.toThrow();
}

describe('qa-server helper', () => {
  it('serves static files, blocks traversal, and tears down cleanly', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tideland-qa-server-'));
    fs.writeFileSync(path.join(tmp, 'index.html'), '<h1>ok</h1>');
    const server = await createStaticServer(tmp, { host: '127.0.0.1', port: 0 });
    try {
      const addr = server.address();
      const base = `http://127.0.0.1:${addr.port}`;
      expect(await waitForHttpReady(`${base}/`, { timeoutMs: 5000 })).toBe(200);
      const body = await (await fetch(`${base}/`)).text();
      expect(body).toContain('ok');
      const traversal = await fetch(`${base}/../package.json`);
      expect([403, 404]).toContain(traversal.status);

      // Strict port collision must reject instead of silently picking another port.
      await expect(createStaticServer(tmp, { host: '127.0.0.1', port: addr.port })).rejects.toThrow(/EADDRINUSE/);
    } finally {
      server.closeAllConnections?.();
      await new Promise(resolve => server.close(resolve));
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('fails fast when server exits before readiness', async () => {
    await expect(
      waitForHttpReady('http://127.0.0.1:1/', { timeoutMs: 5000, isAlive: () => false })
    ).rejects.toThrow(/exited before/);
  });

  it('propagates child exit code and serves via CLI static mode', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tideland-qa-server-cli-'));
    fs.writeFileSync(path.join(tmp, 'health.json'), JSON.stringify({ ok: true }));
    try {
      const out = execFileSync(
        process.execPath,
        [
          'scripts/qa-server.mjs',
          '--mode=static',
          `--dir=${tmp}`,
          '--port=4189',
          '--check=/health.json',
          '--',
          process.execPath,
          '-e',
          'fetch("http://127.0.0.1:4189/health.json").then(r=>r.json()).then(d=>{if(!d.ok)process.exit(2);console.log("OK");})',
        ],
        { encoding: 'utf8' }
      );
      expect(out.trim()).toBe('OK');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('gracefully stops already-exited or null children without throwing', async () => {
    await expect(gracefulStopProcessTree(null, 100)).resolves.toBeUndefined();
    await expect(gracefulStopProcessTree({ exitCode: 0, signalCode: null }, 100)).resolves.toBeUndefined();
  });

  it('kills descendants that outlive a terminated process-group leader', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tideland-qa-process-tree-'));
    const pidFile = path.join(tmp, 'descendant.pid');
    const childScript = [
      'const { spawn } = require("node:child_process");',
      'const fs = require("node:fs");',
      'const descendant = spawn(process.execPath, ["-e", "process.on(\\\"SIGTERM\\\", () => {}); setInterval(() => {}, 1000);"] , { stdio: "ignore" });',
      `fs.writeFileSync(${JSON.stringify(pidFile)}, String(descendant.pid));`,
      'process.on("SIGTERM", () => process.exit(0));',
      'setInterval(() => {}, 1000);',
    ].join('\n');
    const child = spawn(process.execPath, ['-e', childScript], { detached: true, stdio: 'ignore' });
    try {
      const deadline = Date.now() + 3000;
      while (!fs.existsSync(pidFile) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10));
      expect(fs.existsSync(pidFile)).toBe(true);
      const descendantPid = Number(fs.readFileSync(pidFile, 'utf8'));
      await new Promise(resolve => setTimeout(resolve, 100));
      await gracefulStopProcessTree(child, 150);
      expect(child.exitCode !== null || child.signalCode !== null).toBe(true);
      expect(() => process.kill(descendantPid, 0)).toThrow();
    } finally {
      await gracefulStopProcessTree(child, 50);
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }, 10000);

  it('tears down a preview server when its QA child fails', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tideland-qa-server-failure-'));
    const port = await getFreePort();
    fs.writeFileSync(path.join(tmp, 'index.html'), 'ready');
    const child = spawn(process.execPath, [
      'scripts/qa-server.mjs', '--mode=static', `--dir=${tmp}`, `--port=${port}`, '--check=/', '--',
      process.execPath, '-e', 'process.exit(17)',
    ], { stdio: 'ignore' });
    try {
      await waitForExit(child);
      expect(child.exitCode).toBe(17);
      await expectPortClosed(port);
    } finally {
      if (child.exitCode === null) child.kill('SIGKILL');
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }, 10000);

  // Windows TerminateProcess does not deliver catchable POSIX SIGTERM (no exit 143 handler).
  it.skipIf(process.platform === 'win32')('tears down the preview server and child process tree on cancellation', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tideland-qa-server-cancel-'));
    const port = await getFreePort();
    fs.writeFileSync(path.join(tmp, 'index.html'), 'ready');
    const child = spawn(process.execPath, [
      'scripts/qa-server.mjs', '--mode=static', `--dir=${tmp}`, `--port=${port}`, '--check=/', '--',
      process.execPath, '-e', 'setInterval(() => {}, 1000)',
    ], { stdio: 'ignore' });
    try {
      expect(await waitForHttpReady(`http://127.0.0.1:${port}/`, { timeoutMs: 3000 })).toBe(200);
      child.kill('SIGTERM');
      await waitForExit(child, 5000);
      expect(child.exitCode).toBe(143);
      await expectPortClosed(port);
    } finally {
      if (child.exitCode === null) child.kill('SIGKILL');
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }, 10000);
});
