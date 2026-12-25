// Coastal showcase capture: fixed, reproducible viewpoints in the ordinary generated world
// (seed 731942, Testing Mode) by day, by night and in rain, with the HUD hidden.
// Requires a QA build (VITE_TIDELAND_QA=1) or the dev server.
// Usage: node tools/coast-showcase/coast-capture.mjs --url=http://127.0.0.1:PORT/ --out=test-results/coast-before [--candidate=1]
// --candidate=1 switches the opt-in coastal showcase on before capturing (QA/DEV only).
// The first run writes <out>/viewpoints.json; pass --views=<file> to reuse exactly the same cameras.
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=')]; }));
const url = args.url ?? 'http://127.0.0.1:4187/';
const out = path.resolve(args.out ?? 'test-results/coast-before');
const candidate = args.candidate === '1';
const only = args.only ? args.only.split(',') : null;
const width = +(args.width ?? 1600), height = +(args.height ?? 900);
await fs.mkdir(out, { recursive: true });

const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tideland-coast-'));
const context = await chromium.launchPersistentContext(userDataDir, {
  headless: false,
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--enable-webgl', '--use-gl=angle', `--use-angle=${args.angle ?? 'metal'}`, '--disable-frame-rate-limit', '--disable-gpu-vsync'],
  viewport: { width, height }, deviceScaleFactor: 1,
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
const T = (fn, arg) => page.evaluate(fn, arg);
const frame = () => T(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const pause = p => T(v => window.__TIDELAND.setCapturePaused(v), p);

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
await page.waitForFunction(() => !!window.__TIDELAND, null, { timeout: 180000 });
await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 180000 });
const device = await T(() => window.__TIDELAND.graphicsDeviceInfo?.() ?? null);
await page.locator('#world-seed').fill('731942');
await page.locator('[data-action="new"]').click();
await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 360000 });
await page.waitForTimeout(4000);
await T(() => { const a = window.__TIDELAND; a.dev('testing'); a.dev('god'); a.dev('day'); });
if (args.probe) console.log('probe', JSON.stringify(await T(src => (0, eval)(src), args.probe)));
if (candidate) {
  const state = await T(() => window.__TIDELAND.coastShowcaseForTest(true));
  console.log('candidate', JSON.stringify(state));
}

// Viewpoints: derived once from the generated terrain, then stored and reused.
let views;
if (args.views) views = JSON.parse(await fs.readFile(args.views, 'utf8'));
else {
  views = await T(() => {
    const a = window.__TIDELAND, w = a.world(), s = w.spawn, eye = 1.65;
    const ground = (x, z) => a.height(x, z);
    const dir = t => ({ x: Math.cos(t), z: Math.sin(t) });
    const at = (x, z, lift = eye) => ({ x, y: Math.max(ground(x, z), 0) + lift, z });
    const target = (p, t, d, dy = 0) => ({ x: p.x + Math.cos(t) * d, y: p.y + dy, z: p.z + Math.sin(t) * d });
    const list = [];
    // The coastal scene is anchored on the coastal point of interest (kind 6): the sea is the lowest
    // ring sample 40 m around it.
    const anchor = (w.pois.find(p => p.kind === 6) ?? w.pois.find(p => p.kind === 5)).position;
    let seaAngle = 0, low = Infinity;
    for (let i = 0; i < 32; i++) { const t = i / 32 * Math.PI * 2, h = ground(anchor.x + Math.cos(t) * 40, anchor.z + Math.sin(t) * 40); if (h < low) { low = h; seaAngle = t; } }
    const sea = dir(seaAngle), land = seaAngle + Math.PI;
    // 1) from the dunes towards the sea, 2) along the shore both ways, 3) from the waterline back
    // inland, 4) the ground at the sand/grass transition, then the points of interest.
    const dune = at(anchor.x - sea.x * 26 + sea.z * 10, anchor.z - sea.z * 26 - sea.x * 10, 1.9);
    list.push({ id: 'coast-sea', from: dune, to: target(dune, seaAngle, 40, -2.5) });
    const beach = at(anchor.x - sea.x * 4 + sea.z * 18, anchor.z - sea.z * 4 - sea.x * 18);
    list.push({ id: 'coast-along-a', from: beach, to: target(beach, seaAngle + Math.PI / 2 + .35, 40, -1.0) });
    list.push({ id: 'coast-along-b', from: beach, to: target(beach, seaAngle - Math.PI / 2 - .35, 40, -1.0) });
    const water = at(anchor.x + sea.x * 6 - sea.z * 14, anchor.z + sea.z * 6 + sea.x * 14);
    list.push({ id: 'coast-inland', from: water, to: target(water, land, 40, 2.5) });
    const edge = at(anchor.x - sea.x * 34, anchor.z - sea.z * 34);
    list.push({ id: 'ground-closeup', from: edge, to: target({ ...edge, y: edge.y - eye }, land + .5, 3.0, 0) });
    list.push({ id: 'meadow', from: at(s.x, s.z), to: target(at(s.x, s.z), land, 40, 1.0) });
    // 5) coastal points of interest (shipwreck kind 5, coastal kind 6): 14 m out, inland side.
    for (const poi of w.pois.filter(p => p.kind === 5 || p.kind === 6)) {
      const p = poi.position; let best = 0, bh = -Infinity;
      for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2, h = ground(p.x + Math.cos(t) * 14, p.z + Math.sin(t) * 14); if (h > bh) { bh = h; best = t; } }
      const from = at(p.x + Math.cos(best) * 14, p.z + Math.sin(best) * 14, 2.2);
      list.push({ id: `poi-${poi.kind}`, from, to: { x: p.x, y: p.y + 1.2, z: p.z } });
    }
    return { seed: 731942, spawn: s, anchor, seaAngle, views: list };
  });
  await fs.writeFile(path.join(out, 'viewpoints.json'), JSON.stringify(views, null, 2) + '\n');
}

const hideUi = () => page.addStyleTag({ content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }' });
// Weather is set on the simulation state, as scripts/qa/rendering/environment-qa.mjs does
// (there is no dev() weather action).
const setWeather = kind => T(k => { const w = window.__TIDELAND.sim().state.progression.weather; Object.assign(w, { kind: k, remaining: 3600, blend: k === 'clear' ? 0 : 1, rain: k === 'rain' || k === 'storm' ? 1 : 0, mist: k === 'fog' ? 1 : 0, storm: k === 'storm' ? 1 : 0 }); }, kind);
const allConditions = [['day', 'day', 'clear'], ['rain', 'day', 'rain'], ['night', 'night', 'clear']];
const shots = [];
await hideUi();
const conditions = allConditions.filter(([c]) => !args.conditions || args.conditions.split(',').includes(c));
for (const [cond, time, weather] of conditions) {
  await pause(false);
  await T(t => window.__TIDELAND.dev(t), time); await setWeather(weather);
  await page.waitForTimeout(cond === 'rain' ? 5000 : 2500); // rain needs time to wet surfaces
  for (const v of views.views.filter(v => !only || only.includes(v.id))) {
    await pause(false);
    await setWeather(weather);
    await T(view => { const a = window.__TIDELAND; a.teleport({ x: view.from.x, y: view.from.y - 1.65, z: view.from.z }); a.lookAt(view.to); }, v);
    await page.waitForTimeout(1800); // streaming, LOD and shadow settle
    await pause(true); await frame();
    const file = `${v.id}-${cond}.png`;
    await page.screenshot({ path: path.join(out, file) }); shots.push(file);
  }
}
const perf = await T(() => { const d = window.__TIDELAND.gpuDiagnosticsForTest(); return { memory: d.memory, render: d.render }; });
await fs.writeFile(path.join(out, 'capture.json'), JSON.stringify({ url, candidate, device, width, height, shots, perf, errors, at: new Date().toISOString() }, null, 2) + '\n');
console.log(`[coast-capture] ${shots.length} shots, ${errors.length} console errors`);
await context.close();
await fs.rm(userDataDir, { recursive: true, force: true });
