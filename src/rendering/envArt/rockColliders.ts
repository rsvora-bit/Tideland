/**
 * Convex-hull colliders of the large v4 rocks and cliffs (assets-qa/env-art/collision/rocks.json, written by tools/world-art/make-colliders.mjs).
 * Pure data and maths, not connected to the game: the integrator creates one fixed body per placed rock and one `ColliderDesc.convexHull(points)` per entry.
 * The transform is the one used for the visual instance (uniform scale, yaw about +Y, then translation to the asset origin).
 */
export interface RockCollisionData { assets: Record<string, { hulls: number[][] }> }
export interface RockPlacement { x: number; y: number; z: number; yaw: number; scale: number }
/** World-space hull points of one placed rock. An asset without collision data returns no hulls. */
export function rockHulls(data: RockCollisionData, asset: string, at: RockPlacement): Float32Array[] {
  const c = Math.cos(at.yaw) * at.scale, s = Math.sin(at.yaw) * at.scale;
  return (data.assets[asset]?.hulls ?? []).map(h => { const o = new Float32Array(h.length); for (let i = 0; i < h.length; i += 3) { const x = h[i]!, z = h[i + 2]!; o[i] = at.x + x * c + z * s; o[i + 1] = at.y + h[i + 1]! * at.scale; o[i + 2] = at.z - x * s + z * c; } return o; });
}
