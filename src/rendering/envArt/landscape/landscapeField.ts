import * as THREE from 'three';
import type { Part } from '../environmentArtOverhaul';
import { placeCell, type DetailRule, type Placement, type PlacementWorld } from './landscapeCatalog';

export interface FieldOptions { cell: number; radius: number; lod: [number, number]; seed: number; shadowLods: number; /** hard limit of instances of one asset and LOD */ capacity: number; /** shorter draw distance of assets made of pieces a few centimetres big, metres */ reach?: (asset: string) => number }
/** Streams rule-placed instances around the camera. Cells are pure functions of the seed, so leaving and coming back gives the same ground. */
export class LandscapeField {
  readonly root = new THREE.Group(); private readonly cells = new Map<string, Placement[]>(); private readonly meshes = new Map<string, THREE.InstancedMesh[][]>(); private key = ''; private live: Placement[] = []; private readonly last = new THREE.Vector3(1e9, 0, 0); lodCounts: [number, number, number] = [0, 0, 0];
  constructor(name: string, private readonly world: PlacementWorld, private readonly rules: readonly DetailRule[], lib: Map<string, Part[][]>, material: (slot: string, asset: string) => THREE.Material, private readonly o: FieldOptions) {
    this.root.name = name; for (const asset of new Set(rules.map(r => r.asset))) { const lods = lib.get(asset); if (!lods) throw new Error(`landscape: missing asset ${asset}`); this.meshes.set(asset, lods.map((parts, l) => parts.map(p => { const m = new THREE.InstancedMesh(p.geometry, material(p.slot, asset), o.capacity); m.name = `landscape ${asset} lod${l} ${p.slot}`; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = l < o.shadowLods; m.receiveShadow = true; this.root.add(m); return m; }))); }
  }
  private cellAt(cx: number, cz: number) { const k = `${cx},${cz}`; let c = this.cells.get(k); if (!c) { c = placeCell(this.world, cx, cz, this.o.cell, this.o.seed, this.rules); this.cells.set(k, c); if (this.cells.size > 900) this.cells.delete(this.cells.keys().next().value!); } return c; }
  update(cam: THREE.Vector3, visible: (x: number, y: number, z: number, r: number) => boolean, force = false): void {
    const { cell, radius, lod, capacity } = this.o, cx = Math.floor(cam.x / cell), cz = Math.floor(cam.z / cell), key = `${cx},${cz}`, n = Math.ceil(radius / cell);
    if (key !== this.key || force) { this.key = key; this.live = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const dx = Math.max(0, Math.abs(i) - 1) * cell, dz = Math.max(0, Math.abs(j) - 1) * cell; if (dx * dx + dz * dz < radius * radius) this.live.push(...this.cellAt(cx + i, cz + j)); } }
    this.last.copy(cam); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), count = new Map<string, number[]>(); this.lodCounts = [0, 0, 0];
    for (const p of this.live) { const d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); if (d > radius) continue; const far = this.o.reach?.(p.asset) ?? radius; if (d > far || !visible(p.x, p.y, p.z, this.o.cell > 20 ? 9 : 1.2)) continue; const l = d < lod[0] ? 0 : d < lod[1] ? 1 : 2; let c = count.get(p.asset); if (!c) count.set(p.asset, c = [0, 0, 0]); if (c[l]! >= capacity) continue;
      q.setFromAxisAngle(up, p.yaw); if (p.flat) { const e = this.o.cell > 20 ? 1 : .3, w = this.world; nrm.set(w.heightAt(p.x - e, p.z) - w.heightAt(p.x + e, p.z), 2 * e, w.heightAt(p.x, p.z - e) - w.heightAt(p.x, p.z + e)).normalize(); q.premultiply(t.setFromUnitVectors(up, nrm)); }
      const edge = d > far * .82 ? Math.max(.01, (far - d) / (far * .18)) : 1; m.compose(nrm.set(p.x, p.y, p.z), q, new THREE.Vector3().setScalar(p.scale * edge)); for (const mesh of this.meshes.get(p.asset)![l]!) mesh.setMatrixAt(c[l]!, m); c[l]!++; this.lodCounts[l]!++; }
    for (const [a, lods] of this.meshes) lods.forEach((ms, l) => ms.forEach(x => { x.count = count.get(a)?.[l] ?? 0; x.visible = x.count > 0; x.instanceMatrix.needsUpdate = true; }));
  }
  stats() { let draws = 0, triangles = 0, instances = 0; for (const lods of this.meshes.values()) for (const ms of lods) ms.forEach((x, i) => { if (!x.count) return; draws++; triangles += x.count * (x.geometry.index?.count ?? x.geometry.getAttribute('position').count) / 3; if (!i) instances += x.count; }); return { draws, triangles: Math.round(triangles), instances, lodCounts: this.lodCounts }; }
  placements() { return this.live; }
  dispose() { this.root.removeFromParent(); for (const lods of this.meshes.values()) for (const ms of lods) for (const x of ms) x.dispose(); }
}
