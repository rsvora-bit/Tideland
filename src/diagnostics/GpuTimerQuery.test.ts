import { describe, expect, it, vi } from 'vitest';
import { GpuTimerQuery } from './GpuTimerQuery';

function fixture(supported = true) {
  const queries: { available: boolean; result: number }[] = [];
  const ext = { TIME_ELAPSED_EXT: 0x88bf, GPU_DISJOINT_EXT: 0x8fbb };
  let disjoint = false;
  let contextLost = false;
  const gl = {
    QUERY_RESULT_AVAILABLE: 0x8867,
    QUERY_RESULT: 0x8866,
    getExtension: vi.fn(() => (supported ? ext : null)),
    createQuery: vi.fn(() => {
      const q = { available: false, result: 0 };
      queries.push(q);
      return q as unknown as WebGLQuery;
    }),
    beginQuery: vi.fn(),
    endQuery: vi.fn(),
    deleteQuery: vi.fn(),
    isContextLost: vi.fn(() => contextLost),
    getParameter: vi.fn((parameter: number) => (parameter === ext.GPU_DISJOINT_EXT ? disjoint : null)),
    getQueryParameter: vi.fn((query: WebGLQuery, parameter: number) => {
      const q = query as unknown as (typeof queries)[number];
      return parameter === 0x8867 ? q.available : q.result;
    }),
  } as unknown as WebGL2RenderingContext;
  return {
    gl,
    queries,
    setDisjoint(value: boolean) {
      disjoint = value;
    },
    setContextLost(value: boolean) {
      contextLost = value;
    },
  };
}

describe('GpuTimerQuery', () => {
  it('reports unsupported contexts without starting queries', () => {
    const f = fixture(false);
    const timer = new GpuTimerQuery(f.gl);
    expect(timer.supported).toBe(false);
    expect(timer.begin()).toBe(false);
    expect(timer.snapshot()).toMatchObject({ supported: false, state: 'unsupported', lastMs: null, p50Ms: null, p95Ms: null });
    expect(f.gl.createQuery).not.toHaveBeenCalled();
  });

  it('does not read results before availability, converts ns to ms, and reports rolling percentiles', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    expect(timer.snapshot().state).toBe('warming');
    expect(timer.begin()).toBe(true);
    timer.end();
    expect(timer.poll()).toBeNull();
    expect(f.gl.getQueryParameter).toHaveBeenCalledTimes(1);

    const durationsNs = [2_500_000, 1_000_000, 5_000_000, 2_000_000];
    f.queries[0]!.available = true;
    f.queries[0]!.result = durationsNs[0]!;
    expect(timer.poll()).toBe(2.5);
    expect(f.gl.deleteQuery).toHaveBeenCalledTimes(1);

    for (let i = 1; i < durationsNs.length; i++) {
      expect(timer.begin()).toBe(true);
      timer.end();
      f.queries[i]!.available = true;
      f.queries[i]!.result = durationsNs[i]!;
      expect(timer.poll()).toBe(durationsNs[i]! / 1_000_000);
    }

    expect(timer.snapshot()).toEqual({
      supported: true,
      state: 'valid',
      lastMs: 2,
      p50Ms: 2,
      p95Ms: 5, recentMs: 2.625,
      sampleCount: 4,
      pendingCount: 0,
      disjointCount: 0,
      droppedCount: 0,
      lostCount: 0,
    });
  });

  it('resets measurement windows non-blockingly and discards stale pending query results', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    timer.begin();
    timer.end();
    f.queries[0]!.available = true;
    f.queries[0]!.result = 2_500_000;
    expect(timer.poll()).toBe(2.5);
    timer.begin();
    timer.end();
    expect(timer.resetWindow()).toBe(true);
    expect(f.gl.deleteQuery).toHaveBeenCalledTimes(2);
    expect(timer.snapshot()).toMatchObject({state:'warming',lastMs:null,p50Ms:null,p95Ms:null,sampleCount:0,pendingCount:0});

    timer.begin();
    timer.end();
    f.queries[2]!.available = true;
    f.queries[2]!.result = 1_250_000;
    expect(timer.poll()).toBe(1.25);
    expect(timer.snapshot()).toMatchObject({state:'valid',lastMs:1.25,p50Ms:1.25,sampleCount:1});
  });

  it('can lower QA sampling frequency without counting intentionally skipped frames as drops', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    expect(timer.setSampleEveryFrames(2)).toBe(true);
    expect(timer.begin()).toBe(true);
    timer.end();
    expect(timer.begin()).toBe(false);
    expect(timer.begin()).toBe(true);
    timer.end();
    expect(timer.snapshot()).toMatchObject({pendingCount:2,droppedCount:0});
    expect(timer.setSampleEveryFrames(0)).toBe(false);
    expect(timer.setSampleEveryFrames(2.5)).toBe(false);
  });

  it('refuses to reset while a query is active or after context loss', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    expect(timer.begin()).toBe(true);
    expect(timer.resetWindow()).toBe(false);
    timer.end();
    f.setContextLost(true);
    expect(timer.resetWindow()).toBe(false);
    expect(timer.snapshot().state).toBe('lost');
    expect(f.gl.deleteQuery).not.toHaveBeenCalled();
  });

  it('discards all queued results and clears rolling samples when GPU disjoint flag is set', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    timer.begin();
    timer.end();
    f.queries[0]!.available = true;
    f.queries[0]!.result = 3_000_000;
    expect(timer.poll()).toBe(3);

    timer.begin();
    timer.end();
    f.setDisjoint(true);
    expect(timer.poll()).toBeNull();
    expect(timer.pendingCount).toBe(0);
    expect(f.gl.deleteQuery).toHaveBeenCalledTimes(2);
    expect(timer.snapshot()).toMatchObject({
      state: 'disjoint',
      lastMs: null,
      p50Ms: null,
      sampleCount: 0,
      disjointCount: 1,
    });

    f.setDisjoint(false);
    timer.begin();
    timer.end();
    f.queries[2]!.available = true;
    f.queries[2]!.result = 1_500_000;
    expect(timer.poll()).toBe(1.5);
    expect(timer.snapshot().state).toBe('valid');
  });

  it('abandons lost-context queries without issuing GL calls and allows a fresh helper after restoration', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    timer.begin();
    timer.end();
    f.setContextLost(true);
    expect(timer.poll()).toBeNull();
    expect(timer.pendingCount).toBe(0);
    expect(timer.snapshot()).toMatchObject({ state: 'lost', lostCount: 1, lastMs: null });
    expect(f.gl.getQueryParameter).not.toHaveBeenCalled();
    expect(f.gl.deleteQuery).not.toHaveBeenCalled();
    timer.handleContextLost();
    expect(timer.snapshot().lostCount).toBe(1);

    f.setContextLost(false);
    const restored = new GpuTimerQuery(f.gl);
    expect(restored.snapshot().state).toBe('warming');
    expect(restored.begin()).toBe(true);
    restored.end();
    expect(restored.pendingCount).toBe(1);
    restored.dispose();
  });

  it('drops an active query if context loss happens before end', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    timer.begin();
    f.setContextLost(true);
    timer.end();
    expect(timer.pendingCount).toBe(0);
    expect(timer.snapshot().state).toBe('lost');
    expect(f.gl.endQuery).not.toHaveBeenCalled();
    expect(f.gl.deleteQuery).not.toHaveBeenCalled();
    timer.dispose();
  });

  it('handles beginQuery throws safely without leaving active state', () => {
    const f = fixture();
    (f.gl.beginQuery as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
      throw new Error('driver busy');
    });
    const timer = new GpuTimerQuery(f.gl);
    expect(timer.begin()).toBe(false);
    expect(timer.pendingCount).toBe(0);
    expect(timer.snapshot().droppedCount).toBe(1);
    expect(f.gl.deleteQuery).toHaveBeenCalledOnce();
  });

  it('bounds outstanding work, counts dropped frames, and disposes idempotently', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    for (let i = 0; i < 4; i++) {
      expect(timer.begin()).toBe(true);
      timer.end();
    }
    expect(timer.begin()).toBe(false);
    expect(timer.snapshot().droppedCount).toBe(1);
    timer.dispose();
    timer.dispose();
    expect(timer.pendingCount).toBe(0);
    expect(f.gl.deleteQuery).toHaveBeenCalledTimes(4);
  });

  it('ends and deletes an active query during normal cleanup', () => {
    const f = fixture();
    const timer = new GpuTimerQuery(f.gl);
    expect(timer.begin()).toBe(true);
    timer.dispose();
    timer.dispose();
    expect(timer.pendingCount).toBe(0);
    expect(f.gl.endQuery).toHaveBeenCalledOnce();
    expect(f.gl.deleteQuery).toHaveBeenCalledOnce();
  });
});
