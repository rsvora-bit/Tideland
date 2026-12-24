import * as THREE from 'three';

/**
 * Builds the legacy renderer's small adapter shape from the approved V4 tree
 * collection. The renderer still owns its existing instance identities and
 * collision proxies. Only the visual source geometry is substituted.
 */
export const V4_TREE_ADAPTERS = {
  broadleaf_a: ['oak', 'oak_a'],
  broadleaf_b: ['beech', 'beech_a'],
  broadleaf_c: ['birch', 'birch_a'],
  conifer_a: ['spruce', 'spruce_a'],
  conifer_b: ['fir', 'fir_a'],
  conifer_c: ['pine', 'pine_a'],
  alpine_conifer: ['spruce', 'spruce_alpine'],
  marsh_tree: ['birch', 'birch_b'],
  coastal_tree: ['pine', 'pine_b'],
  palm_tree_a: ['palm', 'palm_a'],
} as const;

/** Kinds that only woods of world revision 9 grow: models-v5/woods and two more variants of the first set. */
export const WOODS_TREE_ADAPTERS = {
  alder: ['woods', 'alder_a'],
  alder_bushy: ['woods', 'alder_b'],
  willow: ['woods', 'willow_a'],
  willow_low: ['woods', 'willow_b'],
  dune_pine: ['woods', 'pine_dune'],
  wind_pine: ['woods', 'pine_wind'],
  aspen: ['woods', 'aspen_a'],
  rowan: ['woods', 'rowan_a'],
  tall_oak: ['oak', 'oak_b'],
  full_spruce: ['spruce', 'spruce_b'],
} as const;

export type V4TreeAdapterId = keyof typeof V4_TREE_ADAPTERS;

/** Adapt one named V4 asset variant to the existing LOD0/1/2 object contract. */
export function createV4LodAdapter(source: THREE.Object3D, variant: string, label = variant): THREE.Group {
  source.updateMatrixWorld(true);
  const root = new THREE.Group(); root.name = `V4 visual adapter ${label}`;
  for (let lod = 0; lod < 3; lod++) {
    const level = new THREE.Group(); level.name = `LOD${lod}`; let found = false;
    source.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const prefix = `${variant}__lod${lod}__`; if (!object.name.startsWith(prefix)) return; found = true;
      const slot = object.name.slice(prefix.length).split('__')[0] ?? '', mesh = object.clone(false);
      mesh.matrix.copy(object.matrixWorld); mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.matrixAutoUpdate = true;
      const materials = (Array.isArray(object.material) ? object.material : [object.material]).map(material => {
        const clone = material.clone(); clone.name = /bark|cbark|timber|wood/i.test(slot) ? 'bark' : /ore/i.test(slot) ? slot : 'foliage';
        clone.color.setHex(/bark|cbark|timber|wood/i.test(slot) ? (variant.startsWith('birch') ? 0x735b42 : 0x5a432e) : FOLIAGE_TINT[variant.split('_')[0]!] ?? 0x68745b);
        return clone;
      });
      mesh.material = Array.isArray(object.material) ? materials : materials[0]!; level.add(mesh);
    });
    if (!found) throw new Error(`Missing V4 asset ${variant} LOD${lod}`); root.add(level);
  }
  return root;
}

const FOLIAGE_TINT: Record<string, number> = {
  oak: 0x607a3e, beech: 0x587345, birch: 0x71864b,
  spruce: 0x465d36, fir: 0x4a633a, pine: 0x5a703d, palm: 0x597447,
  alder: 0x54703f, willow: 0x7f8c70, aspen: 0x7a8f50, rowan: 0x647c42,
};

/**
 * Conifer leaders end in a tuft on a 3 cm stem, thinner than a pixel from 15 m, so the tuft seemed to float in the sky.
 * The upper stem is widened by up to `width` metres along its normals (it leans, so its centre is not the tree axis).
 */
export function thickenLeader(source: THREE.BufferGeometry, width: number): THREE.BufferGeometry {
  const geometry = source.clone(), p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'); geometry.computeBoundingBox(); const top = geometry.boundingBox!.max.y;
  const end: number[] = [], centre = new THREE.Vector2(); for (let i = 0; i < p.count; i++) if (p.getY(i) > top - .06) { end.push(i); centre.x += p.getX(i); centre.y += p.getZ(i); } centre.divideScalar(end.length);
  for (let i = 0; i < p.count; i++) {
    if (end.includes(i)) { // The last ring has upward normals: open it around its centre and run it into the tuft.
      const dx = p.getX(i) - centre.x, dz = p.getZ(i) - centre.y, r = Math.hypot(dx, dz) || 1; p.setXYZ(i, centre.x + dx / r * width, p.getY(i) + .3, centre.y + dz / r * width); continue;
    }
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), amount = width * THREE.MathUtils.smoothstep(y / top, .6, .95);
    if (amount > 0 && Math.hypot(x, z) < .16) p.setXYZ(i, x + n.getX(i) * amount, y, z + n.getZ(i) * amount);
  }
  return geometry;
}

export function createV4TreeAdapters(sources: Readonly<Record<string, THREE.Object3D>>): Record<V4TreeAdapterId, THREE.Group> {
  return adaptTrees(sources, V4_TREE_ADAPTERS);
}
export function createWoodsTreeAdapters(sources: Readonly<Record<string, THREE.Object3D>>): Record<keyof typeof WOODS_TREE_ADAPTERS, THREE.Group> {
  return adaptTrees(sources, WOODS_TREE_ADAPTERS);
}
function adaptTrees<Id extends string>(sources: Readonly<Record<string, THREE.Object3D>>, table: Readonly<Record<Id, readonly [string, string]>>): Record<Id, THREE.Group> {
  const result = {} as Record<Id, THREE.Group>;
  for (const [adapterId, [file, variant]] of Object.entries(table) as [Id, readonly [string, string]][]) {
    const family = file === 'woods' ? variant.split('_')[0]! : file;
    const source = sources[file];
    if (!source) throw new Error(`Missing V4 tree family ${file}`);
    source.updateMatrixWorld(true);
    const root = new THREE.Group();
    root.name = `V4 tree adapter ${adapterId}`;
    for (let lod = 0; lod < 3; lod++) {
      const level = new THREE.Group();
      level.name = `LOD${lod}`;
      let found = false;
      source.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        const prefix = `${variant}__lod${lod}__`;
        if (!object.name.startsWith(prefix)) return;
        found = true;
        const slot = object.name.slice(prefix.length).split('__')[0] ?? '';
        const mesh = object.clone(false);
        mesh.matrix.copy(object.matrixWorld);
        mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
        mesh.matrixAutoUpdate = true;
        const materials = (Array.isArray(object.material) ? object.material : [object.material]).map(material => {
          const clone = material.clone();
          const bark = /bark|cbark|timber|wood/i.test(slot);
          clone.name = bark ? 'bark' : 'foliage';
          // Leaf cards are cut out by the shared atlas; the renderer keeps their UVs because of this flag.
          if (!bark) clone.userData.foliageAtlas = true; else clone.userData.barkSlot = slot;
          // Blender source nodes intentionally export neutral materials. The
          // shared renderer applies vertex colour and seasonal lighting, so
          // give each family a restrained species base tint before that pass.
          clone.color.setHex(bark ? (family === 'birch' || family === 'aspen' ? 0x735b42 : 0x5a432e) : FOLIAGE_TINT[family] ?? 0x5c7440);
          return clone;
        });
        if (slot === 'cbark' && (family === 'spruce' || family === 'fir')) mesh.geometry = thickenLeader(object.geometry, [.1, .17, .24][lod]!);
        mesh.material = Array.isArray(object.material) ? materials : materials[0]!;
        level.add(mesh);
      });
      if (!found) throw new Error(`Missing V4 tree adapter ${adapterId} LOD${lod}`);
      root.add(level);
    }
    result[adapterId] = root;
  }
  return result;
}
