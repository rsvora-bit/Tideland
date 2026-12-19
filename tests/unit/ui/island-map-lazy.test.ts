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
  });
  return { ctxCalls, timers, fakeImageData };
}

describe('IslandMap deferred progressive build (CP01-B1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defers 768x768 map pixel generation out of constructor and renders incrementally', () => {
    const { ctxCalls, timers } = stubDom();
    const parent = { append: vi.fn() } as unknown as HTMLElement;
    const map = new IslandMap(parent, fakeWorld() as never, fakeEnv() as never, vi.fn(), vi.fn());

    expect(map.getBaseBuildProgressForTest()).toEqual({ nextRow: 0, totalRows: 768, ready: false });
    expect(ctxCalls).toHaveLength(0);
    expect(timers.size).toBe(1);

    // Advance chunked rows incrementally cleanly.
    expect(map.advanceBaseBuild(192)).toBe(false);
    expect(map.getBaseBuildProgressForTest()).toEqual({ nextRow: 192, totalRows: 768, ready: false });
    expect(ctxCalls).toHaveLength(0);

    // Opening early synchronously completes only remaining rows once.
    map.show();
    expect(map.isOpen).toBe(true);
    expect(map.getBaseBuildProgressForTest()).toEqual({ nextRow: 768, totalRows: 768, ready: true });
    expect(ctxCalls).toEqual(['putImageData']);

    // Reopening does not rebuild.
    map.close();
    map.show();
    expect(ctxCalls).toEqual(['putImageData']);

    map.dispose();
    expect(timers.size).toBe(0);
  });

  it('cancels pending background slices cleanly when disposed before completion', () => {
    const { timers } = stubDom();
    const parent = { append: vi.fn() } as unknown as HTMLElement;
    const map = new IslandMap(parent, fakeWorld() as never, fakeEnv() as never, vi.fn(), vi.fn());
    expect(timers.size).toBe(1);
    map.dispose();
    expect(timers.size).toBe(0);
    expect(map.advanceBaseBuild(100)).toBe(false);
  });
});
