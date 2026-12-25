/** Startup performance.mark/measure tracing active solely in dev and explicit QA builds. */

export const STARTUP_TRACE_ENABLED =
  (typeof import.meta !== 'undefined' && import.meta.env?.DEV === true) ||
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TIDELAND_QA === '1');

export type StartupTracePhase = 'boot' | 'init' | 'world' | 'warmup' | 'start' | 'play';

export interface StartupTraceSpan {
  name: string;
  phase: StartupTracePhase;
  startMs: number;
  endMs: number;
  durationMs: number;
  depth: number;
  meta?: Record<string, number | string | boolean>;
}

export interface StartupSnapshotStats {
  label: string;
  elapsedMs: number;
  heapUsedBytes: number | null;
  geometries: number;
  textures: number;
  programs: number;
}

export interface StartupTraceReport {
  enabled: boolean;
  timeOrigin: number;
  spans: StartupTraceSpan[];
  counters: Record<string, number>;
  snapshots: StartupSnapshotStats[];
  loadingStageRafWaitMs: number;
  loadingStageCount: number;
}

interface TraceState {
  origin: number;
  depth: number;
  spans: StartupTraceSpan[];
  counters: Record<string, number>;
  snapshots: StartupSnapshotStats[];
  loadingStageRafWaitMs: number;
  loadingStageCount: number;
  firstPlayingFrameRecorded: boolean;
}

const state: TraceState = {
  origin: typeof performance !== 'undefined' ? performance.now() : 0,
  depth: 0,
  spans: [],
  counters: {},
  snapshots: [],
  loadingStageRafWaitMs: 0,
  loadingStageCount: 0,
  firstPlayingFrameRecorded: false,
};

function recordPerformanceMeasure(name: string, startMark: string, endMark: string): void {
  if (!STARTUP_TRACE_ENABLED || typeof performance === 'undefined') return;
  try {
    performance.mark(endMark);
    performance.measure(`tideland:${name}`, startMark, endMark);
  } catch {
    // Performance APIs may clear marks in constrained environments.
  }
}

function nextMark(id: string): string {
  return `tideland:${id}:${state.spans.length}:${Math.round(performance.now() * 100)}`;
}

export function resetStartupTrace(): void {
  if (!STARTUP_TRACE_ENABLED) return;
  state.origin = performance.now();
  state.depth = 0;
  state.spans.length = 0;
  state.counters = {};
  state.snapshots.length = 0;
  state.loadingStageRafWaitMs = 0;
  state.loadingStageCount = 0;
  state.firstPlayingFrameRecorded = false;
}

export function addStartupCounter(name: string, delta: number): void {
  if (!STARTUP_TRACE_ENABLED) return;
  state.counters[name] = (state.counters[name] ?? 0) + delta;
}

export function recordLoadingStageYield(rafWaitMs: number): void {
  if (!STARTUP_TRACE_ENABLED) return;
  state.loadingStageCount += 1;
  state.loadingStageRafWaitMs += rafWaitMs;
}

export function recordStartupSnapshot(
  label: string,
  memory: { geometries: number; textures: number; programs: number }
): void {
  if (!STARTUP_TRACE_ENABLED) return;
  const heapUsedBytes =
    typeof performance !== 'undefined' && 'memory' in performance
      ? Number((performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize ?? Number.NaN)
      : Number.NaN;
  state.snapshots.push({
    label,
    elapsedMs: Number((performance.now() - state.origin).toFixed(2)),
    heapUsedBytes: Number.isFinite(heapUsedBytes) ? heapUsedBytes : null,
    geometries: memory.geometries,
    textures: memory.textures,
    programs: memory.programs,
  });
}

export interface SpanHandle {
  span: StartupTraceSpan;
  start: number;
  startMark: string;
}

export function beginSpan(
  name: string,
  phase: StartupTracePhase,
  meta?: Record<string, number | string | boolean>
): SpanHandle | null {
  if (!STARTUP_TRACE_ENABLED) return null;
  const startMark = nextMark(name);
  const start = performance.now();
  try {
    performance.mark(startMark);
  } catch {
    // Ignore mark quota errors.
  }
  const span: StartupTraceSpan = {
    name,
    phase,
    startMs: Number((start - state.origin).toFixed(2)),
    endMs: 0,
    durationMs: 0,
    depth: state.depth,
    meta: meta ? { ...meta } : undefined,
  };
  state.spans.push(span);
  state.depth++;
  return { span, start, startMark };
}

export function endSpan(handle: SpanHandle | null): void {
  if (!handle) return;
  state.depth = Math.max(0, state.depth - 1);
  const end = performance.now();
  handle.span.endMs = Number((end - state.origin).toFixed(2));
  handle.span.durationMs = Number((end - handle.start).toFixed(2));
  recordPerformanceMeasure(handle.span.name, handle.startMark, `${handle.startMark}:end`);
}

export function measureSync<T>(
  name: string,
  phase: StartupTracePhase,
  fn: () => T,
  meta?: Record<string, number | string | boolean>
): T {
  if (!STARTUP_TRACE_ENABLED) return fn();
  const startMark = nextMark(name);
  const start = performance.now();
  try {
    performance.mark(startMark);
  } catch {
    // Ignore mark quota errors.
  }
  const span: StartupTraceSpan = {
    name,
    phase,
    startMs: Number((start - state.origin).toFixed(2)),
    endMs: 0,
    durationMs: 0,
    depth: state.depth,
    meta: meta ? { ...meta } : undefined,
  };
  state.spans.push(span);
  state.depth++;
  try {
    return fn();
  } finally {
    state.depth = Math.max(0, state.depth - 1);
    const end = performance.now();
    span.endMs = Number((end - state.origin).toFixed(2));
    span.durationMs = Number((end - start).toFixed(2));
    recordPerformanceMeasure(name, startMark, `${startMark}:end`);
  }
}

export async function measureAsync<T>(
  name: string,
  phase: StartupTracePhase,
  fn: () => Promise<T>,
  meta?: Record<string, number | string | boolean>
): Promise<T> {
  if (!STARTUP_TRACE_ENABLED) return fn();
  const startMark = nextMark(name);
  const start = performance.now();
  try {
    performance.mark(startMark);
  } catch {
    // Ignore mark quota errors.
  }
  const span: StartupTraceSpan = {
    name,
    phase,
    startMs: Number((start - state.origin).toFixed(2)),
    endMs: 0,
    durationMs: 0,
    depth: state.depth,
    meta: meta ? { ...meta } : undefined,
  };
  state.spans.push(span);
  state.depth++;
  try {
    return await fn();
  } finally {
    state.depth = Math.max(0, state.depth - 1);
    const end = performance.now();
    span.endMs = Number((end - state.origin).toFixed(2));
    span.durationMs = Number((end - start).toFixed(2));
    recordPerformanceMeasure(name, startMark, `${startMark}:end`);
  }
}

export function setSpanMeta(name: string, meta: Record<string, number | string | boolean>): void {
  if (!STARTUP_TRACE_ENABLED) return;
  for (let i = state.spans.length - 1; i >= 0; i--) {
    if (state.spans[i]!.name === name) {
      state.spans[i]!.meta = { ...(state.spans[i]!.meta ?? {}), ...meta };
      return;
    }
  }
}

export function markFirstPlayingFrame(durationMs: number, drawCalls: number, triangles: number): void {
  if (!STARTUP_TRACE_ENABLED || state.firstPlayingFrameRecorded) return;
  state.firstPlayingFrameRecorded = true;
  const now = performance.now();
  state.spans.push({
    name: 'play.firstFrame',
    phase: 'play',
    startMs: Number((now - durationMs - state.origin).toFixed(2)),
    endMs: Number((now - state.origin).toFixed(2)),
    durationMs: Number(durationMs.toFixed(2)),
    depth: 0,
    meta: { drawCalls, triangles },
  });
}

export function startupTraceReport(): StartupTraceReport {
  return {
    enabled: STARTUP_TRACE_ENABLED,
    timeOrigin: typeof performance !== 'undefined' ? performance.timeOrigin : 0,
    spans: state.spans.map(span => ({ ...span, meta: span.meta ? { ...span.meta } : undefined })),
    counters: { ...state.counters },
    snapshots: state.snapshots.map(snapshot => ({ ...snapshot })),
    loadingStageRafWaitMs: Number(state.loadingStageRafWaitMs.toFixed(2)),
    loadingStageCount: state.loadingStageCount,
  };
}
