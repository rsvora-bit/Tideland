// Landscape art capture: identical cameras and conditions BEFORE (game as is) and AFTER (landscapeForTest enable), real rendering, seed 731942.
// VITE_TIDELAND_QA=1 npm run build && node tools/env-art/stage-qa-assets.mjs
// node scripts/qa-server.mjs --mode=vite --port=4195 -- node tools/world-art/landscape-capture.mjs --url=http://127.0.0.1:4195/ --out=test-results/land [--world=normal|island] [--after=1] [--only=coast,forest] [--v4=1]
// --v4=1 also enables the v4 world-art sites in the AFTER pass (forest, coast, mountain show the complete proposal).
import { chromium } from 'playwright-core';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=')]; })), url = args.url, out = path.resolve(args.out ?? 'test-results/land'), only = args.only?.split(','), W = +(args.width ?? 1600), H = +(args.height ?? 900), island = args.world === 'island';
await fs.mkdir(out, { recursive: true }); const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tideland-land-'));
const ctx = await chromium.launchPersistentContext(dir, { headless: false, executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--enable-webgl', '--use-gl=angle', '--use-angle=metal', '--disable-frame-rate-limit', '--disable-gpu-vsync', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'], viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await ctx.addInitScript(q => { if (sessionStorage.getItem('p')) return; sessionStorage.setItem('p', '1'); localStorage.clear(); localStorage.setItem('tideland:settings:v1', JSON.stringify({ quality: q, vsync: false, language: 'en', menuMotion: false, menuBackdrop: 'forest' })); }, args.quality ?? 'high');
const page = ctx.pages()[0] ?? await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)); });
const T = (f, a) => page.evaluate(f, a), frames = (n = 3) => T(k => new Promise(r => { const s = () => k-- ? requestAnimationFrame(s) : r(); s(); }), n);
await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => !!window.__TIDELAND, null, { timeout: 120000 }); await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 120000 });
if (island) await T(() => document.querySelector('[data-action="launchDevelopmentIsland"],[data-action="developmentIsland"]').click()); else { await page.locator('#world-seed').fill('731942'); await page.locator('[data-action="new"]').click(); await page.locator('[data-save-action="new"][data-save-slot="1"]').click(); }
await page.waitForFunction(() => window.__TIDELAND.getScreen() === 'playing', null, { timeout: 200000 }); await page.waitForTimeout(3000); await T(i => { const a = window.__TIDELAND; if (!i) a.dev('testing'); a.dev('god'); }, island);
await page.addStyleTag({ content: '*{visibility:hidden!important}canvas{visibility:visible!important}' });
const COND = { morning: [7.1, 'clear'], day: [11, 'clear'], sunset: [18.05, 'clear'], rain: [13.5, 'rain'], storm: [14.5, 'storm'], night: [23.4, 'clear'], dusk: [18.9, 'clear'] };
let views;
if (island) views = JSON.parse(await fs.readFile(new URL('./island-views.json', import.meta.url), 'utf8'));
else {
  await T(() => { globalThis.__tidelandEnvArtSet = 'world'; }); const sites = await T(() => window.__TIDELAND.envArtShowcaseForTest('sites')); await fs.writeFile(path.join(out, 'sites.json'), JSON.stringify(sites, null, 1));
  const v = id => { for (const s of sites) for (const x of s.views) if (x.id === id) return x; };
  views = [['forest', v('forest-wide'), ['day', 'sunset', 'rain', 'night']], ['forestfloor', v('forest-floor'), ['day']], ['coast', v('coast-wide'), ['day', 'sunset', 'rain', 'night', 'morning']], ['shore', v('coast-shore'), ['day', 'storm']], ['mountain', v('alpine-wide'), ['day', 'sunset', 'rain', 'night']], ['open', v('meadow-wide'), ['day', 'sunset', 'rain', 'night']], ['arid', v('arid-wide'), ['day']]].map(([id, x, c]) => ({ id, from: x.from, to: x.to, conditions: c }));
  views.push(...JSON.parse(await fs.readFile(new URL('./world-views.json', import.meta.url), 'utf8').catch(() => '[]')));
}
for (const w of views) if (w.from.y == null) w.from.y = await T(p => window.__TIDELAND.landscapeForTest('height', p), w.from) + (w.from.eye ?? 1.65);
const stats = {}, shots = [];
for (const phase of args.after === '1' ? ['after'] : args.before === '1' ? ['before'] : ['before', 'after']) {
  await T(() => window.__TIDELAND.setCapturePaused(false)); if (phase === 'after') { if (args.v4 === '1' && !island) await T(() => window.__TIDELAND.envArtShowcaseForTest('enable')); stats.enable = await T(o => window.__TIDELAND.landscapeForTest('enable', o), args.opts ? JSON.parse(args.opts) : {}); }
  for (const v of views.filter(x => !only || only.includes(x.id))) for (const c of v.conditions.filter(x => !args.cond || args.cond.split(',').includes(x))) {
    const [hour, kind] = COND[c]; await T(() => window.__TIDELAND.setCapturePaused(false)); await T(([p, q, hr, k]) => { const a = window.__TIDELAND, s = a.sim().state, w = s.progression.weather; s.timeOfDay = hr; Object.assign(w, { kind: k, remaining: 3600, blend: k === 'clear' ? 0 : 1, rain: k === 'rain' || k === 'storm' ? 1 : 0, mist: 0, storm: k === 'storm' ? 1 : 0 }); const at = () => { a.teleport({ x: p.x, y: p.y - 1.65, z: p.z }); a.lookAt(q); }; at(); window.__hold = at; }, [v.from, v.to, hour, kind]);
    await page.waitForTimeout(kind === 'clear' ? 1700 : 4500); await T(hr => { window.__TIDELAND.sim().state.timeOfDay = hr; window.__hold(); }, hour); await frames(); await T(() => window.__TIDELAND.setCapturePaused(true)); await frames(); const f = `${v.id}-${c}-${phase}.png`; await page.screenshot({ path: path.join(out, f) }); shots.push(f);
    stats[`${v.id}-${c}-${phase}`] = await T(async ph => { const a = window.__TIDELAND, g = a.gpuDiagnosticsForTest(); return { render: g.render, textures: g.memory.sceneTextureEstimate, gpu: g.gpu, land: ph === 'after' ? await a.landscapeForTest('stats') : undefined, seating: ph === 'after' ? await a.landscapeForTest('seating') : undefined }; }, phase);
  }
}
await T(() => window.__TIDELAND.setCapturePaused(false)); stats.disabled = await T(() => window.__TIDELAND.landscapeForTest('disable')); await fs.writeFile(path.join(out, `capture-${island ? 'island' : 'world'}.json`), JSON.stringify({ shots, stats, errors }, null, 1)); console.log(shots.length, 'shots', errors.length, 'errors', errors.slice(0, 2).join('\n').slice(0, 1800)); await ctx.close(); await fs.rm(dir, { recursive: true, force: true });
