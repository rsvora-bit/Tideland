// CP03 viewmodel prototype probe (headed Chrome, ANGLE Metal by default).
// Usage: node tools/viewmodel-prototype/cp03-probe.mjs --url=http://127.0.0.1:PORT/ --out=test-results/cp03-viewmodel
// Requires a QA build (VITE_TIDELAND_QA=1) or the dev server. Writes probe.json and screenshots under --out.
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=')]; }));
const url = args.url ?? 'http://127.0.0.1:4187/';
const out = path.resolve(args.out ?? 'test-results/cp03-viewmodel');
const angle = args.angle ?? 'metal';
const shots = path.join(out, 'shots');
await fs.mkdir(shots, { recursive: true });

const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tideland-cp03-'));
const context = await chromium.launchPersistentContext(userDataDir, {
  headless: false,
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--enable-webgl', '--use-gl=angle', `--use-angle=${angle}`, '--disable-frame-rate-limit', '--disable-gpu-vsync'],
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
});
await context.addInitScript(() => {
  if (sessionStorage.getItem('probe-init')) return;
  sessionStorage.setItem('probe-init', '1');
  for (const k of Object.keys(localStorage)) localStorage.removeItem(k);
  localStorage.setItem('tideland:settings:v1', JSON.stringify({ quality: 'high', vsync: false, language: 'en', menuMotion: false, menuBackdrop: 'forest' }));
});
const page = context.pages()[0] || await context.newPage();
const consoleLog = [];
page.on('pageerror', e => consoleLog.push({ type: 'pageerror', text: e.message }));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') consoleLog.push({ type: m.type(), text: m.text() }); });

const result = { url, angle, startedAt: new Date().toISOString(), device: null, steps: [], screenshots: [], measurements: {} };
const T = (fn, arg) => page.evaluate(fn, arg);
const frame = () => T(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const memory = () => T(() => { const d = window.__TIDELAND.gpuDiagnosticsForTest(); return { programs: d.memory.programs, geometries: d.memory.geometries, textures: d.memory.textures, frameDrawCalls: d.render.drawCalls, frameTriangles: d.render.triangles }; });
const heldPass = () => T(() => { const d = window.__TIDELAND.viewmodelDiagnosticsForTest(); return { active: d.active, overlayActive: d.overlayActive, pass: d.pass, overlay: d.overlay && { clip: d.overlay.clip, time: d.overlay.time, events: d.overlay.events, triangles: d.overlay.triangles, updateMsAverage: d.overlay.updateMsAverage, updateCount: d.overlay.updateCount } }; });
const sampleFrames = ms => T(async dur => {
  const stamps = []; const start = performance.now();
  while (performance.now() - start < dur) stamps.push(await new Promise(requestAnimationFrame));
  const iv = stamps.slice(1).map((v, i) => v - stamps[i]); const s = [...iv].sort((a, b) => a - b);
  return { frames: iv.length, meanMs: +(iv.reduce((a, b) => a + b, 0) / iv.length).toFixed(3), p50Ms: +s[Math.floor(s.length * .5)].toFixed(2), p95Ms: +s[Math.ceil(s.length * .95) - 1].toFixed(2), maxMs: +s.at(-1).toFixed(2) };
}, ms);
const shot = async name => { const screen = await T(() => window.__TIDELAND.getScreen()); if (screen !== 'playing') throw new Error(`Refusing screenshot ${name}: screen is ${screen}`); await frame(); await page.waitForTimeout(250); await page.screenshot({ path: path.join(shots, `${name}.png`) }); result.screenshots.push(name); };
const step = async (name, extra = {}) => { const entry = { name, ...extra, memory: await memory(), held: await heldPass() }; result.steps.push(entry); console.log(`[cp03] ${name}`, JSON.stringify({ memory: entry.memory, pass: entry.held.pass, clip: entry.held.overlay?.clip })); return entry; };
const proto = enabled => T(on => window.__TIDELAND.viewmodelPrototypeForTest(on), enabled);
const freeze = (clip, time = 0) => T(([c, t]) => window.__TIDELAND.viewmodelPrototypePoseForTest(c, t), [clip, time]);
const pause = paused => T(p => window.__TIDELAND.setCapturePaused(p), paused);
const settle = async (fn, arg) => { await pause(false); if (fn) await page.evaluate(fn, arg); await page.waitForTimeout(1200); await pause(true); await frame(); };

// ---- Boot into a Testing Mode world (seed 731942, slot 1 in an isolated profile) ----
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
await page.waitForFunction(() => !!window.__TIDELAND, null, { timeout: 180000 });
await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 180000 });
result.device = await T(() => window.__TIDELAND.graphicsDeviceInfo?.() ?? null);
await page.locator('#world-seed').fill('731942');
await page.locator('[data-action="new"]').click();
await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 360000 });
await page.waitForTimeout(4000);
await T(() => { const a = window.__TIDELAND; a.dev('testing'); a.dev('day'); a.dev('weather:clear'); a.dev('god'); a.dev('equip:hatchet'); });
const spawnPose = () => { const a = window.__TIDELAND, p = a.world().spawn; a.teleport(p); a.lookAt({ x: p.x + 80, y: p.y + 4, z: p.z - 80 }); };
await settle(spawnPose);

// ---- Legacy procedural hatchet (baseline) ----
await step('legacy-idle');
await shot('01-legacy-idle-fov50');
await pause(false);
result.measurements.legacyFrames = await sampleFrames(5000);
await pause(true);

// ---- Prototype attach (load + compile cost) ----
const enable1 = await proto(true);
result.measurements.attach = { loadMs: +enable1.loadMs.toFixed(1), compileMs: +enable1.compileMs.toFixed(1) };
await settle(null);
await freeze('idle', .5); await frame();
await step('prototype-idle', { attach: result.measurements.attach });
await shot('02-proto-idle-fov50');

// ---- Fixed clip poses for visual approval ----
// Clip times: windup key at 7/60 s, contact at the end of the swing (16/60 s), rebound at 2/60 s into impact.
const poses = [['equip', .12, '03-proto-equip'], ['swing', .1167, '04-proto-windup'], ['swing', .2, '05-proto-swing-mid'], ['swing', .2667, '06-proto-contact'], ['impact', .0333, '07-proto-impact'], ['recovery', .12, '08-proto-recovery']];
for (const [clip, time, name] of poses) { await freeze(clip, time); await frame(); await step(name); await shot(name); }

// ---- Running cost (unfrozen idle, world paused vs running) ----
await freeze(null); await pause(false);
await page.waitForTimeout(600);
result.measurements.prototypeFrames = await sampleFrames(5000);
result.measurements.prototypeUpdate = (await heldPass()).overlay;
await pause(true);

// ---- Real gameplay swing (pointer click) — visual reaction only ----
const treeId = await T(() => { const a = window.__TIDELAND, s = a.world().spawn; return a.nodes().filter(n => n.kind === 'tree').map(n => ({ n, d: Math.hypot(n.position.x - s.x, n.position.z - s.z) })).filter(e => e.d > 10).sort((x, y) => x.d - y.d)[0]?.n.id ?? null; });
await settle(id => { const a = window.__TIDELAND, tree = a.nodes().find(n => n.id === id); if (!tree) return; const x = tree.position.x + 1.6, z = tree.position.z + .2; a.teleport({ x, y: a.height(x, z) + .2, z }); a.lookAt({ x: tree.position.x, y: a.height(x, z) + 1.4, z: tree.position.z }); }, treeId);
await pause(false);
// Gameplay path without pointer lock: the bridge gather() runs GameApp.gather -> HeldItem.hit()/impact().
const before = (await heldPass()).overlay?.events;
const woodBefore = await T(() => window.__TIDELAND.snapshot().inventory?.length ?? null);
await T(id => window.__TIDELAND.gather(id), treeId);
const midSwing = await T(() => new Promise(r => setTimeout(() => r(window.__TIDELAND.viewmodelDiagnosticsForTest().overlay), 120)));
await page.waitForTimeout(900);
const after = (await heldPass()).overlay?.events;
result.measurements.gameplaySwing = { treeId, before, midSwing: midSwing && { clip: midSwing.clip, time: midSwing.time, state: midSwing.animator?.state }, after, inventorySlotsBefore: woodBefore, screen: await T(() => window.__TIDELAND.getScreen()) };
await pause(true);
await freeze('swing', .2667); await frame();
await step('clipping-tree-contact');
await shot('09-proto-tree-contact-clipping');
await freeze('idle', .5); await frame(); await shot('10-proto-tree-idle-clipping');

// ---- FOV 40 / 75 ----
await settle(spawnPose);
for (const fov of [40, 75]) {
  await T(v => window.__TIDELAND.settingsForTest({ viewmodelFov: v }), fov);
  await freeze('idle', .5); await frame(); await shot(`11-proto-idle-fov${fov}`);
  await freeze('swing', .1167); await frame(); await shot(`12-proto-windup-fov${fov}`);
  await freeze('swing', .2667); await frame(); await shot(`12-proto-contact-fov${fov}`);
}
await T(() => window.__TIDELAND.settingsForTest({ viewmodelFov: 50 }));

// ---- Night lighting ----
await T(() => window.__TIDELAND.dev('night'));
await settle(spawnPose);
await freeze('idle', .5); await frame(); await shot('13-proto-idle-night');

// ---- Detach + legacy comparisons in the same lighting, then leak check ----
await proto(false); await frame();
await step('detached-night');
await shot('14-legacy-idle-night');
for (const fov of [40, 75]) { await T(v => window.__TIDELAND.settingsForTest({ viewmodelFov: v }), fov); await T(() => window.__TIDELAND.dev('day')); await settle(spawnPose); await shot(`15-legacy-idle-fov${fov}`); }
await T(() => window.__TIDELAND.settingsForTest({ viewmodelFov: 50 }));
const cycles = [];
for (let i = 0; i < 3; i++) {
  await proto(true); await frame(); const on = await memory();
  await proto(false); await frame(); const off = await memory();
  cycles.push({ on, off });
}
result.measurements.attachDetachCycles = cycles;
await step('final-detached');

result.console = consoleLog;
result.consoleCounts = consoleLog.reduce((m, c) => (m[c.type] = (m[c.type] ?? 0) + 1, m), {});
result.finishedAt = new Date().toISOString();
await fs.writeFile(path.join(out, 'probe.json'), JSON.stringify(result, null, 2) + '\n');
console.log(`[cp03] DONE console=${JSON.stringify(result.consoleCounts)}`);
await context.close();
await fs.rm(userDataDir, { recursive: true, force: true });
