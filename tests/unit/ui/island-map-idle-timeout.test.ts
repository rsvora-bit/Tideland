import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IslandMap } from '../../../src/survival/WorldSurvival';

function fakeEnv() {
  return {
    terrain: { size: 960, generation: 5, slopeAt: () => 0.1, climateAt: () => ({ temperature: 0.5, moisture: 0.5, elevation: 0.2, roughness: 0.2, coast: 0.2 }) },
    heightAt: (x: number, z: number) => (Math.hypot(x, z) < 200 ? 12 : -4),
    biomeAt: () => 'FOREST',
  };
}

function fakeWorld() {
  return {
    trails: [[{ x: -10, y: 12, z: -10 }, { x: 20, y: 12, z: 20 }]],
    pois: [{ name: 'Harbor', position: { x: 10, y: 12, z: 10 } }],
    recyclers: [{ x: 30, y: 12, z: 30 }],
  };
}

function stubDom() {
  const ctxCalls: string[] = [];
  const fakeImageData = { data: new Uint8ClampedArray(768 * 768 * 4), width: 768, height: 768 };
  const makeCtx = () => ({
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    font: '',
    createImageData: () => fakeImageData,
    putImageData: vi.fn(() => { ctxCalls.push('putImageData'); }),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    strokeText: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    measureText: (t: string) => ({ width: t.length * 6 }),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
  });
  const makeElement = (tag: string): Record<string, unknown> => {
    const attrs: Record<string, string> = {};
    const el: Record<string, unknown> = {
      tagName: tag.toUpperCase(),
      hidden: false,
      className: '',
      innerHTML: '',
      textContent: '',
      width: 0,
      height: 0,
      children: [] as unknown[],
      setAttribute: (k: string, v: string) => { attrs[k] = v; },
      getAttribute: (k: string) => attrs[k] ?? null,
      append: (...args: unknown[]) => { (el.children as unknown[]).push(...args); },
      remove: vi.fn(),
      getContext: () => makeCtx(),
      querySelector: () => makeElement('span'),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 768, height: 768 }),
    };
    return el;
  };
  const timers = new Map<number, () => void>();
  const idle = new Map<number, { fn: IdleRequestCallback; options?: IdleRequestOptions }>();
  let nextTimer = 1;
  vi.stubGlobal('document', {
    documentElement: { lang: 'en' },
    createElement: (tag: string) => makeElement(tag),
  });
  vi.stubGlobal('window', {
    setTimeout: (fn: () => void) => {
      const id = nextTimer++;
      timers.set(id, fn);
      return id;
    },
    clearTimeout: (id: number) => { timers.delete(id); },
    requestIdleCallback: (fn: IdleRequestCallback, options?: IdleRequestOptions) => {
      const id = nextTimer++;
      idle.set(id, { fn, options });
      return id;
    },
    cancelIdleCallback: (id: number) => { idle.delete(id); },
  });
  return { ctxCalls, timers, idle, fakeImageData };
}

describe('IslandMap background build without idle time (vsync off / uncapped frame rate)', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it('requests idle slices with a timeout and still completes when the browser is never idle', () => {
    const { timers, idle, ctxCalls } = stubDom();
    const parent = { append: vi.fn() } as unknown as HTMLElement;
    const map = new IslandMap(parent, fakeWorld() as never, fakeEnv() as never, vi.fn(), vi.fn());

    // Initial delay timer queues the first idle request.
    const [delayId, delay] = [...timers.entries()][0]!;
    timers.delete(delayId);
    delay();
    expect(idle.size).toBe(1);

    let slices = 0;
    while (idle.size && slices < 2000) {
      const [id, request] = [...idle.entries()][0]!;
      // A starved idle queue must be bounded by a timeout so the build cannot stall forever.
      expect(request.options?.timeout).toBeGreaterThan(0);
      expect(request.options?.timeout).toBeLessThanOrEqual(1000);
      idle.delete(id);
      const before = map.getBaseBuildProgressForTest().nextRow;
      request.fn({ didTimeout: true, timeRemaining: () => 0 } as IdleDeadline);
      const after = map.getBaseBuildProgressForTest().nextRow;
      // Forced (timed-out) slices stay small to keep each frame short.
      expect(after - before).toBeLessThanOrEqual(8);
      slices += 1;
    }
    expect(map.getBaseBuildProgressForTest().ready).toBe(true);
    expect(ctxCalls).toEqual(['putImageData']);
    expect(idle.size).toBe(0);
    map.dispose();
  });
});
