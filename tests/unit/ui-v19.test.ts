import { describe, expect, it } from 'vitest';
import { bearing, cardinal, follow, gridCell, turn, wrap360, yawToHeading } from '../../src/ui/v19/heading';
import { biomeText, CONTROLS, COPY, TIPS } from '../../src/ui/v19/copy';
import { HAMMER_CS, PANEL_COPY } from '../../src/ui/v19/panelCopy';
import { hammerText, sentence } from '../../src/ui/v19/PanelsV19';
import { DEFAULT_SETTINGS } from '../../src/config/balance';

describe('v0.19 compass and map maths', () => {
  it('turns along the shortest arc', () => { expect(turn(350, 10)).toBe(20); expect(turn(10, 350)).toBe(-20); expect(turn(0, 180)).toBe(180); expect(turn(-720, 5)).toBe(5); });
  it('follows through north without spinning back and never overshoots', () => {
    let v = 350, last = v; for (let i = 0; i < 120; i++) { v = follow(v, 10, 1 / 60); expect(v).toBeGreaterThanOrEqual(last); expect(v).toBeLessThanOrEqual(370 + 1e-9); last = v; } expect(wrap360(v)).toBeCloseTo(10, 3);
  });
  it('does not depend on the frame rate', () => { const run = (n: number) => { let v = 0; for (let i = 0; i < n; i++) v = follow(v, 90, .5 / n); return v; }; expect(run(15)).toBeCloseTo(run(120), 6); });
  it('uses the game axes: north is -Z, east is +X', () => { const o = { x: 0, z: 0 }; expect(bearing(o, { x: 0, z: -5 })).toBe(0); expect(bearing(o, { x: 5, z: 0 })).toBe(90); expect(yawToHeading(-Math.PI / 2)).toBeCloseTo(90); });
  it('names the winds in both languages', () => { expect(cardinal(359, false)).toBe('N'); expect(cardinal(45, true)).toBe('SV'); expect(cardinal(270, true)).toBe('Z'); });
  it('keeps the 12 x 12 grid', () => { expect(gridCell({ x: -600, z: -600 }, 1200)).toBe('A1'); expect(gridCell({ x: 600, z: 600 }, 1200)).toBe('L12'); });
});
describe('v0.19 copy', () => {
  it('has both languages everywhere', () => { for (const pair of [...Object.values(COPY), ...TIPS]) { expect(pair).toHaveLength(2); expect(pair.every(t => t.trim().length > 0)).toBe(true); } expect(biomeText('WETLAND / MARSH', true)).toBe('mokřad'); });
  it('lists only actions the game can bind', () => { for (const [keys] of CONTROLS) for (const m of keys.matchAll(/\{(\w+)\}/g)) expect(DEFAULT_SETTINGS.keybinds).toHaveProperty(m[1]!); });
});
describe('v0.19 panels', () => {
  it('turns capital labels into sentences and keeps abbreviations', () => { expect(sentence('VELIKOST HUD')).toBe('Velikost HUD'); expect(sentence('FOV SVĚTA')).toBe('FOV světa'); expect(sentence('SVĚTLO & STÍNY')).toBe('Světlo + stíny'); expect(sentence('Už hotovo')).toBe('Už hotovo'); });
  it('has both languages', () => { for (const p of Object.values(PANEL_COPY)) expect(p.every(t => t.length > 0)).toBe(true); });
  it('translates the maintenance panel only in Czech', () => { expect(hammerText('UPGRADE TO STONE', true)).toBe('VYLEPŠIT: KÁMEN'); expect(hammerText('REPAIR +63 HP', true)).toBe('OPRAVIT +63'); expect(hammerText('100 STONE ', true)).toBe('100 KÁMEN '); expect(hammerText('HOLD TO DEMOLISH', false)).toBe('HOLD TO DEMOLISH'); expect(HAMMER_CS.length).toBeGreaterThan(15); });
});
