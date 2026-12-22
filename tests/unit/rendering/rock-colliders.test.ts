import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../../src/config/balance';
import rocks from '../../../assets-qa/env-art/collision/rocks.json';
import { rockHulls, type RockCollisionData } from '../../../src/rendering/envArt/rockColliders';

const data = rocks as unknown as RockCollisionData & { assets: Record<string, { fit: { visualOutsideCollider: { p95: number }; colliderOutsideVisual: { p95: number; max: number } } }> };
const LARGE = ['boulder_a', 'boulder_b', 'boulder_c', 'boulder_d', 'boulder_e', 'crag_a', 'crag_b', 'ridge_a', 'ledge_a', 'cliff_face_a', 'cliff_face_b', 'cliff_face_c', 'sea_stack_a', 'sea_stack_b', 'wave_shelf_a', 'reef_a', 'tide_boulders_a', 'mesa_a', 'arch_a', 'hoodoo_a'];
beforeAll(async () => { await RAPIER.init(); });
/** Walks the player's capsule along +Z (or `dir`) and returns where it ends up. */
function walk(asset: string, from: [number, number, number], dir: [number, number], metres: number) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.createCollider(RAPIER.ColliderDesc.cuboid(40, .5, 40).setTranslation(0, -.5, 0));
  for (const h of rockHulls(data, asset, { x: 0, y: 0, z: 0, yaw: 0, scale: 1 })) { const d = RAPIER.ColliderDesc.convexHull(h); expect(d).not.toBeNull(); world.createCollider(d!); }
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...from)), col = world.createCollider(RAPIER.ColliderDesc.capsule(PLAYER.HEIGHT / 2 - PLAYER.RADIUS, PLAYER.RADIUS), body), k = world.createCharacterController(.02); k.setMaxSlopeClimbAngle(47 * Math.PI / 180); world.step();
  for (let i = 0; i < metres / .05; i++) { k.computeColliderMovement(col, { x: dir[0] * .05, y: -.05, z: dir[1] * .05 }); const m = k.computedMovement(), p = body.translation(); body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z }); world.step(); }
  const p = body.translation(); world.free(); return p;
}
describe('rock colliders', () => {
  it('cover every large rock and cliff closely', () => { for (const a of LARGE) { const e = data.assets[a]!; expect(e.hulls.length, a).toBeGreaterThan(0); expect(e.fit.visualOutsideCollider.p95, a).toBeLessThan(.1); expect(e.fit.colliderOutsideVisual.p95, a).toBeLessThan(.25); } });
  it('place hulls exactly like the visual instance', () => { const at = { x: 12, y: 3, z: -7, yaw: .8, scale: 1.3 }, m = new THREE.Matrix4().compose(new THREE.Vector3(12, 3, -7), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, .8, 0)), new THREE.Vector3(1.3, 1.3, 1.3)), raw = data.assets.crag_a!.hulls[0]!, v = new THREE.Vector3(raw[0], raw[1], raw[2]).applyMatrix4(m), h = rockHulls(data, 'crag_a', at)[0]!; expect(h[0]).toBeCloseTo(v.x, 3); expect(h[1]).toBeCloseTo(v.y, 3); expect(h[2]).toBeCloseTo(v.z, 3); });
  it('let the player walk through the arch and stop at its legs', () => { expect(walk('arch_a', [0, 1, -4], [0, 1], 8).z).toBeGreaterThan(3.5); expect(walk('arch_a', [-2.4, 1, -4], [0, 1], 8).z).toBeLessThan(0); });
  it('stop the player at a cliff face', () => { for (const a of ['cliff_face_a', 'cliff_face_b', 'crag_a', 'ridge_a', 'mesa_a', 'sea_stack_a']) expect(walk(a, [0, 1, 8], [0, -1], 14).z, a).toBeGreaterThan(-1); });
});
