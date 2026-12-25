import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const out = path.resolve(process.env.TIDELAND_QA_DIR || 'test-results/unified-environment');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: false, executablePath: process.env.CHROME_BIN,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=d3d11'] });
const urls = { candidate: process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4190/',
  baseline: process.env.TIDELAND_BASE_URL || 'http://127.0.0.1:4188/' };
const results = {};
let views;
function summary(values) {
  const a = values.filter(v => v > 0 && Number.isFinite(v)).sort((x, y) => x - y), n = a.length;
  if (!n) return null;
  const tail = Math.max(1, Math.ceil(n * .01)), sum = a.reduce((s, v) => s + v, 0);
  return { samples: n, averageRate: 1000 * n / sum, p95Ms: a[Math.min(n - 1, Math.floor(n * .95))],
    p99Ms: a[Math.min(n - 1, Math.floor(n * .99))], onePercentLow: 1000 * tail / a.slice(-tail).reduce((s, v) => s + v, 0) };
}
try {
  for (const label of (process.env.TIDELAND_QA_CANDIDATE_ONLY === '1' ? ['candidate'] : ['candidate', 'baseline'])) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const api = (fn, arg) => page.evaluate(fn, arg);
    await page.addInitScript(() => localStorage.setItem('tideland:settings:v1', JSON.stringify({
      quality: 'high', vsync: false, language: 'en', menuMotion: false, menuBackdrop: 'forest' })));
    await page.goto(urls[label], { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__TIDELAND && document.querySelector('.loading-screen')?.hidden, null, { timeout: 240000 });
    const device = await api(() => window.__TIDELAND.graphicsDeviceInfo());
    assert.match(device.renderer, /RTX 5060.*Direct3D11/i);
    await page.locator('#world-seed').fill('731942');
    await page.locator('[data-action="new"]').click();
    await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
    await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 240000 });
    await api(() => { const a = window.__TIDELAND; a.dev('testing'); a.dev('god'); a.dev('fly'); });
    const enabled = await api(label => label === 'candidate' ? window.__TIDELAND.worldEnvironmentForTest(true)
      : window.__TIDELAND.coastShowcaseForTest(true), label);
    assert.ok(enabled.active, 'showcase must be active');
    if (label === 'candidate') {
      const info = await api(() => window.__TIDELAND.worldEnvironmentStatsForTest());
      assert.ok(info?.landmarks.some(s => s.id === 'forest') && info.landmarks.some(s => s.id === 'slope'), 'landscape sites must exist');
      assert.equal(info.textureFallbacks, 0, 'all KTX2 textures must load');
      assert.equal(info.compressedTextures, info.textureCount, 'all textures must be compressed');
      views = await api(landmarks => ['industrial-pier', 'rocky-cove', 'forest', 'slope'].map(id => {
        const site = landmarks.find(s => s.id === id); if (!site) throw new Error('Missing ' + id);
        const a = window.__TIDELAND, { x, z } = site;
        const gx = a.height(x + 2, z) - a.height(x - 2, z), gz = a.height(x, z + 2) - a.height(x, z - 2);
        const length = Math.hypot(gx, gz) || 1;
        const from = id === 'industrial-pier' || id === 'rocky-cove'
          ? { x: x + Math.sin(site.yaw) * 26 + Math.cos(site.yaw) * 5, z: z + Math.cos(site.yaw) * 26 - Math.sin(site.yaw) * 5 }
          : id === 'slope' ? { x: x - gx / length * 24, z: z - gz / length * 24 } : { x: x + 12, z: z + 24 };
        return { id, from, to: { x, z } };
      }), info.landmarks);
    }
    await page.addStyleTag({ content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }' });
    const measurements = [];
    for (const site of views) {
      const { from, to } = site;
      for (const weather of ['day', 'rain', 'night']) {
        await api(({ from, to, weather }) => {
          const a = window.__TIDELAND;
          a.teleport({ ...from, y: a.height(from.x, from.z) + 2 });
          a.lookAt({ ...to, y: a.height(to.x, to.z) + 2 });
          const s = a.sim().state; s.timeOfDay = weather === 'night' ? 0 : 10;
          Object.assign(s.progression.weather, { kind: weather === 'rain' ? 'rain' : 'clear',
            remaining: 3600, blend: weather === 'rain' ? 1 : 0, rain: weather === 'rain' ? 1 : 0, mist: 0, storm: 0 });
        }, { from, to, weather });
        await page.waitForTimeout(weather === 'rain' ? 2200 : 900);
        if (weather === 'day' && process.env.TIDELAND_QA_SCREENSHOTS_ONLY !== '1') {
          for (let run = 1; run <= 3; run++) {
            await api(() => window.__TIDELAND.resetFrameIntervalsForTest());
            const raf = await api(() => new Promise(resolve => {
              const a = []; let last; const start = performance.now();
              function frame(t) { if (last !== undefined) a.push(t - last); last = t;
                if (performance.now() - start < 2000) requestAnimationFrame(frame); else resolve(a); }
              requestAnimationFrame(frame);
            }));
            const callbacks = await api(() => window.__TIDELAND.frameIntervalsForTest());
            const diagnostics = await api(() => window.__TIDELAND.gpuDiagnosticsForTest());
            measurements.push({ site: site.id, run, rafIntervalsMs: raf, raf: summary(raf),
              gameCallbackIntervalsMs: callbacks, gameCallbacks: summary(callbacks), diagnostics });
          }
        }
        await page.screenshot({ path: path.join(out, label + '-' + site.id + '-' + weather + '.png') });
      }
    }
    results[label] = { device, measurements, errors, environment: await api(() => window.__TIDELAND.worldEnvironmentStatsForTest?.() ?? null) };
    await writeFile(path.join(out, label + '.json'), JSON.stringify(results[label], null, 2));
    assert.deepEqual(errors, [], label + ' console errors');
    await context.close();
  }
} finally { await browser.close(); }
