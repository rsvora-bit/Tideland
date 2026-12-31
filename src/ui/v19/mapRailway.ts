/** The railway on the island map: what it is drawn from, its lines and signs, and the card of a station. */
type P = { x: number; z: number };
type Name = { en: string; cs: string };
export type MapSide = 'surface' | 'under';
export interface MapStop extends P { id: string; at: number; under: boolean; name: Name; /** Turn-out beside the platform. */ twin: boolean; terminal: boolean; lot: boolean; /** Middle of the house over the stairs. */ entrance: P | null; /** Metres from the ground at the entrance to the rails. */ depth: number; /** On the line of the deep metro. */ deep?: boolean; /** The older station its stairs begin in. */ link?: string }
/** Built once per world from the same line the rails, the trains and the points use. */
export interface MapRailway {
  length: number; /** Length of the deep metro, if the map shows both lines. */ deep?: number; runs: readonly { under: boolean; bridge: boolean; points: readonly P[] }[]; sidings: readonly { under: boolean; points: readonly P[] }[];
  /** Points: the k-th siding, its start (0) or end (1), and a spot on each of the two ways. */
  switches: readonly (P & { siding: number; end: 0 | 1; under: boolean; main: P; aside: P })[]; portals: readonly P[]; stops: readonly MapStop[];
}
export interface MapTrain extends P { yaw: number; under: boolean; engine: boolean; /** Way of the lit head lamp along `yaw`, 0 when it is dark. */ beam?: 1 | -1 | 0; cars: number; name: Name; mine: boolean }
/** What moves: trains and points. */
export interface RailFrame { trains: readonly MapTrain[]; points: readonly (readonly [boolean, boolean])[] }
export interface Pen { c: CanvasRenderingContext2D; X: (x: number) => number; Y: (z: number) => number; /** Pixels of the interface text. */ u: number; wide: number; ink: string }

export const RAIL_LIGHT = '#f4f1e4', METRO_BLUE = '#8fc4ea', LINK = '#e9c77b';
const trace = ({ c, X, Y }: Pen, points: readonly P[]): void => { c.beginPath(); points.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.stroke(); };

/** Lines first, so every sign lies above them. The map of the surface shows no tunnel, the one below the ground nothing but tunnels. */
export function drawRails(pen: Pen, rail: MapRailway, side: MapSide, show: { rail: boolean; metro: boolean }): void {
  const { c, wide, ink } = pen, below = side === 'under';
  for (const run of [...rail.runs, ...rail.sidings.map(s => ({ ...s, bridge: false, siding: true }))]) {
    if (run.under !== below || !(below ? show.metro : show.rail)) continue; const extra = 'siding' in run;
    c.setLineDash([]); c.strokeStyle = ink; c.lineWidth = (below ? 8.4 : 5.2) * wide * (extra ? .72 : 1);
    if (run.bridge && !below) { c.lineWidth = 9 * wide; c.strokeStyle = '#d9d3bd'; c.lineCap = 'butt'; trace(pen, run.points); c.lineWidth = 6.4 * wide; c.strokeStyle = ink; trace(pen, run.points); c.lineCap = 'round'; }
    else trace(pen, run.points);
    c.strokeStyle = run.under ? METRO_BLUE : RAIL_LIGHT; c.lineWidth = (below ? 5 : 2.4) * wide * (extra ? .72 : 1);
    if (!below) c.setLineDash([8 * wide, 6 * wide]); trace(pen, run.points);
  }
  c.setLineDash([]);
}
/** Passages of a cave or an old mine. */
export function drawPassages({ c, X, Y, wide, ink }: Pen, runs: readonly (readonly P[])[], k: number): void {
  for (const [style, width] of [[ink, Math.max(7 * wide, 3.6 * k)], ['#c9a878', Math.max(4 * wide, 2.6 * k)]] as const) for (const run of runs) { c.strokeStyle = style; c.lineWidth = width; c.beginPath(); run.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.stroke(); }
}
/** The way from a platform to the house at the surface. */
export function drawLinks({ c, X, Y, wide, ink }: Pen, rail: MapRailway): void {
  for (const s of rail.stops) if (s.entrance) for (const [style, width] of [[ink, 4.4], [LINK, 2]] as const) { c.strokeStyle = style; c.lineWidth = width * wide; c.setLineDash([2 * wide, 4.6 * wide]); c.beginPath(); c.moveTo(X(s.x), Y(s.z)); c.lineTo(X(s.entrance.x), Y(s.entrance.z)); c.stroke(); } c.setLineDash([]);
}
/** Mouth of a tunnel: an arch. */
export function drawPortal({ c, ink }: Pen, x: number, y: number, s: number): void { c.beginPath(); c.moveTo(x - s, y + s * .7); c.lineTo(x - s, y); c.arc(x, y, s, Math.PI, 0); c.lineTo(x + s, y + s * .7); c.closePath(); c.fillStyle = ink; c.fill(); c.lineWidth = 2; c.strokeStyle = METRO_BLUE; c.stroke(); }
/** Entrance house of the metro. */
export function drawEntrance({ c, ink }: Pen, x: number, y: number, s: number): void { c.beginPath(); c.rect(x - s, y - s, s * 2, s * 2); c.fillStyle = '#1d4256'; c.fill(); c.lineWidth = 2; c.strokeStyle = ink; c.stroke(); c.fillStyle = '#f2d48a'; c.font = `700 ${s * 1.7}px 'Barlow Condensed', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', x, y + s * .1); }
export function drawStop({ c, ink }: Pen, x: number, y: number, s: number, under: boolean, chosen: boolean): void { c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = under ? METRO_BLUE : RAIL_LIGHT; c.fill(); c.lineWidth = 2.4; c.strokeStyle = ink; c.stroke(); if (chosen) { c.beginPath(); c.arc(x, y, s * 1.65, 0, 7); c.strokeStyle = '#d98f62'; c.lineWidth = 2.6; c.stroke(); } }
/** Points: a dot and a short bar along the way they lead to now. */
export function drawSwitch({ c, X, Y, u, ink }: Pen, s: MapRailway['switches'][number], aside: boolean): void {
  const x = X(s.x), y = Y(s.z), to = aside ? s.aside : s.main, dx = X(to.x) - x, dy = Y(to.z) - y, l = Math.hypot(dx, dy) || 1, r = u * .95;
  for (const [style, width] of [[ink, u * .42], [aside ? '#e8c25a' : '#9dbe92', u * .2]] as const) { c.strokeStyle = style; c.lineWidth = width; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx / l * r, y + dy / l * r); c.stroke(); }
  c.beginPath(); c.arc(x, y, u * .22, 0, 7); c.fillStyle = ink; c.fill();
}
export function drawTrain({ c, ink }: Pen, x: number, y: number, s: number, t: MapTrain): void { c.save(); c.translate(x, y); c.rotate(-t.yaw); c.beginPath(); c.roundRect(-s * .62, -s * 1.15, s * 1.24, s * 2.3, s * .35); c.fillStyle = t.engine ? '#e0713c' : '#9a8f7c'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = t.mine ? '#fff' : ink; c.stroke(); c.restore(); }

export const railDistance = (length: number, a: number, b: number): number => { const d = Math.abs(a - b) % length; return Math.min(d, length - d); };
/** Lines of the station card. */
export function stationCard(rail: MapRailway, stop: MapStop, cs: boolean, grid: (p: P) => string): { title: string; kind: string; rows: [string, string][]; links: { id: string; text: string }[] } {
  const t = (a: string, b: string) => cs ? a : b, line = rail.stops.filter(s => !s.deep === !stop.deep), n = line.length, i = line.indexOf(stop), rows: [string, string][] = [];
  if (stop.entrance) { rows.push([t('Vchod', 'Entrance'), grid(stop.entrance)], [t('Schody dolů', 'Stairs down'), `${Math.round(stop.depth)} m`]); } else rows.push([t('Vchod', 'Entrance'), t('z povrchu', 'from the ground')]);
  const has = [stop.lot && t('parkoviště', 'car park'), stop.terminal && t('nákladový terminál', 'freight terminal'), stop.twin && t('druhá kolej', 'second track')].filter(Boolean).join(', '); if (has) rows.push([t('Je tu', 'Here'), has]);
  const other = rail.stops.find(s => s.id === stop.link || s.link === stop.id); if (other) rows.push([t('Přestup', 'Change'), stop.deep ? t('na starou trať', 'to the older line') : t('do hlubokého metra', 'to the deep metro')]);
  // The line is a ring: one neighbour on either side.
  const links = [...new Set([line[(i + n - 1) % n]!, line[(i + 1) % n]!])].filter(s => s !== stop).map(s => ({ id: s.id, text: `${cs ? s.name.cs : s.name.en} · ${Math.round(railDistance(stop.deep && rail.deep || rail.length, stop.at, s.at) / 10) * 10} m` }));
  return { title: cs ? stop.name.cs : stop.name.en, kind: stop.deep ? t('Hluboké metro', 'Deep metro') : stop.under ? t('Stanice metra', 'Metro station') : t('Nádraží na povrchu', 'Surface station'), rows, links };
}
