import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import net from 'node:net';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { evaluatePerformanceBudget } from '../src/benchmark/performanceBudget.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BUDGET_PATH = path.join(ROOT_DIR, 'docs/performance/cp02-m5-high-spawn-v1.json');

function parseArgs(argv) {
  const opts = {
    url: '',
    abUrl: '',
    outDir: path.join(ROOT_DIR, 'test-results/m5-startup'),
    cold: 3,
    warm: 3,
    warmOnly: false,
    frames: 480,
    entryFrames: 120,
    labelPrefix: 'candidate',
    abLabelPrefix: 'baseline',
    allowAnyGpu: false,
    serveDist: '',
  };
  for (const arg of argv) {
    if (arg.startsWith('--url=')) opts.url = arg.slice(6);
    else if (arg.startsWith('--ab-url=')) opts.abUrl = arg.slice(9);
    else if (arg.startsWith('--out=')) opts.outDir = path.resolve(arg.slice(6));
    else if (arg.startsWith('--cold=')) opts.cold = Math.max(0, Number(arg.slice(7)));
    else if (arg.startsWith('--warm=')) opts.warm = Math.max(0, Number(arg.slice(7)));
    else if (arg === '--warm-only') opts.warmOnly = true;
    else if (arg.startsWith('--frames=')) opts.frames = Math.max(60, Number(arg.slice(9)));
    else if (arg.startsWith('--entry-frames=')) opts.entryFrames = Math.max(30, Number(arg.slice(15)));
    else if (arg.startsWith('--label=')) opts.labelPrefix = arg.slice(8);
    else if (arg.startsWith('--ab-label=')) opts.abLabelPrefix = arg.slice(11);
    else if (arg === '--allow-any-gpu') opts.allowAnyGpu = true;
    else if (arg.startsWith('--serve-dist=')) opts.serveDist = path.resolve(arg.slice(13));
  }
  return opts;
}

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4250;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

async function startPreviewServer(distDir) {
  const port = await getFreePort();
  const proc = spawn(
    'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--outDir', distDir],
    { cwd: ROOT_DIR, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const url = `http://127.0.0.1:${port}/`;
  const started = Date.now();
  while (Date.now() - started < 20000) {
    try {
      const res = await fetch(url);
      if (res.ok) return { url, close: () => proc.kill('SIGTERM') };
    } catch {
      // Wait for Vite preview readiness.
    }
    await new Promise(r => setTimeout(r, 150));
  }
  proc.kill('SIGTERM');
  throw new Error(`Timed out waiting for Vite preview on ${url} (${distDir})`);
}

function summarizeIntervals(intervals) {
  if (!intervals.length) {
    return { count: 0, meanMs: null, p50Ms: null, p95Ms: null, maxMs: null, over16Ms: 0, over33Ms: 0, over50Ms: 0 };
  }
  const sorted = [...intervals].sort((a, b) => a - b);
  const at = q => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1))];
  return {
    count: intervals.length,
    meanMs: Number((intervals.reduce((a, b) => a + b, 0) / intervals.length).toFixed(3)),
    p50Ms: Number(at(0.5).toFixed(3)),
    p95Ms: Number(at(0.95).toFixed(3)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(3)),
    over16Ms: intervals.filter(v => v > 16.7).length,
    over33Ms: intervals.filter(v => v > 33.4).length,
    over50Ms: intervals.filter(v => v > 50).length,
  };
}

async function runSingle({ url, label, userDataDir, mode, outDir, budget, chromeBin, opts }) {
  const browserArgs = [
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=metal',
    '--disable-frame-rate-limit',
    '--disable-gpu-vsync',
  ];
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    executablePath: chromeBin,
    args: browserArgs,
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
  });

  await context.addInitScript(() => {
    for (const k of Object.keys(localStorage)) {
      if (k !== 'tideland:settings:v1') localStorage.removeItem(k);
    }
    const key = 'tideland:settings:v1';
    const settings = JSON.parse(localStorage.getItem(key) || '{}');
    settings.quality = 'high';
    settings.vsync = false;
    localStorage.setItem(key, JSON.stringify(settings));
  });

  const page = context.pages()[0] || (await context.newPage());
  const errors = [];
  const warnings = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
    else if (m.type() === 'warning') warnings.push(m.text());
  });

  const started = Date.now();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => !!window.__TIDELAND, null, { timeout: 180000 });
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 180000 });
  const menuReadyMs = Date.now() - started;

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => {
    document.querySelector('.menu-screen [data-action="new"]')?.click();
    const seed = document.querySelector('#world-seed');
    if (!seed) throw new Error('Missing world seed input');
    seed.value = '731942';
  });

  const gameStarted = Date.now();
  await page.evaluate(() => document.querySelector('[data-save-action][data-save-slot]')?.click());
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 180000 });
  const inGameStartupMs = Date.now() - gameStarted;

  // Immediately sample first N animation frames after entering gameplay to detect shader/warmup hitches.
  const entrySummary = await page.evaluate(async frameLimit => {
    const stamps = [];
    for (let i = 0; i < frameLimit + 1; i++) {
      stamps.push(await new Promise(requestAnimationFrame));
    }
    const intervals = stamps.slice(1).map((v, idx) => v - stamps[idx]);
    return {
      intervals: intervals.map(v => Number(v.toFixed(2))),
      firstFrameSpanMs: window.__TIDELAND.startupProfileForTest?.()?.trace?.spans?.find(s => s.name === 'play.firstFrame')?.durationMs ?? null,
    };
  }, opts.entryFrames);

  await page.evaluate(() => {
    const a = window.__TIDELAND;
    a.setCapturePaused(true);
    a.dev('god');
    a.dev('time', 10);
    const p = a.world().spawn;
    a.teleport(p);
    a.lookAt({ x: p.x + 80, y: p.y + 4, z: p.z - 80 });
  });
  await page.waitForTimeout(3000);

  const gpuSetup = await page.evaluate(() => {
    const a = window.__TIDELAND;
    const device = a.graphicsDeviceInfo?.() ?? null;
    const before = a.gpuDiagnosticsForTest?.().gpu ?? null;
    const sampling = before?.supported ? a.setGpuSamplingIntervalForTest(16) : false;
    const reset = sampling && a.resetGpuMeasurementWindowForTest();
    return { device, before, sampling, reset };
  });
  if (!opts.allowAnyGpu) {
    assert.match(gpuSetup.device?.renderer ?? '', /ANGLE \(Apple, ANGLE Metal Renderer: Apple M\d+/);
  }

  const perf = await page.evaluate(async sampleFrames => {
    const a = window.__TIDELAND;
    const timestamps = [];
    const stats = [];
    for (let i = 0; i < sampleFrames; i++) {
      timestamps.push(await new Promise(requestAnimationFrame));
      stats.push(a.stats());
    }
    const mean = k => stats.reduce((n, s) => n + s[k], 0) / stats.length;
    const intervals = timestamps.slice(1).map((v, idx) => v - timestamps[idx]);
    const sorted = [...intervals].sort((x, y) => x - y);
    const slowCount = Math.max(1, Math.ceil(sorted.length * 0.01));
    const rafFrameMs = (timestamps.at(-1) - timestamps[0]) / (timestamps.length - 1);
    const telemetryFps = mean('fps');
    const settings = a.cameraState().settings;
    const art = a.worldArt?.() ?? null;
    const gpuAfter = a.gpuDiagnosticsForTest?.().gpu ?? null;
    const rendererMemory = a.gpuDiagnosticsForTest?.().memory ?? null;
    const build = a.renderingSnapshotForTest?.().build ?? null;
    const startupProfile = a.startupProfileForTest?.() ?? null;
    return {
      seed: a.snapshot().seed,
      preset: settings.quality,
      vsync: settings.vsync,
      renderScale: settings.renderScale,
      foliageDensity: settings.foliageDensity,
      viewpoint: 'spawn',
      sampleFrames,
      postFX: stats.at(-1)?.postFX ?? null,
      fps: telemetryFps,
      frameMs: telemetryFps > 0 ? 1000 / telemetryFps : rafFrameMs,
      rafFps: 1000 / rafFrameMs,
      rafFrameMs,
      rafP95FrameMs: sorted[Math.ceil(sorted.length * 0.95) - 1] ?? null,
      rafOnePercentLow: 1000 / (sorted.slice(-slowCount).reduce((sum, v) => sum + v, 0) / slowCount),
      drawCalls: mean('drawCalls'),
      triangles: mean('triangles'),
      grassChunks: art?.grassChunks ?? null,
      grassInstances: art?.grassInstances ?? null,
      treeCount: art?.trees?.length ?? null,
      gpuAfter,
      rendererMemory,
      build,
      startupProfile,
    };
  }, opts.frames);

  const dropDelta = (perf.gpuAfter?.droppedCount ?? 0) - (gpuSetup.before?.droppedCount ?? 0);
  const disjointDelta = (perf.gpuAfter?.disjointCount ?? 0) - (gpuSetup.before?.disjointCount ?? 0);
  const gpuValid =
    !!gpuSetup.before?.supported &&
    (perf.gpuAfter?.sampleCount ?? 0) >= 30 &&
    Number.isFinite(perf.gpuAfter?.p50Ms) &&
    Number.isFinite(perf.gpuAfter?.p95Ms) &&
    dropDelta === 0 &&
    disjointDelta === 0;

  const observation = {
    label,
    mode,
    url,
    preset: perf.preset,
    vsync: perf.vsync,
    renderScale: perf.renderScale,
    seed: perf.seed,
    viewpoint: perf.viewpoint,
    sampleFrames: perf.sampleFrames,
    device: gpuSetup.device,
    browser: { headless: false, angle: 'metal', renderer: gpuSetup.device?.renderer ?? null },
    build: perf.build,
    menuReadyMs,
    inGameStartupMs,
    postFX: perf.postFX,
    precompileTimedOut: perf.startupProfile?.precompileTimedOut ?? warnings.some(w => w.includes('GPU shader precompile exceeded')),
    precompileDurationMs: perf.startupProfile?.precompileDurationMs ?? null,
    entryFrames: {
      firstFrameSpanMs: entrySummary.firstFrameSpanMs,
      ...summarizeIntervals(entrySummary.intervals),
      intervalsMs: entrySummary.intervals,
    },
    gpuTiming: {
      supported: !!gpuSetup.before?.supported,
      valid: gpuValid,
      state: perf.gpuAfter?.state ?? 'unsupported',
      p50Ms: gpuValid ? perf.gpuAfter.p50Ms : null,
      p95Ms: gpuValid ? perf.gpuAfter.p95Ms : null,
      sampleCount: perf.gpuAfter?.sampleCount ?? 0,
      droppedDelta: dropDelta,
      disjointDelta,
    },
    rendererMemory: perf.rendererMemory,
    drawCalls: Number(perf.drawCalls.toFixed(1)),
    triangles: Math.round(perf.triangles),
    rafFps: Number(perf.rafFps.toFixed(2)),
    rafFrameMs: Number(perf.rafFrameMs.toFixed(3)),
    rafP95FrameMs: Number((perf.rafP95FrameMs ?? 0).toFixed(3)),
    rafOnePercentLow: Number(perf.rafOnePercentLow.toFixed(2)),
    errors,
    startupProfile: perf.startupProfile,
  };

  const budgetResult = evaluatePerformanceBudget(observation, budget);
  const full = { ...observation, budgetResult };
  await fs.writeFile(path.join(outDir, `${label}.json`), JSON.stringify(full, null, 2) + '\n');
  await context.close();
  return full;
}

function safeShell(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  await fs.mkdir(opts.outDir, { recursive: true });
  const budget = JSON.parse(await fs.readFile(BUDGET_PATH, 'utf8'));
  const chromeBin = process.env.CHROME_BIN || DEFAULT_CHROME_BIN;

  let localServer = null;
  if (!opts.url) {
    localServer = await startPreviewServer(opts.serveDist || path.join(ROOT_DIR, 'dist'));
    opts.url = localServer.url;
  }

  const targets = opts.abUrl
    ? [
        { key: 'candidate', prefix: opts.labelPrefix, url: opts.url },
        { key: 'baseline', prefix: opts.abLabelPrefix, url: opts.abUrl },
      ]
    : [{ key: 'candidate', prefix: opts.labelPrefix, url: opts.url }];

  const tempDirs = [];
  const runs = [];
  const warmDirs = new Map();
  const hostEnvStart = safeShell('pmset -g batt && uptime');

  try {
    // Interleaved cold runs (fresh Chrome profile per run -> no HTTP, V8, or ANGLE shader disk cache).
    for (let i = 1; i <= opts.cold; i++) {
      for (const target of targets) {
        const label = opts.abUrl ? `${target.prefix}-cold-${i}` : `cold-${i}`;
        if (opts.warmOnly) continue;
        const dir = await fs.mkdtemp(path.join(os.tmpdir(), `tideland-m5-${label}-`));
        tempDirs.push(dir);
        const res = await runSingle({ url: target.url, label, userDataDir: dir, mode: 'cold', outDir: opts.outDir, budget, chromeBin, opts });
        runs.push(res);
        console.log(
          `DONE ${label}: menu=${res.menuReadyMs}ms game=${res.inGameStartupMs}ms firstFrame=${res.entryFrames.firstFrameSpanMs ?? 'n/a'}ms timeout=${res.precompileTimedOut} gpu=${res.gpuTiming.p50Ms}/${res.gpuTiming.p95Ms}ms budget=${res.budgetResult.checks.filter(c => c.pass).length}/${res.budgetResult.checks.length}`,
        );
      }
    }

    // Prime warm caches (not counted as warm run).
    if (opts.warm > 0) {
      for (const target of targets) {
        const warmDir = await fs.mkdtemp(path.join(os.tmpdir(), `tideland-m5-${target.prefix}-warm-`));
        tempDirs.push(warmDir);
        warmDirs.set(target.key, warmDir);
        const label = opts.abUrl ? `${target.prefix}-warm-prime` : 'warm-prime';
        const res = await runSingle({ url: target.url, label, userDataDir: warmDir, mode: 'warm-prime', outDir: opts.outDir, budget, chromeBin, opts });
        runs.push(res);
        console.log(
          `DONE ${label}: menu=${res.menuReadyMs}ms game=${res.inGameStartupMs}ms firstFrame=${res.entryFrames.firstFrameSpanMs ?? 'n/a'}ms timeout=${res.precompileTimedOut} gpu=${res.gpuTiming.p50Ms}/${res.gpuTiming.p95Ms}ms`,
        );
      }

      // Interleaved warm runs sharing warmed Chrome userDataDir.
      for (let i = 1; i <= opts.warm; i++) {
        for (const target of targets) {
          const label = opts.abUrl ? `${target.prefix}-warm-${i}` : `warm-${i}`;
          const res = await runSingle({ url: target.url, label, userDataDir: warmDirs.get(target.key), mode: 'warm', outDir: opts.outDir, budget, chromeBin, opts });
          runs.push(res);
          console.log(
            `DONE ${label}: menu=${res.menuReadyMs}ms game=${res.inGameStartupMs}ms firstFrame=${res.entryFrames.firstFrameSpanMs ?? 'n/a'}ms timeout=${res.precompileTimedOut} gpu=${res.gpuTiming.p50Ms}/${res.gpuTiming.p95Ms}ms budget=${res.budgetResult.checks.filter(c => c.pass).length}/${res.budgetResult.checks.length}`,
          );
        }
      }
    }

    const hostEnvEnd = safeShell('pmset -g batt && pmset -g therm && uptime');
    const summary = {
      recordedAt: new Date().toISOString(),
      hostEnvStart,
      hostEnvEnd,
      options: { cold: opts.cold, warm: opts.warm, frames: opts.frames, entryFrames: opts.entryFrames, interleavedAB: !!opts.abUrl },
      runs: runs.map(r => ({
        label: r.label,
        mode: r.mode,
        commit: r.build?.commit ?? null,
        menuReadyMs: r.menuReadyMs,
        inGameStartupMs: r.inGameStartupMs,
        firstFrameSpanMs: r.entryFrames.firstFrameSpanMs,
        entry120P95Ms: r.entryFrames.p95Ms,
        entry120MaxMs: r.entryFrames.maxMs,
        entryOver33Ms: r.entryFrames.over33Ms,
        precompileTimedOut: r.precompileTimedOut,
        precompileDurationMs: r.precompileDurationMs,
        gpuP50Ms: r.gpuTiming.p50Ms,
        gpuP95Ms: r.gpuTiming.p95Ms,
        drawCalls: r.drawCalls,
        triangles: r.triangles,
        rafFps: r.rafFps,
        rafOnePercentLow: r.rafOnePercentLow,
        budgetPassed: r.budgetResult.checks.filter(c => c.pass).length,
        budgetTotal: r.budgetResult.checks.length,
        gpuP95Reference: r.budgetResult.informational.reference,
        failedChecks: r.budgetResult.checks.filter(c => !c.pass).map(c => c.name),
        counters: r.startupProfile?.trace?.counters ?? {},
        topSpans: (r.startupProfile?.trace?.spans ?? [])
          .filter(s => s.durationMs >= 15)
          .sort((a, b) => b.durationMs - a.durationMs)
          .slice(0, 22)
          .map(s => ({ name: s.name, depth: s.depth, durationMs: s.durationMs, meta: s.meta })),
      })),
    };
    await fs.writeFile(path.join(opts.outDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
    console.log(`SUMMARY_WRITTEN ${path.join(opts.outDir, 'summary.json')}`);
  } finally {
    if (localServer) localServer.close();
    for (const dir of tempDirs) await fs.rm(dir, { recursive: true, force: true });
  }
}

await main();
