import { LAB, LAB_DIRS, labHalf, labWorld, type Lab, type LabRoom, type LabRoomKind } from '../../world/labPlan';
import type { Pen } from './mapRailway';
import { RIG, rigLayout, rigWorld, type Rig } from '../../world/rigPlan';
import { RIG_POOL } from '../../world/largeRigPlan';

/** Laboratories on the sea bed on the map: a sign from afar, the rooms from near, and a card with the plan of every floor. All of it comes from the plan the laboratory was built from. */
const TINT: Readonly<Record<LabRoomKind, string>> = { pool: '#2f9fb4', corridor: '#51615f', research: '#5f8f83', technical: '#8b6a45', store: '#8d4334', living: '#8a8157', service: '#5a7383', stairs: '#6d7470', landing: '#6d7470' };
const NAME: Readonly<Record<LabRoomKind, readonly [string, string]>> = { pool: ['Moon pool', 'Vstupní bazén'], corridor: ['Corridor', 'Chodba'], research: ['Research', 'Výzkum'], technical: ['Pump room', 'Strojovna'], store: ['Secure store', 'Zajištěný sklad'], living: ['Quarters', 'Ubikace'], service: ['Service', 'Servis'], stairs: ['Stairs', 'Schody'], landing: ['Stairs', 'Schody'] };
export const labTitle = (lab: Lab, cs: boolean): string => `${cs ? 'Podvodní laboratoř' : 'Underwater laboratory'} ${Number(lab.id.slice(4)) + 1}`;
const outline = (r: LabRoom): number => labHalf(r.kind) + .4;

/** Rooms of the lowest floor in their place; from afar only the sign. */
export function drawLab({ c, X, Y, u, ink }: Pen, lab: Lab, scale: number, chosen: boolean): void {
  if (scale * LAB.PITCH > u * .55) for (const r of [...lab.rooms].sort((a, b) => a.level - b.level)) {
    const h = outline(r), corner = (dx: number, dz: number): [number, number] => { const p = labWorld(lab, r.gx * LAB.PITCH + dx, 0, r.gz * LAB.PITCH + dz); return [X(p.x), Y(p.z)]; };
    c.globalAlpha = r.level ? .8 : 1; c.lineWidth = Math.max(1.5, scale * 1.6); c.strokeStyle = '#51615f'; for (const d of r.doors) { const [dx, dz] = LAB_DIRS[d.dir]!; c.beginPath(); c.moveTo(...corner(0, 0)); c.lineTo(...corner(dx * 4, dz * 4)); c.stroke(); }
    c.beginPath(); ([[-h, -h], [h, -h], [h, h], [-h, h]] as const).forEach(([x, z], i) => { const p = corner(x, z); if (i) c.lineTo(...p); else c.moveTo(...p); }); c.closePath(); c.fillStyle = TINT[r.kind]; c.fill(); c.lineWidth = 1.5; c.strokeStyle = ink; c.stroke(); c.globalAlpha = 1;
  }
  for (const r of lab.rooms) if (r.kind === 'pool') { const p = labWorld(lab, r.gx * LAB.PITCH, 0, r.gz * LAB.PITCH), first = r.id === 0, x = X(p.x), y = Y(p.z), s = first ? u * .62 : u * .34; if (!first && scale * LAB.PITCH < u * .55) continue;
    c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = '#0d4654'; c.fill(); c.lineWidth = chosen && first ? 3 : 2.2; c.strokeStyle = chosen && first ? '#d98f62' : '#9fe3e6'; c.stroke(); c.beginPath(); for (const o of [-.28, .22]) { c.moveTo(x - s * .55, y + s * o); c.quadraticCurveTo(x - s * .27, y + s * (o - .3), x, y + s * o); c.quadraticCurveTo(x + s * .27, y + s * (o + .3), x + s * .55, y + s * o); } c.lineWidth = 1.8; c.stroke(); }
}
/** Plan of one floor, up as the laboratory is built, with every entrance marked. */
function floorPlan(lab: Lab, level: number, cs: boolean): string {
  const rooms = lab.rooms.filter(r => r.level === level), P = LAB.PITCH, all = lab.rooms, x0 = Math.min(...all.map(r => r.gx)) * P - 5, x1 = Math.max(...all.map(r => r.gx)) * P + 5, z0 = Math.min(...all.map(r => r.gz)) * P - 5, z1 = Math.max(...all.map(r => r.gz)) * P + 5;
  const doors = rooms.flatMap(r => r.doors.map(d => { const [dx, dz] = LAB_DIRS[d.dir]!, x = r.gx * P, z = r.gz * P; return `<path d="M${x} ${z}L${x + dx * 4} ${z + dz * 4}" stroke="${d.locked ? '#d98f62' : '#51615f'}" stroke-width="1.7"/>`; })).join('');
  const boxes = rooms.map(r => { const h = outline(r), x = r.gx * P, z = r.gz * P, n = lab.rooms.indexOf(r) + 1; return `<g><title>${NAME[r.kind][cs ? 1 : 0]}</title><rect x="${x - h}" y="${z - h}" width="${h * 2}" height="${h * 2}" fill="${TINT[r.kind]}" stroke="#0a1210" stroke-width=".35"/>${r.kind === 'pool' ? `<rect x="${x - LAB.POOL_X}" y="${z - LAB.POOL_Z}" width="${LAB.POOL_X * 2}" height="${LAB.POOL_Z * 2}" fill="#9fe3e6"/>` : r.kind === 'corridor' ? '' : `<text x="${x}" y="${z + 1.1}" text-anchor="middle" font-size="3" font-weight="700" fill="#eef2e6">${n}</text>`}</g>`; }).join('');
  return `<figure><svg viewBox="${x0} ${z0} ${x1 - x0} ${z1 - z0}" role="img" aria-label="${cs ? 'Plán patra' : 'Floor plan'} ${level + 1}">${doors}${boxes}</svg><figcaption>${level ? (cs ? 'Horní patro' : 'Upper floor') : (cs ? 'Dolní patro' : 'Lower floor')}</figcaption></figure>`;
}
export function labCard(lab: Lab, cs: boolean, grid: (p: { x: number; z: number }) => string): { title: string; body: string } {
  const pools = lab.rooms.filter(r => r.kind === 'pool').length, floors = 1 + Math.max(...lab.rooms.map(r => r.level)), named = lab.rooms.filter(r => !['pool', 'corridor', 'landing'].includes(r.kind)), row = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`;
  return { title: labTitle(lab, cs), body: `<dl>${row(cs ? 'Čtverec' : 'Square', grid(lab))}${row(cs ? 'Vstupy' : 'Entrances', `${pools} × ${cs ? 'bazén zespodu' : 'pool from below'}`)}${row(cs ? 'Hloubka vstupu' : 'Entrance depth', `${Math.round(-(lab.floor - LAB.SKIRT))} m`)}${row(cs ? 'Místnosti' : 'Rooms', String(lab.rooms.length))}</dl><div class="plans">${Array.from({ length: floors }, (_, l) => floorPlan(lab, l, cs)).join('')}</div><p class="rooms">${named.map(r => `${lab.rooms.indexOf(r) + 1} ${NAME[r.kind][cs ? 1 : 0]}`).join(' · ')}</p>` };
}

/** A boat from above, pointing the way it lies, or two wheels. */
export function drawCraft({ c, ink }: Pen, x: number, y: number, s: number, yaw: number, kind: string): void {
  c.save(); c.translate(x, y); c.lineWidth = 2; c.strokeStyle = ink; c.fillStyle = kind === 'submarine' ? '#e0a63c' : '#f2e3b8';
  if (kind === 'bicycle') { c.beginPath(); c.arc(0, 0, s, 0, 7); c.fillStyle = ink; c.fill(); c.lineWidth = 1.8; c.strokeStyle = '#f2e3b8'; for (const k of [-.46, .46]) { c.beginPath(); c.arc(k * s, s * .22, s * .30, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(-.46 * s, s * .22); c.lineTo(-.14 * s, -.30 * s); c.lineTo(.34 * s, -.30 * s); c.lineTo(.46 * s, s * .22); c.moveTo(.34 * s, -.30 * s); c.lineTo(.26 * s, -.52 * s); c.stroke(); }
  else if (kind === 'balloon') { c.beginPath(); c.arc(0, 0, s, 0, 7); c.fillStyle = ink; c.fill(); c.fillStyle = '#e8863a'; c.beginPath(); c.arc(0, -s * .22, s * .46, Math.PI * .85, Math.PI * 2.15); c.lineTo(s * .13, s * .36); c.lineTo(-s * .13, s * .36); c.closePath(); c.fill(); c.fillStyle = '#f2e3b8'; c.fillRect(-s * .15, s * .46, s * .30, s * .22); }
  else if (kind === 'horse') { c.beginPath(); c.arc(0, 0, s, 0, 7); c.fillStyle = ink; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#f2e3b8'; /* a horseshoe */ c.beginPath(); c.arc(0, -s * .06, s * .48, Math.PI * .72, Math.PI * 2.28); c.stroke(); }
  else if (kind === 'freighter') { const q = s * 1.7; c.rotate(-yaw); c.fillStyle = '#e8863a'; c.beginPath(); c.moveTo(0, -q * 1.3); c.quadraticCurveTo(q * .42, -q * .8, q * .4, -q * .4); c.lineTo(q * .36, q * 1.2); c.lineTo(-q * .36, q * 1.2); c.lineTo(-q * .4, -q * .4); c.quadraticCurveTo(-q * .42, -q * .8, 0, -q * 1.3); c.closePath(); c.fill(); c.stroke(); c.fillStyle = ink; for (const [y, h] of [[-.45, .5], [.2, .4], [.8, .24]] as const) c.fillRect(-q * .2, q * y, q * .4, q * h); }
  else { c.rotate(-yaw); c.beginPath(); c.moveTo(0, -s * 1.15); c.quadraticCurveTo(s * .62, -s * .35, s * .46, s * .85); c.lineTo(-s * .46, s * .85); c.quadraticCurveTo(-s * .62, -s * .35, 0, -s * 1.15); c.closePath(); c.fill(); c.stroke(); }
  c.restore();
}

export const rigTitle = (rig: Rig, cs: boolean): string => rig.size === 'large' ? cs ? 'Velká ropná plošina' : 'Large oil rig' : cs ? 'Ropná plošina' : 'Oil rig';
const ROOM_TINT = (rig: Rig, id: string) => id === rigLayout(rig).room ? '#8d4334' : '#8b6a45';
/** The rig on the map: a tower on a deck from afar, the outline of the deck from near. */
export function drawRig({ c, X, Y, u, ink }: Pen, rig: Rig, scale: number, chosen: boolean): void {
  const l = rigLayout(rig), { tower, crane } = l, x = X(rig.x), y = Y(rig.z), s = u * .68, rim = chosen ? '#d98f62' : '#f0b429';
  if (scale * l.half > u * .8) {
    const pad = (x0: number, z0: number, x1: number, z1: number, fill: string) => { c.beginPath(); ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const).forEach(([a, b], i) => { const p = rigWorld(rig, a, 0, b); if (i) c.lineTo(X(p.x), Y(p.z)); else c.moveTo(X(p.x), Y(p.z)); }); c.closePath(); c.fillStyle = fill; c.fill(); c.stroke(); };
    const spot = (lx: number, lz: number, r: number, fill: string) => { const p = rigWorld(rig, lx, 0, lz); c.beginPath(); c.arc(X(p.x), Y(p.z), r * scale, 0, 7); c.fillStyle = fill; c.fill(); c.stroke(); };
    c.lineWidth = 1.2; c.strokeStyle = ink; const goods = (level: number) => { for (const o of l.goods) if (o.level === level) pad(o.x - o.w / 2, o.z - o.d / 2, o.x + o.w / 2, o.z + o.d / 2, o.what === 'container' ? '#a05a3c' : '#8a8266'); };
    // From the landing up, each deck over the one below, the way it is seen from the air.
    for (const d of l.decks) { pad(d.x0, d.z0, d.x1, d.z1, ['#3d4b49', '#51615f', '#62726e', '#74847f', '#80908a', '#8b9a94', '#97a59f'][d.level] ?? '#97a59f'); for (const r of l.rooms) if (r.level === d.level) pad(r.x0, r.z0, r.x1, r.z1, ROOM_TINT(rig, r.id)); for (const w of l.stairs) if (Math.abs(w.y0 - d.y) < .1) { const a = rigWorld(rig, w.x0, 0, w.z0), b = rigWorld(rig, w.x1, 0, w.z1); c.beginPath(); c.moveTo(X(a.x), Y(a.z)); c.lineTo(X(b.x), Y(b.z)); c.lineWidth = RIG.STAIR * scale; c.strokeStyle = '#9aa7a0'; c.stroke(); c.lineWidth = 1.2; c.strokeStyle = ink; } goods(d.level); if (d.level === 1) for (const t of l.tanks) spot(t.x, t.z, t.r, '#b9b29c'); if (d.level === crane.level) spot(crane.x, crane.z, crane.r, '#d9a441'); if (d.level === tower.level) pad(tower.x - tower.half, tower.z - tower.half, tower.x + tower.half, tower.z + tower.half, '#b5563a'); }
    if (rig.size === 'large') { const w = RIG_POOL.w / 2, h = RIG_POOL.l / 2; pad(RIG_POOL.x - w, RIG_POOL.z - h, RIG_POOL.x + w, RIG_POOL.z + h, '#2f9fb4'); spot(l.heliport.x, l.heliport.z, l.heliport.r, '#97a59f'); }
    if (scale * l.half > u * 4 && !chosen) return;
  }
  c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = ink; c.fill(); c.lineWidth = chosen ? 3 : 2.2; c.strokeStyle = rim; c.stroke();
  c.beginPath(); c.moveTo(x - s * .55, y + s * .22); c.lineTo(x + s * .55, y + s * .22); c.moveTo(x - s * .4, y + s * .22); c.lineTo(x - s * .4, y + s * .6); c.moveTo(x + s * .4, y + s * .22); c.lineTo(x + s * .4, y + s * .6); c.moveTo(x - s * .24, y + s * .22); c.lineTo(x, y - s * .66); c.lineTo(x + s * .24, y + s * .22); c.moveTo(x - s * .14, y - s * .16); c.lineTo(x + s * .14, y - s * .16); c.lineWidth = 1.8; c.strokeStyle = rim; c.stroke();
}
const RIG_NAMES = { generator: ['Generator', 'Generátor'], cabin: ['Crew cabin', 'Kajuta posádky'], control: ['Control room', 'Velín'], workshop: ['Workshop', 'Dílna'], pumps: ['Pump room', 'Čerpadla'], store: ['Store', 'Sklad'], sickbay: ['Sickbay', 'Ošetřovna'], laboratory: ['Laboratory', 'Laboratoř'], vault: ['Vault', 'Trezor'] } as const;
export function rigCard(rig: Rig, cs: boolean, grid: (p: { x: number; z: number }) => string): { title: string; body: string } {
  const l = rigLayout(rig), large = rig.size === 'large', edge = l.half + 3, row = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`, floors = l.decks.map(d => { const rooms = l.rooms.filter(r => r.level === d.level), ways = l.stairs.filter(s => Math.abs(s.y0 - d.y) < .1 || Math.abs(s.y1 - d.y) < .1);
    return `<figure><svg viewBox="${-edge} ${-l.half - 1} ${edge * 2} ${l.half * 2 + (large ? 9 : 7)}" role="img" aria-label="${cs ? 'Plán patra' : 'Floor plan'} ${d.level + 1}"><rect x="${d.x0}" y="${d.z0}" width="${d.x1 - d.x0}" height="${d.z1 - d.z0}" fill="#51615f" stroke="#0a1210" stroke-width=".35"/>${rooms.map(r => `<rect x="${r.x0}" y="${r.z0}" width="${r.x1 - r.x0}" height="${r.z1 - r.z0}" fill="${ROOM_TINT(rig, r.id)}" stroke="#0a1210" stroke-width=".35"/><text x="${(r.x0 + r.x1) / 2}" y="${(r.z0 + r.z1) / 2 + 1.1}" text-anchor="middle" font-size="3" font-weight="700" fill="#eef2e6">${l.rooms.indexOf(r) + 1}</text>`).join('')}${ways.map(s => `<path d="M${s.x0} ${s.z0}L${s.x1} ${s.z1}" stroke="#9fe3e6" stroke-width="1.3"/>`).join('')}</svg><figcaption>${d.level ? `${cs ? 'Paluba' : 'Deck'} ${d.level}` : cs ? 'Přístaviště' : 'Landing'}</figcaption></figure>`; }).join('');
  return { title: rigTitle(rig, cs), body: `<dl>${row(cs ? 'Čtverec' : 'Square', grid(rig))}${row(cs ? 'Vstup' : 'Entrance', large ? cs ? 'přístaviště · dok pro ponorku' : 'landing · submarine dock' : cs ? 'přístaviště pro lodě' : 'landing for boats')}${row(cs ? 'Zamčeno' : 'Locked', large ? cs ? 'trezor · pojistka a červená karta' : 'vault · fuse and red card' : cs ? 'velín · pojistka a modrá karta' : 'control room · fuse and blue card')}</dl><div class="plans${large ? ' many' : ''}">${floors}</div><p class="rooms">${l.rooms.map((r, i) => `${i + 1} ${RIG_NAMES[r.id as keyof typeof RIG_NAMES][cs ? 1 : 0]}`).join(' · ')}</p>` };
}

/** Name of the rig or laboratory at a place of the map, or nothing. */
export function nameAtSea(at: { x: number; z: number }, sea: { rigs?: readonly Rig[]; labs?: readonly Lab[] }, cs: boolean): string {
  const near = <T extends { x: number; z: number }>(all: readonly T[] | undefined, reach: number): T | undefined => all?.find(l => Math.hypot(l.x - at.x, l.z - at.z) < reach), rig = near(sea.rigs, 45); if (rig) return rigTitle(rig, cs);
  const lab = near(sea.labs, 35); return lab ? labTitle(lab, cs) : '';
}
/** Short number for lights or lines: another one as soon as any of them is moved or replaced. */
export function liveSign(items: readonly object[]): string {
  let n = 5381; const add = (v: unknown): void => { if (typeof v === 'number') n = Math.imul(n, 33) ^ Math.round(v * 10); else if (typeof v === 'string') for (let i = 0; i < v.length; i++) n = Math.imul(n, 33) ^ v.charCodeAt(i); else if (v && typeof v === 'object') Object.values(v).forEach(add); };
  items.forEach(add); return `${items.length}:${n >>> 0}`;
}
/** Lane of a ship: a dashed line over the sea with a ring where it stops. */
export function drawRoute({ c, X, Y }: Pen, route: readonly { x: number; z: number }[], u: number): void {
  c.save(); c.lineCap = 'round'; for (const [style, width] of [['rgb(8 16 14 / 70%)', 5], ['#e8863a', 2.6]] as const) { c.strokeStyle = style; c.lineWidth = width; c.setLineDash([u * .8, u * .7]); c.beginPath(); route.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.stroke(); }
  const stop = route[route.length >> 1]; if (stop) { c.setLineDash([]); c.beginPath(); c.arc(X(stop.x), Y(stop.z), u * 1.15, 0, 7); c.lineWidth = 2.4; c.stroke(); } c.restore();
}
