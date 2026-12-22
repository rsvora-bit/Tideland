/**
 * The picture behind the loading screen. It is on the page before any script runs (`#boot` in index.html), starts to move once
 * its worker is ready, and dissolves into the live scene when loading ends. The worker and its context live only that long.
 */
export class LoadingVeil {
  private readonly veil: HTMLElement; private worker: Worker | null = null; private timer = 0; private readonly observer: ResizeObserver;
  constructor(host: HTMLElement, private readonly url: (file: string) => string, private readonly still: () => boolean) {
    this.veil = document.createElement('div'); this.veil.className = 'v19-veil'; this.veil.setAttribute('aria-hidden', 'true'); this.veil.style.backgroundImage = `url("${url('coast.webp')}")`; host.prepend(this.veil);
    // Keep the page's own first picture until this one is decoded, so there is no dark frame between them.
    const picture = new Image(); picture.src = url('coast.webp'); void picture.decode().catch(() => undefined).then(() => requestAnimationFrame(() => document.getElementById('boot')?.remove()));
    this.observer = new ResizeObserver(() => { this.worker?.postMessage({ size: this.size() }); }); this.observer.observe(this.veil);
  }
  /** True while any part of the veil still covers the world. */
  get covers(): boolean { return !this.veil.hidden; }
  private size(): [number, number] { const w = Math.max(1, this.veil.clientWidth || innerWidth), h = Math.max(1, this.veil.clientHeight || innerHeight), scale = Math.min(devicePixelRatio || 1, 1920 / w); return [Math.round(w * scale), Math.round(h * scale)]; }
  show(): void {
    window.clearTimeout(this.timer); this.veil.hidden = false; this.veil.classList.remove('leaving'); if (this.worker || this.still()) return;
    const canvas = document.createElement('canvas'); if (!('transferControlToOffscreen' in canvas) || typeof Worker === 'undefined') return;
    try {
      const worker = new Worker(new URL('./loadingArt.worker.ts', import.meta.url), { type: 'module' }), surface = canvas.transferControlToOffscreen(); this.worker = worker; this.veil.append(canvas);
      worker.onmessage = () => canvas.classList.add('on'); worker.onerror = () => { if (this.worker === worker) this.stop(); };
      worker.postMessage({ size: this.size() }); worker.postMessage({ canvas: surface, art: this.url('coast.webp'), mask: this.url('coast-mask.webp') }, [surface]);
    } catch (error) { console.warn('The loading picture stays still.', error); this.stop(); }
  }
  hide(): void { if (this.veil.hidden || this.veil.classList.contains('leaving')) return; this.veil.classList.add('leaving'); this.timer = window.setTimeout(() => { this.veil.hidden = true; this.stop(); }, 700); }
  private stop(): void { this.worker?.terminate(); this.worker = null; this.veil.querySelector('canvas')?.remove(); }
}
