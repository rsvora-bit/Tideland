/**
 * Non-blocking WebGL2 GPU timer query helper.
 * Results are collected only after QUERY_RESULT_AVAILABLE becomes true.
 * Never calls gl.finish() or synchronously waits for the GPU.
 */
type TimerExtension = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };
type PendingQuery = { query: WebGLQuery };

export type GpuTimerState = 'unsupported' | 'warming' | 'valid' | 'disjoint' | 'lost';

export interface GpuTimerSnapshot {
  supported: boolean;
  state: GpuTimerState;
  lastMs: number | null;
  /** Mean of the newest 30 samples: calm enough to read, quick enough to follow a turn of the head. */
  recentMs: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  sampleCount: number;
  pendingCount: number;
  disjointCount: number;
  droppedCount: number;
  lostCount: number;
}

function percentile(sorted: readonly number[], p: number): number | null {
  if (!sorted.length) return null;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index]!;
}

export class GpuTimerQuery {
  private readonly extension: TimerExtension | null;
  private active: WebGLQuery | null = null;
  private readonly pending: PendingQuery[] = [];
  private readonly samples: number[] = [];
  private closed = false;
  private lost = false;
  private state: GpuTimerState;
  private lastMs: number | null = null;
  private disjointCount = 0;
  private droppedCount = 0;
  private lostCount = 0;
  private readonly maxPending = 4;
  private readonly maxSamples = 120;
  private sampleEveryFrames = 1;
  private frameSequence = 0;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.extension = gl.isContextLost()
      ? null
      : (gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension | null);
    this.state = this.extension ? 'warming' : 'unsupported';
  }

  get supported(): boolean {
    return this.extension !== null;
  }

  get pendingCount(): number {
    return this.pending.length + (this.active ? 1 : 0);
  }

  /** Reduces diagnostic query overhead for controlled QA sampling only. */
  setSampleEveryFrames(frames: number): boolean {
    if (this.closed || this.active || !Number.isInteger(frames) || frames < 1 || frames > 120) return false;
    this.sampleEveryFrames = frames;
    this.frameSequence = 0;
    return true;
  }

  /** Starts an independent measurement window without blocking on the GPU. */
  resetWindow(): boolean {
    if (this.closed || this.active) return false;
    if (this.gl.isContextLost()) {
      this.abandonLostContextQueries();
      return false;
    }
    for (const entry of this.pending) this.gl.deleteQuery(entry.query);
    this.pending.length = 0;
    this.samples.length = 0;
    this.lastMs = null;
    this.state = this.extension ? 'warming' : 'unsupported';
    return true;
  }

  private abandonLostContextQueries(): void {
    this.active = null;
    this.pending.length = 0;
    this.samples.length = 0;
    this.lastMs = null;
    if (!this.lost) {
      this.lost = true;
      this.lostCount++;
    }
    this.state = 'lost';
  }

  begin(): boolean {
    const extension = this.extension;
    if (this.closed || !extension || this.active) return false;
    this.frameSequence++;
    if ((this.frameSequence - 1) % this.sampleEveryFrames !== 0) return false;
    if (this.gl.isContextLost()) {
      this.abandonLostContextQueries();
      return false;
    }
    if (this.pending.length >= this.maxPending) {
      this.droppedCount++;
      return false;
    }
    const query = this.gl.createQuery();
    if (!query) {
      this.droppedCount++;
      return false;
    }
    try {
      this.gl.beginQuery(extension.TIME_ELAPSED_EXT, query);
      this.active = query;
      return true;
    } catch {
      this.droppedCount++;
      if (!this.gl.isContextLost()) this.gl.deleteQuery(query);
      return false;
    }
  }

  end(): void {
    if (!this.active || !this.extension) return;
    if (this.gl.isContextLost()) {
      this.abandonLostContextQueries();
      return;
    }
    try {
      this.gl.endQuery(this.extension.TIME_ELAPSED_EXT);
      this.pending.push({ query: this.active });
    } catch {
      this.droppedCount++;
      if (!this.gl.isContextLost()) this.gl.deleteQuery(this.active);
    } finally {
      this.active = null;
    }
  }

  /** Polls without waiting. Returns the oldest completed GPU duration in ms. */
  poll(): number | null {
    const extension = this.extension;
    if (this.closed || !extension) return null;
    if (this.gl.isContextLost()) {
      this.abandonLostContextQueries();
      return null;
    }
    if (this.gl.getParameter(extension.GPU_DISJOINT_EXT)) {
      for (const entry of this.pending) this.gl.deleteQuery(entry.query);
      this.pending.length = 0;
      this.samples.length = 0;
      this.lastMs = null;
      this.disjointCount++;
      this.state = 'disjoint';
      return null;
    }
    const entry = this.pending[0];
    if (!entry || !this.gl.getQueryParameter(entry.query, this.gl.QUERY_RESULT_AVAILABLE)) {
      return null;
    }
    this.pending.shift();
    const nanoseconds = Number(this.gl.getQueryParameter(entry.query, this.gl.QUERY_RESULT));
    this.gl.deleteQuery(entry.query);
    if (!Number.isFinite(nanoseconds) || nanoseconds < 0) {
      this.droppedCount++;
      return null;
    }
    const ms = nanoseconds / 1_000_000;
    this.lastMs = ms;
    this.samples.push(ms);
    if (this.samples.length > this.maxSamples) this.samples.shift();
    this.state = 'valid';
    return ms;
  }

  snapshot(): GpuTimerSnapshot {
    const sorted = this.samples.length ? [...this.samples].sort((a, b) => a - b) : [];
    return {
      supported: this.extension !== null,
      state: this.state,
      lastMs: this.lastMs,
      recentMs: this.samples.length ? this.samples.slice(-30).reduce((sum, ms) => sum + ms, 0) / Math.min(30, this.samples.length) : null,
      p50Ms: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      sampleCount: this.samples.length,
      pendingCount: this.pendingCount,
      disjointCount: this.disjointCount,
      droppedCount: this.droppedCount,
      lostCount: this.lostCount,
    };
  }

  handleContextLost(): void {
    this.closed = true;
    this.abandonLostContextQueries();
  }

  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.gl.isContextLost()) {
      this.abandonLostContextQueries();
      return;
    }
    if (this.active) {
      if (this.extension) this.gl.endQuery(this.extension.TIME_ELAPSED_EXT);
      this.gl.deleteQuery(this.active);
      this.active = null;
    }
    for (const entry of this.pending) this.gl.deleteQuery(entry.query);
    this.pending.length = 0;
  }
}
