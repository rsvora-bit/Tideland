import * as THREE from 'three';
import { TextureCache } from './environmentArtOverhaul';
import { PROP_SLOT, SKIN_SLOT, TREE_SLOT } from './worldArtCatalog';
import { enamelMaterial, loadPair, loadTerrainPair, matte, propMaterial, surfaceMaterial, type PackedPair } from './worldArtMaterials';

/** V4 models carry no glTF materials: the third part of `family__lodN__slot[__detail]` names the surface. */
export const v4Slot = (name: string): string | undefined => name.split('__')[2];
const PLAIN = new Set(['glow', 'fire', 'glass']);

/**
 * Materials of the V4 stations, structures and wildlife in the ordinary game, matching the approved showcase.
 * Textures are shared for the whole session; materials belong to one world because they follow its wetness.
 */
export class V4SurfaceLibrary {
  private readonly cache: TextureCache;
  /** One repeated pair per slot: materials of stations, buildings, items and landmarks use the same texture objects. */
  private readonly pairs = new Map<string, Promise<PackedPair>>();
  constructor(anisotropy: number, assetBase = new URL('assets/world-art', document.baseURI).toString()) { this.cache = new TextureCache(anisotropy, assetBase); }

  /** Gives every mesh under the roots the material of its slot. Rejects when a slot is unknown or a texture is missing. */
  async apply(roots: readonly THREE.Object3D[], kind: 'prop' | 'skin', wetness: { value: number }): Promise<Map<string, THREE.Material>> {
    const meshes: THREE.Mesh[] = []; for (const root of roots) root.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
    const slots = [...new Set(meshes.map(mesh => v4Slot(mesh.name) ?? ''))];
    const materials = new Map(await Promise.all(slots.map(async slot => [slot, kind === 'prop' ? await this.prop(slot, wetness) : await this.skin(slot, wetness)] as const)));
    for (const mesh of meshes) { const previous = mesh.material; mesh.material = materials.get(v4Slot(mesh.name) ?? '')!; for (const material of Array.isArray(previous) ? previous : [previous]) material.dispose(); }
    return materials;
  }
  /** Texture pair of a prop slot, repeated in metres, for surfaces that keep their own material. */
  pair(slot: string): Promise<PackedPair> {
    const surface = PROP_SLOT[slot]; if (!surface) return Promise.reject(new Error(`V4 prop surface "${slot}" is unknown`));
    const key = `${surface.family}|${surface.tile}`, known = this.pairs.get(key); if (known) return known;
    const pair = loadPair(this.cache, surface.family, surface.tile); this.pairs.set(key, pair); pair.catch(() => this.pairs.delete(key)); return pair;
  }
  /** Bark pairs by trunk slot, in the metric layout of the tree models. */
  async barks(): Promise<Record<string, PackedPair>> { return Object.fromEntries(await Promise.all(Object.entries(TREE_SLOT).map(async ([slot, family]) => [slot, await loadPair(this.cache, family)] as const))); }
  /** Texture pair of a whole family for materials that project it in world space. */
  family(name: string): Promise<PackedPair> { const known = this.pairs.get(name); if (known) return known; const pair = loadTerrainPair(this.cache, name); this.pairs.set(name, pair); pair.catch(() => this.pairs.delete(name)); return pair; }
  private async prop(slot: string, wetness: { value: number }): Promise<THREE.Material> {
    if (PLAIN.has(slot)) return propMaterial(slot, null, wetness);
    if (slot === 'enamel') return enamelMaterial(await this.pair('paint'), wetness);
    return propMaterial(slot, await this.pair(slot), wetness);
  }
  private async skin(slot: string, wetness: { value: number }): Promise<THREE.Material> {
    if (slot === 'eye') return surfaceMaterial('eye', null, { gain: 1, rough: .12 });
    const family = SKIN_SLOT[slot]; if (!family) throw new Error(`V4 skin surface "${slot}" is unknown`);
    const pair: PackedPair = await loadPair(this.cache, family), steel = slot === 'steel', canvas = slot === 'canvas';
    return matte(surfaceMaterial(`skin ${slot}`, pair, { gain: canvas ? 1.15 : 1.9, metal: steel ? .12 : 0, double: canvas, wet: wetness }), steel ? 1 : .35);
  }
}
