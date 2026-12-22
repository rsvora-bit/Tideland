import type { Vec3 } from '../../core/types';
import { poiName } from '../../crafting/craftingGuidance';
import { COPY, type CopyKey } from './copy';
import { bearing, cardinal, gridCell, yawToHeading } from './heading';

type P = { x: number; z: number };
export interface MapSource { root: HTMLElement; base: HTMLCanvasElement; size: number; pois: readonly { name: string; position: Vec3; kind: number }[]; trails: readonly Vec3[][]; recyclers: readonly Vec3[]; zones?: readonly { name: { en: string; cs: string }; position: Vec3 }[]; exhibits?: readonly { name: { en: string; cs: string }; x: number; z: number; radiusMeters: number }[]; setWaypoint: (p: P | null) => void; close: () => void }
export interface MapFrame { player: Vec3; yaw: number; waypoint?: P; packs: readonly Vec3[]; event?: Vec3; signal?: Vec3 }
const COLOR = { ink: '#0a1311', text: '#ebeadd', sea: '#83b9b2', copper: '#d98f62', danger: '#e27f72', recycler: '#b6d77f' };
const SEA = '#28535f';
export const MIN_ZOOM = .85, MAX_ZOOM = 6;

/** Full-screen map over the terrain image that IslandMap already builds. Markers are drawn per frame, so they stay sharp at every zoom. */
export class MapView {
  private canvas: HTMLCanvasElement; private zoom = 1.15; private centre: P = { x: 0, z: 0 }; private drag: { x: number; y: number; c: P; moved: boolean } | null = null; private cs = false; private last: MapFrame | null = null; private card = '';
  constructor(private source: MapSource, private icon: string, private home: () => Vec3 | undefined) {
    source.root.className = 'v9 map-v19'; source.root.setAttribute('role', 'dialog');
    source.root.innerHTML = `<canvas tabindex="0"></canvas><div class="map-veil"></div>
      <header class="hd">${icon}<nav class="tabs"><button data-v9="openInventory"><span data-t="inventory"></span><kbd data-key="inventory"></kbd></button><button class="on" aria-current="page"><span data-t="map"></span><kbd data-key="map"></kbd></button></nav><button class="close" data-map="close"><span data-t="close"></span><kbd>Esc</kbd><i aria-hidden="true">×</i></button></header>
      <div class="zm"><button data-map="in" data-l="zoomIn">+</button><button data-map="out" data-l="zoomOut">−</button><button data-map="me" data-l="centre"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg></button><button data-map="fit" data-l="whole"><svg viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg></button></div>
      <aside class="card key"><h2 data-t="legend"></h2><ul><li><i class="m-you"></i><span data-t="you"></span></li><li><i class="m-poi"></i><span data-t="landmark"></span></li><li><i class="m-home"></i><span data-t="home"></span></li><li><i class="m-target"></i><span data-t="target"></span></li><li><i class="m-pack"></i><span data-t="pack"></span></li><li><i class="m-recycler"></i><span data-t="recycler"></span></li><li><i class="m-event"></i><span data-t="event"></span></li><li><i class="m-trail"></i><span data-t="trail"></span></li></ul></aside>
      <aside class="card tgt" aria-live="polite"></aside><div class="scale"><i></i><span></span></div>`;
    this.canvas = source.root.querySelector('canvas')!;
    source.root.addEventListener('click', e => { const a = (e.target as HTMLElement).closest<HTMLElement>('[data-map]')?.dataset.map; if (a === 'close') source.close(); if (a === 'in') this.zoomBy(1.4); if (a === 'out') this.zoomBy(1 / 1.4); if (a === 'me' && this.last) { this.centre = { x: this.last.player.x, z: this.last.player.z }; this.zoom = Math.max(this.zoom, 2.2); this.clamp(); } if (a === 'fit') { this.centre = { x: 0, z: 0 }; this.zoom = 1; } if (a === 'clear') source.setWaypoint(null); });
    const c = this.canvas;
    c.onpointerdown = e => { if (e.button) return; this.drag = { x: e.clientX, y: e.clientY, c: { ...this.centre }, moved: false }; c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { const d = this.drag; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 4) d.moved = true; if (d.moved) { this.centre = { x: d.c.x - dx / this.scale, z: d.c.z - dy / this.scale }; this.clamp(); } };
    c.onpointerup = e => { const d = this.drag; this.drag = null; if (d && !d.moved) { const p = this.world(e.clientX, e.clientY), h = source.size / 2; if (Math.abs(p.x) <= h && Math.abs(p.z) <= h) source.setWaypoint(p); } };
    c.onpointercancel = () => { this.drag = null; }; c.oncontextmenu = e => { e.preventDefault(); source.setWaypoint(null); };
    c.onwheel = e => { e.preventDefault(); this.zoomBy(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); };
    c.onkeydown = e => { const s = 60 / this.scale, m: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }, d = m[e.key]; if (d) { e.preventDefault(); this.centre = { x: this.centre.x + d[0], z: this.centre.z + d[1] }; this.clamp(); } else if (e.key === '+' || e.key === '=') this.zoomBy(1.4); else if (e.key === '-') this.zoomBy(1 / 1.4); };
  }
  private get scale(): number { return Math.min(this.canvas.clientWidth, this.canvas.clientHeight) / this.source.size * this.zoom; }
  private world(px: number, py: number): P { const r = this.canvas.getBoundingClientRect(); return { x: this.centre.x + (px - r.left - r.width / 2) / this.scale, z: this.centre.z + (py - r.top - r.height / 2) / this.scale }; }
  private clamp(): void { const h = this.source.size / 2; this.centre.x = Math.max(-h, Math.min(h, this.centre.x)); this.centre.z = Math.max(-h, Math.min(h, this.centre.z)); }
  private zoomBy(k: number, px?: number, py?: number): void { const r = this.canvas.getBoundingClientRect(), x = px ?? r.left + r.width / 2, y = py ?? r.top + r.height / 2, a = this.world(x, y); this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * k)); const b = this.world(x, y); this.centre = { x: this.centre.x + a.x - b.x, z: this.centre.z + a.z - b.z }; this.clamp(); }
  private t(k: CopyKey): string { return COPY[k][this.cs ? 1 : 0]; }
  setLanguage(cs: boolean): void { this.cs = cs; this.card = ''; const r = this.source.root; r.setAttribute('aria-label', this.t('mapLabel')); this.canvas.setAttribute('aria-label', this.t('mapLabel')); r.querySelectorAll<HTMLElement>('[data-t]').forEach(e => { e.textContent = this.t(e.dataset.t as CopyKey); }); r.querySelectorAll<HTMLElement>('[data-l]').forEach(e => { const l = this.t(e.dataset.l as CopyKey); e.title = l; e.setAttribute('aria-label', l); }); }
  /** Opens centred between the player and the island, then keeps the view the player chose. */
  opened(): void { this.canvas.focus({ preventScroll: true }); }

  update(f: MapFrame): void {
    this.last = f; const cv = this.canvas, w = cv.clientWidth, h = cv.clientHeight, r = window.devicePixelRatio || 1, c = cv.getContext('2d')!; if (!w || !h) return;
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    const S = this.source.size, k = this.scale, X = (x: number) => w / 2 + (x - this.centre.x) * k, Y = (z: number) => h / 2 + (z - this.centre.z) * k, u = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = SEA; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(this.source.base, X(-S / 2), Y(-S / 2), S * k, S * k);
    // Melt the edge of the terrain image into the open sea
    const L = X(-S / 2), T = Y(-S / 2), D = S * k, f0 = D * .09; for (const [x, y, gw, gh, x0, y0, x1, y1] of [[L - 1, T, f0, D, L, 0, L + f0, 0], [L + D - f0, T, f0 + 1, D, L + D, 0, L + D - f0, 0], [L, T - 1, D, f0, 0, T, 0, T + f0], [L, T + D - f0, D, f0 + 1, 0, T + D, 0, T + D - f0]] as const) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, SEA); g.addColorStop(1, `${SEA}00`); c.fillStyle = g; c.fillRect(x, y, gw, gh); }
    // Grid
    c.strokeStyle = 'rgb(235 234 221 / 15%)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 12; i++) { const a = -S / 2 + S * i / 12; c.moveTo(X(a), Y(-S / 2)); c.lineTo(X(a), Y(S / 2)); c.moveTo(X(-S / 2), Y(a)); c.lineTo(X(S / 2), Y(a)); } c.stroke();
    c.fillStyle = 'rgb(235 234 221 / 58%)'; c.font = `600 ${u * .95}px 'Barlow Condensed', sans-serif`; c.textAlign = 'left'; c.textBaseline = 'top'; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) c.fillText(`${String.fromCharCode(65 + i)}${j + 1}`, X(-S / 2 + S * i / 12) + 5, Y(-S / 2 + S * j / 12) + 5);
    // Trails
    c.lineJoin = c.lineCap = 'round'; for (const [style, width] of [['rgb(40 34 24 / 65%)', 4.6], ['#ead9ac', 2.2]] as const) { c.strokeStyle = style; c.lineWidth = width; for (const t of this.source.trails) { c.beginPath(); t.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.stroke(); } }
    // Test island: exhibit yards are outlined, so samples are not mistaken for landscape
    for (const a of this.source.exhibits ?? []) { c.beginPath(); c.arc(X(a.x), Y(a.z), a.radiusMeters * k, 0, 7); c.fillStyle = 'rgb(217 143 98 / 16%)'; c.fill(); c.strokeStyle = COLOR.copper; c.lineWidth = 1.8; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]); }
    const px = X(f.player.x), py = Y(f.player.z);
    if (f.waypoint) { c.strokeStyle = COLOR.copper; c.lineWidth = 2.6; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(px, py); c.lineTo(X(f.waypoint.x), Y(f.waypoint.z)); c.stroke(); c.setLineDash([]); }
    // Labels avoid each other: right, left, above, below
    const boxes: [number, number, number, number][] = [[px - u, py - u, u * 2, u * 2]]; c.textBaseline = 'middle'; c.font = `600 ${u * 1.1}px 'Barlow Condensed', sans-serif`;
    const label = (text: string, x: number, y: number) => { const tw = c.measureText(text).width, th = u * 1.2, o: [number, number][] = [[x + u, y - th / 2], [x - u - tw, y - th / 2], [x - tw / 2, y - u * 1.1 - th], [x - tw / 2, y + u * 1.1]]; const p = o.find(([a, b]) => a > 4 && a + tw < w - 4 && !boxes.some(q => a < q[0] + q[2] && a + tw > q[0] && b < q[1] + q[3] && b + th > q[1])) ?? o[0]!; boxes.push([p[0], p[1], tw, th]); c.lineWidth = 3.5; c.strokeStyle = 'rgb(8 16 14 / 88%)'; c.strokeText(text, p[0], p[1] + th / 2); c.fillStyle = COLOR.text; c.fillText(text, p[0], p[1] + th / 2); };
    const diamond = (x: number, y: number, s: number, fill: string, edge: string) => { c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 2.4; c.strokeStyle = edge; c.stroke(); };
    const q = u * .55; for (const p of this.source.pois) { diamond(X(p.position.x), Y(p.position.z), q, COLOR.ink, COLOR.text); boxes.push([X(p.position.x) - q, Y(p.position.z) - q, q * 2, q * 2]); }
    for (const p of this.source.pois) label(poiName(this.cs ? 'cs' : 'en', p.kind), X(p.position.x), Y(p.position.z));
    const zones = this.source.zones ?? [], own = (n: { en: string; cs: string }) => this.cs ? n.cs : n.en;
    for (const z of zones) { diamond(X(z.position.x), Y(z.position.z), q, COLOR.ink, COLOR.text); boxes.push([X(z.position.x) - q, Y(z.position.z) - q, q * 2, q * 2]); }
    for (const z of zones) label(own(z.name), X(z.position.x), Y(z.position.z));
    for (const a of this.source.exhibits ?? []) label(own(a.name), X(a.x), Y(a.z));
    for (const p of this.source.recyclers) { c.fillStyle = COLOR.recycler; c.strokeStyle = COLOR.ink; c.lineWidth = 2; c.beginPath(); c.rect(X(p.x) - q * .7, Y(p.z) - q * .7, q * 1.4, q * 1.4); c.fill(); c.stroke(); }
    const home = this.home(); if (home) { c.beginPath(); c.arc(X(home.x), Y(home.z), q * .9, 0, 7); c.fillStyle = COLOR.sea; c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#fff'; c.stroke(); label(this.t('home'), X(home.x), Y(home.z)); }
    for (const p of f.packs) { c.beginPath(); c.rect(X(p.x) - q * .8, Y(p.z) - q * .8, q * 1.6, q * 1.6); c.fillStyle = COLOR.danger; c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#fff'; c.stroke(); label(this.t('pack'), X(p.x), Y(p.z)); }
    for (const p of [f.event, f.signal]) if (p) diamond(X(p.x), Y(p.z), q, '#e8c25a', COLOR.ink);
    if (f.waypoint) diamond(X(f.waypoint.x), Y(f.waypoint.z), q * 1.15, COLOR.copper, '#fff');
    c.save(); c.translate(px, py); c.rotate(-f.yaw); c.shadowColor = '#000'; c.shadowBlur = 5; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -u * .85); c.lineTo(u * .6, u * .65); c.lineTo(0, u * .3); c.lineTo(-u * .6, u * .65); c.closePath(); c.fill(); c.restore();
    // Scale bar
    const max = u * 12; let step = 20; for (const m of [20, 50, 100, 200, 500, 1000]) if (m * k <= max) step = m; const sc = this.source.root.querySelector<HTMLElement>('.scale')!; sc.querySelector('i')!.style.width = `${step * k}px`; sc.querySelector('span')!.textContent = `${step} m`;
    this.target(f);
  }
  private target(f: MapFrame): void {
    const S = this.source.size, t = f.waypoint, near = t && this.source.pois.find(p => Math.hypot(p.position.x - t.x, p.position.z - t.z) < 45), zone = t && this.source.zones?.find(z => Math.hypot(z.position.x - t.x, z.position.z - t.z) < 14), b = t ? bearing(f.player, t) : 0, dir = (d: number) => `${cardinal(d, this.cs)}, ${Math.round(d) % 360}°`, here = `${gridCell(f.player, S)}, ${dir(yawToHeading(f.yaw))}`;
    const row = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`;
    const html = `<span>${this.t('target')}</span><h3>${t ? near ? poiName(this.cs ? 'cs' : 'en', near.kind) : zone ? zone.name[this.cs ? 'cs' : 'en'] : this.t('point') : this.t('noTarget')}</h3>${t ? `<dl>${row(this.t('distance'), `${Math.round(Math.hypot(t.x - f.player.x, t.z - f.player.z))} m`)}${row(this.t('direction'), dir(b))}${row(this.t('grid'), gridCell(t, S))}${row(this.t('you'), here)}</dl><button class="btn" data-map="clear">${this.t('clear')}</button>` : `<p>${this.t('noTargetHelp')}</p><dl>${row(this.t('you'), here)}</dl>`}`;
    if (html === this.card) return; this.card = html; const el = this.source.root.querySelector<HTMLElement>('.tgt')!;
    // Keep the clear button alive under the pointer: replace only the text when the shape is unchanged.
    const dd = el.querySelectorAll('dd'), tpl = document.createElement('div'); tpl.innerHTML = html; const nd = tpl.querySelectorAll('dd');
    if (dd.length && dd.length === nd.length && el.querySelector('h3')?.textContent === tpl.querySelector('h3')?.textContent) dd.forEach((e, i) => { e.textContent = nd[i]!.textContent; }); else el.innerHTML = html;
  }
}
