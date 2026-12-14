// @ts-nocheck — exercises Node static server lifecycle helper.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { createStaticServer, waitForHttpReady } from '../scripts/qa-server.mjs';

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
});
