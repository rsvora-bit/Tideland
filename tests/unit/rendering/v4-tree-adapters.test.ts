import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createV4TreeAdapters, V4_TREE_ADAPTERS } from '../../../src/rendering/envArt/v4TreeAdapters';

function family(variants: string[]): THREE.Group {
  const root = new THREE.Group();
  for (const variant of variants) for (let lod = 0; lod < 3; lod++) for (const slot of ['cbark', 'foliage']) {
    const material = new THREE.MeshStandardMaterial({ color: slot === 'cbark' ? 0x665544 : 0x558844 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), material);
    mesh.name = `${variant}__lod${lod}__${slot}`;
    mesh.position.y = lod + 1;
    root.add(mesh);
  }
  return root;
}

describe('V4 tree renderer adapters', () => {
  it('creates three authored visual LODs for every existing renderer species key', () => {
    const variantsByFamily = new Map<string, Set<string>>();
    for (const [, [f, v]] of Object.entries(V4_TREE_ADAPTERS)) {
      const variants = variantsByFamily.get(f) ?? new Set<string>(); variants.add(v); variantsByFamily.set(f, variants);
    }
    const sources = Object.fromEntries([...variantsByFamily].map(([f, variants]) => [f, family([...variants])])) as Record<string, THREE.Object3D>;
    const adapters = createV4TreeAdapters(sources);
    expect(Object.keys(adapters).sort()).toEqual(Object.keys(V4_TREE_ADAPTERS).sort());
    for (const adapter of Object.values(adapters)) {
      for (let lod = 0; lod < 3; lod++) {
        const level = adapter.getObjectByName(`LOD${lod}`);
        expect(level).toBeTruthy();
        const meshes: THREE.Mesh[] = [];
        level!.traverse(object => { if (object instanceof THREE.Mesh) meshes.push(object); });
        expect(meshes).toHaveLength(2);
        expect(meshes.map(mesh => (mesh.material as THREE.Material).name).sort()).toEqual(['bark', 'foliage']);
        expect((meshes.find(mesh => (mesh.material as THREE.Material).name === 'foliage')!.material as THREE.MeshStandardMaterial).color.getHex()).not.toBe(0xffffff);
      }
    }
  });

  it('fails clearly when an approved adapter has no source or missing LOD', () => {
    expect(() => createV4TreeAdapters({})).toThrow('Missing V4 tree family oak');
    const invalid = new THREE.Group(); invalid.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    invalid.children[0]!.name = 'oak_a__lod0__bark';
    expect(() => createV4TreeAdapters({ oak: invalid })).toThrow('Missing V4 tree adapter broadleaf_a LOD1');
  });
});
