import { readFileSync } from 'node:fs';
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const captureScreenshots = process.env.TIDELAND_QA_SCREENSHOTS !== '0';
// The interface shows the version in development; package.json keeps the published one until the release.
const expectedVersion=readFileSync(new URL('../../../src/config/version.ts',import.meta.url),'utf8').match(/NEXT_VERSION='([^']+)'/)[1];
const base = process.env.TIDELAND_QA_URL || 'http://localhost:5173';
const out = process.env.TIDELAND_QA_DIR || 'test-results/tech-tree';
fs.mkdirSync(out, { recursive: true });

const angle = process.env.TIDELAND_QA_ANGLE || 'swiftshader';
const headed = process.env.TIDELAND_QA_HEADED === '1';
const executablePath = process.env.CHROME_BIN || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
const launchArgs = ['--enable-webgl', '--use-gl=angle', `--use-angle=${angle}`];
if (angle === 'swiftshader') {
  launchArgs.push('--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows');
}

const browser = await chromium.launch({ headless: !headed, executablePath, args: launchArgs });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
const requestFailures = [];
const crashes = [];
const lifecycleEvents = [];
const pointerTransitions = [];
const results = [];
const phaseTimings = [];
const bootProgress = [];
const startedAt = Date.now();
let currentPhase = 'init';
let reloadCount = 0;
let deviceInfo = null;
let executionKind = 'unknown';
let buildInfo = null;

const recordLifecycle = (event, details = {}) => lifecycleEvents.push({
  elapsedMs: Date.now() - startedAt,
  phase: currentPhase,
  reloadCount,
  event,
  ...details,
});
page.on('close', () => recordLifecycle('page-close'));
browser.on('disconnected', () => recordLifecycle('browser-disconnected'));

page.on('pageerror', e => {
  errors.push(e.message);
  console.error('[TECH-TREE PAGEERROR]', currentPhase, e.message);
});
page.on('console', m => {
  if (m.type() === 'error') {
    errors.push(m.text());
    console.error('[TECH-TREE CONSOLE ERROR]', currentPhase, m.text());
  } else if (m.text().startsWith('[TECH-TREE BOOT]')) {
    const row = { elapsedMs: Date.now() - startedAt, phase: currentPhase, state: m.text().slice(16).trim() };
    bootProgress.push(row);
    console.log('[TECH-TREE BOOT]', JSON.stringify(row));
  } else if (m.text().startsWith('[POINTER-TRACE]')) {
    try { pointerTransitions.push(JSON.parse(m.text().slice('[POINTER-TRACE]'.length).trim())); } catch { /* preserve QA progress if trace data is malformed */ }
  } else if (m.text().startsWith('[POINTER-APP-TRACE]')) {
    try { pointerTransitions.push(JSON.parse(m.text().slice('[POINTER-APP-TRACE]'.length).trim())); } catch { /* preserve QA progress if trace data is malformed */ }
  }
});
page.on('requestfailed', request => {
  const row = { elapsedMs: Date.now() - startedAt, phase: currentPhase, url: request.url(), error: request.failure()?.errorText || 'unknown' };
  requestFailures.push(row);
  console.warn('[TECH-TREE REQUEST FAILED]', JSON.stringify(row));
});
page.on('crash', () => {
  const row = { elapsedMs: Date.now() - startedAt, phase: currentPhase };
  crashes.push(row);
  console.error('[TECH-TREE PAGE CRASH]', JSON.stringify(row));
});

// Observe loading/dialog/visibility transitions during slow software-rendered boots without altering gameplay.
await page.addInitScript(() => {
  let previous = '';
  let lastLogged = 0;
  const pointerTrace = [];
  window.__TIDELAND_POINTER_TRACE__ = pointerTrace;
  const recordPointerState = event => {
    const app = window.__TIDELAND;
    const row = {
      event,
      screen: app?.getScreen?.() ?? null,
      pointerLockElement: document.pointerLockElement?.tagName ?? null,
      visibility: document.visibilityState,
      focus: document.hasFocus(),
      at: Math.round(performance.now()),
    };
    pointerTrace.push(row);
    if (pointerTrace.length > 40) pointerTrace.shift();
    console.info('[POINTER-TRACE] ' + JSON.stringify(row));
  };
  for (const event of ['blur', 'focus']) window.addEventListener(event, () => recordPointerState(`window:${event}`), true);
  document.addEventListener('pointerlockchange', () => recordPointerState('document:pointerlockchange'), true);
  document.addEventListener('visibilitychange', () => recordPointerState('document:visibilitychange'), true);
  setInterval(() => {
    const loading = document.querySelector('.loading-screen');
    const dialog = document.querySelector('.new-game-confirm');
    const api = window.__TIDELAND;
    const snapshot = {
      screen: api?.getScreen?.() ?? null,
      loading: loading ? !loading.hidden : null,
      percent: loading?.querySelector('.loading-percent')?.textContent ?? null,
      status: loading?.querySelector('.loading-status')?.textContent ?? null,
      detail: loading?.querySelector('.loading-detail')?.textContent ?? null,
      dialog: dialog ? !dialog.hidden : null,
      visibility: document.visibilityState,
      focus: document.hasFocus(),
      pointerLockElement: document.pointerLockElement?.tagName ?? null,
    };
    const current = JSON.stringify(snapshot);
    const now = performance.now();
    if (current !== previous || now - lastLogged > 15000) {
      previous = current;
      lastLogged = now;
      console.info('[TECH-TREE BOOT] ' + current);
    }
  }, 1000);
});

page.setDefaultTimeout(180000);

const startPhase = label => {
  currentPhase = label;
  const started = Date.now();
  console.log(`[TECH-TREE PHASE START] ${label}`);
  return () => {
    const elapsedMs = Date.now() - started;
    phaseTimings.push({ phase: label, elapsedMs });
    console.log(`[TECH-TREE PHASE DONE] ${label} ${(elapsedMs / 1000).toFixed(1)}s`);
  };
};

const collectDiagnostics = async (label, timeoutMs, elapsedMs) => {
  const diagnostic = {
    label,
    phase: currentPhase,
    timeoutMs,
    elapsedMs,
    totalElapsedMs: Date.now() - startedAt,
    executionKind,
    recentErrors: errors.slice(-10),
    requestFailureCount: requestFailures.length,
    crashCount: crashes.length,
    recentLifecycleEvents: lifecycleEvents.slice(-10),
  };
  try {
    Object.assign(
      diagnostic,
      await page.evaluate(() => {
        const loading = document.querySelector('.loading-screen');
        const dialog = document.querySelector('.new-game-confirm');
        const app = window.__TIDELAND;
        const craftQueue = app?.snapshot?.()?.craftQueue?.map(job => ({
          recipeId: job.recipeId,
          remainingSeconds: job.remaining,
          totalSeconds: job.total,
        })) ?? null;
        return {
          url: location.href,
          visibilityState: document.visibilityState,
          hasFocus: document.hasFocus(),
          activeElement: document.activeElement ? {
            tag: document.activeElement.tagName,
            id: document.activeElement.id || null,
            action: document.activeElement.dataset?.action || null,
            recipe: document.activeElement.dataset?.recipe || null,
          } : null,
          hasBridge: Boolean(app),
          screen: app?.getScreen?.() ?? null,
          loadingHidden: loading ? loading.hidden : null,
          loadingPercent: loading?.querySelector('.loading-percent')?.textContent ?? null,
          loadingStatus: loading?.querySelector('.loading-status')?.textContent ?? null,
          loadingDetail: loading?.querySelector('.loading-detail')?.textContent ?? null,
          confirmDialogHidden: dialog ? dialog.hidden : null,
          craftQueue,
          pointerTrace: window.__TIDELAND_POINTER_TRACE__ ?? [],
        };
      })
    );
  } catch (diagnosticError) {
    diagnostic.diagnosticError = diagnosticError.message;
  }
  return diagnostic;
};

const pass = (label, value) => {
  if (!value) throw Error(label);
  results.push(label);
  console.log('PASS', label);
};

const wait = async (fn, label, ms = 120000) => {
  const waitStart = Date.now();
  const end = waitStart + ms;
  while (Date.now() < end) {
    if (await page.evaluate(fn)) return;
    await page.waitForTimeout(500);
  }
  const diagnostic = await collectDiagnostics(label, ms, Date.now() - waitStart);
  const safeName = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
  await page.screenshot({ path: `${out}/timeout-${safeName}.png`, timeout: 15000 }).catch(() => {});
  throw new Error(`browser state timeout (${label}): ${JSON.stringify(diagnostic)}`);
};

// Slow software-rendered CI can advance simulation time much more slowly than wall time.
// Keep the original local budget; an explicit CI budget changes only the wait, not the result.
const craftTimeoutMs = Number(process.env.TIDELAND_QA_CRAFT_TIMEOUT_MS ?? 240000);
if (!Number.isSafeInteger(craftTimeoutMs) || craftTimeoutMs < 240000 || craftTimeoutMs > 900000) {
  throw Error('Invalid bounded craft QA timeout');
}

const waitForCraftResult = async (itemId, expectedCount = 1, timeoutMs = craftTimeoutMs) => {
  const startedAtCraft = Date.now();
  try {
    await page.waitForFunction(
      ({ itemId, count }) => window.__TIDELAND.sim().count(itemId) === count,
      { itemId, count: expectedCount },
      { timeout: timeoutMs, polling: 250 }
    );
  } catch (error) {
    const diagnostic = await collectDiagnostics(`craft:${itemId}`, timeoutMs, Date.now() - startedAtCraft);
    diagnostic.itemId = itemId;
    diagnostic.expectedCount = expectedCount;
    try {
      diagnostic.currentCount = await page.evaluate(id => window.__TIDELAND?.sim?.()?.count(id) ?? null, itemId);
    } catch (countError) {
      diagnostic.countError = countError.message;
    }
    await page.screenshot({ path: `${out}/timeout-craft-${itemId}.png`, timeout: 15000 }).catch(() => {});
    throw new Error(`Craft result timeout: ${JSON.stringify(diagnostic)}`, { cause: error });
  }
};

// Align startup/reload readiness waits with the established 360s repository standard
// (development-island-qa, testing-mode-qa, interface20-qa, archive-browser-qa).
// Evidence: local SwiftShader reload #4 reached 80% loading with 0 errors at 120.1s.
const bootTimeoutMs = 360000;

const waitForMenuReady = async (phaseLabel) => {
  await wait(() => Boolean(window.__TIDELAND), `${phaseLabel}:bridge-init`, bootTimeoutMs);
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: bootTimeoutMs });
  await wait(() => window.__TIDELAND.getScreen() === 'menu', `${phaseLabel}:menu-screen`, 120000);
};

const boot = async () => {
  const end = startPhase('initial-boot');
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await waitForMenuReady('initial-boot');
  deviceInfo = await page.evaluate(() => window.__TIDELAND.graphicsDeviceInfo?.() ?? null);
  buildInfo = await page.evaluate(() => window.__TIDELAND.renderingSnapshotForTest?.()?.build ?? null);
  const rendererLabel = `${deviceInfo?.vendor ?? ''} ${deviceInfo?.renderer ?? ''}`;
  executionKind = /swiftshader|llvmpipe|software/i.test(rendererLabel) ? 'software' : deviceInfo ? 'hardware' : 'unknown';
  if (process.env.TIDELAND_QA_REQUIRE_RTX === '1' && !/NVIDIA GeForce RTX 5060.*Direct3D11/i.test(rendererLabel)) throw new Error(`Tech Tree QA requires the RTX 5060 D3D11 renderer, received: ${rendererLabel}`);
  console.log('[TECH-TREE DEVICE]', JSON.stringify({ executionKind, angle, buildInfo, deviceInfo }));
  end();
};

// Perform exactly ONE genuine browser reload (replaces redundant page.reload() + page.goto()).
const reloadToContinue = async (phaseLabel) => {
  const end = startPhase(phaseLabel);
  reloadCount++;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForMenuReady(phaseLabel);
  await page.locator('[data-action="continue"]').click();
  await wait(() => window.__TIDELAND.getScreen() === 'playing', `${phaseLabel}:playing`, bootTimeoutMs);
  const focusState = await page.evaluate(() => ({
    screen: window.__TIDELAND.getScreen(),
    activeElement: document.activeElement?.id || document.activeElement?.tagName || null,
    canvasFocused: document.activeElement === document.querySelector('#game-canvas'),
  }));
  if (!focusState.canvasFocused) {
    throw new Error(`${phaseLabel}: gameplay keyboard focus was not restored: ${JSON.stringify(focusState)}`);
  }
  end();
};

/** Choose a research in the tree, then press the button in its detail. */
const research = async id => {
  // The tree is a clipped, pannable canvas. Keyboard focus reveals an off-screen node.
  await page.keyboard.press('Tab');
  const node = page.locator(`.tt-node[data-tech-node="${id}"]`);
  await node.evaluate(el => el.focus({ preventScroll: true }));
  await node.press('Enter');
  await page.locator(`[data-tech-action="research"][data-tech-id="${id}"]`).press('Enter');
};
const ensureCraftCapacity = async () => {
  await page.evaluate(() => {
    const g = window.__TIDELAND.sim();
    const keep = new Set(['scrap','metal','machineParts','gears','techParts','fiber','hide','hqMetalOre','wood','bandage','warmJacket','protectiveHood']);
    const free = g.state.inventory.findIndex(slot => !slot);
    if (free >= 0) return;
    const drop = g.state.inventory.findIndex(slot => slot && !keep.has(slot.itemId));
    if (drop < 0) throw Error('Tech Tree QA fixture has no safe inventory slot for a queued craft');
    g.state.inventory[drop] = null;
  });
};

const openWorkbench = async () => {
  const station = await page.evaluate(() => window.__TIDELAND.snapshot().progression.stations.find(s => s.kind === 'workbench1'));
  await page.evaluate(s => window.__TIDELAND.stationOpen(s.id), station);
  await page.locator('.tech-tree-overlay:not([hidden])').waitFor({ state: 'visible' });
  return station;
};

try {
  await boot();
  pass('current build is visible', (await page.locator('.menu-footer').innerText()).includes(`v${expectedVersion}`));

  let endPhase = startPhase('new-game-and-early-shirt');
  await page.locator('[data-action="new"]').click();
  await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await wait(() => window.__TIDELAND.getScreen() === 'playing', 'new-game:playing', bootTimeoutMs);
  pass('New game initializes empty tech state', await page.evaluate(() => Array.isArray(window.__TIDELAND.snapshot().progression.tech.unlocked) && window.__TIDELAND.snapshot().progression.tech.unlocked.length === 0));
  await page.evaluate(() => window.__TIDELAND.sim().addItem('fiber', 30));
  await page.keyboard.press('Tab');
  await page.locator('[data-recipe="field_shirt"]').click();
  await page.locator('.craft-button').dispatchEvent('click');
  await page.keyboard.press('Tab');
  await waitForCraftResult('shirt');
  pass('Basic field clothing is craftable from the normal early-game recipe UI', await page.evaluate(() => window.__TIDELAND.snapshot().version === 1 && window.__TIDELAND.sim().count('shirt') === 1));
  endPhase();

  endPhase = startPhase('tier1-workbench-research');
  await page.evaluate(() => { const a = window.__TIDELAND, g = a.sim(); g.addItem('wood', 300); g.addItem('metal', 60); a.command('spawn workbench1'); });
  await openWorkbench();
  pass('Workbench opens straight on the research tree, without a panel in between', await page.locator('.tech-tree-overlay:not([hidden])').isVisible() && await page.locator('.station-ui:not([hidden])').count()===0);
  pass('Tech Tree opens with locked Tier I cards', await page.locator('.tech-tree-overlay:not([hidden])').isVisible() && await page.locator('.tech-node.locked,.tech-node.resources').count() >= 3);
  if (captureScreenshots) await page.screenshot({ path: `${out}/01-tier1-locked.png` });
  pass('Zero Scrap blocks research', await page.locator('.tech-node.resources').count() >= 1);
  await page.evaluate(() => window.__TIDELAND.sim().addItem('scrap', 35));
  await page.locator('[data-tech-action="close"]').press('Enter');
  await openWorkbench();
  await research('efficiencyTooling');
  pass('Efficiency Tooling research succeeds', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('efficiencyTooling')));
  pass('Research consumes exact Scrap', await page.evaluate(() => window.__TIDELAND.sim().count('scrap') === 0));
  if (captureScreenshots) await page.screenshot({ path: `${out}/02-tier1-unlocked.png` });
  pass('Completed research cannot be purchased twice', await page.locator('[data-tech-action="research"][data-tech-id="efficiencyTooling"]').count() === 0 && await page.evaluate(() => window.__TIDELAND.sim().count('scrap') === 0));
  await page.locator('[data-tech-action="close"]').press('Enter');
  const focusReady = await page.waitForFunction(() => {
    const ready = window.__TIDELAND.getScreen() === 'playing' && document.activeElement === document.querySelector('#game-canvas') && document.pointerLockElement === null;
    if (!ready) { window.__qaFocusSince = null; return false; }
    window.__qaFocusSince ??= performance.now();
    return performance.now() - window.__qaFocusSince >= 250;
  }, undefined, { timeout: 10000, polling: 50 }).catch(async error => {
    const state = await page.evaluate(() => ({ screen: window.__TIDELAND.getScreen(), active: document.activeElement?.outerHTML.slice(0, 160), pointerLock: document.pointerLockElement?.id ?? null }));
    throw new Error(`Workbench focus did not stabilize: ${JSON.stringify(state)}; ${error.message}`);
  });
  pass('Closing the workbench returns to focused gameplay without pausing or relocking', await focusReady.jsonValue());
  await page.evaluate(() => { const a = window.__TIDELAND, g = a.sim(); g.addItem('wood', 40); g.addItem('metal', 15); g.state.player.position = { x: 0, y: 5, z: 0 }; });
  await page.keyboard.press('Tab');
  await page.locator('[data-recipe="workshop_pickaxe"]').click();
  pass('Unlocked recipe is visible after research', await page.locator('.recipe-detail').innerText().then(t => t.includes('CRAFT')));
  await page.keyboard.press('Tab');
  await page.evaluate(() => { const a = window.__TIDELAND, g = a.sim(); g.addItem('scrap', 80); });
  await openWorkbench();
  await research('workbench2Research');
  pass('Workbench II research persists', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('workbench2Research')));
  await page.locator('[data-tech-action="close"]').press('Enter');
  await page.evaluate(() => { const a = window.__TIDELAND; a.save(); });
  endPhase();

  await reloadToContinue('reload-after-workbench2');
  pass('Tech knowledge survives save/reload', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('workbench2Research')));

  endPhase = startPhase('tier2-field-medicine');
  await page.evaluate(() => { const a = window.__TIDELAND, g = a.sim(); g.addItem('scrap', 155); g.addItem('metal', 79); g.addItem('machineParts', 2); g.addItem('gears', 1); g.addItem('fiber', 94); g.addItem('hide', 20); a.command('spawn workbench2'); });
  const bench2 = await page.evaluate(() => window.__TIDELAND.snapshot().progression.stations.find(s => s.kind === 'workbench2'));
  await page.evaluate(s => window.__TIDELAND.stationOpen(s.id), bench2);
  await page.locator('.tech-tree-overlay:not([hidden])').waitFor({ state: 'visible' });
  await research('advancedFabrication');
  pass('Advanced Fabrication research unlocks salvage weapon production', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('advancedFabrication')));
  await research('fieldMedicine');
  pass('Field Medicine research unlocks cold-weather and contamination gear', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('fieldMedicine')));
  await page.locator('[data-tech-action="close"]').press('Enter');
  await page.keyboard.press('Tab');
  for (const [recipe, item] of [['filter_hood', 'protectiveHood'], ['insulated_jacket', 'warmJacket']]) {
    await page.locator(`[data-recipe="${recipe}"]`).click();
    pass(`${item} is exposed as a Field Medicine recipe`, (await page.locator('.recipe-detail').innerText()).toLowerCase().includes(item === 'protectiveHood' ? 'filter hood' : 'insulated jacket'));
    await page.locator('.craft-button').dispatchEvent('click');
    await page.keyboard.press('Tab');
    await waitForCraftResult(item);
    await page.keyboard.press('Tab');
  }
  const fieldGear = await page.evaluate(() => {
    const a = window.__TIDELAND, g = a.sim();
    const hood = g.state.inventory.findIndex(stack => stack?.itemId === 'protectiveHood');
    const jacket = g.state.inventory.findIndex(stack => stack?.itemId === 'warmJacket');
    const equipped = g.equip(hood) && g.equip(jacket);
    const cold = a.applyPlayerDamage({ amount: 10, type: 'cold', sourceId: 'field-gear-cold-qa' });
    const toxic = a.applyPlayerDamage({ amount: 10, type: 'toxic', sourceId: 'field-gear-toxic-qa' });
    return { equipped, saved: a.save(), coldApplied: cold.applied, toxicApplied: toxic.applied, condition: g.state.player.equipmentCondition };
  });
  pass('Crafted hood and jacket equip correctly and save', fieldGear.equipped && fieldGear.saved);
  pass('Newly crafted insulation and filter reduce their matching damage and wear persistently', fieldGear.coldApplied < 7 && fieldGear.toxicApplied < 7 && fieldGear.condition?.body < 115 && fieldGear.condition?.head < 95);
  endPhase();

  await reloadToContinue('reload-after-field-medicine');
  pass('Crafted Field Medicine gear and its research survive save/reload', await page.evaluate(() => {
    const s = window.__TIDELAND.snapshot();
    return s.version === 1 && s.player.equipment?.head === 'protectiveHood' && s.player.equipment?.body === 'warmJacket' && s.progression.tech.unlocked.includes('fieldMedicine');
  }));

  endPhase = startPhase('tier2-dockside-cleaver');
  await page.keyboard.press('Tab');
  await page.locator('[data-recipe="dockside_cleaver"]').click();
  pass('Dockside cleaver recipe appears in the crafting interface', await page.locator('.recipe-detail').innerText().then(t => /dockside cleaver/i.test(t) && /\b65\b/.test(t)));
  const craftStatus = await page.evaluate(() => window.__TIDELAND.sim().craftStatus('dockside_cleaver'));
  pass('Workbench, recipe and salvage materials permit crafting', craftStatus.craftable && await page.locator('.craft-button').isEnabled());
  await page.locator('.craft-button').dispatchEvent('click');
  pass('Crafting UI queues the Dockside cleaver', await page.evaluate(() => window.__TIDELAND.snapshot().craftQueue.some(job => job.recipeId === 'dockside_cleaver')));
  await page.keyboard.press('Tab');
  await waitForCraftResult('docksideCleaver');
  pass('Crafting queue produces the persistent Dockside cleaver item', await page.evaluate(() => window.__TIDELAND.sim().count('docksideCleaver') === 1 && window.__TIDELAND.snapshot().version === 1));
  await page.keyboard.press('Tab');
  if (captureScreenshots) await page.screenshot({ path: `${out}/04-dockside-cleaver-crafted.png` });
  await page.keyboard.press('Tab');
  await page.evaluate(() => { const a = window.__TIDELAND, g = a.sim(), slot = g.state.inventory.findIndex(stack => stack?.itemId === 'docksideCleaver'); g.wearItem(slot, 12); a.save(); });
  endPhase();

  await reloadToContinue('reload-after-dockside-cleaver');
  pass('Worn Dockside cleaver condition survives a genuine save/reload', await page.evaluate(() => {
    const s = window.__TIDELAND.snapshot(), blade = s.inventory.find(stack => stack?.itemId === 'docksideCleaver');
    return s.version === 1 && blade?.condition === 123 && s.progression.tech.unlocked.includes('advancedFabrication');
  }));

  endPhase = startPhase('tier3-quarry-plate');
  await page.evaluate(() => { const a = window.__TIDELAND, g = a.sim(); for (const [id, count] of [['scrap', 310], ['metal', 180], ['machineParts', 5], ['gears', 4], ['techParts', 1], ['fiber', 35], ['hide', 12]]) g.addItem(id, count); a.command('spawn workbench3'); });
  const bench3 = await page.evaluate(() => window.__TIDELAND.snapshot().progression.stations.find(s => s.kind === 'workbench3'));
  pass('Late-tier progression fixture carries the earned Tech Part and reaches Workbench III', Boolean(bench3) && await page.evaluate(() => window.__TIDELAND.sim().count('techParts') === 1));
  await page.evaluate(s => window.__TIDELAND.stationOpen(s.id), bench3);
  await page.locator('.tech-tree-overlay:not([hidden])').waitFor({ state: 'visible' });
  await research('workbench3Research');
  pass('Workbench III research unlocks the final equipment tier', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('workbench3Research')));
  pass('Tier III research options refresh without closing the Tech Tree', await page.locator('.tt-node[data-tech-node="industrialArmor"]').count() === 1);
  await research('industrialArmor');
  pass('Industrial Armor research consumes Scrap and unlocks the Quarry Plate recipe', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('industrialArmor')));
  await page.locator('[data-tech-action="close"]').press('Enter');
  await page.keyboard.press('Tab');
  await ensureCraftCapacity();
  await page.locator('[data-recipe="quarry_plate_rig"]').click();
  pass('Quarry plate rig recipe is available from the normal crafting UI', await page.locator('.recipe-detail').innerText().then(t => t.toLowerCase().includes('quarry plate rig') && t.includes('180')));
  const armorCraft = await page.evaluate(() => window.__TIDELAND.sim().craftStatus('quarry_plate_rig'));
  pass('Tech Part and industrial salvage satisfy the Workbench III armor recipe', armorCraft.craftable && await page.locator('.craft-button').isEnabled());
  await page.locator('.craft-button').dispatchEvent('click');
  pass('Crafting UI queues the Quarry Plate Rig', await page.evaluate(() => window.__TIDELAND.snapshot().craftQueue.some(job => job.recipeId === 'quarry_plate_rig')));
  await page.keyboard.press('Tab');
  await waitForCraftResult('yardPlate');
  pass('Workbench III queue produces the persistent Quarry Plate item', await page.evaluate(() => {
    const s = window.__TIDELAND.snapshot();
    return s.version === 1 && s.simulation === undefined && s.inventory.some(x => x?.itemId === 'yardPlate') && s.progression.tech.unlocked.includes('industrialArmor');
  }));
  await page.keyboard.press('Tab');
  if (captureScreenshots) await page.screenshot({ path: `${out}/05-quarry-plate-crafted.png` });
  await page.keyboard.press('Tab');
  await page.evaluate(() => window.__TIDELAND.save());
  endPhase();

  await reloadToContinue('reload-after-quarry-plate');
  pass('Tech Part, Industrial Armor research and Quarry Plate survive genuine save/reload', await page.evaluate(() => {
    const s = window.__TIDELAND.snapshot();
    return s.version === 1 && s.inventory.some(x => x?.itemId === 'yardPlate') && s.progression.tech.unlocked.includes('industrialArmor') && s.progression.tech.unlocked.includes('workbench3Research');
  }));

  endPhase = startPhase('tier3-trauma-kit');
  const forge = await page.evaluate(() => {
    const a = window.__TIDELAND, g = a.sim();
    for (const [id, count] of [['scrap', 500], ['metal', 120], ['machineParts', 7], ['gears', 4], ['hqMetalOre', 18], ['techParts', 2], ['wood', 50], ['hide', 5], ['bandage', 2], ['fiber', 20]]) g.addItem(id, count);
    const station = g.state.progression.stations.find(s => s.kind === 'workbench3');
    if (!station) throw Error('Workbench III missing after reload');
    return station;
  });
  await page.evaluate(s => window.__TIDELAND.stationOpen(s.id), forge);
  await page.locator('.tech-tree-overlay:not([hidden])').waitFor({ state: 'visible' });
  await research('advancedMedicine');
  pass('Advanced Field Medicine research unlocks the trauma kit', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('advancedMedicine')));
  await research('armoryEngineering');
  pass('Armory Engineering remains independently researchable', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('armoryEngineering')));
  await page.locator('[data-tech-action="close"]').press('Enter');
  await page.keyboard.press('Tab');
  await page.locator('[data-recipe="trauma_kit"]').click();
  pass('Trauma kit appears in the crafting UI with its Workbench III materials', await page.locator('.recipe-detail').innerText().then(t => t.toLowerCase().includes('trauma kit') && t.toLowerCase().includes('tech parts')));
  const traumaCraft = await page.evaluate(() => window.__TIDELAND.sim().craftStatus('trauma_kit'));
  pass('Rare Tech Part and medical salvage satisfy the advanced treatment recipe', traumaCraft.craftable && await page.locator('.craft-button').isEnabled());
  await page.locator('.craft-button').dispatchEvent('click');
  await page.keyboard.press('Tab');
  await waitForCraftResult('traumaKit');
  const treatment = await page.evaluate(() => {
    const a = window.__TIDELAND, g = a.sim(), slot = g.state.inventory.findIndex(s => s?.itemId === 'traumaKit');
    g.state.player.stats.health = 40;
    const used = g.consume(slot), health = g.state.player.stats.health, saved = a.save();
    return { used, health, saved, count: g.count('traumaKit') };
  });
  pass('Trauma kit restores exactly 48 health and is consumed', treatment.used && treatment.health === 88 && treatment.count === 0 && treatment.saved);
  endPhase();

  await reloadToContinue('reload-after-trauma-kit');
  const traumaReload = await page.evaluate(() => {
    const s = window.__TIDELAND.snapshot();
    return { version: s.version, health: s.player.stats.health, kit: s.inventory.some(x => x?.itemId === 'traumaKit'), researched: s.progression.tech.unlocked.includes('advancedMedicine') };
  });
  pass('Advanced Medicine research, healed health and item use survive genuine save/reload', traumaReload.version === 1 && traumaReload.health >= 88 && !traumaReload.kit && traumaReload.researched);

  endPhase = startPhase('tier3-quarry-maul');
  await page.keyboard.press('Tab');
  await page.locator('[data-recipe="quarry_maul"]').click();
  await ensureCraftCapacity();
  const maulDetail = await page.locator('.recipe-detail').innerText();
  pass('Quarry Maul exposes its high-grade metal and Tech Part costs in crafting UI', maulDetail.toLowerCase().includes('quarry maul') && maulDetail.includes('18') && maulDetail.toLowerCase().includes('tech parts'));
  const maulCraft = await page.evaluate(() => {
    const g = window.__TIDELAND.sim();
    return { ...g.craftStatus('quarry_maul'), counts: Object.fromEntries(['metal', 'machineParts', 'gears', 'hqMetalOre', 'techParts', 'wood', 'hide'].map(id => [id, g.count(id)])), position: g.state.player.position };
  });
  if (!maulCraft.craftable) console.log('Quarry Maul blocked:', maulCraft);
  pass('Quarry Maul cost and Tier III bench allow crafting', maulCraft.craftable && await page.locator('.craft-button').isEnabled());
  await page.locator('.craft-button').dispatchEvent('click');
  pass('Crafting UI queues the Quarry Maul', await page.evaluate(() => window.__TIDELAND.snapshot().craftQueue.some(job => job.recipeId === 'quarry_maul')));
  await page.keyboard.press('Tab');
  await waitForCraftResult('quarryMaul');
  await page.keyboard.press('Tab');
  const maulSetup = await page.evaluate(() => {
    const a = window.__TIDELAND, g = a.sim(), slot = g.state.inventory.findIndex(stack => stack?.itemId === 'quarryMaul'), target = a.wildlife().find(actor => actor.state !== 'dead');
    if (slot < 0 || !target) throw Error('Crafted Maul or living combat target missing');
    g.moveItem(slot, 0); a.selectSlot(0); g.state.player.stats.stamina = 100;
    a.teleport({ x: target.position.x - 1.25, y: a.height(target.position.x - 1.25, target.position.z) + .06, z: target.position.z });
    a.lookAt({ x: target.position.x, y: target.position.y + .68, z: target.position.z });
    return { targetId: target.id, before: target.health };
  });
  await page.waitForTimeout(120);
  const maulShot = await page.evaluate(id => {
    const a = window.__TIDELAND, g = a.sim(), target = a.wildlife().find(actor => actor.id === id);
    a.strikeWildlife(id);
    return { before: target?.health, after: a.wildlife().find(actor => actor.id === id)?.health, condition: g.state.inventory[0]?.condition, active: g.state.inventory[g.state.activeSlot]?.itemId, stamina: g.state.player.stats.stamina };
  }, maulSetup.targetId);
  pass('Quarry Maul first-person strike deals heavy damage and wears twice per hit', maulShot.after !== undefined && maulShot.after < maulShot.before - 45 && maulShot.condition === 178);
  if (captureScreenshots) await page.screenshot({ path: `${out}/06-quarry-maul-inventory.png` });
  await page.keyboard.press('Tab');
  await wait(() => window.__TIDELAND.cameraState().viewmodel.active === 'quarryMaul', 'quarry-maul-viewmodel');
  const clearMaulView = await page.evaluate(() => {
    const a = window.__TIDELAND, p = a.world().spawn, x = p.x + 40, z = p.z + 40, y = a.height(x, z);
    a.teleport({ x, y: y + .06, z }); a.lookAt({ x, y: y + 30, z: z - 100 });
    return a.cameraState().viewmodel.active === 'quarryMaul';
  });
  pass('Quarry Maul held model is framed clear of the combat target', clearMaulView);
  if (captureScreenshots) await page.screenshot({ path: `${out}/07-quarry-maul-held.png` });
  await page.evaluate(() => window.__TIDELAND.save());
  endPhase();

  await reloadToContinue('reload-after-quarry-maul');
  pass('Quarry Maul durability and Armory research survive genuine save/reload', await page.evaluate(() => {
    const s = window.__TIDELAND.snapshot(), maul = s.inventory.find(stack => stack?.itemId === 'quarryMaul');
    return s.version === 1 && maul?.condition === 178 && s.progression.tech.unlocked.includes('armoryEngineering');
  }));

  endPhase = startPhase('death-respawn-and-pickaxe');
  await page.evaluate(() => { const a = window.__TIDELAND, g = a.sim(); g.addItem('scrap', 20); a.damagePlayer(100, 'qa'); });
  await wait(() => window.__TIDELAND.getScreen() === 'dead', 'death-screen');
  pass('Death leaves Scrap in Lost Pack', await page.evaluate(() => window.__TIDELAND.snapshot().progression.stations.some(s => s.kind === 'deathbag' && s.inventory.some(x => x?.itemId === 'scrap'))));
  await page.locator('[data-action="respawn"]').click();
  await wait(() => window.__TIDELAND.getScreen() === 'playing', 'respawn-playing');
  pass('Tech knowledge survives death', await page.evaluate(() => window.__TIDELAND.snapshot().progression.tech.unlocked.includes('efficiencyTooling')));
  await page.evaluate(() => {
    const a = window.__TIDELAND, p = a.world().spawn, x = p.x + 34, z = p.z + 28, y = a.height(x, z);
    a.sim().state.inventory[5] = { itemId: 'pickaxe', count: 1 }; a.selectSlot(5);
    a.teleport({ x, y: y + .06, z }); a.lookAt({ x: x + 12, y: y + 3, z: z - 24 });
  });
  await wait(() => window.__TIDELAND.cameraState().viewmodel.active === 'pickaxe', 'pickaxe-viewmodel');
  pass('Pickaxe held model is framed for visual inspection', await page.evaluate(() => window.__TIDELAND.cameraState().viewmodel.active === 'pickaxe'));
  if (captureScreenshots) await page.screenshot({ path: `${out}/08-pickaxe-held.png` });
  await page.setViewportSize({ width: 1920, height: 1080 });
  if (captureScreenshots) await page.screenshot({ path: `${out}/03-1920-research.png` });
  endPhase();

  pass('No application console errors', errors.length === 0);
  fs.writeFileSync(
    `${out}/results.json`,
    JSON.stringify({ passed: true, totalAssertions: results.length, executionKind, angle, build: buildInfo, device: deviceInfo, reloadCount, totalDurationMs: Date.now() - startedAt, phaseTimings, requestFailures, crashes, lifecycleEvents, bootProgress, pointerTransitions, results, errors }, null, 2)
  );
  console.log(`PASS tech-tree-qa (${results.length} assertions, ${reloadCount} reloads, ${((Date.now() - startedAt) / 1000).toFixed(1)}s, mode=${executionKind})`);
} catch (error) {
  console.error('FAIL', currentPhase, error.message);
  fs.writeFileSync(
    `${out}/results.json`,
    JSON.stringify({ passed: false, failedPhase: currentPhase, totalAssertions: results.length, executionKind, angle, build: buildInfo, device: deviceInfo, reloadCount, totalDurationMs: Date.now() - startedAt, phaseTimings, requestFailures, crashes, lifecycleEvents, bootProgress, pointerTransitions, results, errors, error: error.message }, null, 2)
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
