import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MARKER_LIMIT, MARKER_NAME, addMarker, cleanMarkers, markerName, type MapMarker } from '../../../src/survival/mapMarkers';
import { ensureProgression } from '../../../src/survival/progression';
import { GameSimulation } from '../../../src/simulation/GameSimulation';
import { loadGame, saveGame, validateGameState } from '../../../src/save/storage';

const good: MapMarker = { id: 1, x: 10, z: -20, name: 'Železo', icon: 'ore' };
describe('own map markers', () => {
  it('adds up to the limit with fresh numbers', () => {
    let list: MapMarker[] = []; for (let i = 0; i < MARKER_LIMIT; i++) list = addMarker(list, { x: i, z: 1.234 }).list; expect(list).toHaveLength(MARKER_LIMIT); expect(new Set(list.map(m => m.id)).size).toBe(MARKER_LIMIT); expect(list[0]!.z).toBe(1.2);
    expect(addMarker(list, { x: 0, z: 0 }).added).toBeNull(); expect(cleanMarkers([...list, { ...good, id: 99 }], 832)).toHaveLength(MARKER_LIMIT);
  });
  it('keeps names to one short line', () => { expect(markerName('  a\n\tb\u0000 ')).toBe('a b'); expect([...markerName('🏝'.repeat(60))]).toHaveLength(MARKER_NAME); expect(markerName(7)).toBe(''); });
  it('drops only what cannot be read', () => {
    expect(cleanMarkers('x', 832)).toEqual([]);
    expect(cleanMarkers([good, null, 5, { ...good }, { ...good, id: 2, x: NaN }, { ...good, id: 3, z: 900 }, { ...good, id: -1 }, { ...good, id: 4, icon: 'constructor', name: {} }], 832)).toEqual([good, { ...good, id: 4, icon: 'flag', name: '' }]);
  });
});
describe('own map markers in the save', () => {
  beforeEach(() => { const data = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } }); });
  afterEach(() => vi.unstubAllGlobals());
  it('survives saving and loading, and old saves stay without markers', () => {
    const state = new GameSimulation(7, { x: 0, y: 2, z: 0 }).state; ensureProgression(state); expect(saveGame(state)).toBe(true); expect(loadGame()?.progression?.mapMarkers).toBeUndefined();
    state.progression!.mapMarkers = [good]; expect(saveGame(state)).toBe(true); expect(loadGame()?.progression?.mapMarkers).toEqual([good]);
  });
  it('never refuses a world because of damaged markers', () => {
    const state = new GameSimulation(7, { x: 0, y: 2, z: 0 }).state; ensureProgression(state); (state.progression as unknown as Record<string, unknown>).mapMarkers = [good, { id: 'x' }, { ...good, id: 2, x: 1e9 }]; expect(validateGameState(state)).toBe(true); expect(saveGame(state)).toBe(true); expect(loadGame()?.progression?.mapMarkers).toEqual([good]);
    (state.progression as unknown as Record<string, unknown>).mapMarkers = 'broken'; expect(saveGame(state)).toBe(true); expect(loadGame()?.progression?.mapMarkers).toBeUndefined();
  });
});
