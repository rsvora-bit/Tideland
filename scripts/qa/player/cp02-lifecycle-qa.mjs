import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const url = process.env.TIDELAND_QA_URL || 'http://127.0.0.1:5179/';
const out = process.env.TIDELAND_CP02_OUTPUT || 'test-results/cp02';
const headed = process.env.TIDELAND_QA_HEADED === '1';
const glAngle = process.env.TIDELAND_GL_ANGLE || process.env.TIDELAND_QA_ANGLE || 'swiftshader';
const systemChrome = process.platform === 'win32'
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : undefined;
const executablePath = process.env.CHROME_BIN || (systemChrome && existsSync(systemChrome) ? systemChrome : undefined);
const launchArgs = ['--enable-webgl', '--use-gl=angle', `--use-angle=${glAngle}`];
if (glAngle === 'swiftshader') launchArgs.push('--enable-unsafe-swiftshader');
const browser = await chromium.launch({
  headless: !headed,
  executablePath,
  args: launchArgs,
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
page.setDefaultTimeout(360000);

const errors = [];
const consoleErrors = [];
const contextLossConsoleMessages = [];
const failedRequests = [];
let contextLossPhase = false;

page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() !== 'error') return;
  const text = message.text();
  if (contextLossPhase && /context lost|webglcontextlost|WEBGL_lose_context/i.test(text)) {
    contextLossConsoleMessages.push(text);
  } else {
    consoleErrors.push(text);
  }
});
page.on('response', (response) => {
  if (response.status() >= 400) {
    failedRequests.push({ status: response.status(), url: response.url() });
  }
});

const waitWorld = async (predicate) => page.waitForFunction(predicate, undefined, { timeout: 360000, polling: 250 });
const waitReady = async () => {
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 360000 });
  await waitWorld(() => window.__TIDELAND && window.__TIDELAND.getScreen() === 'playing');
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let count = 0;
        const step = () => {
          if (++count >= 6) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
  );
};
const sample = async (label) =>
  page.evaluate((label) => {
    const api = window.__TIDELAND;
    const s = api.renderingSnapshotForTest();
    const life = api.developmentTextureLifecycleForTest();
    const gpu = api.gpuDiagnosticsForTest();
    const rows = api.sceneBudget();
    const ownerNames = [...new Set(rows.map((row) => row.owner))];
    return {
      label,
      world: { seed: s.seed, revision: s.worldRevision, screen: s.screen, island: api.developmentIsland().active },
      settings: s.settings,
      camera: s.camera,
      renderer: { textures: life.rendererTextures, geometries: s.rendererSnapshot.geometries, drawCalls: s.rendererSnapshot.calls, triangles: s.rendererSnapshot.triangles },
      gpu,
      raf: gpu.raf,
      cache: {
        entries: life.cache.entries,
        references: life.cache.references,
        pendingLoads: life.cache.pendingLoads,
        liveTextures: life.cache.liveTextures,
        sceneMaterialReferences: life.sceneMaterialReferences,
      },
      scene: {
        visibleMeshGroups: rows.length,
        owners: ownerNames.length,
        meshes: rows.reduce((n, row) => n + row.meshes, 0),
        instances: rows.reduce((n, row) => n + row.instances, 0),
      },
      timestamp: new Date().toISOString(),
    };
  }, label);

const readSaveSnapshot = async () =>
  page.evaluate(() => {
    const entries = {};
    for (const key of Object.keys(localStorage).sort()) {
      entries[key] = localStorage.getItem(key);
    }
    return entries;
  });

const measurements = [];
let buildMeta = { version: 'unknown', commit: 'unknown' };
const record = async (label) => {
  const value = await sample(label);
  measurements.push(value);
  await writeFile(
    `${out}/lifecycle-soak-progress.json`,
    JSON.stringify({ candidate: buildMeta.commit, build: buildMeta, glAngle, url, measurements, pageErrors: errors, consoleErrors, failedRequests }, null, 2),
  );
  return value;
};

try {
  await mkdir(out, { recursive: true });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  console.log('CP02 lifecycle: waiting for isolated app context');
  await page.waitForFunction(() => window.__TIDELAND, undefined, { timeout: 360000 });
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 360000 });
  await waitWorld(() => window.__TIDELAND.getScreen() === 'menu');
  buildMeta = await page.evaluate(() => window.__TIDELAND.renderingSnapshotForTest().build);
  const device = await page.evaluate(() => window.__TIDELAND.graphicsDeviceInfo());

  // Create and reload a new save only in this fresh, isolated browser context.
  await page.locator('.menu-screen [data-action="new"]').click();
  await page.locator('#world-seed').fill('731942');
  await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  const confirmation = page.locator('.new-game-confirm:not([hidden]) [data-action="confirmNew"]');
  if (await confirmation.count()) await confirmation.click();
  await waitReady();
  console.log('CP02 lifecycle: normal survival world loaded');
  await record('survival-new');
  await page.evaluate(() => window.__TIDELAND.save());
  const beforeReload = await page.evaluate(() => ({
    storage: Object.keys(localStorage).sort(),
    seed: window.__TIDELAND.renderingSnapshotForTest().seed,
  }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__TIDELAND, undefined, { timeout: 360000 });
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 360000 });
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'menu');
  await page.locator('[data-action="continue"]').click();
  await waitReady();
  console.log('CP02 lifecycle: isolated save reload passed');
  const afterReload = await record('survival-save-reload');
  assert.equal(afterReload.world.seed, beforeReload.seed, 'save reload preserves seed');
  assert.ok(beforeReload.storage.some((key) => key.includes('save')), 'isolated test slot wrote browser save data');
  const saveBaseline = await readSaveSnapshot();

  // Ten lifecycle cycles alternate Test World and Island; cycle 2 exercises Reset Island.
  for (let cycle = 1; cycle <= 10; cycle++) {
    if (cycle % 2 === 1) {
      await page.evaluate(() => window.__TIDELAND.command('join test'));
      await waitReady();
      assert.equal(await page.evaluate(() => window.__TIDELAND.sim().testingMode), true, 'Test World should be isolated');
      await record(`cycle-${cycle}-test-world`);
    } else {
      await page.evaluate(() => window.__TIDELAND.command('join island'));
      await waitReady();
      assert.equal(await page.evaluate(() => window.__TIDELAND.developmentIsland().active), true, 'Development Island should be active');
      await record(`cycle-${cycle}-development-island`);
      if (cycle === 2) {
        if (await page.locator('.diagnostics').isHidden()) await page.keyboard.press('Shift+F3');
        await page.locator('[data-development-action="reset"]').waitFor({ state: 'visible' });
        await page.locator('[data-development-action="reset"]').click();
        await page.mouse.move(0, 0);
        await page.evaluate(() => document.activeElement?.blur?.());
        await waitReady();
        assert.equal(await page.evaluate(() => window.__TIDELAND.developmentIsland().active), true, 'Development Island reset should restore Island');
        await record(`cycle-${cycle}-island-reset`);
        // Close Shift+F3 so compact F3 test starts from clean state.
        if (await page.locator('.diagnostics').isVisible()) await page.keyboard.press('Shift+F3');
      }
    }
    console.log(
      `LIFECYCLE ${cycle}/10 ${JSON.stringify(measurements.slice(-2).map(({ label, renderer, cache, scene }) => ({ label, renderer, cache, scene })))}`,
    );
  }

  // Verify exact save-slot isolation after all Test World / Island cycles and reset.
  const saveAfterCycles = await readSaveSnapshot();
  assert.deepEqual(saveAfterCycles, saveBaseline, 'Test World and Development Island must not modify saved slot 1 or settings');

  // Verify resource deltas show zero texture drift across repeated cycles.
  const deltas = {};
  const byType = (type) => measurements.filter((item) => item.label.includes(type));
  for (const type of ['test-world', 'development-island', 'island-reset']) {
    const samples = byType(type);
    if (samples.length < 2) continue;
    const first = samples[0];
    const last = samples.at(-1);
    const delta = {
      first: first.label,
      last: last.label,
      renderer: { textures: last.renderer.textures - first.renderer.textures, geometries: last.renderer.geometries - first.renderer.geometries },
      cache: {
        entries: last.cache.entries - first.cache.entries,
        references: last.cache.references - first.cache.references,
        pendingLoads: last.cache.pendingLoads - first.cache.pendingLoads,
        liveTextures: last.cache.liveTextures - first.cache.liveTextures,
      },
      scene: { meshes: last.scene.meshes - first.scene.meshes, instances: last.scene.instances - first.scene.instances },
    };
    const steady = samples.length >= 3 ? samples.slice(1) : samples;
    const steadyGeoDelta = steady.at(-1).renderer.geometries - steady[0].renderer.geometries;
    const steadyTexDelta = steady.at(-1).renderer.textures - steady[0].renderer.textures;
    delta.steadyState = { first: steady[0].label, last: steady.at(-1).label, geometries: steadyGeoDelta, textures: steadyTexDelta };
    deltas[type] = delta;
    console.log(`RESOURCE DELTA ${type}`, JSON.stringify(delta));
    assert.ok(samples.every((sample) => sample.renderer.textures === first.renderer.textures),
      `${type} renderer texture count must stay constant across all samples`);
    assert.ok(steady.every((sample) => sample.renderer.geometries === steady[0].renderer.geometries),
      `${type} steady-state renderer geometry count must stay constant across all samples`);
  }
  // The original loop records only one reset sample, so its independent delta is
  // undefined. Compare it with the Island sample immediately before the reset.
  const islandReset = measurements.find((item) => item.label === 'cycle-2-island-reset');
  const beforeIslandReset = measurements.find((item) => item.label === 'cycle-2-development-island');
  assert.ok(islandReset && beforeIslandReset, 'Island reset must produce a recorded sample');
  assert.equal(islandReset.renderer.textures, beforeIslandReset.renderer.textures,
    'Island reset must preserve the renderer texture count');
  assert.equal(islandReset.renderer.geometries, beforeIslandReset.renderer.geometries,
    'Island reset must preserve the renderer geometry count');

  // Verify compact F3 and extended Shift+F3 GPU timing & memory-count diagnostics.
  await page.waitForTimeout(600);
  await page.keyboard.press('F3');
  await page.locator('.compact-performance').waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.querySelector('.compact-performance')?.textContent?.includes('GPU'), undefined, { timeout: 10000 });
  const compactText = await page.locator('.compact-performance').innerText();
  assert.ok(compactText.includes('GPU') && compactText.includes('RAF'), `compact F3 should display separate GPU row and RAF note: ${compactText}`);
  await page.screenshot({ path: `${out}/f3-compact.png`, animations: 'disabled', timeout: 60000 });
  await page.keyboard.press('F3');
  await page.locator('.compact-performance').waitFor({ state: 'hidden' });

  await page.keyboard.press('Shift+F3');
  await page.locator('.diagnostics').waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.querySelector('[data-telemetry-body="performance"]')?.textContent?.includes('GPU FRAME TIME'), undefined, { timeout: 10000 });
  const extendedText = await page.locator('[data-telemetry-body="performance"]').innerText();
  for (const label of ['GPU FRAME TIME', 'GPU P50 / P95', 'GPU QUERY STATUS', 'RENDERER OBJECTS', 'NOT VRAM', 'RENDER PATH']) {
    assert.ok(extendedText.includes(label), `Shift+F3 performance telemetry missing "${label}": ${extendedText}`);
  }
  await page.screenshot({ path: `${out}/shift-f3-diagnostics.png`, animations: 'disabled', timeout: 60000 });
  const gpuBeforeLoss = await page.evaluate(() => window.__TIDELAND.gpuDiagnosticsForTest());
  assert.ok(gpuBeforeLoss.gpu, 'GPU timer diagnostics should be available');
  if (!gpuBeforeLoss.gpu.supported) {
    assert.equal(gpuBeforeLoss.gpu.state, 'unsupported', 'unsupported GPU queries must report an explicit fallback');
    assert.ok(extendedText.includes('UNSUPPORTED'), 'Shift+F3 must label GPU timing unsupported instead of reporting RAF as GPU time');
  }
  assert.ok(Number.isFinite(gpuBeforeLoss.raf.averageFrameMs) && gpuBeforeLoss.raf.averageFrameMs > 0,
    'RAF frame interval summary must be present and positive');

  // Exercise real browser WebGL context loss and restoration.
  contextLossPhase = true;
  const hadLoseExt = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
    const ext = gl?.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    window.__CP02_LOSE_EXT = ext;
    ext.loseContext();
    return true;
  });
  assert.ok(hadLoseExt, 'Browser must expose WEBGL_lose_context for the required context-loss lifecycle check');
  let contextLossResult = { tested: false, reason: 'WEBGL_lose_context unavailable' };
  if (hadLoseExt) {
    await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'pause', undefined, { timeout: 15000 });
    const duringLoss = await page.evaluate(() => window.__TIDELAND.gpuDiagnosticsForTest());
    assert.equal(duringLoss.gpu?.state, 'lost', 'GPU timer must transition to lost state during context loss');
    await page.evaluate(() => window.__CP02_LOSE_EXT.restoreContext());
    await page.waitForFunction(
      () => {
        const g = window.__TIDELAND.gpuDiagnosticsForTest().gpu;
        return g && g.state !== 'lost';
      },
      undefined,
      { timeout: 30000 },
    );
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.waitForTimeout(400);
    const afterRestore = await page.evaluate(() => window.__TIDELAND.gpuDiagnosticsForTest());
    contextLossResult = { tested: true, duringLoss, afterRestore, consoleMessages: contextLossConsoleMessages };
    await page.screenshot({ path: `${out}/context-restored.png`, animations: 'disabled', timeout: 60000 });
  }
  contextLossPhase = false;

  const saveAfterContextRestore = await readSaveSnapshot();
  assert.deepEqual(saveAfterContextRestore, saveBaseline, 'WebGL context loss/restore must not alter save slot 1');

  await page.screenshot({ path: `${out}/lifecycle-final.png`, animations: 'disabled', timeout: 60000 });
  assert.deepEqual(errors, [], 'browser produced no uncaught page errors');
  assert.deepEqual(consoleErrors, [], 'browser produced no unexpected console errors');
  assert.deepEqual(failedRequests, [], 'browser had no HTTP >= 400 failed asset/font requests');

  const result = {
    candidate: buildMeta.commit,
    build: buildMeta,
    glAngle,
    url,
    device,
    deltas,
    f3: { compactText, extendedText },
    gpuBeforeLoss,
    contextLoss: contextLossResult,
    saveIsolation: { keys: Object.keys(saveBaseline), unchangedAfterCycles: true, unchangedAfterContextRestore: true },
    measurements,
    pageErrors: errors,
    consoleErrors,
    failedRequests,
    notes: [
      'Fresh Playwright browser context isolated all localStorage; generated slot 1 only.',
      'Three renderer counts are object counts, not VRAM byte counts.',
      'Cache retention is reported separately from renderer resource totals.',
      'Hardware GPU measurements (d3d11) are distinct from SwiftShader software checks.',
    ],
  };
  await writeFile(`${out}/lifecycle-soak.json`, JSON.stringify(result, null, 2));
  console.log(
    'PASS CP02 lifecycle QA',
    JSON.stringify({
      candidate: buildMeta.commit,
      glAngle,
      samples: measurements.length,
      cycles: 10,
      device,
      deltas,
      gpuBeforeLoss,
      contextLossTested: contextLossResult.tested,
      afterRestoreState: contextLossResult.afterRestore?.gpu?.state ?? null,
      pageErrors: errors.length,
      consoleErrors: consoleErrors.length,
      failedRequests: failedRequests.length,
    }),
  );
} catch (error) {
  const failure = {
    url,
    glAngle,
    build: buildMeta,
    error: String(error),
    stack: error?.stack,
    device: await page.evaluate(() => window.__TIDELAND?.graphicsDeviceInfo?.()).catch(() => null),
    measurements,
    errors,
    consoleErrors,
    failedRequests,
  };
  await mkdir(out, { recursive: true });
  await writeFile(`${out}/lifecycle-soak-failure.json`, JSON.stringify(failure, null, 2));
  console.error('FAIL CP02 lifecycle QA', JSON.stringify(failure));
  process.exitCode = 1;
} finally {
  await context.close();
  await browser.close();
}
