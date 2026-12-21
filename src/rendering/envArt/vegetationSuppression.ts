import * as THREE from 'three';

/**
 * A circular area in which the base game's vegetation and ground detail must not be drawn, so that a set of
 * replacement assets can be shown on its own. World space, metres.
 *
 * Integration contract for the world generator (Codex): the same shape can be handed to vegetation / detail
 * placement as an exclusion list (skip a placement whose x/z lies inside any zone), which removes the need for
 * the render-time suppression below.
 */
export interface VegetationSuppressionZone { id: string; x: number; z: number; radius: number }

export interface SuppressionStats { zones: number; meshes: number; hiddenInstances: number; hiddenMeshes: number }

/** Objects that are never touched: large surfaces and anything that is not scenery. */
const LARGE_RADIUS = 25;
const SKIP_NAME = /terrain|water|ocean|sea|sky|cloud|weather|rain|player|viewmodel|structure|station/i;

/**
 * QA/DEV-only, render-time suppression of the base game's scenery inside zones.
 *
 * It does not change world generation, simulation, colliders or save data: instances inside a zone are drawn
 * with zero scale and small plain meshes are hidden, checked every frame right before the scene renders (the
 * environment may rewrite LOD instance buffers at any time). Everything is restored by `dispose()`. The objects
 * of `keep` (the replacement assets) are never touched. Gameplay objects (resource trees, rocks) are only
 * hidden visually while the showcase is enabled; they still exist and still collide.
 */
export class VegetationSuppressor {
  private instanced: THREE.InstancedMesh[] = [];
  private plain: THREE.Mesh[] = [];
  /** Original matrix of every instance slot this suppressor zeroed, by mesh. */
  private saved = new Map<THREE.InstancedMesh, Map<number, Float32Array>>();
  private hidden = new Set<THREE.Mesh>();
  /** Original layer mask of batches skipped because every drawn instance is suppressed. */
  private readonly skipped = new Map<THREE.InstancedMesh, number>();
  private previous: THREE.Scene['onBeforeRender'] | undefined;
  private readonly m = new THREE.Matrix4();
  private readonly v = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, private readonly zones: VegetationSuppressionZone[], private readonly keep: THREE.Object3D) {
    this.collect();
    const prev = this.previous = scene.onBeforeRender, self = this;
    scene.onBeforeRender = function (this: THREE.Scene, ...args: Parameters<THREE.Scene['onBeforeRender']>) { prev.apply(this, args); self.enforce(); } as THREE.Scene['onBeforeRender'];
    this.enforce();
  }

  private inZone(x: number, z: number, pad = 0) { return this.zones.some(q => (x - q.x) ** 2 + (z - q.z) ** 2 < (q.radius + pad) ** 2); }

  private collect() {
    this.scene.updateMatrixWorld();
    const skip = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) { if (p === this.keep || p instanceof THREE.Camera || SKIP_NAME.test(p.name)) return true; } return false; };
    this.scene.traverse(o => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || skip(o)) return;
      const geo = o.geometry as THREE.BufferGeometry; if (!geo.boundingSphere) geo.computeBoundingSphere();
      const scale = o.matrixWorld.getMaxScaleOnAxis(), r = (geo.boundingSphere?.radius ?? 0) * scale;
      if (o instanceof THREE.InstancedMesh) {
        if (r > LARGE_RADIUS) return;
        const a = o.instanceMatrix.array as Float32Array, n = o.instanceMatrix.count;
        for (let i = 0; i < n; i++) { this.v.set(a[i * 16 + 12]!, a[i * 16 + 13]!, a[i * 16 + 14]!).applyMatrix4(o.matrixWorld); if (this.inZone(this.v.x, this.v.z, r)) { this.instanced.push(o); return; } }
        return;
      }
      if (r > LARGE_RADIUS) return;
      this.v.setFromMatrixPosition(o.matrixWorld); if (this.inZone(this.v.x, this.v.z, r)) this.plain.push(o);
    });
  }

  /** Re-applies the suppression; cheap when nothing changed (only candidate meshes are scanned). */
  enforce() {
    for (const mesh of this.instanced) {
      const a = mesh.instanceMatrix.array as Float32Array, n = Math.min(mesh.count, mesh.instanceMatrix.count), w = mesh.matrixWorld, identity = isIdentity(w);
      let saved = this.saved.get(mesh), changed = false, shown = false;
      for (let i = 0; i < n; i++) {
        const o = i * 16; if (a[o] === 0 && a[o + 5] === 0 && a[o + 10] === 0 && a[o + 1] === 0) continue;
        let x = a[o + 12]!, z = a[o + 14]!; if (!identity) { this.v.set(x, a[o + 13]!, z).applyMatrix4(w); x = this.v.x; z = this.v.z; }
        if (!this.inZone(x, z)) { shown = true; continue; }
        if (!saved) { saved = new Map(); this.saved.set(mesh, saved); }
        saved.set(i, a.slice(o, o + 16)); for (let k = 0; k < 12; k++) a[o + k] = 0; changed = true;
      }
      if (changed) mesh.instanceMatrix.needsUpdate = true;
      const mask = this.skipped.get(mesh);
      if (!shown && n > 0 && mask === undefined) { this.skipped.set(mesh, mesh.layers.mask); mesh.layers.mask = 0; }
      else if (shown && mask !== undefined) { mesh.layers.mask = mask; this.skipped.delete(mesh); }
    }
    for (const mesh of this.plain) if (mesh.visible) { mesh.visible = false; this.hidden.add(mesh); }
  }

  stats(): SuppressionStats {
    let live = 0; for (const s of this.saved.values()) live += s.size;
    return { zones: this.zones.length, meshes: this.instanced.length + this.plain.length, hiddenInstances: live, hiddenMeshes: this.hidden.size };
  }

  /** Restores every slot that still holds the zeroed copy of its saved original, and every hidden mesh. */
  dispose() {
    if (this.previous) this.scene.onBeforeRender = this.previous;
    for (const [mesh, slots] of this.saved) {
      const a = mesh.instanceMatrix.array as Float32Array;
      for (const [i, orig] of slots) { const o = i * 16; if (o + 16 > a.length) continue; if (a[o] === 0 && a[o + 5] === 0 && a[o + 10] === 0 && a[o + 12] === orig[12] && a[o + 14] === orig[14]) a.set(orig, o); }
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const mesh of this.hidden) mesh.visible = true;
    for (const [mesh, mask] of this.skipped) mesh.layers.mask = mask; this.skipped.clear();
    this.saved.clear(); this.hidden.clear(); this.instanced = []; this.plain = [];
  }
}

function isIdentity(m: THREE.Matrix4) { const e = m.elements; return e[0] === 1 && e[5] === 1 && e[10] === 1 && e[12] === 0 && e[13] === 0 && e[14] === 0 && e[1] === 0 && e[4] === 0; }
