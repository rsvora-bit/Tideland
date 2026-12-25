import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const out = path.resolve(process.env.TIDELAND_QA_DIR || 'test-results/coast-integration');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: false, executablePath: process.env.CHROME_BIN,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [], checks = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const check = (name, value, detail) => { checks.push({ name, pass: !!value, detail }); assert.ok(value, name); };
const api = (fn, arg) => page.evaluate(fn, arg);
const setShowcase = enabled => api(({ enabled, unified }) => unified
  ? window.__TIDELAND.worldEnvironmentForTest(enabled)
  : window.__TIDELAND.coastShowcaseForTest(enabled), { enabled, unified: process.env.TIDELAND_UNIFIED === '1' });
try {
  await page.goto(process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4187/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__TIDELAND && document.querySelector('.loading-screen')?.hidden, null, { timeout: 240000 });
  const device = await api(() => window.__TIDELAND.graphicsDeviceInfo());
  if (process.env.TIDELAND_QA_REQUIRE_RTX === '1') check('RTX 5060 D3D11', /RTX 5060.*Direct3D11/i.test(device.renderer), device);
  await page.locator('#world-seed').fill('731942');
  await page.locator('[data-action="new"]').click();
  await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 240000 });
  check('normal world saves', await api(() => window.__TIDELAND.save()) !== false);
  const slots = () => api(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.includes(':slot:')).sort()));
  const saved = await slots();
  check('save slot exists', saved !== '[]');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__TIDELAND && document.querySelector('.loading-screen')?.hidden, null, { timeout: 240000 });
  await page.locator('[data-action="continue"]').click();
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 240000 });
  check('save reload', await api(() => !!window.__TIDELAND.world().pois.length));
  const loadedSlots = await slots();
  await api(() => window.__TIDELAND.dev('testing'));
  const state = await setShowcase(true);
  check('showcase active', state.active && state.dressing.industrialProps > 0, state);
  const gathering = await api(() => {
    const a = window.__TIDELAND, node = a.nodes().find(n => n.kind === 'fiber' && n.remaining > 0);
    if (!node) return null;
    const before = a.snapshot().nodeChanges[node.id] ?? node.remaining;
    a.gather(node.id);
    return { before, after: a.snapshot().nodeChanges[node.id] ?? node.remaining };
  });
  check('resource gathering in showcase world', gathering && gathering.after < gathering.before, gathering);
  const boxes = await api(() => window.__TIDELAND.coastShowcaseCollidersForTest());
  check('industrial collision boxes installed', boxes.length > 0 && await api(() => window.__TIDELAND.hasStructureCollider('qa-coast-showcase-industrial')), boxes);
  const collision = await api(() => {
    const a = window.__TIDELAND, b = a.coastShowcaseCollidersForTest().find(box => box.halfExtents.x > 2.8 && box.halfExtents.y > 1.2 && box.halfExtents.y < 1.4);
    if (!b) return null;
    const yaw = b.rotation || 0;
    const c = Math.cos(yaw), s = Math.sin(yaw), d = b.halfExtents.x + .9;
    a.teleport({ x: b.position.x + c*d, y: b.position.y-b.halfExtents.y+.1, z: b.position.z-s*d });
    a.physicsMoveForTest({ x: -c*2, y: 0, z: s*2 });
    const p = a.physics().position;
    return { localX: (p.x-b.position.x)*c-(p.z-b.position.z)*s, halfX: b.halfExtents.x };
  });
  check('player movement blocked by container', collision && collision.localX >= collision.halfX, collision);
  await page.keyboard.press('m');
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'station', null, { timeout: 30000 });
  await page.locator('.world-map canvas').click();
  check('map sets waypoint', await api(() => !!window.__TIDELAND.snapshot().progression?.waypoint));
  await page.locator('[data-map="clearWaypoint"]').click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 30000 });
  check('map opens and closes', true);
  await setShowcase(false);
  check('toggle removes colliders', await api(() => !window.__TIDELAND.hasStructureCollider('qa-coast-showcase-industrial') && window.__TIDELAND.coastShowcaseCollidersForTest().length === 0));
  await setShowcase(true);
  await setShowcase(false);
  check('repeat toggle releases colliders', await api(() => !window.__TIDELAND.hasStructureCollider('qa-coast-showcase-industrial')));
  check('testing does not overwrite saves', await api(() => window.__TIDELAND.save()) === false && await slots() === loadedSlots);
  await page.keyboard.press('Escape');
  await page.locator('.pause-nav [data-action="menu"]').click();
  await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'menu', null, { timeout: 60000 });
  check('return to main menu', true);
  check('no console errors', errors.length === 0, errors);
  await writeFile(path.join(out, 'qa.json'), JSON.stringify({ device, checks, errors }, null, 2));
} catch (error) {
  await writeFile(path.join(out, 'qa.json'), JSON.stringify({ checks, errors, failure: String(error) }, null, 2));
  throw error;
} finally { await browser.close(); }
