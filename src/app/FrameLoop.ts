/** Browser frame scheduling, independent from gameplay and Three.js. */
export type FrameCallback = (timestamp: number) => void;
export interface FrameLoopDriver {
  setAnimationLoop(callback: FrameCallback | null): void;
  now(): number;
  createChannel(): MessageChannel;
  /** The graphics card has not finished the last frame yet. */
  busy?(): boolean;
  /** Nothing would be gained by a frame between two screen refreshes (menu, loading). */
  idle?(): boolean;
  /** Draw as many frames as the hardware can, for a benchmark. */
  throughput?(): boolean;
  retry?(callback: () => void): void;
}
/**
 * A browser shows a canvas once per screen refresh: the picture that was drawn last before it. Every mode therefore draws one frame
 * in the refresh callback, so what reaches the screen always has the newest camera and evenly spaced time. With VSync off, spare
 * frames are added between two refreshes, but only when the graphics card is free and the frame will be done before the next one.
 */
export class FrameLoop {
  private mode: 'vsync' | 'uncapped' | null = null;
  private channel: MessageChannel | null = null;
  private generation = 0;
  /** The frame being drawn is one between two refreshes: only the next refresh decides what is shown. */
  spare = false;
  private limit = 0; private due = -Infinity;
  private refresh = -Infinity; private interval = 0; private cost = 0; private started = 0; private pending = false; private parked = false;
  constructor(private readonly driver: FrameLoopDriver, private readonly frame: FrameCallback, private readonly resetTiming: FrameCallback) {}

  /** `limit` is the highest frame rate, or 0 for none. */
  configure(vsync: boolean, limit = 0): void {
    const mode = vsync ? 'vsync' : 'uncapped';
    if (this.limit !== limit) { this.limit = limit; this.due = -Infinity; }
    if (this.mode === mode) return;
    this.stop(); this.spare = false;
    this.mode = mode; this.refresh = -Infinity; this.interval = 0; this.cost = 0; this.pending = false; this.parked = false; this.due = -Infinity;
    const generation = this.generation;
    this.resetTiming(this.driver.now());
    if (vsync) {
      this.driver.setAnimationLoop(timestamp => {
        if (this.generation === generation && this.take(timestamp)) this.frame(timestamp);
      });
      return;
    }
    // MessageChannel avoids timer clamping without promising display refresh rates.
    const channel = this.driver.createChannel();
    this.channel = channel;
    const post = (): void => { if (this.generation === generation) channel.port2.postMessage(0); };
    this.driver.setAnimationLoop(timestamp => {
      if (this.generation !== generation) return;
      const step = timestamp - this.refresh;
      // The shortest recent step is the refresh interval; a missed refresh must not stretch it.
      if (step > 1 && step < 100) this.interval = this.interval ? Math.min(step, this.interval * 1.02) : step;
      this.refresh = timestamp;
      if (this.take(timestamp)) this.draw(timestamp, false);
      if (this.generation === generation && this.parked) { this.parked = false; post(); }
    });
    channel.port1.onmessage = () => {
      if (this.generation !== generation) return;
      const now = this.driver.now();
      if (this.driver.busy?.()) { if (this.driver.retry) this.driver.retry(post); else this.parked = true; return; }
      if (this.pending) { this.pending = false; const cost = now - this.started; this.cost = this.cost ? this.cost + (cost - this.cost) * .2 : cost; }
      const next = this.refresh + this.interval;
      if (this.driver.idle?.() || !this.fits(now, next)) { this.parked = true; return; }
      // Never run the clock past the refresh that comes next, or that frame would have to stand still.
      this.draw(this.interval ? Math.min(now, next) : now, true);
      // A frame may itself switch settings. Never enqueue on a retired channel.
      post();
    };
    post();
  }

  private fits(now: number, next: number): boolean {
    // A limit at or below the screen's own rate is kept by the refresh callback alone; anything else would be uneven.
    if (this.limit && (!this.interval || 1000 / this.limit > this.interval * .95 || !this.take(now))) return false;
    return !this.interval || !!this.driver.throughput?.() || next - now > this.cost * 1.15 + .5;
  }
  private take(timestamp: number): boolean {
    if (!this.limit) return true;
    const step = 1000 / this.limit;
    if (timestamp < this.due - step * .1) return false;
    this.due = Math.max(this.due + step, timestamp + step * .5); return true;
  }
  private draw(timestamp: number, spare: boolean): void { this.spare = spare; this.started = this.driver.now(); this.pending = true; this.frame(timestamp); }

  stop(): void {
    this.generation++;
    this.mode = null;
    this.driver.setAnimationLoop(null);
    if (this.channel) {
      this.channel.port1.onmessage = null;
      this.channel.port1.close();
      this.channel.port2.close();
      this.channel = null;
    }
  }
}
