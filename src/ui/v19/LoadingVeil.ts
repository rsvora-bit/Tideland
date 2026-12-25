export type PictureKind = 'coast' | 'forest';
/**
 * The living picture behind the loading screen and the main menu. It is on the page before any script runs (`#boot` in index.html),
 * starts to move once its worker is ready, stays the same picture from loading to menu, and dissolves into the world when a game
 * starts. It runs on its own thread, so building the island or opening a menu page cannot make the water stutter. The worker and
 * its context live only while the picture is on screen.
 */
export class LoadingVeil {
  private readonly veil: HTMLElement; private worker: Worker | null = null; private timer = 0; private readonly observer: ResizeObserver;
  private kind: PictureKind = 'coast'; private wanted = true; /** The graphics cannot move the picture and load the game at once; it stays still until the page is reloaded. */ private tooSlow = false;
  /** The hour and the weather of the picture go on where they were, also after a setting was changed or a game was left. */
  private age = 0; private started = 0; private idle = 0; private calm = false;
  private readonly stir = (): void => { if (this.calm) { this.calm = false; this.worker?.postMessage({ calm: false }); } window.clearTimeout(this.idle); this.idle = window.setTimeout(() => { this.calm = true; this.worker?.postMessage({ calm: true }); }, 45000); };
  constructor(host: HTMLElement, private readonly url: (file: string) => string, private readonly still: () => boolean) {
    this.veil = document.createElement('div'); this.veil.className = 'v19-veil'; this.veil.setAttribute('aria-hidden', 'true'); this.veil.style.backgroundImage = `url("${url('coast.webp')}")`; host.prepend(this.veil);
    // Keep the page's own first picture until this one is decoded, so there is no dark frame between them.
    const picture = new Image(); picture.src = url('coast.webp'); void picture.decode().catch(() => undefined).then(() => requestAnimationFrame(() => document.getElementById('boot')?.remove()));
    this.observer = new ResizeObserver(() => { this.worker?.postMessage({ size: this.size() }); }); this.observer.observe(this.veil); for (const type of ['pointermove', 'keydown', 'pointerdown'] as const) window.addEventListener(type, this.stir, { passive: true }); this.stir();
  }
  /** True while any part of the veil still covers the world. */
  get covers(): boolean { return !this.veil.hidden; }
  /** True while the world behind is completely hidden, so it does not have to be drawn. */
  get opaque(): boolean { return this.wanted && !this.veil.hidden; }
  // The picture is 2880 pixels wide; a canvas up to that width stays as sharp as the source.
  private size(): [number, number] { const w = Math.max(1, this.veil.clientWidth || innerWidth), h = Math.max(1, this.veil.clientHeight || innerHeight), scale = Math.min(devicePixelRatio || 1, 2880 / w); return [Math.round(w * scale), Math.round(h * scale)]; }
  /** Shows a picture, or null to let the world through. Repeated calls are free. `front` puts it above everything but the loading screen. */
  show(kind: PictureKind | null, front = false): void {
    this.veil.classList.toggle('front', front); if (kind === null) { this.hide(); return; }
    window.clearTimeout(this.timer); this.wanted = true; this.veil.hidden = false; this.veil.classList.remove('leaving');
    if (kind !== this.kind) { this.kind = kind; this.stop(); this.veil.style.backgroundImage = `url("${this.url(`${kind}.webp`)}")`; }
    if (this.tooSlow || this.still()) { this.stop(); return; } if (!this.worker) this.start();
  }
  private start(): void {
    const canvas = document.createElement('canvas'); if (!('transferControlToOffscreen' in canvas) || typeof Worker === 'undefined') return;
    try {
      const worker = new Worker(new URL('./loadingArt.worker.ts', import.meta.url), { type: 'module' }), surface = canvas.transferControlToOffscreen(); this.worker = worker; this.veil.append(canvas);
      worker.onmessage = (event: MessageEvent<'shown' | 'still' | { rate: number; detail: number }>) => { if (event.data === 'shown') canvas.classList.add('on'); else if (event.data === 'still') { if (this.worker === worker) { this.tooSlow = true; this.stop(); } } else { canvas.dataset.rate = String(event.data.rate); canvas.dataset.detail = String(event.data.detail); } }; worker.onerror = () => { if (this.worker === worker) this.stop(); };
      worker.postMessage({ size: this.size() }); worker.postMessage({ canvas: surface, art: this.url(`${this.kind}.webp`), mask: this.url(`${this.kind}-mask.webp`), age: this.age, horizon: this.kind === 'coast' ? .402 : .36 }, [surface]); worker.postMessage({ calm: this.calm }); this.started = performance.now();
    } catch (error) { console.warn('The loading picture stays still.', error); this.stop(); }
  }
  private hide(): void { this.wanted = false; if (this.veil.hidden || this.veil.classList.contains('leaving')) return; this.veil.classList.add('leaving'); this.timer = window.setTimeout(() => { this.veil.hidden = true; this.stop(); }, 700); }
  private stop(): void { if (this.worker) this.age += (performance.now() - this.started) / 1000; this.worker?.terminate(); this.worker = null; this.veil.querySelector('canvas')?.remove(); }
}
