import * as THREE from 'three';
import { v4TreeCollision } from './collisionBounds';

/** Up to this height above the root of a tree of scale 1 a trunk is solid piece by piece: a man of 1.8 m under the smallest trees of the woods. */
const REACH = 3.4, PIECE = .55, THIN = .065;

/**
 * Convex pieces of the trunk and the thick limbs a man can walk into, in the space of the model. A leaning or forked tree cannot
 * be one upright capsule: the player walked into the bark and saw the inside of it as huge black triangles.
 */
export function trunkHulls(trunk: THREE.BufferGeometry, reach = REACH): Float32Array[] {
  const p = trunk.getAttribute('position'), index = trunk.index, count = index ? index.count : p.count, at = (i: number) => index ? index.getX(i) : i;
  // Limbs are separate tubes: weld equal corners, then join what shares a triangle.
  const parent: number[] = [], weld = new Map<string, number>(), id = new Int32Array(p.count);
  for (let i = 0; i < p.count; i++) { const key = `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`; let n = weld.get(key); if (n === undefined) { n = parent.length; weld.set(key, n); parent.push(n); } id[i] = n; }
  const root = (n: number): number => { while (parent[n] !== n) n = parent[n] = parent[parent[n]!]!; return n; };
  for (let t = 0; t + 2 < count; t += 3) { const a = root(id[at(t)]!); parent[root(id[at(t + 1)]!)] = a; parent[root(id[at(t + 2)]!)] = a; }
  const limbs = new Map<number, THREE.Vector3[][]>();
  for (let t = 0; t + 2 < count; t += 3) { const tri = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, at(t + k))), key = root(id[at(t)]!), list = limbs.get(key); if (list) list.push(tri); else limbs.set(key, [tri]); }
  const out: Float32Array[] = [];
  for (const tris of limbs.values()) {
    const way = axisOf(tris); let from = Infinity, to = -Infinity; for (const tri of tris) for (const v of tri) { const d = v.dot(way); from = Math.min(from, d); to = Math.max(to, d); }
    const parts = Math.max(1, Math.ceil((to - from) / PIECE)), step = (to - from) / parts;
    for (let k = 0; k < parts; k++) {
      const a = from + k * step, b = a + step, points: THREE.Vector3[] = [];
      for (const tri of tris) points.push(...cut(cut(cut(tri, way, a), way.clone().negate(), -b), DOWN, -reach));
      const hull = outline(points, way); if (hull) out.push(hull);
    }
  }
  return out;
}
const DOWN = new THREE.Vector3(0, -1, 0);
/** The part of a polygon on the side where `n·v ≥ d`. */
function cut(poly: THREE.Vector3[], n: THREE.Vector3, d: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < poly.length; i++) { const a = poly[i]!, b = poly[(i + 1) % poly.length]!, da = a.dot(n) - d, db = b.dot(n) - d; if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) out.push(a.clone().lerp(b, da / (da - db))); }
  return out;
}
/** Longest way through a limb. */
function axisOf(tris: readonly THREE.Vector3[][]): THREE.Vector3 {
  const c = new THREE.Vector3(), m = [0, 0, 0, 0, 0, 0]; let n = 0; for (const t of tris) for (const v of t) { c.add(v); n++; } c.divideScalar(n);
  for (const t of tris) for (const v of t) { const x = v.x - c.x, y = v.y - c.y, z = v.z - c.z; m[0]! += x * x; m[1]! += x * y; m[2]! += x * z; m[3]! += y * y; m[4]! += y * z; m[5]! += z * z; }
  const w = new THREE.Vector3(.13, 1, .17); for (let i = 0; i < 40; i++) w.set(m[0]! * w.x + m[1]! * w.y + m[2]! * w.z, m[1]! * w.x + m[3]! * w.y + m[4]! * w.z, m[2]! * w.x + m[4]! * w.y + m[5]! * w.z).normalize(); return w;
}
/** Sixteen outer points of a piece at each of its ends; nothing for a twig. */
function outline(points: readonly THREE.Vector3[], way: THREE.Vector3): Float32Array | null {
  if (points.length < 6) return null;
  const u = new THREE.Vector3(1, 0, 0).cross(way); if (u.lengthSq() < .05) u.set(0, 0, 1).cross(way); u.normalize(); const v = way.clone().cross(u), kept = new Set<THREE.Vector3>(); let wide = Infinity;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI, dir = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); let low = Infinity, high = -Infinity;
    for (const end of [-.35, .35]) { const tilt = dir.clone().addScaledVector(way, end); let lo = points[0]!, hi = lo; for (const q of points) { const d = q.dot(tilt); if (d < lo.dot(tilt)) lo = q; if (d > hi.dot(tilt)) hi = q; } kept.add(lo).add(hi); }
    for (const q of points) { const d = q.dot(dir); low = Math.min(low, d); high = Math.max(high, d); } wide = Math.min(wide, high - low); }
  if (wide < THIN * 2 || kept.size < 4) return null; const out = new Float32Array(kept.size * 3); [...kept].forEach((q, i) => q.toArray(out, i * 3)); return out;
}
/** How far the solid pieces reach out of an upright capsule of this radius, up to the eyes of a man beside a small tree, which is the same shape scaled down. */
export function leansOut(hulls: readonly Float32Array[], radius: number, height = 3): number {
  let out = 0; for (const h of hulls) for (let i = 0; i < h.length; i += 3) if (h[i + 1]! <= height) out = Math.max(out, Math.hypot(h[i]!, h[i + 2]!) - radius); return out;
}
/** Pieces of a tree that an upright capsule does not cover, or null when the capsule is right. */
export function trunkSolid(trunk: THREE.BufferGeometry, species: number): Float32Array[] | null {
  const hulls = trunkHulls(trunk), radius = v4TreeCollision({ x: 0, y: 0, z: 0 }, 1, species).halfExtents.x; return hulls.length && leansOut(hulls, radius) > .2 ? hulls : null;
}
/** The pieces of one standing tree. */
export function placedHulls(hulls: readonly Float32Array[], matrix: THREE.Matrix4): Float32Array[] {
  const p = new THREE.Vector3(); return hulls.map(h => { const out = new Float32Array(h.length); for (let i = 0; i < h.length; i += 3) p.fromArray(h, i).applyMatrix4(matrix).toArray(out, i); return out; });
}
