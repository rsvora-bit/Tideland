import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4185/';
const out = path.resolve(process.env.TIDELAND_QA_DIR || 'outputs/day-sprint/2026-12-16/cp07-diversity-qa');
const headed = process.env.TIDELAND_QA_HEADED === '1';
const angle = process.env.TIDELAND_QA_ANGLE || 'metal';
fs.mkdirSync(out, { recursive: true });

const executablePath =
  process.env.CHROME_BIN ||
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
const args = ['--enable-webgl', '--use-gl=angle', `--use-angle=${angle}`];
if (angle === 'swiftshader') args.push('--enable-unsafe-swiftshader');

const browser = await chromium.launch({ headless: !headed, executablePath, args });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => !!window.__TIDELAND, undefined, { timeout: 120000 });
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 120000 });

  await page.evaluate(() => document.querySelector('[data-action="developmentIsland"]').click());
  await page.waitForFunction(
    () => window.__TIDELAND?.getScreen?.() === 'playing' && window.__TIDELAND?.developmentIsland?.().active === true,
    undefined,
    { timeout: 180000 },
  );

  await page.keyboard.press('F4');
  await page.locator('.development-material-dock').waitFor({ state: 'visible', timeout: 15000 });
  await page.locator('[data-development-pointer-lock-note]').waitFor({ state: 'visible' });

  const initialNodes = await page.evaluate(() => window.__TIDELAND.nodes().length);
  const initialColliders = await page.evaluate(() => window.__TIDELAND.debugForTest().environmentColliderCount);
  const origStats = await page.evaluate(() => window.__TIDELAND.developmentDiversityStatsForTest());
  assert.equal(origStats.mode, 'original');
  assert.equal(origStats.drawCalls, 0);

  const waitFrames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

  await page.evaluate(() => {
    const a = window.__TIDELAND;
    a.setCapturePaused(true);
    a.dev('god');
    a.dev('time', 10);
    a.teleport({ x: -12, y: a.height(-12, 18) + 4, z: 18 });
    a.lookAt({ x: 20, y: a.height(20, 30) + 1.5, z: 30 });
  });
  await waitFrames();
  await page.screenshot({ path: path.join(out, '01-forest-original.png') });

  await page.locator('[data-development-diversity]').selectOption('candidate');
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'candidate');
  await waitFrames();
  await page.screenshot({ path: path.join(out, '02-forest-diversity-candidate.png') });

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
  assert.ok(coastStats.drawCalls > 0 && coastStats.drawCalls <= 20, `Expected coast draw calls <= 20, got ${coastStats.drawCalls}`);
  await page.screenshot({ path: path.join(out, '03-coast-diversity-candidate.png') });

  await page.locator('[data-development-diversity]').selectOption('original');
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'original');
  await waitFrames();
  await page.screenshot({ path: path.join(out, '04-coast-original.png') });

  // EX-2 soak test: rapid candidate <-> original toggling + repeated Development Island reset
  for (let cycle = 0; cycle < 3; cycle++) {
    await page.locator('[data-development-diversity]').selectOption('candidate');
    await page.locator('[data-development-diversity]').selectOption('original');
  }
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'original');
  await page.locator('[data-development-diversity]').selectOption('candidate');
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'candidate');
  await waitFrames();
  const soakStats = await page.evaluate(() => window.__TIDELAND.developmentDiversityStatsForTest());
  assert.equal(soakStats.understoryInstances, coastStats.understoryInstances, 'Rapid toggle soak must not duplicate understory placements');
  assert.equal(soakStats.landmarkInstances, coastStats.landmarkInstances, 'Rapid toggle soak must not duplicate landmark placements');
  assert.equal(soakStats.drawCalls, coastStats.drawCalls, 'Rapid toggle soak must preserve draw call count');
  await page.locator('[data-development-diversity]').selectOption('original');
  await page.waitForFunction(() => window.__TIDELAND.developmentDiversityStatsForTest().mode === 'original');

  const afterNodes = await page.evaluate(() => window.__TIDELAND.nodes().length);
  const afterColliders = await page.evaluate(() => window.__TIDELAND.debugForTest().environmentColliderCount);
  assert.equal(afterNodes, initialNodes, 'Resource node count must remain unchanged');
  assert.equal(afterColliders, initialColliders, 'Collider count must remain unchanged');
  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join('\n')}`);

  await fs.promises.writeFile(
    path.join(out, 'results.json'),
    `${JSON.stringify({ origStats, candStats, initialNodes, initialColliders, errors }, null, 2)}\n`,
  );
  console.log('PASS CP07 World Diversity + CP08 Dev Tools QA', JSON.stringify(candStats));
} finally {
  await browser.close();
}
