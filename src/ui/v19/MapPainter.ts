import { waveLines } from './mapLive';
import { contourLabels, paintRows, type ContourLabel, type MapTerrain, type MapWindow } from './mapRaster';

export interface MapPicture { view: MapWindow; image: CanvasImageSource }
interface Job { slot: 'whole' | 'close'; view: MapWindow }
const same = (a: MapWindow, b: MapWindow) => (Object.keys(a) as (keyof MapWindow)[]).every(k => a[k] === b[k]);

/**
 * Keeps two pictures of the terrain: the whole island, and the part on screen in exact screen pixels. A worker paints them, so the game
 * never waits. Without workers the same code paints in slices of a few milliseconds.
 */
export class MapPainter {
  whole: MapPicture | null = null; close: MapPicture | null = null; labels: ContourLabel[] = []; /** Lines of the surf, from deep to shallow water. */ waves: Float32Array[] = [];
  /** Counts finished pictures, so the map knows when to draw again. */
  version = 0;
  readonly stats = { engine: 'none', terrainMs: 0, wholeMs: 0, closeMs: 0, pictures: 0 };
  private worker: Worker | null = null; private terrain: MapTerrain | null = null; private busy: Job | null = null; private next = new Map<Job['slot'], MapWindow>(); private id = 0; private timer = 0; private disposed = false;
  constructor(private readonly source: () => MapTerrain) {}

  /** Reads the terrain once per world. */
  prepare(): void {
    if (this.terrain || this.disposed) return; const start = performance.now(); this.terrain = this.source(); this.stats.terrainMs = performance.now() - start;
    try {
      const worker = new Worker(new URL('./mapRaster.worker.ts', import.meta.url), { type: 'module' }); this.worker = worker; this.stats.engine = 'worker';
      worker.onmessage = (event: MessageEvent<{ labels?: ContourLabel[]; waves?: Float32Array[]; picture?: ImageBitmap; id?: number; ms?: number }>) => { const m = event.data; if (this.disposed) { m.picture?.close(); return; } if (m.labels) { this.labels = m.labels; this.version++; } if (m.waves) { this.waves = m.waves; this.version++; } if (m.picture) this.finish(m.picture, m.ms ?? 0); };
      worker.onerror = event => { event.preventDefault(); this.slices(); };
      worker.postMessage({ terrain: this.terrain });
    } catch { this.slices(); }
  }
  /** Asks for a picture; only the newest wish for each slot is painted. */
  want(slot: Job['slot'], view: MapWindow): void {
    const now = this.busy?.slot === slot ? this.busy.view : this[slot]?.view; if (now && same(now, view)) { this.next.delete(slot); return; } this.next.set(slot, view); this.start();
  }
  get working(): boolean { return !!this.busy || this.next.size > 0; }
  private start(): void {
    if (this.busy || this.disposed) return; this.prepare(); if (this.busy) return; const slot = this.next.has('whole') && !this.whole ? 'whole' : this.next.has('close') ? 'close' : this.next.has('whole') ? 'whole' : null; if (!slot) return;
    const view = this.next.get(slot)!; this.next.delete(slot); this.busy = { slot, view };
    if (this.worker) this.worker.postMessage({ draw: { id: ++this.id, view } }); else this.slice(view);
  }
  private finish(image: CanvasImageSource, ms: number): void {
    const job = this.busy; this.busy = null; if (!job) return; const old = this[job.slot]; this[job.slot] = { view: job.view, image }; (old?.image as ImageBitmap | undefined)?.close?.();
    this.stats[job.slot === 'whole' ? 'wholeMs' : 'closeMs'] = ms; this.stats.pictures++; this.version++; this.start();
  }
  /** The worker could not start: go on here, a few milliseconds at a time. */
  private slices(): void {
    this.worker?.terminate(); this.worker = null; if (this.disposed) return; this.stats.engine = 'slices';
    if (!this.labels.length) window.setTimeout(() => { if (!this.disposed && this.terrain) { this.labels = contourLabels(this.terrain); this.waves = waveLines(this.terrain); this.version++; } }, 0);
    if (this.busy) this.slice(this.busy.view);
  }
  private slice(view: MapWindow): void {
    const canvas = document.createElement('canvas'); canvas.width = view.width; canvas.height = view.height; const c = canvas.getContext('2d')!, image = c.createImageData(view.width, view.height); let row = 0, spent = 0;
    const step = () => { if (this.disposed || !this.terrain) return; const start = performance.now(); while (row < view.height && performance.now() - start < 7) { const to = Math.min(view.height, row + 6); paintRows(this.terrain, view, image.data, row, to); row = to; } spent += performance.now() - start; if (row < view.height) { this.timer = window.setTimeout(step, 4); return; } c.putImageData(image, 0, 0); this.finish(canvas, spent); };
    this.timer = window.setTimeout(step, 0);
  }
  dispose(): void { this.disposed = true; window.clearTimeout(this.timer); this.worker?.terminate(); this.worker = null; for (const p of [this.whole, this.close]) (p?.image as ImageBitmap | undefined)?.close?.(); this.whole = this.close = null; this.terrain = null; this.next.clear(); }
}
