// CP03-b x CP02 integration QA (QA build only). Headed Chrome, ANGLE Metal by default.
// Checks that the QA-only viewmodel prototype stays attached and consistent while the CP02 movement
// layer runs (crouch with Rapier posture, sprint, buffered jump, Alt free-look, slot switching,
// Escape pause), and captures the CP03-b showcase set (day/night x idle/windup/contact).
// Usage: node scripts/qa-server.mjs --mode=vite --port=4187 -- node tools/viewmodel-prototype/cp03-integration-qa.mjs --url=http://127.0.0.1:4187/ --out=test-results/cp03-integration/qa
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=')]; }));
const url = args.url ?? 'http://127.0.0.1:4187/';
const out = path.resolve(args.out ?? 'test-results/cp03-integration/qa');
const shots = path.join(out, 'shots');
await fs.mkdir(shots, { recursive: true });

const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tideland-cp03i-'));
const context = await chromium.launchPersistentContext(userDataDir, {
  headless: false,
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--enable-webgl', '--use-gl=angle', `--use-angle=${args.angle ?? 'metal'}`],
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
});
await context.addInitScript(() => {
  if (sessionStorage.getItem('qa-init')) return;
  sessionStorage.setItem('qa-init', '1');
  for (const k of Object.keys(localStorage)) localStorage.removeItem(k);
  localStorage.setItem('tideland:settings:v1', JSON.stringify({ quality: 'high', language: 'en', menuMotion: false, menuBackdrop: 'forest' }));
});
const page = context.pages()[0] || await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

const result = { url, startedAt: new Date().toISOString(), device: null, checks: [], screenshots: [], notes: [] };
let failed = 0;
const check = (label, ok, detail) => { result.checks.push({ label, ok: !!ok, detail }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`); };
const T = (fn, arg) => page.evaluate(fn, arg);
const frame = () => T(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const screen = () => T(() => window.__TIDELAND.getScreen());
const cam = () => T(() => window.__TIDELAND.cameraDebug());
const vm = () => T(() => { const d = window.__TIDELAND.viewmodelDiagnosticsForTest(); return { overlayActive: d.overlayActive, clip: d.overlay?.clip, state: d.overlay?.animator?.state, events: d.overlay?.events, pass: d.pass }; });
const freeze = (clip, time = 0) => T(([c, t]) => window.__TIDELAND.viewmodelPrototypePoseForTest(c, t), [clip, time]);
const pause = p => T(v => window.__TIDELAND.setCapturePaused(v), p);
const shot = async name => {
  const s = await screen(); if (s !== 'playing') throw new Error(`Refusing screenshot ${name}: screen is ${s}`);
  await frame(); await page.waitForTimeout(250);
  const file = path.join(shots, `${name}.png`); await page.screenshot({ path: file }); result.screenshots.push(file);
};
const hold = async (keys, ms) => { for (const k of keys) await page.keyboard.down(k); await page.waitForTimeout(ms); };
const release = async keys => { for (const k of [...keys].reverse()) await page.keyboard.up(k); };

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
await T(() => { const a = window.__TIDELAND; a.dev('testing'); a.dev('day'); a.dev('weather:clear'); a.dev('god'); a.dev('equip:hatchet'); });
const spawnPose = () => { const a = window.__TIDELAND, p = a.world().spawn; a.teleport(p); a.lookAt({ x: p.x + 80, y: p.y + 4, z: p.z - 80 }); };
await T(spawnPose); await page.waitForTimeout(1200);

const enabled = await T(() => window.__TIDELAND.viewmodelPrototypeForTest(true));
await page.waitForTimeout(600);
let v = await vm();
check('prototype attaches on the integrated build', enabled && v.overlayActive, { enabled: !!enabled, overlayActive: v.overlayActive });

// ---- CP02 crouch (Rapier posture) with the overlay attached ----
const standEye = (await cam()).world[1];
await hold(['ControlLeft'], 1200);
const crouched = await cam(); v = await vm();
check('crouch lowers the eye with the overlay attached', crouched.crouching && crouched.world[1] < standEye - .2, { standEye: +standEye.toFixed(3), crouchEye: +crouched.world[1].toFixed(3), crouching: crouched.crouching });
check('overlay stays active while crouched', v.overlayActive && v.state === 'idle', v);
await shot('qa-01-crouch-idle');
await release(['ControlLeft']); await page.waitForTimeout(1200);
const stood = await cam();
check('standing up restores the eye height', Math.abs(stood.world[1] - standEye) < .05, { eye: +stood.world[1].toFixed(3) });

// ---- CP02 sprint and buffered jump ----
await T(spawnPose); await page.waitForTimeout(400);
await hold(['KeyW'], 900); const walk = await cam(); await release(['KeyW']); await page.waitForTimeout(800);
await T(spawnPose); await page.waitForTimeout(400);
await hold(['ShiftLeft', 'KeyW'], 1100); const sprint = await cam(); v = await vm();
await shot('qa-02-sprint');
await release(['ShiftLeft', 'KeyW']); await page.waitForTimeout(800);
const speed = c => Math.hypot(c.velocity[0], c.velocity[2]);
check('sprint is faster than walk with the overlay attached', speed(sprint) > speed(walk) * 1.15, { walk: +speed(walk).toFixed(2), sprint: +speed(sprint).toFixed(2) });
check('overlay stays active while sprinting', v.overlayActive, v);
await T(spawnPose); await page.waitForTimeout(1000);
const groundEye = (await cam()).world[1];
await page.keyboard.press('Space'); await page.waitForTimeout(220);
const airEye = (await cam()).world[1]; await page.waitForTimeout(1200);
check('jump raises the eye with the overlay attached', airEye > groundEye + .1, { ground: +groundEye.toFixed(3), air: +airEye.toFixed(3) });

// ---- CP02 Alt free-look flag (mouse look itself needs pointer lock, not available here) ----
await hold(['AltLeft'], 300); const fl = await cam(); v = await vm(); await release(['AltLeft']); await page.waitForTimeout(500);
const flAfter = await cam();
check('Alt free-look state toggles and returns with the overlay attached', fl.freeLook === true && flAfter.freeLook === false && v.overlayActive, { during: fl.freeLook, after: flAfter.freeLook });
result.notes.push('Free-look camera rotation needs pointer-lock mouse deltas; automation only verifies the state and that the overlay stays attached (the overlay is drawn with the camera, so it follows cameraYaw by construction).');

// ---- Gameplay gather through the overlay on the integrated build ----
await T(spawnPose); await page.waitForTimeout(400);
const treeId = await T(() => { const a = window.__TIDELAND, s = a.world().spawn; return a.nodes().filter(n => n.kind === 'tree').map(n => ({ n, d: Math.hypot(n.position.x - s.x, n.position.z - s.z) })).filter(e => e.d > 10).sort((x, y) => x.d - y.d)[0]?.n.id ?? null; });
await T(id => { const a = window.__TIDELAND, tree = a.nodes().find(n => n.id === id); const x = tree.position.x + 1.6, z = tree.position.z + .2; a.teleport({ x, y: a.height(x, z) + .2, z }); a.lookAt({ x: tree.position.x, y: a.height(x, z) + 1.4, z: tree.position.z }); }, treeId);
await page.waitForTimeout(1200);
const ev0 = (await vm()).events;
await T(id => window.__TIDELAND.gather(id), treeId); await page.waitForTimeout(900);
const ev1 = (await vm()).events;
check('gather drives contact and impact events', ev1.contact === ev0.contact + 1 && ev1.impact === ev0.impact + 1, { before: ev0, after: ev1 });

// ---- Slot switch (unequip / equip) ----
// Switch to a slot whose item has no authored tool: since the torch (starter slot 2) is prototyped
// too, a fixed Digit2 would keep the overlay active. The assertion is unchanged.
const [activeSlot, plainSlot] = await T(() => { const a = window.__TIDELAND, inv = a.snapshot().inventory, active = a.snapshot().activeSlot, tools = a.viewmodelDiagnosticsForTest().overlay?.tools ?? []; for (let i = 1; i < 6; i++) { const s = (active + i) % 6; if (!tools.includes(inv[s]?.itemId)) return [active, s]; } return [active, (active + 1) % 6]; });
await page.keyboard.press(`Digit${plainSlot + 1}`); await page.waitForTimeout(700);
const off = await vm();
await page.keyboard.press(`Digit${activeSlot + 1}`); await page.waitForTimeout(900);
const on = await vm();
check('slot switch hides and restores the overlay', off.overlayActive === false && on.overlayActive === true && on.state === 'idle', { off: off.overlayActive, on: on.overlayActive, state: on.state });

// ---- Escape pause / resume (CP02 Escape routing) ----
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
const paused = await screen();
await page.getByRole('button', { name: /RETURN TO WORLD/ }).filter({ visible: true }).click(); await page.waitForTimeout(800);
const back = await screen(); v = await vm();
check('Escape pauses and the overlay survives resume', paused === 'pause' && back === 'playing' && v.overlayActive, { paused, back, overlayActive: v.overlayActive });

// ---- Showcase set: day / night x idle / windup / contact, viewmodelFov 50 ----
await T(spawnPose); await page.waitForTimeout(1200); await pause(true);
const poses = [['idle', .5, 'idle'], ['swing', .1167, 'windup'], ['swing', .2667, 'contact']];
for (const [light, cmd] of [['day', 'day'], ['night', 'night']]) {
  await pause(false); await T(c => window.__TIDELAND.dev(c), cmd); await T(spawnPose); await page.waitForTimeout(1500); await pause(true);
  for (const [clip, time, name] of poses) { await freeze(clip, time); await frame(); await shot(`show-${light}-${name}`); }
}
await freeze(null); await pause(false);

result.console = errors;
check('no application console errors', errors.length === 0, errors.slice(0, 5));
result.finishedAt = new Date().toISOString();
result.failed = failed;
await fs.writeFile(path.join(out, "integration-qa.json"), JSON.stringify({ ...result, screenshots: result.screenshots.map(f => path.relative(process.cwd(), f)) }, null, 2));
console.log(`[cp03-integration] ${result.checks.length - failed}/${result.checks.length} checks passed`);
await context.close();
process.exit(failed ? 1 : 0);
