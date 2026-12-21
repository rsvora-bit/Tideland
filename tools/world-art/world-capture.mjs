// World art v4 capture: every site of the 'world' set, same camera and condition per view, BEFORE = showcase off, AFTER = on.
// Same session, seed 731942, same camera and condition per view: BEFORE = showcase off, AFTER = on. QA build or dev server.
// Usage: node scripts/qa-server.mjs --mode=vite --port=4191 -- node tools/world-art/world-capture.mjs --url=http://127.0.0.1:4191/ --out=test-results/world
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



// Select the world set before the bridge constructs the showcase (QA only).
await T(() => { globalThis.__tidelandEnvArtSet = 'world'; });
const sites = await T(() => window.__TIDELAND.envArtShowcaseForTest('sites'));
await fs.writeFile(path.join(out, 'sites.json'), JSON.stringify(sites, null, 2) + '\n');
console.log('sites', sites.map(s => `${s.id}@${Math.round(s.center.x)},${Math.round(s.center.z)}`).join(' '));
await page.addStyleTag({ content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }' });
const setWeather = kind => T(k => { const w = window.__TIDELAND.sim().state.progression.weather; Object.assign(w, { kind: k, remaining: 3600, blend: k === 'clear' ? 0 : 1, rain: k === 'rain' || k === 'storm' ? 1 : 0, mist: k === 'fog' ? 1 : 0, storm: k === 'storm' ? 1 : 0 }); }, kind);
const setHour = hour => T(v => { window.__TIDELAND.sim().state.timeOfDay = v; }, hour);
const shots = [], stats = {};
for (const phase of args.after === '1' ? ['after'] : ['before', 'after']) {
  await pause(false);
  if (phase === 'after') { stats.enable = await T(() => window.__TIDELAND.envArtShowcaseForTest('enable')); console.log('enabled', JSON.stringify({ drawCalls: stats.enable.drawCalls, tris: stats.enable.geometryTriangles })); }
  for (const site of sites.filter(x => !only || only.includes(x.id))) {
    const { hour, weather } = site.condition;
    await pause(false); await setHour(hour); await setWeather(weather);
    await page.waitForTimeout(weather === 'clear' ? 2500 : 6000);
    for (const v of site.views) {
      await pause(false); await setHour(hour); await setWeather(weather);
      await T(view => { const a = window.__TIDELAND; a.teleport({ x: view.from.x, y: view.from.y - 1.65, z: view.from.z }); a.lookAt(view.to); }, v);
      await page.waitForTimeout(2400);
      await pause(true); await frame(); await frame();
      const file = `${v.id}-${phase}.png`; await page.screenshot({ path: path.join(out, file) }); shots.push(file);
      if (phase === 'after') stats[v.id] = await T(async () => { const a = window.__TIDELAND, s = await a.envArtShowcaseForTest('stats'); return { gpu: a.gpuDiagnosticsForTest().render, art: { drawCalls: s.drawCalls, lodCounts: s.lodCounts, geometryTriangles: s.geometryTriangles, batches: s.batches, animals: s.animals, suppression: { ...s.suppression, zoneList: undefined } } }; });
      else stats[`${v.id}-before`] = await T(() => window.__TIDELAND.gpuDiagnosticsForTest().render);
    }
  }
}
// Animals in motion: unpaused frames ~130 ms apart
for (const [site, view] of [['meadow', 'meadow-trot'], ['camp', 'camp-people']]) {
  const v = sites.find(x => x.id === site)?.views.find(x => x.id === view); if (!v || only && !only.includes(site)) continue;
  await pause(false); await T(view => { const a = window.__TIDELAND; a.teleport({ x: view.from.x, y: view.from.y - 1.65, z: view.from.z }); a.lookAt(view.to); }, v); await page.waitForTimeout(2500);
  stats[`${view}-motion`] = []; for (let i = 0; i < 6; i++) { await page.screenshot({ path: path.join(out, `${view}-motion-${i}.png`) }); stats[`${view}-motion`].push(await T(async () => (await window.__TIDELAND.envArtShowcaseForTest('stats')).animals)); await page.waitForTimeout(130); }
}
// v4 gloves on the CP03 rig (globalThis.__tidelandHands = 'v4' before the first load)
if (args.hands === '1') {
  await T(() => { globalThis.__tidelandHands = 'v4'; }); const v = sites.find(x => x.id === 'meadow').views[0]; await pause(false); await setHour(11);
  await T(view => { const a = window.__TIDELAND; a.teleport({ x: view.from.x, y: view.from.y - 1.65, z: view.from.z }); a.lookAt({ x: view.to.x, y: view.from.y - .5, z: view.to.z }); }, v);
  stats.hands = await T(async () => { const r = await window.__TIDELAND.viewmodelPrototypeForTest(true); return { enabled: r.enabled, loadMs: r.loadMs, diagnostics: r.diagnostics }; }); await page.waitForTimeout(2500);
  const hold = async t => { await pause(false); await T(i => { const a = window.__TIDELAND; if (i === 'salvageRevolver') a.dev('weapon:salvageRevolver'); a.dev(`equip:${i}`); }, t); await page.waitForTimeout(900); await pause(true); };
  const pose = async (t, clip, time) => { try { await T(([c, s]) => window.__TIDELAND.viewmodelPrototypePoseForTest(c, s), [clip, time]); await frame(); await frame(); await page.screenshot({ path: path.join(out, `hands-${t}-${clip}-${time}.png`) }); } catch (e) { console.log('hands', t, clip, String(e).slice(0, 160)); } };
  for (const t of ['pickaxe', 'hammer', 'rock', 'torch', 'spear', 'bow', 'salvageRevolver', 'hatchet']) { await hold(t); await pose(t, 'idle', 0); if (t === 'hatchet') { for (const k of [.05, .12, .2, .3]) await pose(t, 'swing', k); await pose(t, 'recovery', .1); } }
  await T(() => window.__TIDELAND.viewmodelPrototypePoseForTest(null)); await pause(false); await T(() => window.__TIDELAND.viewmodelPrototypeForTest(false));
}
stats.final = await T(() => window.__TIDELAND.envArtShowcaseForTest('stats'));
stats.disable = await T(() => window.__TIDELAND.envArtShowcaseForTest('disable'));
await fs.writeFile(path.join(out, 'capture.json'), JSON.stringify({ url, device, width, height, shots, stats, errors, at: new Date().toISOString() }, null, 2) + '\n');
console.log(`[world-capture] ${shots.length} shots, ${errors.length} console errors`);
await context.close();
await fs.rm(userDataDir, { recursive: true, force: true });
