import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4183/';
const out = path.resolve(process.env.TIDELAND_QA_DIR || 'outputs/day-sprint/2026-12-16/cp03-cp05-qa');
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
// Software drawing of the island takes seconds per frame; fewer pixels change nothing this check asserts.
const pixelScale = Number(process.env.TIDELAND_QA_PIXEL_SCALE || 1);
assert.ok(pixelScale > 0 && pixelScale <= 1, 'TIDELAND_QA_PIXEL_SCALE must be above 0 and at most 1');
console.log('QA PIXEL SCALE', pixelScale);
if (pixelScale < 1) await page.addInitScript(scale => { window.__TIDELAND_QA_PIXEL_SCALE = scale; }, pixelScale);
const errors = [];
const failedRequests = [];
const ktx2Responses = [];
page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
page.on('console', m => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
page.on('response', r => {
  const url = r.url();
  if (/\.ktx2(\?|$)/i.test(url)) {
    ktx2Responses.push({ status: r.status(), url, contentType: r.headers()['content-type'] ?? null });
  }
  if (r.status() >= 400) {
    failedRequests.push({ status: r.status(), url });
  }
});

const waitFrames = async (count = 2) =>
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

const startupDiagnostics = async () =>
  page
    .evaluate(() => ({
      bridge: typeof window.__TIDELAND,
      screen: window.__TIDELAND?.getScreen?.() ?? null,
      loadingHidden: document.querySelector('.loading-screen')?.hidden ?? null,
      loadingText: document.querySelector('.loading-screen')?.innerText?.replace(/\s+/g, ' ').trim() ?? null,
      treeSmall: window.__TIDELAND?.developmentTreeSmallStatsForTest?.() ?? null,
      island: window.__TIDELAND?.developmentIsland?.() ?? null,
    }))
    .catch(err => ({ evalError: String(err) }));

try {
  const startupBegin = Date.now();
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  try {
    await page.waitForFunction(() => !!window.__TIDELAND, undefined, { timeout: bootTimeoutMs, polling: 250 });
    await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: bootTimeoutMs });
  } catch (error) {
    const diag = await startupDiagnostics();
    throw new Error(
      `CP03/CP05 startup timed out after ${Date.now() - startupBegin}ms: ${JSON.stringify({ diag, errors, failedRequests })}`,
      { cause: error },
    );
  }
  console.log(`CP03/CP05 menu ready in ${Date.now() - startupBegin}ms`);

  await page.evaluate(() => document.querySelector('[data-action="developmentIsland"]').click());
  try {
    await page.waitForFunction(
      () =>
        window.__TIDELAND?.getScreen?.() === 'playing' &&
        window.__TIDELAND?.developmentIsland?.().active === true &&
        window.__TIDELAND?.developmentTreeSmallStatsForTest?.().available === true &&
        window.__TIDELAND?.developmentTreeSmallStatsForTest?.().impostor?.available === true,
      undefined,
      { timeout: bootTimeoutMs, polling: 250 },
    );
  } catch (error) {
    const diag = await startupDiagnostics();
    throw new Error(`CP03/CP05 Development Island readiness timed out: ${JSON.stringify({ diag, errors, failedRequests })}`, { cause: error });
  }

  const device = await page.evaluate(() => window.__TIDELAND.graphicsDeviceInfo());
  const compressionCaps = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
    if (!gl) return { webgl: false, supportedFormats: [] };
    const names = [
      'EXT_texture_compression_bptc',
      'WEBGL_compressed_texture_s3tc',
      'WEBGL_compressed_texture_etc',
      'WEBGL_compressed_texture_astc',
      'WEBGL_compressed_texture_pvrtc',
    ];
    return {
      webgl: true,
      supportedFormats: names.filter(name => Boolean(gl.getExtension(name))),
    };
  });
  const gpuSupportsCompressedKtx2 = compressionCaps.supportedFormats.length > 0;
  console.log(`Renderer: ${device.renderer} · compressed caps: ${compressionCaps.supportedFormats.join(', ') || 'NONE'}`);

  await page.keyboard.press('F4');
  await page.locator('.development-material-dock').waitFor({ state: 'visible', timeout: 90000 });

  // 1. CP03: Verify candidate-tree-small-02 retains LOD2 at 34m, while candidate-tree-small-02-impostor uses 26/22m hysteresis
  await page.evaluate(() => {
    const a = window.__TIDELAND;
    a.setCapturePaused(true);
    a.dev('god');
    a.dev('time', 10);
  });

  await page.locator('[data-development-vegetation]').selectOption('candidate-tree-small-02-impostor');
  await page.waitForFunction(() => window.__TIDELAND.developmentTreeSmallStatsForTest().mode === 'candidate', undefined, { timeout: 90000 });

  const moveTreeCam = async (distZ, expectedImpostorActive) => {
    await page.evaluate(zDist => {
      const a = window.__TIDELAND;
      const target = a.developmentIsland().cameraTargets.find(t => t.id === 'forest');
      const sx = target.focus.x;
      const sz = target.focus.z + 42;
      const z = sz + zDist;
      const y = a.height(sx, z) + 2.2;
      a.teleport({ x: sx, y, z });
      a.lookAt({ x: sx, y: a.height(sx, sz) + 2.2, z: sz });
    }, distZ);
    await page.waitForFunction(
      exp => window.__TIDELAND.developmentTreeSmallStatsForTest().impostor.active === exp,
      expectedImpostorActive,
      { timeout: 90000, polling: 100 },
    );
    await waitFrames(2);
    return page.evaluate(() => window.__TIDELAND.developmentTreeSmallStatsForTest());
  };

  const at14 = await moveTreeCam(14, false);
  const at28 = await moveTreeCam(28, true);
  await page.screenshot({ path: path.join(out, 'cp03-dev-island-impostor-28m.png'), animations: 'disabled', timeout: screenshotTimeoutMs });
  const at24 = await moveTreeCam(24, true);
  const at20 = await moveTreeCam(20, false);

  assert.equal(at14.impostor.active, false, 'At 14m source LOD should render, not impostor');
  assert.equal(at28.impostor.active, true, 'At 28m impostor should activate');
  assert.equal(at28.impostor.drawCalls, 1, 'Active impostor should render in 1 InstancedMesh draw call');
  assert.equal(at28.impostor.triangles, 6, '3 tree impostor billboards = 6 triangles');
  assert.equal(at24.impostor.active, true, 'At 24m hysteresis should retain impostor');
  assert.equal(at20.impostor.active, false, 'At 20m hysteresis should switch back to source mesh');

  // Verify regular candidate-tree-small-02 at 34m keeps LOD2 visible (preserving existing Dev Island QA contract)
  await page.locator('[data-development-vegetation]').selectOption('candidate-tree-small-02');
  await page.waitForFunction(() => !window.__TIDELAND.developmentTreeSmallStatsForTest().impostor.active, undefined, { timeout: 90000 });
  const at34Lod = await moveTreeCam(34, false);
  assert.equal(at34Lod.impostor.active, false, 'Standard candidate-tree-small-02 keeps impostor off');
  assert.ok(at34Lod.visibleCandidateMeshes > 0, 'Standard candidate-tree-small-02 keeps LOD meshes visible at 34m');
  await page.screenshot({ path: path.join(out, 'cp03-dev-island-lod2-28m-ab.png'), animations: 'disabled', timeout: screenshotTimeoutMs });
  await page.locator('[data-development-vegetation]').selectOption('original');
  await waitFrames(2);

  // 2. CP05: Capability-aware verification across all 7 new family KTX2 candidates
  await page.evaluate(() => window.__TIDELAND.developmentTeleport('coast'));
  await waitFrames(2);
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
        return s.candidateLoaded && s.material === matId && s.resolution === 1024 && s.requestedEncoding === 'prefer-ktx2' && (s.encoding === 'ktx2' || (s.encoding === 'webp' && !!s.fallbackReason));
      },
      id,
      { timeout: 120000, polling: 100 },
    );
    const ktxRes = await page.evaluate(() => window.__TIDELAND.developmentMaterialStats());
    assert.equal(ktxRes.candidateUploads.length, 3, `${id} must upload albedo, normal, and roughness channels`);

    let verificationMode;
    if (gpuSupportsCompressedKtx2) {
      assert.equal(ktxRes.encoding, 'ktx2', `${id} must use KTX2 on GPU with compressed texture support (${compressionCaps.supportedFormats.join(', ')}); fallback: ${ktxRes.fallbackReason}`);
      assert.equal(ktxRes.fallbackReason, null, `${id} should transcode cleanly without fallback`);
      assert.ok(
        ktxRes.candidateUploads.every(u => u.gpuCompressed && u.gpuFormat > 0 && u.mipCount === 11),
        `${id} KTX2 must upload GPU-compressed 1024px 11-mip textures`,
      );
      verificationMode = 'ktx2-compressed';
    } else {
      assert.equal(ktxRes.encoding, 'webp', `${id} should fall back to WebP when GPU lacks compressed texture support`);
      assert.ok(
        typeof ktxRes.fallbackReason === 'string' && /unsupported|transcode|format|compression/i.test(ktxRes.fallbackReason),
        `${id} fallbackReason must reflect unsupported GPU compression (got "${ktxRes.fallbackReason}") — not missing/corrupt assets`,
      );
      assert.ok(
        ktxRes.dimensions.every(d => d.width === 1024 && d.height === 1024) &&
          ktxRes.candidateUploads.every(u => u.uploaded && u.mipCount === 11),
        `${id} WebP fallback must upload complete 1024px 11-mip textures`,
      );
      verificationMode = 'webp-fallback-unsupported-gpu';
    }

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
      verificationMode,
      encoding: ktxRes.encoding,
      fallbackReason: ktxRes.fallbackReason,
      ktx2CompressedBytes: ktxRes.compressedPayloadBytes,
      ktx2GpuFormat: ktxRes.candidateUploads[0].gpuFormat,
      webpEstimateBytes: webpRes.textureMemoryEstimateBytes,
    });
  }

  // Ensure no KTX2 fetch failed or returned HTTP >= 400 (never silently accept fallback caused by missing/corrupt assets).
  const badKtx2 = ktx2Responses.filter(r => r.status >= 400);
  assert.deepEqual(badKtx2, [], `KTX2 asset fetch failures detected: ${JSON.stringify(badKtx2)}`);
  assert.deepEqual(failedRequests, [], `HTTP >= 400 requests detected: ${JSON.stringify(failedRequests)}`);

  await page.locator('[data-development-material="encoding"]').selectOption('prefer-ktx2');
  await page.waitForFunction(
    exp => window.__TIDELAND.developmentMaterialStats().encoding === exp,
    gpuSupportsCompressedKtx2 ? 'ktx2' : 'webp',
    { timeout: 60000, polling: 100 },
  );
  await waitFrames(2);
  await page.screenshot({ path: path.join(out, 'cp05-dev-island-ktx2-family-check.png'), animations: 'disabled', timeout: screenshotTimeoutMs });
  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join('\n')}`);

  const report = {
    createdAt: new Date().toISOString(),
    device,
    compressionCaps,
    ktx2ResponsesCount: ktx2Responses.length,
    cp03: { at14, at28, at24, at20, at34Lod },
    cp05,
    failedRequests,
    errors,
  };
  await fs.promises.writeFile(path.join(out, 'results.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log('PASS CP03 impostor + CP05 7-family KTX2 Development Island QA', JSON.stringify(cp05));
} catch (error) {
  const diag = await startupDiagnostics();
  await fs.promises.writeFile(
    path.join(out, 'failure.json'),
    `${JSON.stringify({ error: String(error), stack: error?.stack, diag, errors, failedRequests, ktx2Responses }, null, 2)}\n`,
  );
  throw error;
} finally {
  await browser.close();
}
