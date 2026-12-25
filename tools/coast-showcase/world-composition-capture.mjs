import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const out = path.resolve(process.env.TIDELAND_QA_DIR || 'test-results/world-composition');
const metricsOnly = process.env.TIDELAND_METRICS_ONLY === '1';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: false, executablePath: process.env.CHROME_BIN,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=d3d11'],
});
const urls = [
  ['candidate', process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4188/'],
  ['baseline', process.env.TIDELAND_BASE_URL || 'http://127.0.0.1:4187/'],
].filter(([label]) => (process.env.TIDELAND_CAPTURE_LABELS || 'candidate,baseline').split(',').includes(label));
let sites;
try {
  for (const [label, url] of urls) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage(), errors = [], metrics = [], shots = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('tideland:settings:v1', JSON.stringify({
      quality: 'high', vsync: false, language: 'en', menuMotion: false, menuBackdrop: 'forest',
    })));
    const api = (fn, arg) => page.evaluate(fn, arg);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__TIDELAND && document.querySelector('.loading-screen')?.hidden, null, { timeout: 240000 });
    const device = await api(() => window.__TIDELAND.graphicsDeviceInfo());
    assert.match(device.renderer, /NVIDIA GeForce RTX 5060.*Direct3D11/i);
    await page.locator('#world-seed').fill('731942');
    await page.locator('[data-action="new"]').click();
    await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
    await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 240000 });
    await api(() => { const a = window.__TIDELAND; a.dev('testing'); a.dev('god'); a.dev('fly'); a.dev('day'); });
    const enabled = await api(() => window.__TIDELAND.coastShowcaseForTest(true));
    assert.ok(enabled.active);
    if (label === 'candidate') {
      sites = await api(() => window.__TIDELAND.coastShowcaseSitesForTest());
      assert.equal(sites.length, 5, 'all five coastal sites must be available');
      assert.ok(sites.every(site => site.placements.length >= 3), 'each site needs a playable composition');
      await writeFile(path.join(out, 'sites.json'), JSON.stringify(sites, null, 2));
    }
    await page.addStyleTag({ content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }' });
    for (const site of sites) {
      const camera = (x, z) => ({
        x: site.x + Math.cos(site.yaw) * x + Math.sin(site.yaw) * z,
        z: site.z - Math.sin(site.yaw) * x + Math.cos(site.yaw) * z,
      });
      const target = camera(0, 0);
      const views = [
        ['distance', camera(18, 58), target], ['approach', camera(4, 24), target],
        ['detail', camera(-5, 7), camera(-5, 0)], ['passage', camera(0, 14), camera(0, -6)],
      ];
      for (const weather of metricsOnly ? ['day'] : ['day', 'rain']) {
        await api(kind => {
          const a = window.__TIDELAND; a.dev('day');
          const w = a.sim().state.progression.weather;
          Object.assign(w, { kind: kind === 'rain' ? 'rain' : 'clear', remaining: 3600,
            blend: kind === 'rain' ? 1 : 0, rain: kind === 'rain' ? 1 : 0, mist: 0, storm: 0 });
        }, weather);
        await page.waitForTimeout(weather === 'rain' ? 2500 : 500);
        for (const [view, from, to] of views) {
          if (metricsOnly && view !== 'approach') continue;
          await api(({ from, to }) => {
            const a = window.__TIDELAND;
            a.teleport({ ...from, y: a.height(from.x, from.z) + .2 });
            a.lookAt({ ...to, y: a.height(to.x, to.z) + 1.4 });
          }, { from, to });
          await page.waitForTimeout(600);
          if (view === 'approach' && weather === 'day') {
            await api(() => window.__TIDELAND.resetFrameIntervalsForTest());
            const rafIntervalsMs = await api(() => new Promise(resolve => {
              const intervals = []; let previous; const start = performance.now();
              function frame(time) {
                if (previous !== undefined) intervals.push(time - previous);
                previous = time;
                if (performance.now() - start < 3000) requestAnimationFrame(frame);
                else resolve(intervals);
              }
              requestAnimationFrame(frame);
            }));
            metrics.push({ site: site.kind, rafIntervalsMs, intervalsMs: await api(() => window.__TIDELAND.frameIntervalsForTest()),
              diagnostics: await api(() => window.__TIDELAND.gpuDiagnosticsForTest()) });
          }
          if (metricsOnly) continue;
          const file = site.kind + '-' + view + '-' + weather + '.png';
          await page.screenshot({ path: path.join(out, label + '-' + file) }); shots.push(file);
        }
      }
    }
    await writeFile(path.join(out, label + '.json'), JSON.stringify({
      label, url, device, seed: 731942, resolution: [1280, 720], quality: 'high',
      vsync: false, protocol: '3s native RAF intervals and separate game-loop callback intervals at fixed approach; screenshots outside interval', metrics, shots, errors,
    }, null, 2));
    assert.deepEqual(errors, [], label + ' console errors');
    await context.close();
  }
} finally { await browser.close(); }
