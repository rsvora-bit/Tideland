// CP03 joint QA for every prototyped tool and weapon on the arms (headed Chrome, ANGLE Metal by default).
// Requires a QA build (VITE_TIDELAND_QA=1) or the dev server.
// Usage: node tools/viewmodel-prototype/cp03-lineup-qa.mjs --url=http://127.0.0.1:PORT/ --out=test-results/cp03-lineup
// Writes lineup-qa.json and the joint before (legacy) / after (prototype) screenshots, and checks the
// CP03 acceptance item "no extra shader programs on tool switch" across all tools.
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=')]; }));
const url = args.url ?? 'http://127.0.0.1:4187/';
const out = path.resolve(args.out ?? 'test-results/cp03-lineup');
const angle = args.angle ?? 'metal';
const shots = path.join(out, 'shots');
await fs.mkdir(shots, { recursive: true });
// Tool -> frozen contact time (swing end, 60 fps).
const TOOLS = { hatchet: 16 / 60, pickaxe: 18 / 60, rock: 15 / 60, torch: 12 / 60, hammer: 11 / 60, bow: 2, spear: 13 / 60, salvageRevolver: 2 / 60 };
// Action pose per tool: the swing contact frame, except the bow (full draw = end of the scrubbed hold
// clip, 60 frames) and the revolver (recoil kick, impact frame 2).
const ACTION = { bow: 'hold', salvageRevolver: 'impact' };

const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tideland-cp03-lineup-'));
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

const result = { url, angle, startedAt: new Date().toISOString(), device: null, checks: [], screenshots: [], measurements: { tools: {} }, notes: [] };
let failed = 0;
const check = (label, ok, detail) => { result.checks.push({ label, ok: !!ok, detail }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`); };
const T = (fn, arg) => page.evaluate(fn, arg);
const frame = () => T(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const memory = () => T(() => { const d = window.__TIDELAND.gpuDiagnosticsForTest(); return { programs: d.memory.programs, geometries: d.memory.geometries, textures: d.memory.textures, frameDrawCalls: d.render.drawCalls, frameTriangles: d.render.triangles }; });
const vm = () => T(() => { const d = window.__TIDELAND.viewmodelDiagnosticsForTest(); return { active: d.active, overlayActive: d.overlayActive, pass: d.pass, nearestDepth: d.nearestDepth, clip: d.overlay?.clip ?? null, triangles: d.overlay?.triangles ?? null, materials: d.overlay?.materials ?? null }; });
const freeze = (clip, time = 0) => T(([c, t]) => window.__TIDELAND.viewmodelPrototypePoseForTest(c, t), [clip, time]);
const proto = on => T(v => window.__TIDELAND.viewmodelPrototypeForTest(v), on);
const pause = p => T(v => window.__TIDELAND.setCapturePaused(v), p);
const shot = async name => { await frame(); await page.waitForTimeout(200); await page.screenshot({ path: path.join(shots, `${name}.png`) }); result.screenshots.push(name); };
const settle = async fn => { await pause(false); if (fn) await T(fn); await page.waitForTimeout(1200); await pause(true); await frame(); };
const equip = async item => { await pause(false); await T(i => window.__TIDELAND.dev(`equip:${i}`), item); await page.waitForTimeout(900); };

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
await page.waitForFunction(() => !!window.__TIDELAND, null, { timeout: 180000 });
await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 180000 });
result.device = await T(() => window.__TIDELAND.graphicsDeviceInfo?.() ?? null);
await page.locator('#world-seed').fill('731942');
await page.locator('[data-action="new"]').click();
await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 360000 });
await page.waitForTimeout(4000);
await T(() => { const a = window.__TIDELAND; a.dev('testing'); a.dev('day'); a.dev('weather:clear'); a.dev('god'); });
const spawnPose = () => { const a = window.__TIDELAND, p = a.world().spawn; a.teleport(p); a.lookAt({ x: p.x + 80, y: p.y + 4, z: p.z - 80 }); };
await settle(spawnPose);

// ---- BEFORE: legacy procedural tools ----
for (const tool of Object.keys(TOOLS)) {
  await equip(tool); await pause(true);
  const v = await vm();
  result.measurements.tools[tool] = { legacyPass: v.pass };
  await shot(`before-${tool}-idle-day`);
}

// ---- AFTER: prototype arms + authored tools ----
const enabled = await proto(true);
result.measurements.attach = { loadMs: +enabled.loadMs.toFixed(1), compileMs: +enabled.compileMs.toFixed(1) };
const afterAttach = await memory();
for (const tool of Object.keys(TOOLS)) {
  await equip(tool); await pause(true);
  let v = await vm();
  check(`${tool}: prototype overlay is active`, v.overlayActive && v.active === tool, { active: v.active, overlayActive: v.overlayActive });
  await freeze('idle', .5); await frame(); v = await vm();
  Object.assign(result.measurements.tools[tool], { prototypePass: v.pass, triangles: v.triangles });
  await shot(`after-${tool}-idle-day`);
  await freeze(ACTION[tool] ?? 'swing', TOOLS[tool]); await shot(`after-${tool}-contact-day`);
  await freeze(null);
}
const afterFirstCycle = await memory();

// Shader programs on tool switch: a second full cycle (after every tool was shown once) must not
// create programs; the first cycle is reported against the attach baseline.
const switchPrograms = [];
for (const tool of [...Object.keys(TOOLS), ...Object.keys(TOOLS)]) {
  await equip(tool); await pause(true); await frame();
  switchPrograms.push({ tool, programs: (await memory()).programs });
}
result.measurements.programs = { afterAttach: afterAttach.programs, afterFirstCycle: afterFirstCycle.programs, switches: switchPrograms };
check('no new shader programs when switching between all tools again', switchPrograms.every(s => s.programs === afterFirstCycle.programs), result.measurements.programs);
result.notes.push(`First tool cycle after attach added ${afterFirstCycle.programs - afterAttach.programs} program(s) (attach compiles the rig before tools are shown).`);
check('all tools share the runtime material slots (8 slots, flame shader separate)', (await vm()).materials === 8, { materials: (await vm()).materials });

// ---- Night lineup ----
await T(() => window.__TIDELAND.dev('night')); await settle(spawnPose);
for (const tool of Object.keys(TOOLS)) { await equip(tool); await pause(true); await freeze('idle', .5); await shot(`after-${tool}-idle-night`); await freeze(null); }
await proto(false); await frame();
for (const tool of ['torch', 'hammer']) { await equip(tool); await pause(true); await shot(`before-${tool}-idle-night`); }

result.console = errors;
check('no application console errors', errors.length === 0, errors.slice(0, 5));
result.failed = failed;
result.finishedAt = new Date().toISOString();
await fs.writeFile(path.join(out, 'lineup-qa.json'), JSON.stringify(result, null, 2));
console.log(`[cp03-lineup] ${result.checks.length - failed}/${result.checks.length} checks passed`);
await context.close();
await fs.rm(userDataDir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
