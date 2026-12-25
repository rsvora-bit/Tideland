/** Pure heading helpers for the v0.19 compass and map. Degrees, 0 = north (−Z), 90 = east (+X). */
export const wrap360 = (deg: number): number => ((deg % 360) + 360) % 360;
/** Shortest signed turn from a to b, in (−180, 180]. */
export const turn = (a: number, b: number): number => { const d = wrap360(b - a); return d > 180 ? d - 360 : d; };
/** Frame-rate independent follow along the shortest arc, so 359° → 0° never spins back. The result is not wrapped. */
export const follow = (current: number, target: number, dt: number, rate = 26): number => current + turn(current, target) * (1 - Math.exp(-Math.max(0, dt) * rate));
export const bearing = (from: { x: number; z: number }, to: { x: number; z: number }): number => wrap360(Math.atan2(to.x - from.x, -(to.z - from.z)) * 180 / Math.PI);
export const yawToHeading = (yaw: number): number => wrap360(-yaw * 180 / Math.PI);
const CS = ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'], EN = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const cardinal = (deg: number, cs: boolean): string => (cs ? CS : EN)[Math.round(wrap360(deg) / 45) % 8]!;
/** Same 12 × 12 grid as the existing map. */
export const gridCell = (p: { x: number; z: number }, size: number): string => { const k = (v: number) => Math.max(0, Math.min(11, Math.floor((v / size + .5) * 12))); return `${String.fromCharCode(65 + k(p.x))}${k(p.z) + 1}`; };
