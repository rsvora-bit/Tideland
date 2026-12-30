import type { CraftKind } from '../../world/craft';
import type { Structure, Vec3 } from '../../core/types';
import { poiName } from '../../crafting/craftingGuidance';
import { MARKER_ICONS, MARKER_LIMIT, MARKER_NAME, addMarker, markerName, type MapMarker, type MarkerIcon } from '../../survival/mapMarkers';
import { HOMESTEAD_RADIUS } from '../../survival/stations';
import { COPY, type CopyKey } from './copy';
import { bearing, cardinal, gridCell, yawToHeading } from './heading';
import { MapPainter } from './MapPainter';
import { drawEntrance, drawLinks, drawPortal, drawRails, drawStop, drawSwitch, drawTrain, stationCard, type MapRailway, type MapSide, type MapStop, type Pen, type RailFrame } from './mapRailway';
import { drawCraft, drawRoute, drawLab, drawRig, labCard, labTitle, liveSign, nameAtSea, rigCard, rigTitle } from './mapLabs';
import type { Rig } from '../../world/rigPlan';
import type { Lab } from '../../world/labPlan';
import { CLOUD_TILE, cloudDrift, drawClouds, drawLights, drawOutlines, drawPlants, drawPower, drawStructures, drawWash, drawWaves, lampShare, snowWord, type MapLight, type MapLine, type MapOutline, type MapSky } from './mapLive';
import { OPEN_SEA, contourInterval, type MapTerrain } from './mapRaster';

type P = { x: number; z: number };
export interface MapSource { root: HTMLElement; /** Oil rigs off the coast. */ rigs?: readonly Rig[]; /** Outlines of the places, asked once. */ buildings?: () => readonly { x: number; z: number; outlines: readonly MapOutline[] }[]; /** Standing trees and rocks, see packPlants; asked at every opening. */ plants?: () => Float32Array; /** Copies the terrain for the painter; asked once per world. */ terrain: () => MapTerrain; size: number; /** Half the edge of the sea where it goes on beyond the drawn island. */ reach?: number; pois: readonly { name: string; position: Vec3; kind: number }[]; trails: readonly Vec3[][]; /** Entrances of caves and old mines. */ caves?: readonly { x: number; z: number; mine: boolean }[]; /** Class of every trail on an island with real roads. */ roads?: readonly ('main' | 'side' | 'track')[]; /** Bridges of the roads. */ bridges?: readonly (readonly P[])[]; rail?: MapRailway; /** Laboratories on the sea bed. */ labs?: readonly Lab[]; recyclers: readonly Vec3[]; zones?: readonly { name: { en: string; cs: string }; position: Vec3 }[]; exhibits?: readonly { name: { en: string; cs: string }; x: number; z: number; radiusMeters: number }[]; setWaypoint: (p: P | null) => void; close: () => void }
export interface MapFrame { player: Vec3; yaw: number; waypoint?: P; packs: readonly Vec3[]; event?: Vec3; signal?: Vec3; /** Supplies of the plane. */ drop?: Vec3 | undefined; /** Homestead beacons with the names the player gave them. */ bases?: readonly { x: number; z: number; name: string }[]; /** Trains, points, and whether the player is in the tunnels. */ rail?: (RailFrame & { below: boolean }) | undefined; /** Boats, submarines and bicycles the player has used. */ craft?: readonly { x: number; z: number; yaw: number; kind: CraftKind | 'bicycle' | 'horse' | 'balloon' | 'freighter'; /** Lane it sails, drawn as a dashed line; the middle point is its stop. */ route?: readonly P[] }[]; /** The sky, lamps, power lines and buildings of this moment. `still` stops clouds and waves. */ live?: { sky: MapSky; lights: readonly MapLight[]; lines: readonly MapLine[]; structures: readonly Structure[]; still: boolean } }
/** The player's own markers; the interface keeps them in the saved progression. */
export interface MarkerStore { read: () => readonly MapMarker[]; write: (list: MapMarker[]) => void }
const COLOR = { ink: '#0a1311', text: '#ebeadd', sea: '#83b9b2', copper: '#d98f62', danger: '#e27f72', recycler: '#b6d77f', own: '#f2d48a' };
const SEA = `rgb(${OPEN_SEA.join(' ')})`;
export const MIN_ZOOM = .85, MAX_ZOOM = 12;

export const LAYERS = ['relief', 'contours', 'biomes', 'trails', 'places', 'markers', 'grid', 'rail', 'metro', 'labs', 'sky'] as const;
export type Layer = typeof LAYERS[number];
export type Layers = Record<Layer, boolean>;
const LAYER_KEY = 'tideland:map-layers', LAYER_COPY: Record<Layer, CopyKey> = { relief: 'layerRelief', contours: 'layerContours', biomes: 'layerBiomes', trails: 'layerTrails', places: 'layerPlaces', markers: 'layerMarkers', grid: 'layerGrid', rail: 'layerRail', metro: 'layerMetro', labs: 'layerLabs', sky: 'layerSky' };
/** Every layer is on until the player hides it; anything unreadable counts as on. */
export function readLayers(text: string | null): Layers {
  let saved: Partial<Record<string, unknown>> = {}; try { const v: unknown = JSON.parse(text ?? '{}'); if (v && typeof v === 'object') saved = v as typeof saved; } catch { /* keep the defaults */ }
  return Object.fromEntries(LAYERS.map(l => [l, saved[l] !== false])) as Layers;
}
/** Screen position of a world point and back, for a view of `w` × `h` with `scale` pixels per metre. */
export const toScreen = (p: P, centre: P, scale: number, w: number, h: number): { x: number; y: number } => ({ x: w / 2 + (p.x - centre.x) * scale, y: h / 2 + (p.z - centre.z) * scale });
export const toWorld = (x: number, y: number, centre: P, scale: number, w: number, h: number): P => ({ x: centre.x + (x - w / 2) / scale, z: centre.z + (y - h / 2) / scale });

/** Marker icons in a 24 × 24 box, shared by the canvas and the buttons. */
const ICON: Record<MarkerIcon, string> = {
  flag: 'M6 3h2v18H6zM9 4h10l-3 4 3 4H9z', home: 'M12 3 2.500 11.500h3V20h5v-5h3v5h5v-8.500h3z', ore: 'M8 4h8l5 5-9 12L3 9z', wood: 'M12 2 5.500 10H8l-4 7h6.500v5h3v-5H20l-4-7h2.500z',
  water: 'M12 2.500c4 5 6.500 8.300 6.500 12a6.500 6.500 0 0 1-13 0c0-3.700 2.500-7 6.500-12z', chest: 'M4 5h16v6H4zM4 12.500h6V15h4v-2.500h6V20H4z', danger: 'M12 2 1.500 21h21zM11 9h2v6h-2zM11 16.500h2v2h-2z', star: 'm12 2 3 6.600 7.200.9-5.300 4.900 1.400 7.100L12 18l-6.300 3.500 1.400-7.100-5.300-4.900L9 8.600z',
};
const svg = (icon: MarkerIcon) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICON[icon]}"/></svg>`;
const SWATCH: Record<Layer, string> = { relief: 's-relief', contours: 's-contours', biomes: 's-biomes', trails: 'm-trail', places: 'm-poi', markers: 'm-own', grid: 's-grid', rail: 's-rail', metro: 's-metro', labs: 'm-lab', sky: 's-sky' };

/** Full-screen map. MapPainter paints the terrain in the background; signs and texts are drawn here, so they stay sharp at every zoom. */
export class MapView {
  private canvas: HTMLCanvasElement; private editor: HTMLElement; private zoom = 1.15; private centre: P = { x: 0, z: 0 }; private drag: { x: number; y: number; c: P; moved: boolean } | null = null; private cs = false; private last: MapFrame | null = null; private card = '';
  private layers: Layers; private painter: MapPainter; private chosen = 0; private cross = false; private pointer: P | null = null; private drawn = ''; private wish = ''; private wishAt = 0; private listKey = ''; private unit = 16; private house?: Path2D; private paths = new Map<MarkerIcon, Path2D>();
  /** Above or below the ground. The map changes it by itself only when the player went down or up since it was last open. */
  private side: MapSide = 'surface'; private wasBelow = false; private arrive = true; private station = ''; private stationKey = '';
  private plants: Float32Array | null = null; private houses: readonly { x: number; z: number; outlines: readonly MapOutline[] }[] | null = null;
  /** Milliseconds of the last drawing, for the tests. */
  readonly cost = { draw: 0, plants: 0, shown: 0 };
  constructor(private source: MapSource, private icon: string, private home: () => Vec3 | undefined, private store: MarkerStore) {
    let saved: string | null = null; try { saved = localStorage.getItem(LAYER_KEY); } catch { /* private session */ } this.layers = readLayers(saved);
    source.root.className = 'v9 map-v19'; source.root.setAttribute('role', 'dialog');
    source.root.innerHTML = `<canvas tabindex="0"></canvas><div class="map-veil"></div>${source.rail ? '<div class="side" role="group" data-l="sideLabel"><button data-side="surface"><span data-t="sideSurface"></span></button><button data-side="under"><span data-t="sideUnder"></span></button><kbd>U</kbd></div>' : ''}<aside class="card stn" aria-live="polite" hidden></aside>
      <header class="hd">${icon}<nav class="tabs"><button data-v9="openInventory"><span data-t="inventory"></span><kbd data-key="inventory"></kbd></button><button class="on" aria-current="page"><span data-t="map"></span><kbd data-key="map"></kbd></button></nav><button class="close" data-map="close"><span data-t="close"></span><kbd>Esc</kbd><i aria-hidden="true">×</i></button></header>
      <div class="zm"><button data-map="in" data-l="zoomIn">+</button><button data-map="out" data-l="zoomOut">−</button><button data-map="me" data-l="centre"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg></button><button data-map="fit" data-l="whole"><svg viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg></button></div>
      <details class="card key" open><summary data-t="legend"></summary><h2 data-t="layers"></h2><ul class="lay">${LAYERS.filter(l => source.rail || l !== 'rail' && l !== 'metro').filter(l => source.labs?.length || source.rigs?.length || l !== 'labs').map((l, i) => `<li><button data-layer="${l}" ${i < 10 && l !== 'sky' ? `aria-keyshortcuts="${(LAYERS.indexOf(l) + 1) % 10}"` : ''}><i class="${SWATCH[l]}"></i><span data-t="${LAYER_COPY[l]}"></span></button></li>`).join('')}</ul>
      <ul class="leg"><li><i class="m-you"></i><span data-t="you"></span></li><li><i class="m-target"></i><span data-t="target"></span></li><li><i class="m-home"></i><span data-t="home"></span></li><li><i class="m-base"></i><span data-t="base"></span></li><li><i class="m-pack"></i><span data-t="pack"></span></li><li><i class="m-recycler"></i><span data-t="recycler"></span></li><li><i class="m-event"></i><span data-t="event"></span></li><li><i class="m-craft"></i><span data-t="craft"></span></li>${source.rail ? '<li><i class="m-stop"></i><span data-t="stop"></span></li><li><i class="m-metro">M</i><span data-t="entrance"></span></li><li><i class="m-portal"></i><span data-t="portal"></span></li><li><i class="m-train"></i><span data-t="train"></span></li><li><i class="m-switch"></i><span data-t="railSwitch"></span></li>' : ''}${source.labs?.length ? '<li><i class="m-lab"></i><span data-t="lab"></span></li>' : ''}</ul>${source.rail || source.labs?.length || source.rigs?.length ? '<h2 data-t="stations"></h2><ul class="own stops"></ul>' : ''}
      <h2><span data-t="ownMarkers"></span> <small class="own-count"></small></h2><ul class="own"></ul><button class="btn" data-map="add" data-t="markHere"></button></details>
      <aside class="card tgt" aria-live="polite"></aside><div class="scale"><i></i><span></span><small class="at"></small></div>
      <form class="card edit" hidden><label><span data-t="markerName"></span><input maxlength="${MARKER_NAME}" autocomplete="off" spellcheck="false"></label><div class="icons" role="group" data-l="markerIcon">${MARKER_ICONS.map(i => `<button type="button" data-icon="${i}" data-l="icon${i[0]!.toUpperCase()}${i.slice(1)}">${svg(i)}</button>`).join('')}</div><div class="row"><button type="submit" class="btn" data-t="done"></button><button type="button" class="btn" data-map="aim" data-t="setTarget"></button><button type="button" class="btn del" data-map="remove" data-t="deleteMarker"></button></div></form>`;
    this.canvas = source.root.querySelector('canvas')!; this.editor = source.root.querySelector('.edit')!; const key = source.root.querySelector<HTMLDetailsElement>('.key')!; key.open = window.innerWidth >= 1000;
    source.root.addEventListener('click', this.click);
    const input = this.editor.querySelector('input')!; input.oninput = () => { this.change({ name: markerName(input.value) }); }; this.editor.addEventListener('submit', e => { e.preventDefault(); this.closeEditor(); });
    const c = this.canvas;
    c.onpointerdown = e => { if (e.button) return; this.closeEditor(); this.drag = { x: e.clientX, y: e.clientY, c: { ...this.centre }, moved: false }; c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { this.cross = false; this.pointer = this.world(e.clientX, e.clientY); const d = this.drag; if (!d) { c.style.cursor = this.hit(e.clientX, e.clientY) || this.stopAt(e.clientX, e.clientY) || this.labAt(e.clientX, e.clientY) || this.rigAt(e.clientX, e.clientY) ? 'pointer' : ''; return; } const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 4) d.moved = true; if (d.moved) { this.centre = { x: d.c.x - dx / this.scale, z: d.c.z - dy / this.scale }; this.clamp(); } };
    c.onpointerup = e => { const d = this.drag; this.drag = null; if (!d || d.moved) return; const own = this.hit(e.clientX, e.clientY); if (own) { this.edit(own.id); return; } const stop = this.stopAt(e.clientX, e.clientY) ?? this.labAt(e.clientX, e.clientY) ?? this.rigAt(e.clientX, e.clientY); if (stop) this.select(stop.id); else this.aim(this.world(e.clientX, e.clientY)); };
    c.onpointercancel = () => { this.drag = null; }; c.onpointerleave = () => { this.pointer = null; };
    c.oncontextmenu = e => { e.preventDefault(); const own = this.hit(e.clientX, e.clientY); if (own) this.edit(own.id); else this.add(this.world(e.clientX, e.clientY)); };
    c.onwheel = e => { e.preventDefault(); this.zoomBy(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); };
    c.onkeydown = e => {
      const s = 60 / this.scale, m: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }, d = m[e.key], layer = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
      if (d) { e.preventDefault(); this.cross = true; this.centre = { x: this.centre.x + d[0], z: this.centre.z + d[1] }; this.clamp(); this.pointer = { ...this.centre }; }
      else if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') this.zoomBy(1.4); else if (e.key === '-' || e.code === 'NumpadSubtract') this.zoomBy(1 / 1.4);
      else if (layer && !e.repeat && (layer[1] === '0' ? source.labs?.length || source.rigs?.length : source.rail || Number(layer[1]) < 8)) this.toggle(LAYERS[(Number(layer[1]) + 9) % 10]!);
      else if (e.key === 'Enter' && this.cross) { e.preventDefault(); this.aim(this.centre); } else if (e.code === 'KeyU' && !e.repeat) this.show(this.side === 'under' ? 'surface' : 'under'); else if (e.code === 'KeyN' && !e.repeat) { e.preventDefault(); this.add(this.cross || !this.last ? this.centre : this.last.player); }
    };
    this.painter = new MapPainter(source.terrain); this.paintWhole(); this.showLayers(); this.show('surface');
  }
  dispose(): void { this.painter.dispose(); }
  private get scale(): number { return Math.min(this.canvas.clientWidth, this.canvas.clientHeight) / this.source.size * this.zoom; }
  private world(px: number, py: number): P { const r = this.canvas.getBoundingClientRect(); return toWorld(px - r.left, py - r.top, this.centre, this.scale, r.width, r.height); }
  /** Metres from the middle to the end of the sea. */
  private get reach(): number { return this.source.reach ?? this.source.size / 2; }
  private inside(p: P): boolean { const h = this.reach; return Math.abs(p.x) <= h && Math.abs(p.z) <= h; }
  private clamp(): void { const h = this.reach; this.centre.x = Math.max(-h, Math.min(h, this.centre.x)); this.centre.z = Math.max(-h, Math.min(h, this.centre.z)); }
  private zoomBy(k: number, px?: number, py?: number): void { const r = this.canvas.getBoundingClientRect(), x = px ?? r.left + r.width / 2, y = py ?? r.top + r.height / 2, a = this.world(x, y); this.zoom = Math.max(MIN_ZOOM * this.source.size / 2 / this.reach, Math.min(MAX_ZOOM, this.zoom * k)); const b = this.world(x, y); this.centre = { x: this.centre.x + a.x - b.x, z: this.centre.z + a.z - b.z }; this.clamp(); }
  private t(k: CopyKey): string { return COPY[k][this.cs ? 1 : 0]; }
  setLanguage(cs: boolean): void { this.cs = cs; this.card = this.listKey = this.drawn = this.stationKey = ''; const r = this.source.root; r.setAttribute('aria-label', this.t('mapLabel')); this.canvas.setAttribute('aria-label', this.t('mapLabel')); r.querySelectorAll<HTMLElement>('[data-t]').forEach(e => { e.textContent = this.t(e.dataset.t as CopyKey); }); r.querySelectorAll<HTMLElement>('[data-l]').forEach(e => { const l = this.t(e.dataset.l as CopyKey); e.title = l; e.setAttribute('aria-label', l); }); this.stations(); }
  /** Keeps the view the player chose. */
  opened(): void { this.drawn = ''; this.plants = null; this.arrive = true; this.canvas.focus({ preventScroll: true }); }
  closed(): void { this.closeEditor(); this.drag = null; this.pointer = null; this.cross = false; }

  private click = (event: MouseEvent): void => {
    const e = event.target as HTMLElement, a = e.closest<HTMLElement>('[data-map]')?.dataset.map, layer = e.closest<HTMLElement>('[data-layer]')?.dataset.layer, icon = e.closest<HTMLElement>('[data-icon]')?.dataset.icon, own = e.closest<HTMLElement>('[data-own]')?.dataset.own;
    const side = e.closest<HTMLElement>('[data-side]')?.dataset.side, stop = e.closest<HTMLElement>('[data-stop]')?.dataset.stop; if (side) this.show(side as MapSide); if (stop) this.select(stop, true);
    if (a === 'stop-close') this.select(''); if (a === 'stop-side') this.show(this.side === 'under' ? 'surface' : 'under'); if (a === 'stop-aim') { const s = this.chosenStop(); const lab = this.chosenLab(); if (s) this.source.setWaypoint({ ...(s.entrance ?? { x: s.x, z: s.z }) }); else if (lab ?? this.chosenRig()) { const at = lab ?? this.chosenRig()!; this.source.setWaypoint({ x: at.x, z: at.z }); } }
    if (layer) this.toggle(layer as Layer); if (icon) this.change({ icon: icon as MarkerIcon });
    if (own) { const m = this.store.read().find(x => x.id === Number(own)); if (m) { this.centre = { x: m.x, z: m.z }; this.zoom = Math.max(this.zoom, 2.2); if (!this.layers.markers) this.toggle('markers'); this.edit(m.id); } }
    if (a === 'close') this.source.close(); if (a === 'in') this.zoomBy(1.4); if (a === 'out') this.zoomBy(1 / 1.4);
    if (a === 'me' && this.last) { this.centre = { x: this.last.player.x, z: this.last.player.z }; this.zoom = Math.max(this.zoom, 2.2); this.clamp(); } if (a === 'fit') { this.centre = { x: 0, z: 0 }; this.zoom = 1; }
    if (a === 'clear') this.source.setWaypoint(null); if (a === 'add' && this.last) { const p = this.last.player; this.centre = { x: p.x, z: p.z }; this.clamp(); this.add(p); }
    if (a === 'aim') { const m = this.current(); if (m) this.source.setWaypoint({ x: m.x, z: m.z }); this.closeEditor(); } if (a === 'remove') { const id = this.chosen; this.closeEditor(); this.store.write(this.store.read().filter(m => m.id !== id)); }
  };
  private aim(p: P): void { if (this.inside(p)) this.source.setWaypoint({ x: p.x, z: p.z }); }

  // ---- above and below the ground ----
  private show(side: MapSide): void { if (!this.source.rail) return; this.side = side; this.source.root.querySelectorAll<HTMLElement>('[data-side]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.side === side))); this.stationKey = ''; }
  private chosenStop(): MapStop | undefined { return this.source.rail?.stops.find(s => s.id === this.station); }
  private chosenLab(): Lab | undefined { return this.source.labs?.find(l => l.id === this.station); }
  /** On the surface a metro station is its entrance, below the ground its platform. */
  private spot(s: MapStop): P { return this.side === 'surface' && s.entrance ? s.entrance : s; }
  private seen(s: MapStop): boolean { return s.under ? this.layers.metro : this.layers.rail; }
  private stopAt(px: number, py: number): MapStop | undefined {
    const r = this.canvas.getBoundingClientRect(); let best: MapStop | undefined, near = this.unit * 1.05; for (const s of this.source.rail?.stops ?? []) { if (!this.seen(s)) continue; const p = toScreen(this.spot(s), this.centre, this.scale, r.width, r.height), d = Math.hypot(p.x + r.left - px, p.y + r.top - py); if (d < near) { near = d; best = s; } } return best;
  }
  private chosenRig(): Rig | undefined { return this.source.rigs?.find(r => r.id === this.station); }
  private rigAt(px: number, py: number): Rig | undefined { if (!this.layers.labs) return; const r = this.canvas.getBoundingClientRect(); return this.source.rigs?.find(l => { const p = toScreen(l, this.centre, this.scale, r.width, r.height); return Math.hypot(p.x + r.left - px, p.y + r.top - py) < Math.max(this.unit * .9, this.scale * (l.size === 'large' ? 19 : 13)); }); }
  private labAt(px: number, py: number): Lab | undefined { if (!this.layers.labs) return; const r = this.canvas.getBoundingClientRect(); return this.source.labs?.find(l => { const p = toScreen(l, this.centre, this.scale, r.width, r.height); return Math.hypot(p.x + r.left - px, p.y + r.top - py) < Math.max(this.unit * .9, this.scale * 9); }); }
  private select(id: string, go = false): void {
    this.station = id; const s = this.chosenStop(), layer = s?.under ? 'metro' : 'rail'; if (s && !this.layers[layer]) this.toggle(layer); if (s && go) { const p = this.spot(s); this.centre = { x: p.x, z: p.z }; this.zoom = Math.max(this.zoom, 2.2); this.clamp(); } const lab = this.chosenLab() ?? this.chosenRig(); if (lab && !this.layers.labs) this.toggle('labs'); if (lab && go) { this.centre = { x: lab.x, z: lab.z }; this.zoom = Math.max(this.zoom, 6); this.clamp(); }
  }
  private stations(): void { const ul = this.source.root.querySelector<HTMLElement>('.stops'); ul?.replaceChildren(...(this.source.rail?.stops ?? []).map(s => { const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('i'), name = document.createElement('span'); b.dataset.stop = s.id; i.className = s.under ? 'm-metro' : 'm-stop'; if (s.under) i.textContent = 'M'; name.textContent = this.cs ? s.name.cs : s.name.en; b.append(i, name); li.append(b); return li; }), ...(this.source.labs ?? []).map(l => { const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('i'), name = document.createElement('span'); b.dataset.stop = l.id; i.className = 'm-lab'; name.textContent = labTitle(l, this.cs); b.append(i, name); li.append(b); return li; }), ...(this.source.rigs ?? []).map(l => { const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('i'), name = document.createElement('span'); b.dataset.stop = l.id; i.className = 'm-rig'; name.textContent = rigTitle(l, this.cs); b.append(i, name); li.append(b); return li; })); }
  private stationInfo(): void {
    const el = this.source.root.querySelector<HTMLElement>('.stn'), rail = this.source.rail; if (!el) return; const s = this.chosenStop(), lab = this.chosenLab() ?? this.chosenRig(), key = `${this.station}|${this.side}|${this.cs}`; if (key === this.stationKey) return; this.stationKey = key; el.hidden = !s && !lab; el.classList.toggle('lab', !!lab); if (lab) { const cell = (p: P) => gridCell(p, this.source.size), rig = this.chosenRig(), info = rig ? rigCard(rig, this.cs, cell) : labCard(lab as Lab, this.cs, cell); el.innerHTML = `<button class="shut" data-map="stop-close" aria-label="${this.t('close')}">×</button><h3>${info.title}</h3>${info.body}<div class="row"><button class="btn" data-map="stop-aim">${this.t('setTarget')}</button></div>`; } if (!s || !rail) return;
    const card = stationCard(rail, s, this.cs, p => gridCell(p, this.source.size)); el.innerHTML = `<button class="shut" data-map="stop-close" aria-label="${this.t('close')}">×</button><span>${card.kind}</span><h3>${card.title}</h3><dl>${card.rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl><span>${this.t('nextStops')}</span><div class="next">${card.links.map(l => `<button data-stop="${l.id}">${l.text}</button>`).join('')}</div><div class="row"><button class="btn" data-map="stop-aim">${this.t('setTarget')}</button><button class="btn" data-map="stop-side">${this.t(this.side === 'under' ? 'sideSurface' : 'sideUnder')}</button></div>`;
  }

  // ---- layers ----
  private toggle(layer: Layer): void { this.layers[layer] = !this.layers[layer]; try { localStorage.setItem(LAYER_KEY, JSON.stringify(this.layers)); } catch { /* the choice lasts for this session */ } if (layer === 'markers' && !this.layers.markers) this.closeEditor(); this.paintWhole(); this.showLayers(); }
  private showLayers(): void { this.source.root.querySelectorAll<HTMLElement>('[data-layer]').forEach(e => e.setAttribute('aria-pressed', String(this.layers[e.dataset.layer as Layer]))); }
  private get snow(): string { return this.layers.biomes ? snowWord(this.last?.live?.sky.snowCover) : ''; }
  private paintWhole(): void { const S = this.source.size, side = 1536, { relief, contours, biomes } = this.layers; this.painter.want('whole', { x: -S / 2, z: -S / 2, scale: side / S, width: side, height: side, density: 1.3, relief, contours, biomes, snow: this.snow }); }

  // ---- own markers ----
  private current(): MapMarker | undefined { return this.store.read().find(m => m.id === this.chosen); }
  private hit(px: number, py: number): MapMarker | undefined {
    if (!this.layers.markers) return undefined; const r = this.canvas.getBoundingClientRect(); let best: MapMarker | undefined, near = this.unit * 1.05;
    for (const m of this.store.read()) { const s = toScreen(m, this.centre, this.scale, r.width, r.height), d = Math.hypot(s.x + r.left - px, s.y + r.top - py); if (d < near) { near = d; best = m; } } return best;
  }
  private add(p: P): void {
    if (!this.inside(p)) return; const { list, added } = addMarker(this.store.read(), p); const count = this.source.root.querySelector<HTMLElement>('.own-count')!; count.classList.toggle('full', !added); if (!added) return;
    this.store.write(list); if (!this.layers.markers) this.toggle('markers'); this.edit(added.id);
  }
  private change(part: Partial<Pick<MapMarker, 'name' | 'icon'>>): void { if (!this.current()) return; this.store.write(this.store.read().map(m => m.id === this.chosen ? { ...m, ...part } : m)); this.showIcon(); }
  private showIcon(): void { const icon = this.current()?.icon; this.editor.querySelectorAll<HTMLElement>('[data-icon]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.icon === icon))); }
  private edit(id: number): void { this.chosen = id; const m = this.current(); if (!m) { this.closeEditor(); return; } const input = this.editor.querySelector('input')!; input.value = m.name; input.placeholder = this.unnamed(m); this.editor.hidden = false; this.showIcon(); this.place(); input.focus({ preventScroll: true }); input.select(); }
  private unnamed(m: MapMarker): string { return `${this.t('marker')} ${m.id}`; }
  /** The open editor of a marker, for the keyboard. */
  get form(): HTMLElement | null { return this.editor.hidden ? null : this.editor; }
  closeEditor(): boolean { if (this.editor.hidden) return false; this.editor.hidden = true; this.chosen = 0; this.canvas.focus({ preventScroll: true }); return true; }
  private place(): void {
    const m = this.current(); if (!m) { this.closeEditor(); return; } const w = this.canvas.clientWidth, h = this.canvas.clientHeight, s = toScreen(m, this.centre, this.scale, w, h), ew = this.editor.offsetWidth, eh = this.editor.offsetHeight, u = this.unit, below = s.y + u * 1.4 + eh < h - u;
    this.editor.style.left = `${Math.round(Math.max(u, Math.min(w - ew - u, s.x - ew / 2)))}px`; this.editor.style.top = `${Math.round(Math.max(u * 6, Math.min(h - eh - u, below ? s.y + u * 1.4 : s.y - u * 1.4 - eh)))}px`;
  }
  private list(markers: readonly MapMarker[]): void {
    const key = markers.map(m => `${m.id}|${m.icon}|${m.name}`).join('\n') + this.cs; if (key === this.listKey) return; this.listKey = key; const ul = this.source.root.querySelector<HTMLElement>('.own:not(.stops)')!, focus = (document.activeElement as HTMLElement | null)?.dataset?.own;
    ul.replaceChildren(...markers.map(m => { const li = document.createElement('li'), b = document.createElement('button'), name = document.createElement('span'); b.dataset.own = String(m.id); b.innerHTML = svg(m.icon); name.textContent = m.name || this.unnamed(m); b.append(name); li.append(b); return li; }));
    if (focus) ul.querySelector<HTMLElement>(`[data-own="${focus}"]`)?.focus({ preventScroll: true }); const count = this.source.root.querySelector<HTMLElement>('.own-count')!; count.textContent = `${markers.length}/${MARKER_LIMIT}`; if (markers.length < MARKER_LIMIT) count.classList.remove('full'); this.source.root.querySelector<HTMLButtonElement>('[data-map="add"]')!.disabled = markers.length >= MARKER_LIMIT;
  }

  update(f: MapFrame): void {
    this.last = f; const cv = this.canvas, w = cv.clientWidth, h = cv.clientHeight, r = window.devicePixelRatio || 1; if (!w || !h) return; if (this.arrive) { this.arrive = false; const below = !!f.rail?.below; if (below !== this.wasBelow) { this.wasBelow = below; this.show(below ? 'under' : 'surface'); } } const own = this.store.read(), home = this.home(), k = this.scale; this.list(own); this.target(f); this.stationInfo();
    if (this.snow !== (this.painter.whole?.view.snow ?? '')) this.paintWhole();
    // Nothing moved: keep the picture that is already there. Clouds, waves and a lighthouse need fifteen pictures a second, not sixty.
    const live = f.live, sky = live?.sky, beat = live && !live.still && this.side === 'surface' && (this.layers.sky || lampShare(live.sky.daylight) > .02) ? Math.floor(performance.now() / 66) : 0, hour = sky ? [sky.daylight, sky.rain, sky.storm, sky.blend].map(v => v.toFixed(2)).join() : '';
    const at = (p?: P) => p && [p.x.toFixed(1), p.z.toFixed(1)], key = JSON.stringify([w, h, r, this.centre, this.zoom, this.painter.version, at(f.player), f.yaw.toFixed(2), at(f.waypoint), f.packs.map(at), at(f.event), at(f.signal), at(f.drop), at(home), f.bases, own, this.layers, this.cs, this.chosen, this.cross, document.fonts?.status, this.side, this.station, f.rail?.points, f.rail?.trains.map(t => [at(t), t.yaw.toFixed(1), t.mine]), f.craft?.map(v => [at(v), v.yaw.toFixed(1)]), beat, hour, live && liveSign(live.lights), live && liveSign(live.lines), live?.structures.length]);
    this.paintClose(w, h, r); this.readout(); if (key === this.drawn) return; this.drawn = key; const began = performance.now(); this.draw(f, own, home, w, h, r, k); this.cost.draw = performance.now() - began; if (!this.editor.hidden) this.place();
  }
  /** Orders the part on screen in exact screen pixels once the view rests; meanwhile the last pictures are stretched. */
  private paintClose(w: number, h: number, r: number): void {
    const wish = [w, h, r, this.centre.x, this.centre.z, this.zoom, this.layers.relief, this.layers.contours, this.layers.biomes, this.snow].join(), now = performance.now(); if (wish !== this.wish) { this.wish = wish; this.wishAt = now; } if (now - this.wishAt < 90 && this.painter.close) return;
    // About five million pixels are enough; a 4K screen gets a slightly softer terrain instead of a long wait.
    const k = this.scale, f = Math.min(1, Math.sqrt(5.2e6 / (w * h * r * r))), { relief, contours, biomes } = this.layers;
    this.painter.want('close', { x: this.centre.x - w / 2 / k, z: this.centre.z - h / 2 / k, scale: k * r * f, width: Math.round(w * r * f), height: Math.round(h * r * f), density: r * f * this.unit / 16, relief, contours, biomes, snow: this.snow });
  }
  private readout(): void { const p = this.pointer ?? (this.cross ? this.centre : null), e = this.source.root.querySelector<HTMLElement>('.at')!, text = p && this.inside(p) ? `${gridCell(p, this.source.size)} · X ${Math.round(p.x)} · Z ${Math.round(p.z)}` : ''; if (e.textContent !== text) e.textContent = text; }

  private draw(f: MapFrame, own: readonly MapMarker[], home: Vec3 | undefined, w: number, h: number, r: number, k: number): void {
    const cv = this.canvas, c = cv.getContext('2d')!; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    const S = this.source.size, X = (x: number) => w / 2 + (x - this.centre.x) * k, Y = (z: number) => h / 2 + (z - this.centre.z) * k, u = this.unit = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, on = this.layers;
    c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = SEA; c.fillRect(0, 0, w, h);
    // The close picture covers the island while the view rests; the island picture fills in only during a movement.
    const { whole, close } = this.painter, covers = !!close && X(close.view.x) <= .5 && Y(close.view.z) <= .5 && X(close.view.x + close.view.width / close.view.scale) >= w - 1 && Y(close.view.z + close.view.height / close.view.scale) >= h - 1;
    for (const p of [covers ? null : whole, close]) if (p) c.drawImage(p.image, X(p.view.x), Y(p.view.z), p.view.width / p.view.scale * k, p.view.height / p.view.scale * k);
    const land: Pen = { c, X, Y, u, wide: 1, ink: COLOR.ink }; if (this.side === 'surface') this.drawLand(land, f, k, w, h);
    // Below the ground the island is only a dim shape to find one's way by.
    const rail = this.source.rail, under = !!rail && this.side === 'under', above = on.places && !under; if (under) { c.fillStyle = 'rgb(9 17 23 / 76%)'; c.fillRect(0, 0, w, h); }
    if (on.grid) {
      c.strokeStyle = 'rgb(235 234 221 / 17%)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 12; i++) { const a = -S / 2 + S * i / 12; c.moveTo(X(a), Y(-S / 2)); c.lineTo(X(a), Y(S / 2)); c.moveTo(X(-S / 2), Y(a)); c.lineTo(X(S / 2), Y(a)); } c.stroke();
      c.fillStyle = 'rgb(245 244 232 / 66%)'; c.font = `600 ${u * .95}px 'Barlow Condensed', sans-serif`; c.textAlign = 'left'; c.textBaseline = 'top'; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const x = X(-S / 2 + S * i / 12) + 5, y = Y(-S / 2 + S * j / 12) + 5; if (x > -u * 2 && y > -u * 2 && x < w && y < h) c.fillText(`${String.fromCharCode(65 + i)}${j + 1}`, x, y); }
    }
    c.lineJoin = c.lineCap = 'round'; const wide = Math.max(1, Math.min(1.7, k / 1.4)) * u / 16;
    if (on.trails && !under) for (const [style, width] of [['rgb(48 36 22 / 78%)', 4.8], ['#f3e3b8', 2.4]] as const) { for (const [i, t] of this.source.trails.entries()) { const kind = this.source.roads?.[i]; c.strokeStyle = kind === 'main' && width < 3 ? '#f2c879' : style; c.lineWidth = width * wide * (kind === 'main' ? 1.5 : kind === 'track' ? .6 : 1); c.beginPath(); t.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.stroke(); } }
    const pen: Pen = { c, X, Y, u, wide, ink: COLOR.ink };
    if (on.trails && !under) { c.lineCap = 'butt'; for (const b of this.source.bridges ?? []) for (const [style, width] of [['#efe9d6', 8.4], ['#5b5140', 5.4]] as const) { c.strokeStyle = style; c.lineWidth = width * wide; c.beginPath(); b.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.stroke(); } c.lineCap = 'round'; }
    if (rail) { if (on.metro) drawLinks(pen, rail); drawRails(pen, rail, this.side, on); }
    if (above) for (const v of f.craft ?? []) if (v.route) drawRoute(pen, v.route, u);
    // Test island: exhibit yards are outlined, so samples are not mistaken for landscape
    if (above) for (const a of this.source.exhibits ?? []) { c.beginPath(); c.arc(X(a.x), Y(a.z), a.radiusMeters * k, 0, 7); c.fillStyle = 'rgb(217 143 98 / 16%)'; c.fill(); c.strokeStyle = COLOR.copper; c.lineWidth = 1.8; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]); }
    const px = X(f.player.x), py = Y(f.player.z), q = u * .55, places = above ? [...this.source.pois.map(p => ({ p: p.position, name: poiName(this.cs ? 'cs' : 'en', p.kind) })), ...(this.source.zones ?? []).map(z => ({ p: z.position, name: this.cs ? z.name.cs : z.name.en }))] : [], recyclers = above ? this.source.recyclers : [], marks = on.markers ? own : [];
    // Labels avoid each other and every sign: right, left, above, below
    const boxes: [number, number, number, number][] = [[px - u, py - u, u * 2, u * 2]], block = (p: P, s: number) => boxes.push([X(p.x) - s, Y(p.z) - s, s * 2, s * 2]), free = (a: number, b: number, tw: number, th: number) => !boxes.some(o => a < o[0] + o[2] && a + tw > o[0] && b < o[1] + o[3] && b + th > o[1]);
    for (const p of places) block(p.p, q); for (const p of recyclers) block(p, q * .7); for (const v of above ? this.source.caves ?? [] : []) block(v, q); for (const m of marks) block(m, u * .85); const stops = (rail?.stops ?? []).filter(s => this.seen(s)), trains = (f.rail?.trains ?? []).filter(t => t.under ? on.metro : on.rail); for (const s of stops) block(this.spot(s), q); for (const t of trains) block(t, u * .5); if (above) for (const v of f.craft ?? []) block(v, u * .6); const bases = above ? f.bases ?? [] : []; for (const p of [...f.packs, f.event, f.signal, f.waypoint, home]) if (p) block(p, q); for (const b of bases) block(b, u * .8);
    for (const b of bases) { c.beginPath(); c.arc(X(b.x), Y(b.z), HOMESTEAD_RADIUS * k, 0, 7); c.fillStyle = 'rgb(131 185 178 / 14%)'; c.fill(); c.strokeStyle = COLOR.sea; c.lineWidth = 1.8; c.stroke(); }
    if (f.waypoint) { c.strokeStyle = COLOR.copper; c.lineWidth = 2.6; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(px, py); c.lineTo(X(f.waypoint.x), Y(f.waypoint.z)); c.stroke(); c.setLineDash([]); }
    const texts: (() => void)[] = [], label = (text: string, x: number, y: number, color = COLOR.text, must = true) => { c.font = `600 ${u * 1.1}px 'Barlow Condensed', sans-serif`; const tw = c.measureText(text).width, th = u * 1.2, o: [number, number][] = [[x + u, y - th / 2], [x - u - tw, y - th / 2], [x - tw / 2, y - u * 1.1 - th], [x - tw / 2, y + u * 1.1]], p = o.find(([a, b]) => a > 4 && a + tw < w - 4 && free(a, b, tw, th)) ?? (must ? o[0]! : null); if (!p) return; boxes.push([p[0], p[1], tw, th]); texts.push(() => { c.font = `600 ${u * 1.1}px 'Barlow Condensed', sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 3.5; c.strokeStyle = 'rgb(8 16 14 / 88%)'; c.strokeText(text, p[0], p[1] + th / 2); c.fillStyle = color; c.fillText(text, p[0], p[1] + th / 2); }); };
    for (const m of marks) if (m.name) label(m.name, X(m.x), Y(m.z), COLOR.own); for (const p of places) label(p.name, X(p.p.x), Y(p.p.z)); if (above) for (const a of this.source.exhibits ?? []) label(this.cs ? a.name.cs : a.name.en, X(a.x), Y(a.z));
    for (const b of bases) label(b.name || this.t('base'), X(b.x), Y(b.z)); if (home) label(this.t('home'), X(home.x), Y(home.z)); for (const p of f.packs) label(this.t('pack'), X(p.x), Y(p.z));
    const caves = above ? this.source.caves ?? [] : []; for (const v of caves) label(this.cs ? v.mine ? 'Starý důl' : 'Jeskyně' : v.mine ? 'Old mine' : 'Cave', X(v.x), Y(v.z));
    for (const s of stops) { const p = this.spot(s); label(this.cs ? s.name.cs : s.name.en, X(p.x), Y(p.z), s.under ? '#bfe0f7' : COLOR.text, under || s.id === this.station); }
    if (on.contours && !under) this.heights(c, w, h, k, X, Y, free);
    const diamond = (x: number, y: number, s: number, fill: string, edge: string) => { c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 2.4; c.strokeStyle = edge; c.stroke(); };
    for (const p of places) diamond(X(p.p.x), Y(p.p.z), q, COLOR.ink, COLOR.text);
    for (const v of caves) { const x = X(v.x), y = Y(v.z) + q * .6; c.beginPath(); c.moveTo(x - q, y); c.arc(x, y - q * .35, q, Math.PI, 0); c.lineTo(x + q, y); c.closePath(); c.fillStyle = COLOR.ink; c.fill(); c.lineWidth = 2.4; c.strokeStyle = COLOR.text; c.stroke(); }
    if (rail && on.metro) for (const p of rail.portals) drawPortal(pen, X(p.x), Y(p.z), u * .42);
    if (rail && k * 16 / u > 1.1) for (const s of rail.switches) if (s.under === under && (s.under ? on.metro : on.rail)) drawSwitch(pen, s, !!f.rail?.points[s.siding]?.[s.end]);
    if (on.labs) for (const lab of this.source.labs ?? []) drawLab(pen, lab, k, lab.id === this.station);
    if (on.labs) for (const rig of this.source.rigs ?? []) drawRig(pen, rig, k, rig.id === this.station);
    if (above) for (const v of f.craft ?? []) drawCraft(pen, X(v.x), Y(v.z), u * .62, v.yaw, v.kind);
    for (const t of trains) { c.globalAlpha = t.under === under || t.mine ? 1 : .55; drawTrain(pen, X(t.x), Y(t.z), u * .55, t); c.globalAlpha = 1; }
    for (const s of stops) { const chosen = s.id === this.station; if (s.entrance && on.metro) drawEntrance(pen, X(s.entrance.x), Y(s.entrance.z), under ? u * .42 : u * .6); if (under || !s.entrance) drawStop(pen, X(s.x), Y(s.z), q * (under && s.under ? 1 : .8), s.under, chosen); else if (chosen) { c.beginPath(); c.arc(X(s.entrance.x), Y(s.entrance.z), u, 0, 7); c.strokeStyle = COLOR.copper; c.lineWidth = 2.6; c.stroke(); } }
    for (const p of recyclers) { c.fillStyle = COLOR.recycler; c.strokeStyle = COLOR.ink; c.lineWidth = 2; c.beginPath(); c.rect(X(p.x) - q * .7, Y(p.z) - q * .7, q * 1.4, q * 1.4); c.fill(); c.stroke(); }
    for (const b of bases) { const x = X(b.x), y = Y(b.z), s = u * 1.05 / 24; c.beginPath(); c.arc(x, y, u * .8, 0, 7); c.fillStyle = COLOR.ink; c.fill(); c.lineWidth = 2; c.strokeStyle = COLOR.sea; c.stroke(); c.save(); c.translate(x - 12 * s, y - 12.4 * s); c.scale(s, s); c.fillStyle = COLOR.sea; c.fill(this.house ??= new Path2D(ICON.home), 'evenodd'); c.restore(); }
    if (home) { c.beginPath(); c.arc(X(home.x), Y(home.z), q * .9, 0, 7); c.fillStyle = COLOR.sea; c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#fff'; c.stroke(); }
    for (const m of marks) { const x = X(m.x), y = Y(m.z), chosen = m.id === this.chosen; c.beginPath(); c.arc(x, y, u * .8, 0, 7); c.fillStyle = COLOR.ink; c.fill(); c.lineWidth = chosen ? 3 : 1.8; c.strokeStyle = chosen ? COLOR.copper : COLOR.own; c.stroke(); let path = this.paths.get(m.icon); if (!path) this.paths.set(m.icon, path = new Path2D(ICON[m.icon])); const s = u * .92 / 24; c.save(); c.translate(x - 12 * s, y - 12 * s); c.scale(s, s); c.fillStyle = COLOR.own; c.fill(path, 'evenodd'); c.restore(); }
    for (const p of f.packs) { c.beginPath(); c.rect(X(p.x) - q * .8, Y(p.z) - q * .8, q * 1.6, q * 1.6); c.fillStyle = COLOR.danger; c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#fff'; c.stroke(); }
    for (const p of [f.event, f.signal, f.drop]) if (p) diamond(X(p.x), Y(p.z), q, '#e8c25a', COLOR.ink);
    if (f.waypoint) diamond(X(f.waypoint.x), Y(f.waypoint.z), q * 1.15, COLOR.copper, '#fff');
    for (const text of texts) text();
    c.save(); c.translate(px, py); c.rotate(-f.yaw); c.shadowColor = '#000'; c.shadowBlur = 5; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -u * .85); c.lineTo(u * .6, u * .65); c.lineTo(0, u * .3); c.lineTo(-u * .6, u * .65); c.closePath(); c.fill(); c.shadowBlur = 0; c.lineJoin = 'round'; c.lineWidth = 1.6; c.strokeStyle = COLOR.ink; c.stroke(); c.restore();
    if (this.cross) { c.lineWidth = 2; for (const [style, o] of [['rgb(8 16 14 / 70%)', 1], ['#fff', 0]] as const) { c.strokeStyle = style; c.beginPath(); c.moveTo(w / 2 - u + o, h / 2 + o); c.lineTo(w / 2 + u + o, h / 2 + o); c.moveTo(w / 2 + o, h / 2 - u + o); c.lineTo(w / 2 + o, h / 2 + u + o); c.stroke(); } }
    // Scale bar
    const max = u * 12; let step = 20; for (const m of [20, 50, 100, 200, 500, 1000]) if (m * k <= max) step = m; const sc = this.source.root.querySelector<HTMLElement>('.scale')!; sc.querySelector('i')!.style.width = `${step * k}px`; sc.querySelector('span')!.textContent = `${step} m`;
  }
  /** Lit platforms and the head lamps of engines, only what stands above the ground. */
  private railLights(f: MapFrame): MapLight[] {
    if (!this.layers.rail) return [];
    return [...(this.source.rail?.stops ?? []).filter(s => !s.under || s.entrance).map(s => ({ ...(s.under ? { x: s.entrance!.x, z: s.entrance!.z } : { x: s.x, z: s.z }), kind: 'station' as const })), ...(f.rail?.trains ?? []).filter(t => t.beam && !t.under).map(t => ({ x: t.x, z: t.z, yaw: t.yaw + (t.beam === -1 ? Math.PI : 0), kind: 'beam' as const }))];
  }
  /** The land itself under all signs: surf, trees, buildings, the light of the hour, lamps and clouds. */
  private drawLand(pen: Pen, f: MapFrame, k: number, w: number, h: number): void {
    const { c, X, Y, u } = pen, near = k * 16 / u, live = f.live, sky = live?.sky, still = !live || live.still, time = still ? 0 : performance.now() / 1000, view = { x0: this.centre.x - w / 2 / k, x1: this.centre.x + w / 2 / k, z0: this.centre.z - h / 2 / k, z1: this.centre.z + h / 2 / k };
    if (this.layers.sky && sky) drawWaves(pen, this.painter.waves, view, near, time, sky.daylight);
    const began = performance.now(); this.cost.shown = 0; if (near > 2.6 && this.layers.biomes && this.source.plants) this.cost.shown = drawPlants(pen, this.plants ??= this.source.plants(), view, k); this.cost.plants = performance.now() - began;
    if (near > 1.8 && this.layers.places) for (const b of this.houses ??= this.source.buildings?.() ?? []) if (X(b.x) > -40 * k && Y(b.z) > -40 * k && X(b.x) < w + 40 * k && Y(b.z) < h + 40 * k) drawOutlines(pen, b.outlines);
    if (near > 1.2 && live) drawStructures(pen, live.structures, view);
    if (!sky) return; drawWash(c, sky, w, h); if (this.layers.sky) drawClouds(pen, sky, still ? { x: CLOUD_TILE * .3, z: 0 } : cloudDrift(time, sky.wind), near, w, h);
    const share = lampShare(sky.daylight); drawLights(pen, [...live!.lights, ...this.railLights(f)], k, share, time, w, h); if (near > 1.8) drawPower(pen, live!.lines, share);
  }
  /** Height numbers lie along the strong contour lines where nothing else is written. */
  private heights(c: CanvasRenderingContext2D, w: number, h: number, k: number, X: (x: number) => number, Y: (z: number) => number, free: (a: number, b: number, w: number, h: number) => boolean): void {
    const u = this.unit, { index } = contourInterval(k * 16 / u), put: { x: number; y: number; height: number }[] = []; c.font = `600 ${u * .82}px 'Barlow Condensed', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3;
    for (const l of this.painter.labels) {
      if (l.height % index) continue; const x = X(l.x), y = Y(l.z); if (x < u || y < u || x > w - u || y > h - u || put.some(p => Math.hypot(p.x - x, p.y - y) < u * (p.height === l.height ? 17 : 7)) || !free(x - u, y - u * .7, u * 2, u * 1.4)) continue;
      put.push({ x, y, height: l.height }); c.save(); c.translate(x, y); c.rotate(l.angle); c.strokeStyle = 'rgb(240 230 200 / 72%)'; c.strokeText(String(l.height), 0, 0); c.fillStyle = '#3c2a1a'; c.fillText(String(l.height), 0, 0); c.restore();
    }
  }
  private target(f: MapFrame): void {
    const S = this.source.size, t = f.waypoint, own = t && this.store.read().find(m => Math.hypot(m.x - t.x, m.z - t.z) < 1), near = t && this.source.pois.find(p => Math.hypot(p.position.x - t.x, p.position.z - t.z) < 45), zone = t && this.source.zones?.find(z => Math.hypot(z.position.x - t.x, z.position.z - t.z) < 14), stop = t && this.source.rail?.stops.find(s => Math.hypot((s.entrance ?? s).x - t.x, (s.entrance ?? s).z - t.z) < 3), sea = t && nameAtSea(t, this.source, this.cs), b = t ? bearing(f.player, t) : 0, dir = (d: number) => `${cardinal(d, this.cs)}, ${Math.round(d) % 360}°`, here = `${gridCell(f.player, S)}, ${dir(yawToHeading(f.yaw))}`;
    const row = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`, plain = (s: string) => s.replace(/[&<>"]/g, x => `&#${x.charCodeAt(0)};`);
    const html = `<span>${this.t('target')}</span><h3>${t ? own ? plain(own.name || this.unnamed(own)) : stop ? stop.name[this.cs ? 'cs' : 'en'] : near ? poiName(this.cs ? 'cs' : 'en', near.kind) : zone ? zone.name[this.cs ? 'cs' : 'en'] : sea ? sea : this.t('point') : this.t('noTarget')}</h3>${t ? `<dl>${row(this.t('distance'), `${Math.round(Math.hypot(t.x - f.player.x, t.z - f.player.z))} m`)}${row(this.t('direction'), dir(b))}${row(this.t('grid'), gridCell(t, S))}${row(this.t('you'), here)}</dl><button class="btn" data-map="clear">${this.t('clear')}</button>` : `<p>${this.t('noTargetHelp')}</p><dl>${row(this.t('you'), here)}</dl>`}`;
    if (html === this.card) return; this.card = html; const el = this.source.root.querySelector<HTMLElement>('.tgt')!;
    // Keep the clear button alive under the pointer: replace only the text when the shape is unchanged.
    const dd = el.querySelectorAll('dd'), tpl = document.createElement('div'); tpl.innerHTML = html; const nd = tpl.querySelectorAll('dd');
    if (dd.length && dd.length === nd.length && el.querySelector('h3')?.textContent === tpl.querySelector('h3')?.textContent) dd.forEach((e, i) => { e.textContent = nd[i]!.textContent; }); else el.innerHTML = html;
  }
}
