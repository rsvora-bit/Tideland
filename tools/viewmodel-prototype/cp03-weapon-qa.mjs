// CP03-B in-game QA for one prototype weapon on the arms (headed Chrome, ANGLE Metal by default).
// Requires a QA build (VITE_TIDELAND_QA=1) or the dev server.
// Usage: node tools/viewmodel-prototype/cp03-weapon-qa.mjs --tool=bow|spear|salvageRevolver --url=http://127.0.0.1:PORT/ --out=test-results/cp03-<tool>
// Writes <tool>-qa.json and screenshots (before = legacy procedural weapon, after = prototype).
// The actions run through the real gameplay paths: bow = primary use (draw) + window mouseup
// (release, arrow fired); spear = primary use (thrust) and a wildlife strike; revolver = primary
// use (fire) and the R key (reload).
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=')]; }));
const url = args.url ?? 'http://127.0.0.1:4187/';
const tool = args.tool ?? 'bow';
const manifest = JSON.parse(await fs.readFile(new URL('../../src/rendering/viewmodel/assets/viewmodel-proto-manifest.json', import.meta.url), 'utf8'));
const prefix = { bow: 'bow', spear: 'spear', salvageRevolver: 'revolver' }[tool];
if (!prefix) throw new Error(`Unknown --tool=${tool}`);
const dur = clip => manifest.clips[`${prefix}_${clip}`]?.duration ?? 0;
// Frozen poses per weapon: [clip, time, name]. Hold clips are scrubbed: time = value * duration.
const POSES = {
  bow: [['equip', dur('equip') * .5, 'equip'], ['hold', dur('hold') * .3, 'set'], ['hold', dur('hold') * .65, 'half-draw'], ['hold', dur('hold'), 'full-draw'], ['swing', dur('swing'), 'release'], ['recovery', dur('recovery') * .5, 'recovery']],
  spear: [['equip', dur('equip') * .5, 'equip'], ['swing', 6 / 60, 'windup'], ['swing', dur('swing'), 'contact'], ['impact', 2 / 60, 'impact'], ['recovery', dur('recovery') * .5, 'recovery']],
  salvageRevolver: [['equip', dur('equip') * .5, 'equip'], ['impact', 2 / 60, 'kick'], ['impact', dur('impact'), 'settle'], ['hold', dur('hold') * 14 / 60, 'reload-tilt'], ['hold', dur('hold') * 28 / 60, 'reload-load'], ['hold', dur('hold') * 50 / 60, 'reload-close']],
}[tool];
const KEY_POSES = { bow: ['full-draw', 'release'], spear: ['windup', 'contact'], salvageRevolver: ['kick', 'reload-load'] }[tool];
const out = path.resolve(args.out ?? `test-results/cp03-${tool}`);
const angle = args.angle ?? 'metal';
const shots = path.join(out, 'shots');
await fs.mkdir(shots, { recursive: true });

const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tideland-cp03-weapon-'));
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
const memory = () => T(() => { const d = window.__TIDELAND.gpuDiagnosticsForTest(); return { programs: d.memory.programs, geometries: d.memory.geometries, textures: d.memory.textures, frameDrawCalls: d.render.drawCalls, frameTriangles: d.render.triangles }; });
const vm = () => T(() => { const d = window.__TIDELAND.viewmodelDiagnosticsForTest(); return { active: d.active, overlayActive: d.overlayActive, pass: d.pass, nearestDepth: d.nearestDepth, clip: d.overlay?.clip ?? null, time: d.overlay?.time ?? null, state: d.overlay?.animator?.state ?? null, events: d.overlay?.events ?? null, triangles: d.overlay?.triangles ?? null, weapon: d.overlay?.weapon ?? null, updateMsAverage: d.overlay?.updateMsAverage ?? null }; });
const freeze = (clip, time = 0) => T(([c, t]) => window.__TIDELAND.viewmodelPrototypePoseForTest(c, t), [clip, time]);
const proto = on => T(v => window.__TIDELAND.viewmodelPrototypeForTest(v), on);
const pause = p => T(v => window.__TIDELAND.setCapturePaused(v), p);
const count = item => T(id => window.__TIDELAND.snapshot().inventory.reduce((sum, stack) => sum + (stack?.itemId === id ? stack.count : 0), 0), item);
const loaded = () => T(() => { const s = window.__TIDELAND.snapshot(); const stack = s.inventory[s.activeSlot]; return stack?.loaded ?? stack?.rounds ?? stack?.ammo ?? null; });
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
const mouseUp = () => T(() => window.dispatchEvent(new MouseEvent('mouseup')));
const use = () => T(() => window.__TIDELAND.primaryUseForTest());
// One weapon action as gameplay runs it: bow = draw 1.2 s + release; spear = thrust; revolver = shot.
const action = async () => { await use(); if (tool === 'bow') { await page.waitForTimeout(1200); await mouseUp(); } };
// Repeated actions for 4 s while frames are sampled (world running).
const actionLoop = async () => {
  await settle(spawnPose); await pause(false);
  const sampling = sampleFrames(4000); let actions = 0; const end = Date.now() + 4000;
  while (Date.now() < end) { await action(); actions++; await page.waitForTimeout(tool === 'bow' ? 300 : tool === 'spear' ? 620 : 460); }
  return { ...(await sampling), actions };
};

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
await T(t => {
  const a = window.__TIDELAND; a.dev('testing'); a.dev('day'); a.dev('weather:clear'); a.dev('god');
  if (t === 'salvageRevolver') a.dev('weapon:salvageRevolver');
  if (t === 'bow') a.sim().addItem('arrow', 60);
  a.dev(`equip:${t}`);
}, tool);
const spawnPose = () => { const a = window.__TIDELAND, p = a.world().spawn; a.teleport(p); a.lookAt({ x: p.x + 80, y: p.y + 4, z: p.z - 80 }); };
await settle(spawnPose);

// ---- BEFORE: legacy procedural weapon ----
let v = await vm();
check(`legacy ${tool} is active before the prototype attaches`, v.active === tool && v.overlayActive === false, { active: v.active, overlayActive: v.overlayActive });
result.measurements.legacy = { idle: { ...(await memory()), pass: v.pass } };
for (const fov of [40, 50, 75]) { await T(f => window.__TIDELAND.settingsForTest({ viewmodelFov: f }), fov); await frame(); await shot(`before-idle-day-fov${fov}`); }
await T(() => window.__TIDELAND.settingsForTest({ viewmodelFov: 50 }));
if (tool !== 'spear') { // legacy action pose (bow drawn, revolver reload tilt) for the comparison sheet
  await pause(false);
  if (tool === 'bow') { await use(); await page.waitForTimeout(1300); await shot('before-action', { live: true }); await mouseUp(); }
  else { await page.keyboard.press('KeyR'); await page.waitForTimeout(700); await shot('before-action', { live: true }); await page.waitForTimeout(1200); }
  await pause(true);
}
await pause(false);
result.measurements.legacy.idleFrames = await sampleFrames(4000);
result.measurements.legacy.actionFrames = await actionLoop();
await T(() => window.__TIDELAND.dev('night')); await settle(spawnPose); await shot('before-idle-night');
await T(() => window.__TIDELAND.dev('day')); await settle(spawnPose);
if (tool === 'salvageRevolver') { await pause(false); await page.keyboard.press('KeyR'); await page.waitForTimeout(1900); await pause(true); }

// ---- AFTER: prototype arms + authored weapon ----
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
  for (const [clip, time, name] of POSES) { if (fov !== 50 && !KEY_POSES.includes(name)) continue; await freeze(clip, time); await frame(); await shot(`after-${name}-day-fov${fov}`); }
}
await T(() => window.__TIDELAND.settingsForTest({ viewmodelFov: 50 }));
v = await vm();
check('viewmodel renders in its depth-cleared pass', v.nearestDepth > 0, { nearestDepth: v.nearestDepth });
await freeze(null);

// ---- Unequip / equip through slot switching and return ----
const slot = await T(() => window.__TIDELAND.snapshot().activeSlot);
const supported = (await T(() => window.__TIDELAND.viewmodelDiagnosticsForTest().overlay?.tools ?? [])) ?? [];
const otherSlot = await T(([active, list]) => { const inv = window.__TIDELAND.snapshot().inventory; for (let i = 1; i < 6; i++) { const s = (active + i) % 6; if (!list.includes(inv[s]?.itemId)) return s; } return (active + 1) % 6; }, [slot, supported]);
await pause(false);
await page.keyboard.press(`Digit${otherSlot + 1}`); await page.waitForTimeout(700); const off = await vm();
const clipsSeen = T(async () => { const seen = []; const end = performance.now() + 1200; while (performance.now() < end) { const c = window.__TIDELAND.viewmodelDiagnosticsForTest().overlay?.clip ?? null; if (seen.at(-1) !== c) seen.push(c); await new Promise(r => setTimeout(r, 16)); } return seen; });
await page.keyboard.press(`Digit${slot + 1}`); const sequence = await clipsSeen; const on = await vm();
check(`slot switch lowers the ${tool} and re-equips it through equip into idle`, off.overlayActive === false && sequence.includes('equip') && sequence.indexOf('equip') < sequence.lastIndexOf('idle') && on.state === 'idle', { off: off.overlayActive, sequence, on: on.state });
await settle(spawnPose); await pause(false);

// ---- Weapon actions through the gameplay paths ----
if (tool === 'bow') {
  const arrows0 = await count('arrow'), ev0 = (await vm()).events;
  await use();
  const drawSamples = await T(async () => { const s = []; const end = performance.now() + 1350; while (performance.now() < end) { const w = window.__TIDELAND.viewmodelDiagnosticsForTest().overlay; s.push({ clip: w.clip, hold: +w.weapon.hold.toFixed(3), pull: +w.weapon.stringPull.toFixed(3), arrow: w.weapon.arrowVisible }); await new Promise(r => setTimeout(r, 50)); } return s; });
  const full = await vm(); await shot('after-live-full-draw', { live: true });
  const holds = drawSamples.map(s => s.hold);
  check('holding the primary action scrubs the draw clip to full draw with the string at the hand and an arrow nocked', full.clip === 'hold' && full.weapon.hold > .99 && full.weapon.arrowVisible && full.weapon.stringPull > manifest.assets.huntingBow.string.drawLength * .8 && holds.every((h, i) => i === 0 || h >= holds[i - 1] - 1e-6), { first: drawSamples[0], last: drawSamples.at(-1), samples: drawSamples.length, pull: full.weapon.stringPull });
  result.measurements.drawSamples = drawSamples;
  await mouseUp();
  const loose = await T(() => new Promise(r => setTimeout(() => { const w = window.__TIDELAND.viewmodelDiagnosticsForTest().overlay; r({ clip: w.clip, pull: w.weapon.stringPull, arrow: w.weapon.arrowVisible }); }, 60)));
  await page.waitForTimeout(150); await shot('after-live-release', { live: true });
  await page.waitForTimeout(900);
  const after = await vm(), arrows1 = await count('arrow');
  check('the release fires one arrow, plays the loose (string snaps back, arrow gone) and returns to idle', arrows1 === arrows0 - 1 && loose.arrow === false && after.events.contact === ev0.contact + 1 && after.state === 'idle' && after.weapon.stringPull < .005, { arrows: [arrows0, arrows1], loose, events: after.events, state: after.state });
  // A short tap still fires (gameplay keeps its own minimum strength); the overlay releases from a partial draw.
  await use(); await page.waitForTimeout(250); const partial = await vm(); await mouseUp(); await page.waitForTimeout(1000); const back = await vm();
  check('a partial draw releases from the scrubbed pose and recovers to idle', partial.clip === 'hold' && partial.weapon.hold > .1 && partial.weapon.hold < .4 && back.state === 'idle', { partialHold: partial.weapon.hold, state: back.state });
} else if (tool === 'spear') {
  const ev0 = (await vm()).events;
  await use(); const mid = await T(() => new Promise(r => setTimeout(() => { const d = window.__TIDELAND.viewmodelDiagnosticsForTest().overlay; r({ clip: d.clip, time: d.time }); }, 120)));
  await page.waitForTimeout(800); const after = await vm();
  check('primary action thrusts (contact frame, no impact without a target) and returns to idle', mid.clip === 'swing' && after.events.contact === ev0.contact + 1 && after.events.impact === ev0.impact && after.state === 'idle', { mid, before: ev0, after: after.events, state: after.state });
  // Wildlife strike through the gameplay attack path (strikeWildlife = attackWildlife with the cooldown
  // cleared): place the nearest animal in reach, in front of the player.
  const target = await T(() => { const a = window.__TIDELAND; const alive = a.wildlife().filter(w => w.state !== 'dead'); return alive[0]?.id ?? null; });
  if (target) {
    await T(id => { const a = window.__TIDELAND, s = a.world().spawn; a.teleport(s); const p = { x: s.x + 1.3, y: a.height(s.x + 1.3, s.z - 1.3), z: s.z - 1.3 }; a.configureWildlifeForTest(id, { position: p }); a.lookAt({ x: p.x, y: p.y + .5, z: p.z }); }, target);
    await page.waitForTimeout(400);
    const ev1 = (await vm()).events, hp1 = await T(id => window.__TIDELAND.wildlife().find(w => w.id === id), target);
    await T(id => window.__TIDELAND.strikeWildlife(id), target); await page.waitForTimeout(200); await shot('after-live-strike', { live: true }); await page.waitForTimeout(900);
    const ev2 = (await vm()).events, hp2 = await T(id => window.__TIDELAND.wildlife().find(w => w.id === id), target);
    check('spear strike on wildlife plays contact and impact', ev2.contact === ev1.contact + 1 && ev2.impact === ev1.impact + 1, { target, before: ev1, after: ev2, actorBefore: hp1, actorAfter: hp2 });
  } else check('a wildlife actor exists for the strike', false, null);
} else {
  const ev0 = (await vm()).events, fired0 = (await vm()).weapon.fired, ammo0 = await count('pistolAmmo');
  const angle0 = (await vm()).weapon.cylinderAngle;
  await use();
  const flash = await T(() => new Promise(r => requestAnimationFrame(() => { const w = window.__TIDELAND.viewmodelDiagnosticsForTest().overlay; r({ clip: w.clip, flash: w.weapon.flashVisible, fired: w.weapon.fired }); })));
  await shot('after-live-shot', { live: true });
  await page.waitForTimeout(600); const after = await vm();
  check('a shot flashes the muzzle, plays fire + recoil (contact and impact) and returns to idle', flash.flash && flash.fired === fired0 + 1 && after.events.contact === ev0.contact + 1 && after.events.impact === ev0.impact + 1 && after.state === 'idle' && !after.weapon.flashVisible, { flash, events: after.events, state: after.state });
  check('the cylinder advances one chamber per shot', Math.abs(after.weapon.cylinderAngle - angle0 - Math.PI / 3) < .02, { before: angle0, after: after.weapon.cylinderAngle });
  result.measurements.ammo = { reserveBefore: ammo0, reserveAfterShot: await count('pistolAmmo') };
  await page.keyboard.press('KeyR');
  const reload = await T(async () => { const s = []; const end = performance.now() + 1800; while (performance.now() < end) { const w = window.__TIDELAND.viewmodelDiagnosticsForTest().overlay; s.push({ t: Math.round(performance.now()), clip: w.clip, hold: +w.weapon.hold.toFixed(3), angle: +w.weapon.cylinderAngle.toFixed(3) }); await new Promise(r => setTimeout(r, 50)); } return s; });
  result.measurements.reloadSamples = reload;
  const holding = reload.filter(s => s.clip === 'hold'), last = reload.at(-1);
  check('R plays the scrubbed reload (left hand at the cylinder, cylinder spins) and ends in idle on whole turns', holding.length > 10 && Math.max(...holding.map(s => s.hold)) > .9 && Math.max(...holding.map(s => s.angle)) - after.weapon.cylinderAngle > Math.PI * 3.9 && last.clip === 'idle' && Math.abs(last.angle - after.weapon.cylinderAngle) < .02, { holdSamples: holding.length, maxHold: Math.max(...holding.map(s => s.hold)), last });
  result.measurements.ammo.reserveAfterReload = await count('pistolAmmo');
  await page.keyboard.press('KeyR'); await page.waitForTimeout(700); await shot('after-live-reload', { live: true }); await page.waitForTimeout(1200);
}

// ---- Running cost: idle and repeated actions (world running) ----
await settle(spawnPose); await pause(false); await page.waitForTimeout(500);
result.measurements.prototype.idleFrames = await sampleFrames(4000);
result.measurements.prototype.actionFrames = await actionLoop();
check('both action loops ran actions', result.measurements.legacy.actionFrames.actions > 0 && result.measurements.prototype.actionFrames.actions > 0, { legacy: result.measurements.legacy.actionFrames.actions, prototype: result.measurements.prototype.actionFrames.actions });
result.measurements.prototype.update = { updateMsAverage: (await vm()).updateMsAverage };
if (tool === 'salvageRevolver') { await page.keyboard.press('KeyR'); await page.waitForTimeout(1900); }

// ---- Movement with the weapon attached (and the bow drawn while walking) ----
await T(spawnPose); await page.waitForTimeout(500);
await hold(['KeyW'], 600);
if (tool === 'bow') { await use(); await page.waitForTimeout(900); }
await shot('after-walk', { live: true }); const walkVm = await vm();
if (tool === 'bow') await mouseUp();
await release(['KeyW']); await page.waitForTimeout(800);
await T(spawnPose); await page.waitForTimeout(400);
await hold(['ShiftLeft', 'KeyW'], 1000); await shot('after-sprint', { live: true }); const sprintVm = await vm(); await release(['ShiftLeft', 'KeyW']); await page.waitForTimeout(900);
check('walk (bow: while drawn) and sprint keep the weapon overlay active', walkVm.overlayActive && sprintVm.overlayActive && (tool !== 'bow' || walkVm.clip === 'hold'), { walkClip: walkVm.clip, sprint: sprintVm.overlayActive });

// ---- Night ----
await T(() => window.__TIDELAND.dev('night')); await settle(spawnPose);
await freeze('idle', .5); await frame(); await shot('after-idle-night');
const [nc, nt] = POSES.find(p => p[2] === KEY_POSES[0]); await freeze(nc, nt); await frame(); await shot(`after-${KEY_POSES[0]}-night`);
await freeze(null);

// ---- Detach / attach leak check ----
await T(() => window.__TIDELAND.dev('day')); await settle(spawnPose);
// One warm-up cycle first: attaching runs HeldItem.warmup(), which also compiles the legacy weapon's
// hidden materials (the revolver's legacy muzzle flash: +2 programs, the same as one legacy shot).
// Those stay with the legacy hand, so only the cycles after the warm-up are compared.
await proto(true); await frame(); await proto(false); await frame();
result.measurements.warmupCycle = await memory();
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
