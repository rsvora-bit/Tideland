import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4183/';
const out = path.resolve(process.env.TIDELAND_QA_DIR || 'outputs/day-sprint/2026-12-16/cp03-cp05-qa');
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
    () =>
      window.__TIDELAND?.getScreen?.() === 'playing' &&
      window.__TIDELAND?.developmentIsland?.().active === true &&
      window.__TIDELAND?.developmentTreeSmallStatsForTest?.().available === true &&
      window.__TIDELAND?.developmentTreeSmallStatsForTest?.().impostor?.available === true,
    undefined,
    { timeout: 180000 },
  );

  await page.keyboard.press('F4');
  await page.locator('.development-material-dock').waitFor({ state: 'visible', timeout: 15000 });

  // 1. CP03: Verify candidate-tree-small-02 retains LOD2 at 34m, while candidate-tree-small-02-impostor uses 26/22m hysteresis
  await page.evaluate(() => {
    const a = window.__TIDELAND;
    a.setCapturePaused(true);
    a.dev('god');
    a.dev('time', 10);
  });

  await page.locator('[data-development-vegetation]').selectOption('candidate-tree-small-02-impostor');
  await page.waitForFunction(() => window.__TIDELAND.developmentTreeSmallStatsForTest().mode === 'candidate');

  const moveTreeCam = async distZ => {
    await page.evaluate(zDist => {
      const a = window.__TIDELAND;
      const target = a.developmentIsland().cameraTargets.find(t => t.id === 'forest');
      const treeCenterZ = target.focus.z + 30; // showcase Z + 42 == target.focus.z + 30 (focus is showcase+12)
      // Wait: place camera directly along showcase offset +42
      const sx = target.focus.x;
      const sz = target.focus.z + 42;
      const z = sz + zDist;
      const y = a.height(sx, z) + 2.2;
      a.teleport({ x: sx, y, z });
      a.lookAt({ x: sx, y: a.height(sx, sz) + 2.2, z: sz });
    }, distZ);
    await page.waitForTimeout(120);
    return page.evaluate(() => window.__TIDELAND.developmentTreeSmallStatsForTest());
  };

  const at14 = await moveTreeCam(14);
  const at28 = await moveTreeCam(28);
  await page.screenshot({ path: path.join(out, 'cp03-dev-island-impostor-28m.png') });
  const at24 = await moveTreeCam(24);
  const at20 = await moveTreeCam(20);

  assert.equal(at14.impostor.active, false, 'At 14m source LOD should render, not impostor');
  assert.equal(at28.impostor.active, true, 'At 28m impostor should activate');
  assert.equal(at28.impostor.drawCalls, 1, 'Active impostor should render in 1 InstancedMesh draw call');
  assert.equal(at28.impostor.triangles, 6, '3 tree impostor billboards = 6 triangles');
  assert.equal(at24.impostor.active, true, 'At 24m hysteresis should retain impostor');
  assert.equal(at20.impostor.active, false, 'At 20m hysteresis should switch back to source mesh');

  // Verify regular candidate-tree-small-02 at 34m keeps LOD2 visible (preserving existing Dev Island QA contract)
  await page.locator('[data-development-vegetation]').selectOption('candidate-tree-small-02');
  const at34Lod = await moveTreeCam(34);
  assert.equal(at34Lod.impostor.active, false, 'Standard candidate-tree-small-02 keeps impostor off');
  assert.ok(at34Lod.visibleCandidateMeshes > 0, 'Standard candidate-tree-small-02 keeps LOD meshes visible at 34m');
  await page.screenshot({ path: path.join(out, 'cp03-dev-island-lod2-28m-ab.png') });
  await page.locator('[data-development-vegetation]').selectOption('original');

  // 2. CP05: Verify all 7 new family KTX2 candidates transcode cleanly to GPU-compressed formats with 11 mips
  await page.evaluate(() => window.__TIDELAND.developmentTeleport('coast'));
  await page.locator('[data-development-material="mode"]').selectOption('candidate');
  await page.locator('[data-development-material="quality"]').selectOption('1024');

  const families = [
    'rock-face',
    'coast-sand-01',
    'forrest-ground-01',
    'snow-03',
    'pine-bark',
    'wood-planks',
    'corrugated-iron',
  ];
  const cp05 = [];
  for (const id of families) {
    await page.locator('[data-development-material="id"]').selectOption(id);
    await page.locator('[data-development-material="encoding"]').selectOption('prefer-ktx2');
    await page.waitForFunction(
      matId => {
        const s = window.__TIDELAND.developmentMaterialStats();
        return s.candidateLoaded && s.material === matId && s.resolution === 1024 && s.encoding === 'ktx2';
      },
      id,
      { timeout: 60000, polling: 100 },
    );
    const ktxRes = await page.evaluate(() => window.__TIDELAND.developmentMaterialStats());
    assert.equal(ktxRes.fallbackReason, null, `${id} should transcode cleanly without fallback`);
    assert.equal(ktxRes.candidateUploads.length, 3);
    assert.ok(
      ktxRes.candidateUploads.every(u => u.gpuCompressed && u.gpuFormat > 0 && u.mipCount === 11),
      `${id} KTX2 must upload GPU-compressed 1024px 11-mip textures`,
    );

    await page.locator('[data-development-material="encoding"]').selectOption('webp');
    await page.waitForFunction(
      matId => {
        const s = window.__TIDELAND.developmentMaterialStats();
        return s.candidateLoaded && s.material === matId && s.resolution === 1024 && s.encoding === 'webp';
      },
      id,
      { timeout: 60000, polling: 100 },
    );
    const webpRes = await page.evaluate(() => window.__TIDELAND.developmentMaterialStats());
    cp05.push({
      id,
      ktx2CompressedBytes: ktxRes.compressedPayloadBytes,
      ktx2GpuFormat: ktxRes.candidateUploads[0].gpuFormat,
      webpEstimateBytes: webpRes.textureMemoryEstimateBytes,
    });
  }
  await page.locator('[data-development-material="encoding"]').selectOption('prefer-ktx2');
  await page.waitForFunction(() => window.__TIDELAND.developmentMaterialStats().encoding === 'ktx2');
  await page.screenshot({ path: path.join(out, 'cp05-dev-island-ktx2-family-check.png') });
  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join('\n')}`);

  const report = {
    createdAt: new Date().toISOString(),
    cp03: { at14, at28, at24, at20, at34Lod },
    cp05,
    errors,
  };
  await fs.promises.writeFile(path.join(out, 'results.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log('PASS CP03 impostor + CP05 7-family KTX2 Development Island QA', JSON.stringify(cp05));
} finally {
  await browser.close();
}
