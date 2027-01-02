import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const captureScreenshots = process.env.TIDELAND_QA_SCREENSHOTS !== '0';
const seed = process.env.TIDELAND_WORLD_SEED ?? '731942';
if (!/^\d+$/.test(seed)) throw new Error('TIDELAND_WORLD_SEED must be a non-negative integer');
const out = process.env.TIDELAND_QA_DIR || 'test-results/tree-culling';
const angle = process.env.TIDELAND_QA_ANGLE || 'swiftshader';
const bootTimeoutMs = Number(process.env.TIDELAND_QA_BOOT_TIMEOUT_MS ?? 360000);
const fallMaxWaitMs = Number(process.env.TIDELAND_QA_FALL_TIMEOUT_MS ?? 300000);
const fallStallMs = Number(process.env.TIDELAND_QA_FALL_STALL_MS ?? 30000);
const screenshotTimeoutMs = Number(process.env.TIDELAND_QA_SCREENSHOT_TIMEOUT_MS ?? 120000);
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  headless: process.env.TIDELAND_QA_HEADED !== '1',
  executablePath: process.env.CHROME_BIN,
  args: [
    '--enable-webgl',
    '--use-gl=angle',
    `--use-angle=${angle}`,
    ...(angle === 'swiftshader' ? ['--enable-unsafe-swiftshader'] : []),
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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

try {
  await page.goto(process.env.TIDELAND_QA_URL || 'http://127.0.0.1:5173', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(
    () => window.__TIDELAND?.getScreen() === 'menu' && document.querySelector('.loading-screen')?.hidden === true,
    null,
    { timeout: bootTimeoutMs, polling: 250 },
  );
  await page.locator('[data-action="new"]').click();
  await page.locator('.save-browser:not([hidden])').waitFor({ state: 'visible' });
  // The v19 menu opens the new-game/save dialog before exposing its seed input.
  await page.locator('#world-seed').fill(seed);
  await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await page.waitForFunction(() => window.__TIDELAND?.getScreen() === 'playing', null, { timeout: bootTimeoutMs, polling: 250 });
  await page.evaluate(() => window.__TIDELAND.setCapturePaused(true));
  await waitFrames(3);

  const device = await page.evaluate(() => window.__TIDELAND.graphicsDeviceInfo());
  if (process.env.TIDELAND_QA_HEADED === '1' && angle === 'metal') {
    assert.match(device.renderer, /Metal/i, 'headed Apple QA must prove the native Metal renderer');
  }
  console.log(`Renderer: ${device.renderer} · ${device.browser}`);

  const initial = await page.evaluate(() => window.__TIDELAND.worldArt());
  const cellEvaluations = await page.evaluate(() => [64, 128, 256].map(size => window.__TIDELAND.vegetationCellSizeEvaluationForTest(size)));
  assert.deepEqual(cellEvaluations.map(result => result.cellSizeMeters), [64, 128, 256], 'spatial QA must evaluate each requested cell size');
  for (const result of cellEvaluations) {
    assert.equal(result.indexedTrees, initial.trees.length, `${result.cellSizeMeters} m cell test must cover all trees`);
    assert.ok(result.cells > 0 && result.cells <= result.indexedTrees, `${result.cellSizeMeters} m cell count must be bounded by indexed trees`);
    assert.ok(result.nearbyCandidates <= result.indexedTrees, `${result.cellSizeMeters} m query must not duplicate tree candidates`);
    assert.ok(Number.isFinite(result.indexAndQueryCpuMs) && result.indexAndQueryCpuMs >= 0, `${result.cellSizeMeters} m timing field must be a non-negative observation`);
  }

  await page.keyboard.press('F3');
  await page.waitForFunction(() => document.querySelector('.compact-performance')?.hidden === false, null, { timeout: 90000 });
  await page.keyboard.press('F3');
  await page.keyboard.press('Shift+F3');
  await page.waitForFunction(
    () => document.querySelector('.diagnostics')?.hidden === false && document.querySelector('.diagnostics')?.innerText.includes('TREES LOD'),
    null,
    { timeout: 90000 },
  );
  const diagnostics = await page.locator('.diagnostics').innerText();
  assert.match(diagnostics, /TREES LOD/i);
  assert.match(diagnostics, /SPATIAL\s+128m/i);
  assert.match(diagnostics, /CULL\s+[\d.]+ms/i);
  await page.keyboard.press('Shift+F3');

  assert.equal(await page.evaluate(() => window.__TIDELAND.snapshot().worldRevision), 16, 'new test world must use revision 16');
  // Revision 16, default seed: underground stations and rail corridors reserve additional terrain.
  if (seed === '731942') assert.equal(initial.trees.length, 3411, 'revision 16 must retain its expected deterministic tree set');
  else assert.ok(initial.trees.length > 0, 'custom worlds must contain trees');
  assert.ok(initial.generatedTreeModels.trees > 0, 'original Blender tree geometry should replace procedural silhouettes in runtime instanced batches');
  assert.ok(initial.generatedTreeModels.batches > 0, 'authored Blender tree variants should be active');
  const WOODS = { 10: 'alder', 11: 'alder_bushy', 12: 'willow', 13: 'willow_low', 14: 'dune_pine', 15: 'wind_pine', 16: 'aspen', 17: 'rowan', 18: 'tall_oak', 19: 'full_spruce' };
  const speciesAssets = { 0: 'conifer_a', 1: 'broadleaf_a', 2: 'conifer_b', 3: 'conifer_c', 4: 'broadleaf_c', 5: 'palm_tree_a', 6: 'alpine_conifer', 7: 'marsh_tree', 8: 'coastal_tree', 9: 'broadleaf_b', ...WOODS };
  for (const species of new Set(initial.trees.map(tree => tree.species))) {
    const asset = speciesAssets[species];
    assert.ok(asset && initial.generatedTreeModels.assets.includes(asset), `active species ${species} must use its matching authored LOD asset ${asset ?? 'unknown'}`);
  }
  assert.equal(initial.generatedTreeModels.meshes, initial.generatedTreeModels.batches * 6, 'three authored LODs must remain in separate trunk and canopy instance batches');
  assert.equal(initial.generatedRockModels.instances, initial.outcropInstances.length, 'original rock models must remain instanced over their original decorative positions');
  assert.equal(initial.generatedRockModels.batches, 5, 'three general plus coast/alpine fractured rock variants should be active');
  assert.ok(initial.generatedRockModels.assets.includes('coastal_rock') && initial.generatedRockModels.assets.includes('alpine_rock'), 'biome-specific authored rocks should replace their Rev6 batches');
  assert.ok(initial.outcropInstances.some(rock => rock.asset === 'coastal_rock' && rock.biome === 'COAST' && rock.temperature >= 0.25), 'coastal rock models should follow the coast climate band');
  assert.ok(initial.outcropInstances.some(rock => rock.asset === 'alpine_rock' && ['ROCKY MOUNTAIN', 'SNOW / ALPINE'].includes(rock.biome)), 'alpine rock models should follow exposed highland terrain');
  // Revision 7 locations are whole models; their surfaces, collisions and detail levels are checked by landmark-sites-qa.
  assert.equal(await page.evaluate(() => [window.__TIDELAND.sitesForTest().length, window.__TIDELAND.world().pois.length]).then(([sites, pois]) => sites === pois && pois >= 8), true, 'every location, small outposts included, must use its own model');

  if (captureScreenshots) {
    const view = await page.evaluate(() => {
      const a = window.__TIDELAND;
      const p = a.world().spawn;
      const rock = a.worldArt().outcropInstances.sort((x, y) => Math.hypot(x.position.x - p.x, x.position.z - p.z) - Math.hypot(y.position.x - p.x, y.position.z - p.z))[0];
      return {
        position: { x: rock.position.x + 4, y: rock.position.y + 2.5, z: rock.position.z + 5 },
        target: { x: rock.position.x, y: rock.position.y + rock.scale.y * 0.43, z: rock.position.z },
      };
    });
    await page.evaluate(({ position, target }) => {
      const a = window.__TIDELAND;
      a.teleport(position);
      a.lookAt(target);
    }, view);
    await waitFrames(3);
    await page.screenshot({ path: `${out}/fractured-outcrop.png`, animations: 'disabled', timeout: screenshotTimeoutMs });
  }

  const previousSettings = await page.evaluate(() => window.__TIDELAND.cameraState().settings);
  const lods = {};
  for (const preset of ['low', 'medium', 'high', 'ultra']) {
    await page.evaluate(p => window.__TIDELAND.settingsForTest({ quality: p, modelQuality: p }), preset);
    await page.waitForFunction(
      expected => window.__TIDELAND.worldArt().generatedRockModels.lod === expected,
      preset === 'low' ? 2 : preset === 'medium' ? 1 : 0,
      { timeout: 90000, polling: 100 },
    );
    await waitFrames(2);
    lods[preset] = await page.evaluate(() => ({
      trees: window.__TIDELAND.worldArt().generatedTreeModels,
      rocks: window.__TIDELAND.worldArt().generatedRockModels,
      generatedCanopyShadows: window.__TIDELAND.worldArt().generatedTreeCanopyShadows,
    }));
    const distribution = lods[preset].trees.lodDistribution;
    assert.equal(distribution.reduce((sum, value) => sum + value, 0), lods[preset].trees.trees, `${preset} tree LOD distribution must cover each visible instance exactly once`);
    assert.ok(distribution.every(Number.isInteger) && distribution.every(value => value >= 0), `${preset} LOD counts must be non-negative integers`);
    assert.ok(distribution[0] > 0 && distribution[1] > 0 && distribution[2] > 0, `${preset} must exercise near, mid and distant authored LODs`);
    assert.equal(lods[preset].trees.meshes, lods[preset].trees.batches * 6, `${preset} must retain all six per-asset LOD instance batches`);
    assert.ok(lods[preset].generatedCanopyShadows.length > 0, `${preset} should report generated canopy shadow policy for the selected world models`);
    assert.ok(lods[preset].generatedCanopyShadows.every(mesh => mesh.castShadow === false), `${preset} must preserve the explicit no-shadow policy for generated crowns without alpha-cutout coverage`);
  }
  await page.evaluate(settings => window.__TIDELAND.settingsForTest({ quality: settings.quality, modelQuality: settings.modelQuality }), previousSettings);
  await waitFrames(2);
  assert.deepEqual([lods.low.rocks.lod, lods.medium.rocks.lod, lods.high.rocks.lod, lods.ultra.rocks.lod], [2, 1, 0, 0]);
  assert.ok(lods.ultra.rocks.triangles >= lods.high.rocks.triangles && lods.high.rocks.triangles > lods.medium.rocks.triangles && lods.medium.rocks.triangles > lods.low.rocks.triangles, `graphics presets should select progressively lighter original rock LOD geometry, got ${JSON.stringify(Object.fromEntries(Object.entries(lods).map(([preset, state]) => [preset, { lod: state.rocks.lod, triangles: state.rocks.triangles, assets: state.rocks.assets }])))}`);
  console.log(`PASS authored per-instance tree LODs · HIGH ${lods.high.trees.lodDistribution.join('/')} · ULTRA ${lods.ultra.trees.lodDistribution.join('/')} · ${Math.round(lods.high.trees.triangles).toLocaleString()} / ${Math.round(lods.ultra.trees.triangles).toLocaleString()} visible triangles`);
  console.log(`PASS five V4 climate-specific instanced rock variants · ${initial.generatedRockModels.instances} outcrops · ${Math.round(lods.high.rocks.triangles).toLocaleString()} HIGH / ${Math.round(lods.ultra.rocks.triangles).toLocaleString()} ULTRA triangles`);
  assert.ok(initial.renderedTrees > 0 && initial.renderedTrees < initial.trees.length, 'distance culling should trim remote trees');
  if (process.env.TIDELAND_EXPECT_SPATIAL !== '0') {
    assert.equal(initial.vegetationSpatial.indexedTrees, initial.trees.length, 'spatial index must include every deterministic tree');
    assert.ok(initial.vegetationSpatial.cells > 0 && initial.vegetationSpatial.candidatesLastCull <= initial.trees.length, 'spatial cull diagnostics must report bounded indexed candidates');
    console.log(`PASS ${initial.vegetationSpatial.cells} spatial cells · ${initial.vegetationSpatial.candidatesLastCull}/${initial.vegetationSpatial.indexedTrees} candidate trees · ${initial.vegetationSpatial.cellSizeMeters} m`);
  }
  assert.equal(initial.renderedTreeInstances, initial.renderedTrees, 'InstancedMesh count must match actual visible tree instances');
  console.log(`PASS compact tree instances ${initial.renderedTrees}/${initial.trees.length}`);

  const rb1Targets = await page.evaluate(() => {
    const a = window.__TIDELAND;
    const p = a.world().spawn;
    const trees = a.nodes().filter(n => n.kind === 'tree').sort((x, y) => Math.hypot(x.position.x - p.x, x.position.z - p.z) - Math.hypot(y.position.x - p.x, y.position.z - p.z));
    const near = trees[0];
    const distant = trees.find(n => {
      const d = Math.hypot(n.position.x - p.x, n.position.z - p.z);
      return d > 135 && d < 260;
    });
    return { spawn: p, near, distant };
  });
  assert.ok(rb1Targets.near && rb1Targets.distant, 'RB-1 QA requires both a nearby shadow tree and a mid-distance tree');
  await page.evaluate(({ spawn, distant }) => {
    const a = window.__TIDELAND;
    a.teleport({ x: spawn.x, y: spawn.y + 1.5, z: spawn.z });
    a.lookAt({ x: spawn.x - (distant.position.x - spawn.x), y: spawn.y + 2, z: spawn.z - (distant.position.z - spawn.z) });
  }, rb1Targets);
  await waitFrames(2);
  const beforeTurn = await page.evaluate(() => window.__TIDELAND.worldArt().renderedTreeIds);
  assert.ok(!beforeTurn.includes(rb1Targets.distant.id), 'mid-distance tree behind camera beyond shadow ring should cull out');
  assert.ok(beforeTurn.includes(rb1Targets.near.id), 'nearby tree behind camera must stay rendered to preserve off-screen shadow casters');
  await page.evaluate(({ distant }) => {
    window.__TIDELAND.lookAt({ x: distant.position.x, y: distant.position.y + 3, z: distant.position.z });
  }, rb1Targets);
  await waitFrames(2);
  const afterTurn = await page.evaluate(() => window.__TIDELAND.worldArt().renderedTreeIds);
  assert.ok(afterTurn.includes(rb1Targets.distant.id), 'rapid 180-degree camera turn must re-cull immediately without a 280ms pop-in delay');
  console.log('PASS RB-1 180-degree immediate re-cull and nearby off-screen shadow caster retention');

  const target = await page.evaluate(() => {
    const a = window.__TIDELAND;
    const p = a.world().spawn;
    return a.nodes().filter(n => n.kind === 'tree').sort((x, y) => Math.hypot(x.position.x - p.x, x.position.z - p.z) - Math.hypot(y.position.x - p.x, y.position.z - p.z))[0];
  });
  await page.evaluate(() => window.__TIDELAND.settingsForTest({ quality: 'high', modelQuality: 'high' }));
  const ready = await page.evaluate(n => {
    const a = window.__TIDELAND;
    const s = a.sim().state;
    let slot = s.inventory.findIndex(x => x?.itemId === 'rock');
    if (slot < 0) {
      a.sim().addItem('rock', 1);
      slot = s.inventory.findIndex(x => x?.itemId === 'rock');
    }
    s.activeSlot = slot;
    const x = n.position.x + 100;
    const z = n.position.z;
    a.teleport({ x, y: a.height(x, z) + 1.2, z });
    a.lookAt({ x: n.position.x, y: n.position.y + 3, z: n.position.z });
    return { id: n.id, position: n.position, rock: s.inventory[s.activeSlot]?.itemId };
  }, target);
  try {
    await page.waitForFunction(id => window.__TIDELAND.treeLodForTest(id) === 1, ready.id, { timeout: 90000, polling: 150 });
  } catch {
    const detail = await page.evaluate(id => {
      const a = window.__TIDELAND;
      const tree = a.worldArt().trees.find(item => item.id === id);
      const camera = a.renderingSnapshotForTest().camera;
      const p = camera.position;
      const actualDistance = Math.hypot(tree.position.x - p[0], tree.position.y - p[1], tree.position.z - p[2]);
      return { tree, camera, actualDistance, quality: a.cameraState().settings.modelQuality, lodDistribution: a.worldArt().generatedTreeModels.lodDistribution };
    }, ready.id);
    throw new Error(`harvest target authored LOD1 did not converge after camera/cull updates: ${JSON.stringify(detail)}`);
  }
  const actualLod = await page.evaluate(id => window.__TIDELAND.treeLodForTest(id), ready.id);
  assert.equal(actualLod, 1, 'harvest target must remain in authored LOD1 at the tested distance');
  assert.equal(ready.rock, 'rock');
  await waitFrames(2);
  await page.waitForFunction(id => window.__TIDELAND.worldArt().renderedTreeIds.includes(id), ready.id, { timeout: 90000 });
  await page.evaluate(id => {
    const a = window.__TIDELAND;
    const n = a.nodes().find(n => n.id === id);
    a.sim().state.nodeChanges[id] = 1;
    n.remaining = 1;
    a.gather(id);
  }, ready.id);
  await page.waitForFunction(
    id => window.__TIDELAND.worldArt().fallingTrees === 1 && window.__TIDELAND.snapshot().nodeChanges[id] === 0,
    ready.id,
    { timeout: 90000, polling: 150 },
  );
  await page.evaluate(pos => {
    const a = window.__TIDELAND;
    a.lookAt({ x: pos.x + 250, y: pos.y + 3, z: pos.z });
  }, ready.position);
  await waitFrames(3);
  const fallingWhileAway = await page.evaluate(
    id => ({
      world: window.__TIDELAND.worldArt(),
      lod: window.__TIDELAND.treeLodForTest(id),
      fall: window.__TIDELAND.fallingTreeStateForTest?.() ?? null,
    }),
    ready.id,
  );
  assert.ok(fallingWhileAway.world.renderedTreeIds.includes(ready.id), 'falling tree turned away from camera must keep exclusive instance ownership');
  assert.equal(fallingWhileAway.lod, 1, 'falling tree must keep its frozen fall LOD after turning away');
  await page.evaluate(pos => {
    const a = window.__TIDELAND;
    a.lookAt({ x: pos.x, y: pos.y + 3, z: pos.z });
  }, ready.position);
  await waitFrames(2);
  const falling = await page.evaluate(() => window.__TIDELAND.worldArt());
  assert.equal(falling.renderedTreeInstances, falling.renderedTrees, 'depleted tree must keep its compact instance index during the fall');
  assert.ok(falling.renderedTreeIds.includes(ready.id), 'falling tree must remain visible through culling');
  if (captureScreenshots) {
    await page.screenshot({ path: `${out}/falling-tree.png`, animations: 'disabled', timeout: screenshotTimeoutMs });
  }
  console.log('PASS harvested tree remains instanced throughout fall');

  // Progress-aware wait for the 3.25s falling animation (needs >= 33 frames under 0.1s dt cap on slow SwiftShader).
  const fallStartWall = Date.now();
  const fallStartState = await page.evaluate(() => window.__TIDELAND.fallingTreeStateForTest?.() ?? null);
  let lastProgressWall = fallStartWall;
  let lastFrameCount = fallStartState?.frameCount ?? -1;
  let lastElapsed = fallStartState?.activeFalls?.[0]?.elapsed ?? -1;
  const fallTrace = [];
  let settledFallState = null;

  while (true) {
    const state = await page.evaluate(() => {
      const api = window.__TIDELAND;
      const diag = api.fallingTreeStateForTest?.();
      return diag ?? { frameCount: -1, elapsedWorldSeconds: -1, dtCapSeconds: 0.1, fallingTrees: api.worldArt().fallingTrees, activeFalls: [] };
    });
    const nowWall = Date.now();
    const curElapsed = state.activeFalls?.[0]?.elapsed ?? 0;
    if (state.frameCount > lastFrameCount || curElapsed > lastElapsed + 1e-6) {
      lastProgressWall = nowWall;
      lastFrameCount = state.frameCount;
      lastElapsed = curElapsed;
    }
    if (fallTrace.length === 0 || state.fallingTrees === 0 || nowWall - fallTrace.at(-1).wallMs >= 2000) {
      fallTrace.push({
        wallMs: nowWall,
        wallElapsedMs: nowWall - fallStartWall,
        frameCount: state.frameCount,
        fallingTrees: state.fallingTrees,
        active: state.activeFalls?.[0] ?? null,
      });
    }
    if (state.fallingTrees === 0) {
      settledFallState = state;
      break;
    }
    if (nowWall - lastProgressWall > fallStallMs) {
      throw new Error(
        `Falling tree simulation stalled (no frame/elapsed advance for ${fallStallMs}ms): ${JSON.stringify({ device, state, fallStartState, fallTrace })}`,
      );
    }
    if (nowWall - fallStartWall > fallMaxWaitMs) {
      throw new Error(
        `Falling tree exceeded bounded wall timeout (${fallMaxWaitMs}ms): ${JSON.stringify({ device, state, fallStartState, fallTrace })}`,
      );
    }
    await new Promise(resolve => setTimeout(resolve, 400));
  }
  await waitFrames(2);
  console.log(
    `PASS falling tree settled in ${Date.now() - fallStartWall}ms wall (${(settledFallState.frameCount ?? 0) - (fallStartState?.frameCount ?? 0)} frames, dtCap=${settledFallState.dtCapSeconds}s)`,
  );

  const settled = await page.evaluate(() => window.__TIDELAND.worldArt());
  assert.ok(!settled.renderedTreeIds.includes(ready.id), 'settled depleted tree should leave the visible batch');
  assert.equal(settled.renderedTreeInstances, settled.renderedTrees, 'post-fall compaction must preserve instance/node indexing');
  const saved = await page.evaluate(id => {
    const a = window.__TIDELAND;
    const tree = a.nodes().find(node => node.id === id);
    return {
      success: a.save(),
      seed: a.renderingSnapshotForTest().seed,
      worldRevision: a.renderingSnapshotForTest().worldRevision,
      nodeChange: a.snapshot().nodeChanges[id],
      tree: tree ? { id: tree.id, position: tree.position } : null,
    };
  }, ready.id);
  assert.equal(saved.success, true, 'isolated QA world must save to its own fresh browser context');
  assert.equal(saved.nodeChange, 0, 'harvested tree depletion must be represented in the saved state');
  assert.ok(saved.tree, 'harvested tree identity must remain in the world state');

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__TIDELAND, null, { timeout: bootTimeoutMs, polling: 250 });
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: bootTimeoutMs });
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'menu', null, { timeout: 60000 });
  await page.locator('[data-action="continue"]').waitFor({ state: 'visible', timeout: 60000 });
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
    await page.locator('[data-action="continue"]').click({ timeout: 60000 });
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
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: bootTimeoutMs, polling: 250 });

  const reloaded = await page.evaluate(id => {
    const a = window.__TIDELAND;
    const tree = a.nodes().find(node => node.id === id);
    const render = a.renderingSnapshotForTest();
    return {
      seed: render.seed,
      worldRevision: render.worldRevision,
      nodeChange: a.snapshot().nodeChanges[id],
      tree: tree ? { id: tree.id, position: tree.position } : null,
      testingMode: a.sim().testingMode,
    };
  }, ready.id);
  assert.equal(reloaded.seed, saved.seed, 'save reload must preserve the world seed');
  assert.equal(reloaded.worldRevision, saved.worldRevision, 'save reload must preserve the world revision');
  assert.equal(reloaded.nodeChange, 0, 'save reload must preserve the harvested tree state');
  assert.deepEqual(reloaded.tree, saved.tree, 'save reload must preserve tree resource identity and position');
  assert.equal(reloaded.testingMode, false, 'vegetation save parity must load as a normal saved world');
  console.log('PASS harvested tree state, identity and world seed survive save/reload');

  assert.deepEqual(failedRequests, [], `HTTP >= 400 requests: ${JSON.stringify(failedRequests)}`);
  assert.deepEqual(errors, [], 'browser console must stay free of application/WebGL errors');
  const evidence = await page.evaluate(
    ({ lodResults, fallingTrees, settledVisible, cellResults, saveReload, fallTelemetry }) => {
      const app = window.__TIDELAND;
      const render = app.renderingSnapshotForTest();
      const world = app.worldArt();
      return {
        build: render.build,
        device: app.graphicsDeviceInfo(),
        seed: render.seed,
        worldRevision: render.worldRevision,
        settings: render.settings,
        camera: render.camera,
        render: { drawCalls: app.gpuDiagnosticsForTest().render.drawCalls, triangles: app.gpuDiagnosticsForTest().render.triangles },
        vegetation: { totalTrees: world.trees.length, visibleTrees: world.renderedTrees, renderedInstances: world.renderedTreeInstances, spatial: world.vegetationSpatial, cellEvaluations: cellResults, generatedModels: world.generatedTreeModels },
        lods: lodResults,
        harvest: { fallingAfterHarvest: fallingTrees, settledVisible, fallTelemetry },
        saveReload,
        failedRequests: [],
        errors: [],
      };
    },
    {
      lodResults: lods,
      fallingTrees: falling.fallingTrees,
      settledVisible: settled.renderedTreeIds.includes(ready.id),
      cellResults: cellEvaluations,
      saveReload: { before: saved, after: reloaded },
      fallTelemetry: { wallMs: Date.now() - fallStartWall, startFrame: fallStartState?.frameCount ?? null, endFrame: settledFallState?.frameCount ?? null, dtCapSeconds: settledFallState?.dtCapSeconds ?? 0.1, trace: fallTrace },
    },
  );
  evidence.errors = errors;
  evidence.failedRequests = failedRequests;
  fs.writeFileSync(`${out}/vegetation-qa.json`, JSON.stringify(evidence, null, 2));
  console.log('PASS depleted instance is removed cleanly after the fall');
  console.log('PASS no browser or WebGL errors');
} catch (error) {
  const diag = await page
    .evaluate(() => ({
      bridge: typeof window.__TIDELAND,
      screen: window.__TIDELAND?.getScreen?.() ?? null,
      fall: window.__TIDELAND?.fallingTreeStateForTest?.() ?? null,
    }))
    .catch(() => null);
  fs.writeFileSync(`${out}/failure.json`, JSON.stringify({ error: String(error), stack: error?.stack, diag, errors, failedRequests }, null, 2));
  throw error;
} finally {
  await browser.close();
}
