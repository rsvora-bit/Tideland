import * as THREE from 'three';
import type { CollisionBox } from '../physics/PhysicsWorld';
import { coastalClearOfBox, type CoastalSite, type CoastalTerrain } from '../world/coastalComposition';

export interface DockPlan { x: number; z: number; y: number; yaw: number; length: number }

/** A level, accessible pier extending seaward from the industrial site. */
export function planCoastalDock(site: CoastalSite, terrain: CoastalTerrain, obstacles: readonly CollisionBox[]): DockPlan | null {
  const c = Math.cos(site.yaw), s = Math.sin(site.yaw);
  for (const offset of [0, 6, -6, 12, -12]) {
    const point = (z: number) => ({ x: site.x + c * offset + s * z, z: site.z - s * offset + c * z });
    const start = point(-7), ground = terrain.heightAt(start.x, start.z);
    if (ground < .85 || ground > 5) continue;
    let high = ground, water = false, clear = true, length = 0;
    for (let d = 0; d <= 30; d += 2) {
      const p = point(-7 - d), h = terrain.heightAt(p.x, p.z);
      high = Math.max(high, h); water ||= h < .4; length = d;
      if (site.placements.some(q => Math.hypot(q.x - p.x, q.z - p.z) < q.radius + 3) ||
        obstacles.some(b => Math.abs(b.position.x - p.x) < b.halfExtents.x + b.halfExtents.z + 3 &&
          Math.abs(b.position.z - p.z) < b.halfExtents.x + b.halfExtents.z + 3 && !coastalClearOfBox(p, 3, b))) { clear = false; break; }
      if (water && d >= 18) break;
    }
    if (!clear || !water || high - ground > .4 || length < 18) continue;
    const center = point(-7 - length / 2);
    return { ...center, y: high + .12, yaw: site.yaw, length };
  }
  return null;
}

/** Shared box geometry and existing surface materials keep the dock inexpensive. */
export function buildCoastalDock(plan: DockPlan, terrain: CoastalTerrain, root: THREE.Group, wood: THREE.Material):
  { geometry: THREE.BufferGeometry; meshes: THREE.InstancedMesh[]; boxes: CollisionBox[] } {
  const geometry = new THREE.BoxGeometry(1, 1, 1), matrices: THREE.Matrix4[] = [], boxes: CollisionBox[] = [];
  const c = Math.cos(plan.yaw), s = Math.sin(plan.yaw);
  const world = (x: number, y: number, z: number) => new THREE.Vector3(plan.x + c * x + s * z, y, plan.z - s * x + c * z);
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), plan.yaw);
  const piece = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    matrices.push(new THREE.Matrix4().compose(world(x, y, z), rotation, new THREE.Vector3(w, h, d)));
  const box = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const p = world(x, y, z);
    boxes.push({ position: { x: p.x, y: p.y, z: p.z }, halfExtents: { x: w / 2, y: h / 2, z: d / 2 }, rotation: plan.yaw });
  };
  for (let z = -plan.length / 2 + .5; z < plan.length / 2; z += 1) piece(0, plan.y, z, 5.2, .22, .96);
  box(0, plan.y, 0, 5.2, .22, plan.length);
  for (const x of [-2.4, 2.4]) {
    piece(x, plan.y - .28, 0, .24, .36, plan.length);
    piece(x, plan.y + .95, 0, .12, .14, plan.length);
    box(x, plan.y + .65, 0, .16, 1.3, plan.length);
    for (let z = -plan.length / 2 + .3; z <= plan.length / 2; z += 4) {
      const p = world(x, 0, z), bottom = Math.max(plan.y - 9, terrain.heightAt(p.x, p.z) - .5);
      const top = plan.y + 1.1;
      if (top > bottom) piece(x, (top + bottom) / 2, z, .24, top - bottom, .24);
    }
  }
  const mesh = new THREE.InstancedMesh(geometry, wood, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.instanceMatrix.needsUpdate = true;
  mesh.name = 'QA coastal timber pier'; mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); root.add(mesh);
  return { geometry, meshes: [mesh], boxes };
}
