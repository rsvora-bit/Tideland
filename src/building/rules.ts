import type { BuildCandidate, ItemId, PieceType, Structure, Vec3 } from '../core/types';
import { BUILD, PLAYER } from '../config/balance';
import { BUILDING_RULES } from '../config/gameplay';
import { APOTHEM, DECK_PIECES, GROUND_PIECES, isTriangle, LEAF_FRAME, outline, pieceBase, pieceHeight, PILE_DEPTH, WALL_PIECES } from './shapes';
import { MIN_SUPPORT, supportOf } from './support';

export interface PieceDefinition { name: string; cost: Partial<Record<ItemId, number>> }
export const PIECES: Record<PieceType, PieceDefinition> = {
  foundation: { name: 'Foundation', cost: { wood: 60, stone: 45 } },
  wall: { name: 'Wall', cost: { wood: 45 } },
  doorway: { name: 'Doorway', cost: { wood: 35 } },
  floor: { name: 'Floor', cost: { wood: 45 } },
  roof: { name: 'Roof', cost: { wood: 45 } },
  door: { name: 'Wooden door', cost: { wood: 35, metal: 5 } },
  triFoundation: { name: 'Triangle foundation', cost: { wood: 30, stone: 25 } },
  pileFoundation: { name: 'Pile foundation', cost: { wood: 110 } },
  triFloor: { name: 'Triangle floor', cost: { wood: 25 } },
  window: { name: 'Window wall', cost: { wood: 40 } },
  shutter: { name: 'Shutter', cost: { wood: 15, metal: 2 } },
  halfWall: { name: 'Half wall', cost: { wood: 25 } },
  lowWall: { name: 'Low wall', cost: { wood: 18 } },
  frame: { name: 'Open frame', cost: { wood: 25 } },
  hatchFloor: { name: 'Hatch floor', cost: { wood: 40 } },
  hatch: { name: 'Hatch', cost: { wood: 20, metal: 3 } },
  stairs: { name: 'Stairs', cost: { wood: 60 } },
  ramp: { name: 'Ramp', cost: { wood: 35 } },
};
/** Order of the building plan: ground, walls and what hangs in them, floors, ways up. */
export const PIECE_ORDER: PieceType[] = ['foundation', 'triFoundation', 'pileFoundation', 'wall', 'doorway', 'door', 'window', 'shutter', 'halfWall', 'lowWall', 'frame', 'floor', 'triFloor', 'hatchFloor', 'hatch', 'roof', 'stairs', 'ramp'];
export const pieceTitle = (piece: PieceType): string => piece === 'door' ? 'DOOR' : PIECES[piece].name.toUpperCase();
const WALLS: PieceType[] = ['wall', 'doorway', 'window', 'halfWall', 'lowWall', 'frame'];

export interface Socket {
  id: string;
  parentId: string;
  position: Vec3;
  rotation: number;
  accepts: PieceType[];
}

const edgeDirections = [{ x: 0, z: -1, yaw: 0 }, { x: 1, z: 0, yaw: -Math.PI / 2 }, { x: 0, z: 1, yaw: Math.PI }, { x: -1, z: 0, yaw: Math.PI / 2 }];
const distance = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const normalizeRotation = (yaw: number): number => Math.atan2(Math.sin(yaw), Math.cos(yaw));

function transform(parent: Structure, x: number, y: number, z: number): Vec3 {
  const c = Math.cos(parent.rotation), s = Math.sin(parent.rotation);
  return { x: parent.position.x + x * c + z * s, y: parent.position.y + y, z: parent.position.z - x * s + z * c };
}

/** Every attachment is transformed from a parent's local space; no world-grid rounding. */
export function getSockets(structure: Structure): Socket[] {
  const sockets: Socket[] = [], type = structure.pieceType, ground = GROUND_PIECES.has(type), deck = DECK_PIECES.has(type);
  const socket = (name: string, position: Vec3, rotation: number, accepts: PieceType[]): void => {
    sockets.push({ id: `${structure.id}:${name}`, parentId: structure.id, position, rotation: normalizeRotation(rotation), accepts });
  };
  if ((ground || deck) && type !== 'roof') {
    const top = ground ? BUILD.FOUNDATION_HEIGHT : BUILD.THICKNESS, triangle = isTriangle(type), reach = triangle ? APOTHEM : BUILD.SIZE / 2;
    const edges = triangle ? [0, 1, 2].map(i => ({ x: -Math.sin(i * 2 * Math.PI / 3), z: -Math.cos(i * 2 * Math.PI / 3), yaw: i * 2 * Math.PI / 3 })) : edgeDirections;
    edges.forEach((edge, i) => {
      const out = (distance: number, y: number): Vec3 => transform(structure, edge.x * (reach + distance), y, edge.z * (reach + distance)), facing = structure.rotation + edge.yaw + Math.PI;
      socket(`edge:${i}`, out(0, top), structure.rotation + edge.yaw, WALLS);
      // Squares keep their parent's turn, so a row of them never rotates its boards.
      socket(`adjacent:${i}`, out(BUILD.SIZE / 2, 0), triangle ? facing : structure.rotation, ground ? ['foundation', 'pileFoundation'] : ['floor', 'roof', 'hatchFloor']);
      socket(`corner:${i}`, out(APOTHEM, 0), facing, ground ? ['triFoundation'] : ['triFloor']);
      if (ground) socket(`ramp:${i}`, out(BUILD.SIZE / 2, 0), facing, ['ramp']);
    });
    if (!triangle && type !== 'hatchFloor') edgeDirections.forEach((edge, i) => socket(`stairs:${i}`, transform(structure, 0, top, 0), structure.rotation + edge.yaw, ['stairs']));
    if (type === 'hatchFloor') socket('hatch', { ...structure.position }, structure.rotation, ['hatch']);
  }
  if (WALL_PIECES.has(type) && type !== 'lowWall') {
    const height = pieceHeight(type), lower = type === 'halfWall' && !structure.socketId?.endsWith(':half');
    if (lower) socket('half', transform(structure, 0, height, 0), structure.rotation, ['halfWall']);
    else {
      socket('ceiling', transform(structure, 0, height, BUILD.SIZE / 2), structure.rotation, ['floor', 'roof', 'hatchFloor']);
      socket('ceiling:corner', transform(structure, 0, height, APOTHEM), structure.rotation, ['triFloor']);
    }
    if (type === 'doorway') socket('door', { ...structure.position }, structure.rotation, ['door']);
    if (type === 'window') socket('shutter', { ...structure.position }, structure.rotation, ['shutter']);
  }
  if (type === 'roof') {
    edgeDirections.forEach((edge,i)=>socket(`adjacent:${i}`,transform(structure,edge.x*BUILD.SIZE,0,edge.z*BUILD.SIZE),structure.rotation,['roof']));
  }
  return sockets;
}

type Footprint = { points: { x: number; z: number }[]; lowY: number; highY: number };
function footprint(piece: Pick<Structure, 'pieceType' | 'position' | 'rotation'>): Footprint {
  const c = Math.cos(piece.rotation), s = Math.sin(piece.rotation), { x, y, z } = piece.position;
  return { points: outline(piece.pieceType).map(([a, b]) => ({ x: x + a * c + b * s, z: z - a * s + b * c })), lowY: y + pieceBase(piece.pieceType), highY: y + pieceHeight(piece.pieceType) };
}

/** Separating-axis test on convex X/Z footprints, with vertical intervals. */
function overlaps(a: Footprint, b: Footprint): boolean {
  const epsilon = BUILDING_RULES.COLLISION_EPSILON;
  if (a.highY <= b.lowY + epsilon || b.highY <= a.lowY + epsilon) return false;
  for (const { points } of [a, b]) for (let i = 0; i < points.length; i++) {
    const p = points[i]!, q = points[(i + 1) % points.length]!, length = Math.hypot(q.x - p.x, q.z - p.z), nx = (q.z - p.z) / length, nz = (p.x - q.x) / length;
    let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
    for (const v of a.points) { const d = v.x * nx + v.z * nz; minA = Math.min(minA, d); maxA = Math.max(maxA, d); }
    for (const v of b.points) { const d = v.x * nx + v.z * nz; minB = Math.min(minB, d); maxB = Math.max(maxB, d); }
    if (maxA - minB <= epsilon || maxB - minA <= epsilon) return false;
  }
  return true;
}
/** Two walls that share a corner post: their small intersection is an intentional joint. */
function wallsMeet(a: Pick<Structure, 'position' | 'rotation'>, b: Pick<Structure, 'position' | 'rotation'>): boolean {
  const alignment = Math.abs(Math.cos(a.rotation - b.rotation)), centers = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
  if (alignment < 0.01 && centers > BUILD.SIZE * 0.65) return true;
  const ends = (w: typeof a): Vec3[] => [-1, 1].map(side => ({ x: w.position.x + side * BUILD.SIZE / 2 * Math.cos(w.rotation), y: 0, z: w.position.z - side * BUILD.SIZE / 2 * Math.sin(w.rotation) }));
  return alignment < 0.9 && ends(a).some(p => ends(b).some(q => distance(p, q) < 0.06));
}

/** Shared structural validation is repeated at placement, after preview selection. */
/** Prevent a wall or door from being committed through the player's capsule.
 * Foundations can safely be placed under the player's feet, while elevated
 * floors and roofs naturally sit outside the capsule's vertical interval. */
export function placementIntersectsPlayer(candidate: BuildCandidate, playerPos: Vec3): boolean {
  if (GROUND_PIECES.has(candidate.pieceType) || DECK_PIECES.has(candidate.pieceType) || candidate.pieceType === 'ramp') return false;
  const corners = outline(candidate.pieceType), halfX = Math.max(...corners.map(p => p[0])), halfZ = Math.max(...corners.map(p => p[1])), lowY = candidate.position.y + pieceBase(candidate.pieceType), highY = candidate.position.y + pieceHeight(candidate.pieceType);
  const dx = playerPos.x - candidate.position.x, dz = playerPos.z - candidate.position.z;
  const c = Math.cos(candidate.rotation), s = Math.sin(candidate.rotation);
  const localX = dx * c - dz * s, localZ = dx * s + dz * c;
  const closestX = Math.max(-halfX, Math.min(halfX, localX));
  const closestZ = Math.max(-halfZ, Math.min(halfZ, localZ));
  const horizontal = Math.hypot(localX - closestX, localZ - closestZ) <= PLAYER.RADIUS + BUILDING_RULES.COLLISION_EPSILON;
  const vertical = playerPos.y < highY - BUILDING_RULES.COLLISION_EPSILON && playerPos.y + PLAYER.HEIGHT > lowY + BUILDING_RULES.COLLISION_EPSILON;
  return horizontal && vertical;
}

export function validateStructurePlacement(candidate: BuildCandidate, structures: Structure[], playerPos?: Vec3): string | null {
  if (!Object.hasOwn(PIECES, candidate.pieceType)) return 'Unknown building piece';
  if (![candidate.position.x, candidate.position.y, candidate.position.z, candidate.rotation].every(Number.isFinite)) return 'Invalid placement position';
  if (structures.length >= BUILDING_RULES.MAX_STRUCTURES) return 'Structure limit reached';
  if (candidate.snapped || candidate.parentId || candidate.socketId) {
    const parent = structures.find(structure => structure.id === candidate.parentId);
    const socket = parent && getSockets(parent).find(point => point.id === candidate.socketId && point.accepts.includes(candidate.pieceType));
    if (!socket || distance(socket.position, candidate.position) > 0.02 || Math.abs(normalizeRotation(socket.rotation - candidate.rotation)) > 0.02) return 'Attachment is no longer available';
    if (structures.some(structure => structure.socketId === socket.id)) return 'Socket is occupied';
  } else if (!GROUND_PIECES.has(candidate.pieceType)) return 'Aim at a compatible building socket';

  if (playerPos && placementIntersectsPlayer(candidate, playerPos)) return 'Step clear of the placement preview';

  const own = footprint(candidate);
  for (const structure of structures) {
    // No two pieces whose middles are further apart than this can touch.
    if (Math.abs(structure.position.x - candidate.position.x) > BUILD.SIZE * 1.5 || Math.abs(structure.position.z - candidate.position.z) > BUILD.SIZE * 1.5) continue;
    if (structure.id === candidate.parentId && LEAF_FRAME[candidate.pieceType] === structure.pieceType) continue;
    if (LEAF_FRAME[structure.pieceType] === candidate.pieceType && structure.parentId === candidate.parentId) continue;
    if (WALL_PIECES.has(candidate.pieceType) && WALL_PIECES.has(structure.pieceType) && Math.abs(candidate.position.y - structure.position.y) < BUILD.WALL_HEIGHT && wallsMeet(candidate, structure)) continue;
    if (overlaps(own, footprint(structure))) return 'Another structure occupies this space';
  }
  return null;
}

/** Height for a pile foundation: just above the highest ground under it, or clear of the waves. */
const pileHeight = (high: number): number => Math.max(high - BUILDING_RULES.FOUNDATION_EMBED, 0.62);

export function findBuildCandidate(piece: PieceType, target: Vec3, rotation: number, structures: Structure[], heightAt: (x: number, z: number) => number, count: (id: ItemId) => number, playerPos: Vec3): BuildCandidate {
  // Sockets lie at most one and a half pieces from their owner: far pieces are left out before their sockets are worked out.
  const reach = BUILD.SNAP_DISTANCE + BUILD.SIZE * 1.5;
  const turned = (socket: Socket): number => Math.abs(normalizeRotation(socket.rotation - rotation));
  const candidates = structures.filter(s => Math.abs(s.position.x - target.x) < reach && Math.abs(s.position.z - target.z) < reach).flatMap(getSockets).filter(socket => socket.accepts.includes(piece)).map(socket => ({ socket, distance: distance(socket.position, target) })).filter(entry => entry.distance <= BUILD.SNAP_DISTANCE).sort((a, b) => Math.abs(a.distance - b.distance) > 0.001 ? a.distance - b.distance : piece === 'stairs' ? turned(a.socket) - turned(b.socket) : 0);
  // Keep the closest occupied socket visible and red so the preview never jumps behind a wall.
  const selected = candidates[0]?.socket, ground = GROUND_PIECES.has(piece);
  const candidate: BuildCandidate = selected
    ? { pieceType: piece, position: { ...selected.position }, rotation: selected.rotation, valid: true, reason: '', snapped: true, parentId: selected.parentId, socketId: selected.id }
    : { pieceType: piece, position: { ...target }, rotation: normalizeRotation(rotation), valid: true, reason: '', snapped: false };

  const fail = (reason: string): BuildCandidate => ({ ...candidate, valid: false, reason });
  if (!selected && !ground) return fail(piece === 'door' ? 'Aim at an empty doorway' : piece === 'shutter' ? 'Aim at an empty window' : piece === 'hatch' ? 'Aim at a floor with a hatch opening' : piece === 'stairs' ? 'Aim at the middle of a foundation or floor' : piece === 'ramp' ? 'Aim at the edge of a foundation' : DECK_PIECES.has(piece) ? 'Aim above a wall or doorway' : 'Aim at the edge of a foundation or floor');

  if (ground || piece === 'ramp') {
    const c = Math.cos(candidate.rotation), s = Math.sin(candidate.rotation);
    const points = piece === 'ramp' ? [[-1.3, BUILD.SIZE / 2], [1.3, BUILD.SIZE / 2]] : [[0, 0], ...outline(piece)];
    const heights = points.map(([x, z]) => heightAt(candidate.position.x + x! * c + z! * s, candidate.position.z - x! * s + z! * c));
    const low = Math.min(...heights), high = Math.max(...heights);
    if (!selected) candidate.position.y = piece === 'pileFoundation' ? pileHeight(high) : high - BUILDING_RULES.FOUNDATION_EMBED;
    if (heights.some(value => !Number.isFinite(value))) return fail('Outside the buildable world');
    if (piece === 'ramp') { if (low < candidate.position.y - 0.35) return fail('Foundation needs ground support'); }
    else if (piece === 'pileFoundation') {
      if (low < candidate.position.y - PILE_DEPTH) return fail('Ground is too deep for the piles');
      if (high > candidate.position.y + BUILD.FOUNDATION_HEIGHT - 0.05) return fail('Foundation needs ground support');
    } else {
      if (low < BUILDING_RULES.MIN_GROUND_HEIGHT) return fail('Cannot build below the shoreline');
      if (high - low > BUILDING_RULES.MAX_TERRAIN_VARIATION) return fail('Terrain is too steep');
      if (selected && (high > candidate.position.y + BUILD.FOUNDATION_HEIGHT - 0.05 || low < candidate.position.y - 0.5)) return fail('Foundation needs ground support');
    }
  }

  if (Math.hypot(candidate.position.x - playerPos.x, candidate.position.z - playerPos.z) > BUILD.MAX_DISTANCE || Math.abs(candidate.position.y - playerPos.y) > BUILD.MAX_DISTANCE) return fail('Move closer to build');
  const problem = validateStructurePlacement(candidate, structures, playerPos);
  if (problem) return fail(problem);
  if (supportOf(candidate, structures) < MIN_SUPPORT) return fail('Not enough support below');
  const missing = Object.entries(PIECES[piece].cost).filter(([id, amount]) => count(id as ItemId) < (amount ?? 0));
  if (missing.length) return fail('Not enough resources');
  candidate.reason = selected ? 'Snapped · ready to build' : 'Ready to build';
  return candidate;
}
