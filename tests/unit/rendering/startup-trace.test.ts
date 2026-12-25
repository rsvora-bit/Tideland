import { describe, expect, it } from 'vitest';
import {
  addStartupCounter,
  beginSpan,
  endSpan,
  markFirstPlayingFrame,
  measureAsync,
  measureSync,
  recordLoadingStageYield,
  recordStartupSnapshot,
  resetStartupTrace,
  setSpanMeta,
  startupTraceReport,
} from '../../../src/benchmark/startupTrace';

describe('startupTrace', () => {
  it('records nested sync/async spans, counters, snapshots, and first playing frame once', async () => {
    resetStartupTrace();
    const root = beginSpan('app.init', 'init');
    const nested = measureSync('world.env', 'world', () => 42, { seed: 731942 });
    expect(nested).toBe(42);
    await measureAsync('warmup.compileAsync', 'warmup', async () => Promise.resolve());
    setSpanMeta('warmup.compileAsync', { timedOut: false, programsAfter: 46 });
    endSpan(root);

    addStartupCounter('mat.stoneMaterial', 5);
    recordLoadingStageYield(12.5);
    recordLoadingStageYield(7.5);
    recordStartupSnapshot('after-warmUpWorld', { geometries: 464, textures: 75, programs: 101 });
    markFirstPlayingFrame(31.2, 360, 2387504);
    markFirstPlayingFrame(10.0, 360, 2387504);

    const report = startupTraceReport();
    expect(report.enabled).toBe(true);
    expect(report.counters['mat.stoneMaterial']).toBe(5);
    expect(report.loadingStageCount).toBe(2);
    expect(report.loadingStageRafWaitMs).toBeCloseTo(20, 5);
    expect(report.snapshots).toHaveLength(1);
    expect(report.snapshots[0]).toMatchObject({ label: 'after-warmUpWorld', geometries: 464, textures: 75, programs: 101 });

    const names = report.spans.map(s => s.name);
    expect(names).toEqual(['app.init', 'world.env', 'warmup.compileAsync', 'play.firstFrame']);
    expect(report.spans[1]?.depth).toBe(1);
    expect(report.spans[2]?.meta).toMatchObject({ timedOut: false, programsAfter: 46 });
    expect(report.spans[3]?.durationMs).toBeCloseTo(31.2, 1);
  });
});
