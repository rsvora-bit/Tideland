import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4185/';
const out = path.resolve(process.env.TIDELAND_QA_DIR || 'outputs/day-sprint/2026-12-16/cp07-diversity-qa');
const headed = process.env.TIDELAND_QA_HEADED === '1';
const angle = process.env.TIDELAND_QA_ANGLE || 'metal';
const bootTimeoutMs = Number(process.env.TIDELAND_QA_BOOT_TIMEOUT_MS ?? 360000);
const screenshotTimeoutMs = Number(process.env.TIDELAND_QA_SCREENSHOT_TIMEOUT_MS ?? 120000);
fs.mkdirSync(out, { recursive: true });

const executablePath =
  process.env.CHROME_BIN ||
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
const args = ['--enable-webgl', '--use-gl=angle', `--use-angle=${angle}`];
if (angle === 'swiftshader') args.push('--enable-unsafe-swiftshader');

const browser = await chromium.launch({ headless: !headed, executablePath, args });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const pixelScale = Number(process.env.TIDELAND_QA_PIXEL_SCALE || 1);
assert.ok(pixelScale > 0 && pixelScale <= 1, 'TIDELAND_QA_PIXEL_SCALE must be above 0 and at most 1');
console.log('QA PIXEL SCALE', pixelScale);
if (pixelScale < 1) await page.addInitScript(scale => { window.__TIDELAND_QA_PIXEL_SCALE = scale; }, pixelScale);
const errors = [];
const failedRequests = [];
page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
page.on('console', m => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
page.on('response', r => {
  if (r.status() >= 400) failedRequests.push({ status: r.status(), url: r.url() });
});

const waitFrames = () =>
  page.evaluate(
    () =>
      new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );

try {
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => !!window.__TIDELAND, undefined, { timeout: bootTimeoutMs, polling: 250 });
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: bootTimeoutMs });

  await page.evaluate(() => document.querySelector('[data-action="developmentIsland"]').click());
  await page.waitForFunction(
    () => window.__TIDELAND?.getScreen?.() === 'playing' && window.__TIDELAND?.developmentIsland?.().active === true,
    undefined,
    { timeout: bootTimeoutMs, polling: 250 },
  );

  await page.keyboard.press('F4');
  await page.locator('.development-material-dock').waitFor({ state: 'visible', timeout: 90000 });
  await page.locator('[data-development-pointer-lock-note]').waitFor({ state: 'visible' });

  const initialNodes = await page.evaluate(() => window.__TIDELAND.nodes().length);
  const initialColliders = await page.evaluate(() => window.__TIDELAND.debugForTest().environmentColliderCount);
  const origStats = await page.evaluate(() => window.__TIDELAND.developmentDiversityStatsForTest());
  assert.equal(origStats.mode, 'original');
  assert.equal(origStats.drawCalls, 0);

  await page.evaluate(() => {
    const a = window.__TIDELAND;
    a.setCapturePaused(true);
    a.dev('god');
    a.dev('time', 10);
    a.teleport({ x: -12, y: a.height(-12, 18) + 4, z: 18 });
    a.lookAt({ x: 20, y: a.height(20, 30) + 1.5, z: 30 });
  });
  await waitFrames();
  await page.screenshot({ path: path.join(out, '01-forest-original.png'), animations: 'disabled', timeout: screenshotTimeoutMs });

  await page.locator('[data-development-diversity]').selectOption('candidate');
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'candidate', undefined, { timeout: 90000 });
  await waitFrames();
  await page.screenshot({ path: path.join(out, '02-forest-diversity-candidate.png'), animations: 'disabled', timeout: screenshotTimeoutMs });

  const candStats = await page.evaluate(() => window.__TIDELAND.developmentDiversityStatsForTest());
  assert.equal(candStats.available, true);
  assert.ok(candStats.understoryInstances > 0, 'Expected visible understory instances in forest CP07 view');
  assert.ok(candStats.drawCalls > 0 && candStats.drawCalls <= 20, `Expected merged instanced batching <= 20 draw calls, got ${candStats.drawCalls}`);
  assert.ok(candStats.biomesCovered.includes('forest'), 'Expected forest biome diversity');
  assert.ok(candStats.biomesCovered.includes('coast') || candStats.biomesCovered.includes('alpine'));

  // Capture coast view in Candidate vs Original (pan along beach so coastal landmarks fall in frustum)
  await page.evaluate(() => {
    const a = window.__TIDELAND;
    a.developmentTeleport('coast');
    a.lookAt({ x: 30, y: a.height(30, 35) + 1.5, z: 35 });
  });
  await waitFrames();
  const coastStats = await page.evaluate(() => window.__TIDELAND.developmentDiversityStatsForTest());
  assert.ok(coastStats.landmarkInstances > 0 && coastStats.landmarkInstances <= 32, `Expected spatially culled single-LOD landmarks in coast view (1..32), got ${coastStats.landmarkInstances}`);
  // Every coastal landmark GLB has exactly 3 material primitives at LOD1; sub-instances must be exactly 3x logical placements (no stacked LODs).
  assert.equal(
    coastStats.landmarkSubInstances,
    coastStats.landmarkInstances * 3,
    `Expected exactly 3 LOD1 material primitives per landmark placement (logical=${coastStats.landmarkInstances}, sub=${coastStats.landmarkSubInstances})`,
  );
  assert.ok(coastStats.drawCalls > 0 && coastStats.drawCalls <= 20, `Expected coast draw calls <= 20, got ${coastStats.drawCalls}`);
  await page.screenshot({ path: path.join(out, '03-coast-diversity-candidate.png'), animations: 'disabled', timeout: screenshotTimeoutMs });

  await page.locator('[data-development-diversity]').selectOption('original');
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'original', undefined, { timeout: 90000 });
  await waitFrames();
  await page.screenshot({ path: path.join(out, '04-coast-original.png'), animations: 'disabled', timeout: screenshotTimeoutMs });

  // EX-2 soak test: rapid candidate <-> original toggling
  for (let cycle = 0; cycle < 3; cycle++) {
    await page.locator('[data-development-diversity]').selectOption('candidate');
    await page.locator('[data-development-diversity]').selectOption('original');
  }
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'original', undefined, { timeout: 90000 });
  await page.locator('[data-development-diversity]').selectOption('candidate');
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'candidate', undefined, { timeout: 90000 });
  await waitFrames();
  const soakStats = await page.evaluate(() => window.__TIDELAND.developmentDiversityStatsForTest());
  assert.equal(soakStats.understoryInstances, coastStats.understoryInstances, 'Rapid toggle soak must not duplicate understory placements');
  assert.equal(soakStats.landmarkInstances, coastStats.landmarkInstances, 'Rapid toggle soak must not duplicate landmark placements');
  assert.equal(soakStats.drawCalls, coastStats.drawCalls, 'Rapid toggle soak must preserve draw call count');
  await page.locator('[data-development-diversity]').selectOption('original');
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'original', undefined, { timeout: 90000 });

  const afterNodes = await page.evaluate(() => window.__TIDELAND.nodes().length);
  const afterColliders = await page.evaluate(() => window.__TIDELAND.debugForTest().environmentColliderCount);
  assert.equal(afterNodes, initialNodes, 'Resource node count must remain unchanged');
  assert.equal(afterColliders, initialColliders, 'Collider count must remain unchanged');
  assert.deepEqual(failedRequests, [], `HTTP >= 400 requests: ${JSON.stringify(failedRequests)}`);
  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join('\n')}`);

  await fs.promises.writeFile(
    path.join(out, 'results.json'),
    `${JSON.stringify({ origStats, candStats, coastStats, soakStats, initialNodes, initialColliders, failedRequests, errors }, null, 2)}\n`,
  );
  console.log('PASS CP07 World Diversity + CP08 Dev Tools QA', JSON.stringify(candStats));
} catch (error) {
  const diag = await page
    .evaluate(() => ({
      bridge: typeof window.__TIDELAND,
      screen: window.__TIDELAND?.getScreen?.() ?? null,
      loadingText: document.querySelector('.loading-screen')?.innerText?.replace(/\s+/g, ' ').trim() ?? null,
      diversity: window.__TIDELAND?.developmentDiversityStatsForTest?.() ?? null,
    }))
    .catch(() => null);
  await fs.promises.writeFile(
    path.join(out, 'failure.json'),
    `${JSON.stringify({ error: String(error), stack: error?.stack, diag, errors, failedRequests }, null, 2)}\n`,
  );
  throw error;
} finally {
  await browser.close();
}
