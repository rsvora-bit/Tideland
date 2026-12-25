// CP03-B in-game QA for one prototype tool on the arms (headed Chrome, ANGLE Metal by default).
// Requires a QA build (VITE_TIDELAND_QA=1) or the dev server.
// Usage: node tools/viewmodel-prototype/cp03-tool-qa.mjs --tool=pickaxe|rock|torch|hammer --url=http://127.0.0.1:PORT/ --out=test-results/cp03-<tool>
// Writes <tool>-qa.json and screenshots (before = legacy procedural tool, after = prototype).
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=')]; }));
const url = args.url ?? 'http://127.0.0.1:4187/';
const tool = args.tool ?? 'pickaxe';
// Frozen clip times (60 fps) per tool: equip, windup key, mid-swing, contact (= swing end), impact rebound, recovery.
const TIMES = {
  pickaxe: { equip: .12, windup: 9 / 60, mid: 13.5 / 60, contact: 18 / 60, rebound: 2 / 60, recovery: .1 },
  rock: { equip: .1, windup: 7 / 60, mid: 11 / 60, contact: 15 / 60, rebound: 2 / 60, recovery: .1 },
  torch: { equip: .12, windup: 4 / 60, mid: 8 / 60, contact: 12 / 60, rebound: 2 / 60, recovery: .1 },
  hammer: { equip: .12, windup: 5 / 60, mid: 8 / 60, contact: 11 / 60, rebound: 2 / 60, recovery: .08 },
}[tool];
// Gather tools strike resource nodes (gather path, contact + impact). The torch and the builder's
// hammer only run the primary action (hit(), no gather contact), aimed away from any resource
// because a targeted resource turns their click into an interaction.
const GATHERS = ['pickaxe', 'rock', 'hatchet'].includes(tool);
if (!TIMES) throw new Error(`Unknown --tool=${tool}`);
const out = path.resolve(args.out ?? `test-results/cp03-${tool}`);
const angle = args.angle ?? 'metal';
const shots = path.join(out, 'shots');
await fs.mkdir(shots, { recursive: true });

const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tideland-cp03-tool-'));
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
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

const result = { tool, url, angle, startedAt: new Date().toISOString(), device: null, checks: [], screenshots: [], measurements: {}, notes: [] };
let failed = 0;
const check = (label, ok, detail) => { result.checks.push({ label, ok: !!ok, detail }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`); };
const T = (fn, arg) => page.evaluate(fn, arg);
const frame = () => T(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const screen = () => T(() => window.__TIDELAND.getScreen());
const cam = () => T(() => window.__TIDELAND.cameraDebug());
const memory = () => T(() => { const d = window.__TIDELAND.gpuDiagnosticsForTest(); return { programs: d.memory.programs, geometries: d.memory.geometries, textures: d.memory.textures, frameDrawCalls: d.render.drawCalls, frameTriangles: d.render.triangles }; });
const vm = () => T(() => { const d = window.__TIDELAND.viewmodelDiagnosticsForTest(); return { active: d.active, overlayActive: d.overlayActive, pass: d.pass, nearestDepth: d.nearestDepth, sprintPose: d.sprintPose, clip: d.overlay?.clip ?? null, time: d.overlay?.time ?? null, state: d.overlay?.animator?.state ?? null, events: d.overlay?.events ?? null, triangles: d.overlay?.triangles ?? null, updateMsAverage: d.overlay?.updateMsAverage ?? null }; });
const freeze = (clip, time = 0) => T(([c, t]) => window.__TIDELAND.viewmodelPrototypePoseForTest(c, t), [clip, time]);
const proto = on => T(v => window.__TIDELAND.viewmodelPrototypeForTest(v), on);
const pause = p => T(v => window.__TIDELAND.setCapturePaused(v), p);
const shot = async (name, { live = false } = {}) => {
  const s = await screen(); if (s !== 'playing') throw new Error(`Refusing screenshot ${name}: screen is ${s}`);
  if (!live) { await frame(); await page.waitForTimeout(200); }
  await page.screenshot({ path: path.join(shots, `${name}.png`) }); result.screenshots.push(name);
};
const settle = async (fn, arg) => { await pause(false); if (fn) await T(fn, arg); await page.waitForTimeout(1200); await pause(true); await frame(); };
const hold = async (keys, ms) => { for (const k of keys) await page.keyboard.down(k); await page.waitForTimeout(ms); };
const release = async keys => { for (const k of [...keys].reverse()) await page.keyboard.up(k); };
const sampleFrames = ms => T(async dur => {
  const stamps = []; const start = performance.now();
  while (performance.now() - start < dur) stamps.push(await new Promise(requestAnimationFrame));
  const iv = stamps.slice(1).map((v, i) => v - stamps[i]); const s = [...iv].sort((a, b) => a - b);
  return { frames: iv.length, meanMs: +(iv.reduce((a, b) => a + b, 0) / iv.length).toFixed(3), p95Ms: +s[Math.ceil(s.length * .95) - 1].toFixed(2), p99Ms: +s[Math.ceil(s.length * .99) - 1].toFixed(2), maxMs: +s.at(-1).toFixed(2) };
}, ms);

const POSES = [['equip', TIMES.equip, 'equip'], ['swing', TIMES.windup, 'windup'], ['swing', TIMES.mid, 'swing-mid'], ['swing', TIMES.contact, 'contact'], ['impact', TIMES.rebound, 'impact'], ['recovery', TIMES.recovery, 'recovery']];

// ---- Boot: Testing Mode world, seed 731942 ----
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
await page.waitForFunction(() => !!window.__TIDELAND, null, { timeout: 180000 });
await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 180000 });
result.device = await T(() => window.__TIDELAND.graphicsDeviceInfo?.() ?? null);
await page.locator('#world-seed').fill('731942');
await page.locator('[data-action="new"]').click();
await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 360000 });
await page.waitForTimeout(4000);
await T(t => { const a = window.__TIDELAND; a.dev('testing'); a.dev('day'); a.dev('weather:clear'); a.dev('god'); a.dev(`equip:${t}`); }, tool);
const spawnPose = () => { const a = window.__TIDELAND, p = a.world().spawn; a.teleport(p); a.lookAt({ x: p.x + 80, y: p.y + 4, z: p.z - 80 }); };
// Separate stone nodes per phase: repeated strikes deplete a node, after which gather() does nothing.
const stones = await T(() => { const a = window.__TIDELAND, s = a.world().spawn; return a.nodes().filter(n => n.kind === 'stone').map(n => ({ n, d: Math.hypot(n.position.x - s.x, n.position.z - s.z) })).sort((x, y) => x.d - y.d).slice(0, 4).map(e => e.n.id); });
const [stoneId, legacyLoopStone, protoLoopStone, walkStone] = stones;
const stoneCount = () => T(() => window.__TIDELAND.snapshot().inventory.reduce((sum, stack) => sum + (stack?.itemId === 'stone' ? stack.count : 0), 0));
// Strike every 700 ms for 4 s while frames are sampled; returns the stone gained (gather tools) and
// the number of actions that started a held-item swing (proof the strikes landed).
const strikeLoop = async (id) => { const before = await stoneCount(); await settle(GATHERS ? stonePose : spawnPose, id); await pause(false); const loop = T(async ([nodeId, gathers]) => { let struck = 0; const end = performance.now() + 4000; while (performance.now() < end) { const a = window.__TIDELAND; if (gathers) a.gather(nodeId); else a.primaryUseForTest(); if (a.viewmodelDiagnosticsForTest().swing > .9) struck++; await new Promise(r => setTimeout(r, 700)); } return struck; }, [id, GATHERS]); const frames = await sampleFrames(3800); const struck = await loop; return { ...frames, stoneGained: (await stoneCount()) - before, struck }; };
const strike = id => GATHERS ? T(nodeId => window.__TIDELAND.gather(nodeId), id) : T(() => window.__TIDELAND.primaryUseForTest());
const stonePose = (id) => { const a = window.__TIDELAND, n = a.nodes().find(m => m.id === id); const x = n.position.x + 1.7, z = n.position.z + .3; a.teleport({ x, y: a.height(x, z) + .2, z }); a.lookAt({ x: n.position.x, y: a.height(n.position.x, n.position.z) + .5, z: n.position.z }); };
check('four stone nodes exist near spawn', stones.length === 4, { stones });
await settle(spawnPose);

// ---- BEFORE: legacy procedural tool (same views) ----
let v = await vm();
check(`legacy ${tool} is active before the prototype attaches`, v.active === tool && v.overlayActive === false, { active: v.active, overlayActive: v.overlayActive });
result.measurements.legacy = { idle: { ...(await memory()), pass: v.pass } };
for (const fov of [40, 50, 75]) { await T(f => window.__TIDELAND.settingsForTest({ viewmodelFov: f }), fov); await frame(); await shot(`before-idle-day-fov${fov}`); }
await T(() => window.__TIDELAND.settingsForTest({ viewmodelFov: 50 }));
await settle(stonePose, stoneId); await shot('before-stone-idle');
await pause(false);
result.measurements.legacy.idleFrames = await sampleFrames(4000);
result.measurements.legacy.swingFrames = await strikeLoop(legacyLoopStone);
await T(() => window.__TIDELAND.dev('night')); await settle(spawnPose); await shot('before-idle-night');
await T(() => window.__TIDELAND.dev('day')); await settle(spawnPose);

// ---- AFTER: prototype arms + authored tool ----
const enabled = await proto(true);
result.measurements.attach = { loadMs: +enabled.loadMs.toFixed(1), compileMs: +enabled.compileMs.toFixed(1) };
await settle(null);
v = await vm();
check(`prototype supports the ${tool} and hides the procedural hand`, v.overlayActive === true && v.active === tool, { overlayActive: v.overlayActive, triangles: v.triangles });
check(`${tool} stays inside the triangle budget (arms <= 12k, tool <= 3k)`, v.triangles && v.triangles.arms <= 12000 && v.triangles.tool > 0 && v.triangles.tool <= 3000, v.triangles);
await freeze('idle', .5); await frame();
result.measurements.prototype = { idle: { ...(await memory()), pass: (await vm()).pass } };
for (const fov of [40, 50, 75]) {
  await T(f => window.__TIDELAND.settingsForTest({ viewmodelFov: f }), fov);
  await freeze('idle', .5); await frame(); await shot(`after-idle-day-fov${fov}`);
  for (const [clip, time, name] of POSES) { if (fov !== 50 && !['windup', 'contact'].includes(name)) continue; await freeze(clip, time); await frame(); await shot(`after-${name}-day-fov${fov}`); }
}
await T(() => window.__TIDELAND.settingsForTest({ viewmodelFov: 50 }));
await freeze(null);

// ---- Unequip / equip through slot switching and return ----
const slot = await T(() => window.__TIDELAND.snapshot().activeSlot);
// Switch to a hotbar slot whose item has no authored tool (several tools are prototyped now).
const otherSlot = await T(([active, supported]) => { const inv = window.__TIDELAND.snapshot().inventory; for (let i = 1; i < 6; i++) { const s = (active + i) % 6; if (!supported.includes(inv[s]?.itemId)) return s; } return (active + 1) % 6; }, [slot, (await T(() => window.__TIDELAND.viewmodelDiagnosticsForTest().overlay?.tools ?? []))]);
await pause(false);
await page.keyboard.press(`Digit${otherSlot + 1}`); await page.waitForTimeout(700); const off = await vm();
// The previous (procedural) item lowers first, so sample the clip sequence instead of one instant.
const clipsSeen = T(async () => { const seen = []; const end = performance.now() + 1200; while (performance.now() < end) { const c = window.__TIDELAND.viewmodelDiagnosticsForTest().overlay?.clip ?? null; if (seen.at(-1) !== c) seen.push(c); await new Promise(r => setTimeout(r, 16)); } return seen; });
await page.keyboard.press(`Digit${slot + 1}`); const sequence = await clipsSeen; const on = await vm();
check(`slot switch lowers the ${tool} and re-equips it through equip into idle`, off.overlayActive === false && sequence.includes('equip') && sequence.indexOf('equip') < sequence.lastIndexOf('idle') && on.state === 'idle', { off: off.overlayActive, sequence, on: on.state });

// ---- Gameplay strike on stone: hit timing, contact/impact events, return to idle ----
await settle(stonePose, stoneId);
await shot('after-stone-idle');
// Clipping evidence with the rock in view (frozen poses need no gameplay hit).
for (const [clip, time, name] of [['swing', TIMES.contact, 'contact'], ['impact', TIMES.rebound, 'impact']]) { await freeze(clip, time); await frame(); await shot(`after-stone-${name}`); }
v = await vm();
check('viewmodel stays in its depth-cleared pass next to the rock (no world clipping)', v.nearestDepth > 0, { nearestDepth: v.nearestDepth });
await freeze(null);
const nodeState = id => T(nodeId => { const n = window.__TIDELAND.nodes().find(m => m.id === nodeId); return n ? { kind: n.kind, amount: n.amount ?? null, hp: n.hp ?? n.health ?? null, depleted: n.depleted ?? null, visible: n.object?.visible ?? null } : null; }, id);
result.measurements.stoneNodeBefore = await nodeState(stoneId);
if (!GATHERS) await settle(spawnPose);
await pause(false);
const ev0 = (await vm()).events;
await strike(stoneId);
const midSwing = await T(() => new Promise(r => setTimeout(() => { const d = window.__TIDELAND.viewmodelDiagnosticsForTest().overlay; r({ clip: d.clip, time: d.time }); }, 140)));
await page.waitForTimeout(900);
const after = await vm();
if (GATHERS) check('gather on stone drives one contact and one impact, then returns to idle', after.events.contact === ev0.contact + 1 && after.events.impact === ev0.impact + 1 && after.state === 'idle', { before: ev0, after: after.events, midSwing, state: after.state });
else check('primary action drives one swing (contact frame, no gather impact), then returns to idle', midSwing.clip === 'swing' && after.events.contact === ev0.contact + 1 && after.events.impact === ev0.impact && after.state === 'idle', { before: ev0, after: after.events, midSwing, state: after.state });
result.measurements.stoneNodeAfter = await nodeState(stoneId);
await shot('after-stone-after-strike', { live: true });
await pause(true);

// ---- Running cost: idle and continuous strikes (world running) ----
await settle(stonePose, legacyLoopStone); await pause(false); await page.waitForTimeout(500);
result.measurements.prototype.idleFrames = await sampleFrames(4000);
result.measurements.prototype.swingFrames = await strikeLoop(protoLoopStone);
if (GATHERS) check('both strike loops actually gathered stone', result.measurements.legacy.swingFrames.stoneGained > 0 && result.measurements.prototype.swingFrames.stoneGained > 0, { legacy: result.measurements.legacy.swingFrames.stoneGained, prototype: result.measurements.prototype.swingFrames.stoneGained });
else check('both action loops actually started swings', result.measurements.legacy.swingFrames.struck > 0 && result.measurements.prototype.swingFrames.struck > 0, { legacy: result.measurements.legacy.swingFrames.struck, prototype: result.measurements.prototype.swingFrames.struck });
result.measurements.prototype.update = { updateMsAverage: (await vm()).updateMsAverage };

// ---- CP02 movement states with the tool attached ----
await T(spawnPose); await page.waitForTimeout(600);
const standEye = (await cam()).world[1];
await hold(['KeyW'], 700); await shot('after-walk', { live: true }); const walk = await cam(); const walkVm = await vm(); await release(['KeyW']); await page.waitForTimeout(700);
await T(spawnPose); await page.waitForTimeout(400);
await hold(['ShiftLeft', 'KeyW'], 1000); await shot('after-sprint', { live: true }); const sprint = await cam(); const sprintVm = await vm(); await release(['ShiftLeft', 'KeyW']); await page.waitForTimeout(900);
const speed = c => Math.hypot(c.velocity[0], c.velocity[2]);
check('walk and sprint keep the tool overlay active; sprint tucks the viewmodel', walkVm.overlayActive && sprintVm.overlayActive && sprintVm.sprintPose > .5 && speed(sprint) > speed(walk) * 1.15, { walk: +speed(walk).toFixed(2), sprint: +speed(sprint).toFixed(2), sprintPose: +sprintVm.sprintPose.toFixed(2) });
await T(spawnPose); await page.waitForTimeout(500);
await hold(['ControlLeft'], 1200); const crouched = await cam(); const crouchVm = await vm(); await shot('after-crouch', { live: true });
await release(['ControlLeft']); await page.waitForTimeout(1200);
check('crouch lowers the eye with the tool attached', crouched.crouching && crouched.world[1] < standEye - .2 && crouchVm.overlayActive, { standEye: +standEye.toFixed(3), crouchEye: +crouched.world[1].toFixed(3) });
await hold(['AltLeft'], 300); const fl = await cam(); const flVm = await vm(); await shot('after-freelook-hold', { live: true }); await release(['AltLeft']); await page.waitForTimeout(500);
check('Alt free-look state toggles with the tool attached', fl.freeLook === true && flVm.overlayActive && (await cam()).freeLook === false, { during: fl.freeLook });
result.notes.push('Free-look camera rotation needs pointer-lock mouse deltas, which automation cannot provide. Only the state is automated. The overlay renders with the view camera, so it follows cameraYaw by construction.');
// Strike while walking (animation layering with the procedural walk layer).
// The gather bridge needs the node in reach, so step towards the stone while striking it.
await T(GATHERS ? stonePose : spawnPose, walkStone); await page.waitForTimeout(900);
const walkEv0 = (await vm()).events;
await hold(['KeyA'], 250); await strike(walkStone); await page.waitForTimeout(140); const walkMid = await vm(); await shot('after-walk-strike', { live: true }); await release(['KeyA']); await page.waitForTimeout(900);
const walkEv1 = (await vm()).events;
check('a strike while strafing plays the swing on top of the walk layer', walkMid.clip === 'swing' && walkEv1.contact === walkEv0.contact + 1, { midClip: walkMid.clip, before: walkEv0, after: walkEv1 });

// ---- Night ----
await T(() => window.__TIDELAND.dev('night')); await settle(spawnPose);
await freeze('idle', .5); await frame(); await shot('after-idle-night');
await freeze('swing', TIMES.contact); await frame(); await shot('after-contact-night');
await freeze(null);

// ---- Detach / attach leak check ----
await T(() => window.__TIDELAND.dev('day')); await settle(spawnPose);
const cycles = [];
for (let i = 0; i < 3; i++) { await proto(true); await frame(); const on1 = await memory(); await proto(false); await frame(); const off1 = await memory(); cycles.push({ on: on1, off: off1 }); }
result.measurements.attachDetachCycles = cycles;
check('attach/detach cycles return to identical GPU counters', cycles.every(c => c.off.programs === cycles[0].off.programs && c.off.geometries === cycles[0].off.geometries && c.off.textures === cycles[0].off.textures), cycles.map(c => c.off));

result.console = errors;
check('no application console errors', errors.length === 0, errors.slice(0, 5));
result.failed = failed;
result.finishedAt = new Date().toISOString();
await fs.writeFile(path.join(out, `${tool}-qa.json`), JSON.stringify(result, null, 2) + '\n');
console.log(`[cp03-${tool}] ${result.checks.length - failed}/${result.checks.length} checks passed`);
await context.close();
await fs.rm(userDataDir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
