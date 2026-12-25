import { afterEach, describe, expect, it, vi } from 'vitest';
import { IslandMap } from '../../../src/survival/WorldSurvival';

/** Regression: the English footer hint must not reuse the Czech string. */
describe('IslandMap localized copy', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses English controls hint in English and Czech in Czech', () => {
    const copy = new Map<string, { textContent: string }>();
    const element = (): Record<string, unknown> => ({
      hidden: false, className: '', innerHTML: '', width: 0, height: 0,
      setAttribute: vi.fn(), append: vi.fn(), remove: vi.fn(),
      getContext: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(4) }) }),
      querySelector: (selector: string) => {
        if (!copy.has(selector)) copy.set(selector, { textContent: '', append: vi.fn() } as { textContent: string });
        return copy.get(selector);
      },
    });
    vi.stubGlobal('document', { documentElement: { lang: 'en' }, createElement: () => element() });
    vi.stubGlobal('window', { setTimeout: () => 1, clearTimeout: vi.fn() });
    const env = { terrain: { size: 960 }, heightAt: () => 0, biomeAt: () => 'FOREST' };
    const map = new IslandMap({ append: vi.fn() } as unknown as HTMLElement, { trails: [], pois: [], recyclers: [] } as never, env as never, vi.fn(), vi.fn());
    const hint = () => copy.get('[data-map-copy="controlsHint"]')?.textContent;
    expect(hint()).toBe('M MAP · ESC CLOSE');
    expect(copy.get('[data-map-copy="clearWaypoint"]')?.textContent).toBe('CLEAR WAYPOINT');
    map.setLanguage('cs');
    expect(hint()).toBe('M MAPA · ESC ZAVŘÍT');
    expect(copy.get('[data-map-copy="clearWaypoint"]')?.textContent).toBe('ZRUŠIT CÍL');
    map.setLanguage('en');
    expect(hint()).toBe('M MAP · ESC CLOSE');
    map.dispose();
  });
});
