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
 * It does not change world generation, simulation, colliders or save data. While the scene renders, a batch with
 * instances inside a zone draws from a compacted copy of its instance buffers that leaves those instances out, so
 * suppressed scenery costs neither draw calls nor triangles (as if the generator had skipped the placement). The
 * game's own buffers and counts are never written and are back in place as soon as the frame is done. Small plain
 * meshes inside a zone are hidden until `dispose()`. The objects of `keep` (the replacement assets) are never
 * touched. Gameplay objects (resource trees, rocks) still exist and still collide.
 */
export class VegetationSuppressor {
  private instanced: THREE.InstancedMesh[] = [];
  private plain: THREE.Mesh[] = [];
  /** Compacted copies by mesh; rebuilt only when the game rewrote the source buffers. */
  private readonly packs = new Map<THREE.InstancedMesh, Pack>();
  /** Source state swapped out for the frame being rendered. */
  private readonly swapped: { mesh: THREE.InstancedMesh; matrix: THREE.InstancedBufferAttribute; color: THREE.InstancedBufferAttribute | null; count: number; visible: boolean }[] = [];
  private depth = 0;
  private hidden = new Set<THREE.Mesh>();
  private previous: { before: THREE.Scene['onBeforeRender']; after: THREE.Scene['onAfterRender'] } | undefined;
  private readonly v = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, private readonly zones: VegetationSuppressionZone[], private readonly keep: THREE.Object3D) {
    this.collect();
    const { onBeforeRender: before, onAfterRender: after } = scene, self = this; this.previous = { before, after };
    scene.onBeforeRender = function (this: THREE.Scene, ...args: Parameters<THREE.Scene['onBeforeRender']>) { before.apply(this, args); if (self.depth++ === 0) self.enforce(); } as THREE.Scene['onBeforeRender'];
    scene.onAfterRender = function (this: THREE.Scene, ...args: Parameters<THREE.Scene['onAfterRender']>) { if (self.depth > 0 && --self.depth === 0) self.restore(); after.apply(this, args); } as THREE.Scene['onAfterRender'];
    this.hidePlain();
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

  private hidePlain() { for (const mesh of this.plain) if (mesh.visible) { mesh.visible = false; this.hidden.add(mesh); } }

  /** Swaps in the compacted buffers for one frame; cheap when nothing changed. */
  private enforce() {
    this.hidePlain();
    for (const mesh of this.instanced) {
      const matrix = mesh.instanceMatrix, color = mesh.instanceColor, count = Math.min(mesh.count, matrix.count); if (!count || !mesh.visible) continue;
      let p = this.packs.get(mesh);
      if (!p || p.source !== matrix || p.version !== matrix.version || p.count !== count || p.colorVersion !== (color?.version ?? -1)) this.packs.set(mesh, p = this.pack(mesh, count, p));
      if (p.kept === count) continue;
      this.swapped.push({ mesh, matrix, color, count: mesh.count, visible: mesh.visible });
      if (!p.kept) { mesh.visible = false; continue; }
      mesh.instanceMatrix = p.matrix; if (color) mesh.instanceColor = p.color; mesh.count = p.kept;
    }
  }
  private pack(mesh: THREE.InstancedMesh, count: number, old: Pack | undefined): Pack {
    const matrix = mesh.instanceMatrix, color = mesh.instanceColor, a = matrix.array, w = mesh.matrixWorld, identity = isIdentity(w), keep: number[] = [];
    for (let i = 0; i < count; i++) { const o = i * 16; let x = a[o + 12]!, z = a[o + 14]!; if (!identity) { this.v.set(x, a[o + 13]!, z).applyMatrix4(w); x = this.v.x; z = this.v.z; } if (!this.inZone(x, z)) keep.push(i); }
    const p: Pack = { source: matrix, version: matrix.version, colorVersion: color?.version ?? -1, count, kept: keep.length, matrix: old?.matrix && old.matrix.count === matrix.count ? old.matrix : dynamic(matrix.count, 16), color: color ? old?.color && old.color.count === color.count ? old.color : dynamic(color.count, color.itemSize) : null };
    if (keep.length === count) return p;
    keep.forEach((i, k) => { for (let c = 0; c < 16; c++) p.matrix.array[k * 16 + c] = a[i * 16 + c]!; if (color && p.color) for (let c = 0; c < color.itemSize; c++) p.color.array[k * color.itemSize + c] = color.array[i * color.itemSize + c]!; });
    p.matrix.needsUpdate = true; if (p.color) p.color.needsUpdate = true; return p;
  }
  /** Puts the game's own buffers back. */
  private restore() { for (const s of this.swapped) { s.mesh.instanceMatrix = s.matrix; s.mesh.instanceColor = s.color; s.mesh.count = s.count; s.mesh.visible = s.visible; } this.swapped.length = 0; }

  stats(): SuppressionStats {
    let out = 0; for (const p of this.packs.values()) out += p.count - p.kept;
    return { zones: this.zones.length, meshes: this.instanced.length + this.plain.length, hiddenInstances: out, hiddenMeshes: this.hidden.size };
  }

  dispose() {
    this.restore(); this.depth = 0; if (this.previous) { this.scene.onBeforeRender = this.previous.before; this.scene.onAfterRender = this.previous.after; }
    for (const mesh of this.hidden) mesh.visible = true;
    this.packs.clear(); this.hidden.clear(); this.instanced = []; this.plain = [];
  }
}

interface Pack { source: THREE.InstancedBufferAttribute; version: number; colorVersion: number; count: number; kept: number; matrix: THREE.InstancedBufferAttribute; color: THREE.InstancedBufferAttribute | null }
function dynamic(count: number, size: number) { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size); a.setUsage(THREE.DynamicDrawUsage); return a; }
function isIdentity(m: THREE.Matrix4) { const e = m.elements; return e[0] === 1 && e[5] === 1 && e[10] === 1 && e[12] === 0 && e[13] === 0 && e[14] === 0 && e[1] === 0 && e[4] === 0; }
