import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4183/';
const out = path.resolve(process.env.TIDELAND_QA_DIR || 'outputs/day-sprint/2026-12-16/cp06-living-world-qa');
const headed = process.env.TIDELAND_QA_HEADED === '1';
const angle = process.env.TIDELAND_QA_ANGLE || 'metal';
const minGpuSamples = Number(process.env.TIDELAND_QA_MIN_GPU_SAMPLES ?? (angle === 'swiftshader' ? 0 : 35));
const sampleFrames = Number(process.env.TIDELAND_QA_SAMPLE_FRAMES ?? (angle === 'swiftshader' ? 1 : 240));
const isSoftware = angle === 'swiftshader';
const bootTimeoutMs = Number(process.env.TIDELAND_QA_BOOT_TIMEOUT_MS ?? 360000);
const screenshotTimeoutMs = Number(process.env.TIDELAND_QA_SCREENSHOT_TIMEOUT_MS ?? 120000);
fs.mkdirSync(out, { recursive: true });

const executablePath =
  process.env.CHROME_BIN ||
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
const args = ['--enable-webgl', '--use-gl=angle', `--use-angle=${angle}`];
if (angle === 'swiftshader') args.push('--enable-unsafe-swiftshader');
if (angle !== 'swiftshader') args.push('--disable-frame-rate-limit', '--disable-gpu-vsync');

const browser = await chromium.launch({ headless: !headed, executablePath, args });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
const failedRequests = [];
page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
page.on('console', m => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
page.on('response', r => {
  if (r.status() >= 400) failedRequests.push({ status: r.status(), url: r.url() });
});

const diagnostics = async () =>
  page
    .evaluate(() => ({
      bridge: typeof window.__TIDELAND,
      screen: window.__TIDELAND?.getScreen?.() ?? null,
      loadingHidden: document.querySelector('.loading-screen')?.hidden ?? null,
      loadingText: document.querySelector('.loading-screen')?.innerText?.replace(/\s+/g, ' ').trim() ?? null,
      island: window.__TIDELAND?.developmentIsland?.() ?? null,
    }))
    .catch(err => ({ evalError: String(err) }));

const waitFrames = async count =>
  page.evaluate(
    n =>
      new Promise(resolve => {
        let i = 0;
        const step = () => {
          if (++i >= n) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count,
  );

try {
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  try {
    await page.waitForFunction(() => !!window.__TIDELAND, undefined, { timeout: bootTimeoutMs, polling: 250 });
    await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: bootTimeoutMs });
  } catch (error) {
    const diag = await diagnostics();
    throw new Error(`CP06 startup timed out: ${JSON.stringify({ diag, errors, failedRequests })}`, { cause: error });
  }

  await page.evaluate(() => document.querySelector('[data-action="developmentIsland"]').click());
  await page.waitForFunction(
    () => window.__TIDELAND?.getScreen?.() === 'playing' && window.__TIDELAND?.developmentIsland?.().active === true,
    undefined,
    { timeout: bootTimeoutMs, polling: 250 },
  );

  const withPausedRaf = async fn => {
    await page.evaluate(() => {
      if (window.__TIDELAND_QA_RAF_PAUSE) return;
      const orig = window.requestAnimationFrame.bind(window);
      const queued = [];
      window.__TIDELAND_QA_RAF_PAUSE = { orig, queued };
      window.requestAnimationFrame = cb => {
        queued.push(cb);
        return queued.length;
      };
    });
    try {
      return await fn();
    } finally {
      await page
        .evaluate(() => {
          const state = window.__TIDELAND_QA_RAF_PAUSE;
          if (!state) return;
          window.requestAnimationFrame = state.orig;
          delete window.__TIDELAND_QA_RAF_PAUSE;
          for (const cb of state.queued) state.orig(cb);
        })
        .catch(() => {});
    }
  };
  const drainGpu = () =>
    page.evaluate(() => {
      const glCanvas = [...document.querySelectorAll('canvas')].find(c => c.getContext('webgl2'));
      const gl = glCanvas?.getContext('webgl2');
      if (!gl) return;
      gl.finish();
      const px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    });
  const captureScreenshot = shotPath =>
    withPausedRaf(async () => {
      await drainGpu();
      await page.screenshot({
        path: shotPath,
        animations: 'disabled',
        timeout: screenshotTimeoutMs,
      });
    });

  await page.evaluate(({ enableGpuSampling, software }) => {
    const a = window.__TIDELAND;
    a.developmentPresetForTest('high');
    a.settingsForTest(software ? { vsync: false, textureQuality: 512 } : { vsync: false });
    a.setCapturePaused(true);
    a.dev('god');
    const coast = a.developmentIsland().cameraTargets.find(t => t.id === 'coast');
    a.teleport({ x: coast.view.x, y: a.height(coast.view.x, coast.view.z) + 3.5, z: coast.view.z });
    a.lookAt({ x: coast.focus.x, y: coast.focus.y - 1.2, z: coast.focus.z });
    if (enableGpuSampling) a.setGpuSamplingIntervalForTest(1);
  }, { enableGpuSampling: minGpuSamples > 0, software: isSoftware });
  await waitFrames(isSoftware ? 1 : 3);

  const sampleProfile = async (label, configure, expectedProfile) => {
    await page.evaluate(configure);
    await page.waitForFunction(
      exp => {
        const snap = window.__TIDELAND?.renderingSnapshotForTest?.();
        const expectFoam = exp.water === 'candidate';
        return (
          snap?.water?.appliedProfile === exp.water &&
          snap?.water?.foamMasksEnabled === expectFoam &&
          snap?.atmosphere?.appliedProfile === exp.atmosphere &&
          snap?.light?.appliedProfile === exp.light
        );
      },
      expectedProfile,
      { timeout: 120000, polling: 100 },
    );
    await waitFrames(isSoftware ? 1 : 3);
    await page.evaluate(() => window.__TIDELAND.resetGpuMeasurementWindowForTest());
    const data = await page.evaluate(
      async ({ frames, targetGpuSamples }) => {
        const a = window.__TIDELAND;
        const draw = [];
        const tris = [];
        const raf = [];
        let prev = performance.now();
        const maxFrames = targetGpuSamples > 0 ? Math.max(frames, 1200) : frames;
        for (let i = 0; i < maxFrames; i++) {
          const now = await new Promise(requestAnimationFrame);
          if (i > 0) raf.push(now - prev);
          prev = now;
          const st = a.stats();
          draw.push(st.drawCalls);
          tris.push(st.triangles);
          if (i + 1 >= frames) {
            const gpuNow = a.gpuDiagnosticsForTest().gpu;
            if (!targetGpuSamples || !gpuNow?.supported || gpuNow.sampleCount >= targetGpuSamples) break;
          }
        }
        const gpu = a.gpuDiagnosticsForTest().gpu;
        const snap = a.renderingSnapshotForTest();
        return {
          gpu,
          drawCallsMean: draw.reduce((s, v) => s + v, 0) / draw.length,
          trianglesMean: tris.reduce((s, v) => s + v, 0) / tris.length,
          rafMeanMs: raf.length ? raf.reduce((s, v) => s + v, 0) / raf.length : 0,
          snap,
        };
      },
      { frames: sampleFrames, targetGpuSamples: minGpuSamples },
    );
    await captureScreenshot(path.join(out, `${label}.png`));
    return { label, ...data };
  };

  const origClear = await sampleProfile(
    '01-coast-original-clear',
    () => {
      const a = window.__TIDELAND;
      a.sim().state.timeOfDay = 8.4;
      Object.assign(a.sim().state.progression.weather, { kind: 'clear', blend: 0, rain: 0, storm: 0, mist: 0, remaining: 600 });
      a.developmentAtmosphereProfileForTest('atmosphere', 'original');
      a.developmentAtmosphereProfileForTest('water', 'original');
      a.developmentLightingForTest('original');
    },
    { water: 'original', atmosphere: 'original', light: 'original' },
  );

  const candClear = await sampleProfile(
    '02-coast-candidate-clear',
    () => {
      const a = window.__TIDELAND;
      a.sim().state.timeOfDay = 8.4;
      Object.assign(a.sim().state.progression.weather, { kind: 'clear', blend: 0, rain: 0, storm: 0, mist: 0, remaining: 600 });
      a.developmentAtmosphereProfileForTest('atmosphere', 'candidate');
      a.developmentAtmosphereProfileForTest('water', 'candidate');
      a.developmentLightingForTest('candidate');
    },
    { water: 'candidate', atmosphere: 'candidate', light: 'candidate' },
  );

  const candStorm = await sampleProfile(
    '03-coast-candidate-storm',
    () => {
      const a = window.__TIDELAND;
      a.sim().state.timeOfDay = 11;
      Object.assign(a.sim().state.progression.weather, { kind: 'storm', blend: 1, rain: 1, storm: 1, mist: 0.35, remaining: 600 });
      a.developmentAtmosphereProfileForTest('atmosphere', 'candidate');
      a.developmentAtmosphereProfileForTest('water', 'candidate');
      a.developmentLightingForTest('candidate');
    },
    { water: 'candidate', atmosphere: 'candidate', light: 'candidate' },
  );

  assert.equal(candClear.snap.water.appliedProfile, 'candidate');
  assert.equal(candClear.snap.atmosphere.appliedProfile, 'candidate');
  assert.equal(candClear.snap.light.appliedProfile, 'candidate');
  assert.equal(failedRequests.length, 0, `HTTP >= 400 requests: ${JSON.stringify(failedRequests)}`);
  assert.equal(errors.length, 0, `Unexpected errors: ${errors.join('\n')}`);

  const summary = {
    createdAt: new Date().toISOString(),
    build: candClear.snap.build,
    angle,
    renderer: candClear.snap.device,
    profiles: [origClear, candClear, candStorm].map(p => ({
      label: p.label,
      gpuState: p.gpu?.state ?? 'unsupported',
      gpuP50Ms: p.gpu?.p50Ms ?? null,
      gpuP95Ms: p.gpu?.p95Ms ?? null,
      gpuSamples: p.gpu?.sampleCount ?? 0,
      disjointCount: p.gpu?.disjointCount ?? 0,
      droppedCount: p.gpu?.droppedCount ?? 0,
      rafMeanMs: Number(p.rafMeanMs.toFixed(3)),
      drawCalls: Math.round(p.drawCallsMean),
      triangles: Math.round(p.trianglesMean),
      waterProfile: p.snap.water.appliedProfile,
      atmosphereProfile: p.snap.atmosphere.appliedProfile,
    })),
    failedRequests,
    errors,
  };
  await fs.promises.writeFile(path.join(out, 'results.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log('PASS CP06 Living World QA', JSON.stringify(summary.profiles));
} catch (error) {
  const diag = await diagnostics();
  await fs.promises.writeFile(
    path.join(out, 'failure.json'),
    `${JSON.stringify({ error: String(error), stack: error?.stack, diag, errors, failedRequests }, null, 2)}\n`,
  );
  throw error;
} finally {
  await browser.close();
}
