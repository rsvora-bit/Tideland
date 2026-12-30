import type { WildlifeSpecies, WildlifeState } from '../../combat/wildlife';
import type { ItemId, PieceType, StructureGrade } from '../../core/types';
import type { StationKind } from '../../survival/stations';

/**
 * v0.19 world art v4: how existing game IDs and biomes map to the assets in assets-qa/env-art/models-v4.
 * Pure data and deterministic functions (no Three.js, no loading), so the world integrator can use it from
 * generation code, renderers and tests alike. Nothing here changes IDs, collision, saves or gameplay values.
 */

// ---------- biomes ----------
export type ArtBiome = 'coast' | 'forest' | 'grassland' | 'wetland' | 'arid' | 'alpine' | 'mountain';
/** Accepts the names of every terrain generation (src/terrain/island.ts). */
export function artBiome(biome: string): ArtBiome {
  const b = biome.toUpperCase();
  if (b.includes('SNOW') || b.includes('ALPINE')) return 'alpine';
  if (b.includes('ROCK') || b.includes('MOUNTAIN')) return 'mountain';
  if (b.includes('WETLAND') || b.includes('MARSH')) return 'wetland';
  if (b.includes('ARID')) return 'arid';
  if (b.includes('COAST')) return 'coast';
  if (b.includes('FOREST')) return 'forest';
  return 'grassland';
}

// ---------- vegetation ----------
export type TreeSpecies = 'spruce' | 'fir' | 'pine' | 'oak' | 'birch' | 'beech' | 'palm';
/** Variants per species and age. Consecutive entries differ most in silhouette, so neighbours should differ by one. */
export const TREE_VARIANTS: Record<TreeSpecies, { adult: readonly string[]; young: readonly string[]; stump: string; log: string }> = {
  spruce: { adult: ['spruce_a', 'spruce_b', 'spruce_c'], young: ['spruce_young', 'spruce_sapling'], stump: 'stump_conifer', log: 'log_conifer' },
  fir: { adult: ['fir_a', 'fir_b'], young: ['fir_young', 'fir_sapling'], stump: 'stump_conifer', log: 'log_conifer' },
  pine: { adult: ['pine_a', 'pine_b'], young: ['pine_young', 'pine_sapling'], stump: 'stump_conifer', log: 'log_conifer' },
  oak: { adult: ['oak_a', 'oak_b'], young: ['oak_young', 'oak_sapling'], stump: 'stump_oak', log: 'log_mossy' },
  birch: { adult: ['birch_a', 'birch_b'], young: ['birch_young', 'birch_sapling'], stump: 'stump_birch', log: 'log_birch' },
  beech: { adult: ['beech_a', 'beech_b'], young: ['beech_young', 'beech_sapling'], stump: 'stump_oak', log: 'log_mossy' },
  palm: { adult: ['palm_a', 'palm_b'], young: ['palm_young'], stump: 'stump_oak', log: 'log_mossy' },
};
/** Wind-shaped or stunted forms that replace the ordinary adults in harsh biomes. */
const BIOME_ADULTS: Partial<Record<ArtBiome, Partial<Record<TreeSpecies, readonly string[]>>>> = {
  coast: { pine: ['pine_coast', 'pine_a'], oak: ['oak_coast', 'oak_b'] },
  alpine: { spruce: ['spruce_alpine', 'spruce_c'] },
  mountain: { spruce: ['spruce_alpine', 'spruce_b', 'spruce_c'] },
};

export interface BiomeVegetation {
  /** Relative weight of each species; stands of one species form through low-frequency noise. */
  trees: Partial<Record<TreeSpecies, number>>;
  /** Share of placements that are young trees / dead wood. */
  young: number; dead: number;
  /** Ground plants with relative weight, and how many to aim for per 100 m2 near the player. */
  understory: Readonly<Record<string, number>>; density: number;
  rocks: readonly string[]; landmarks: readonly string[];
}
export const BIOME_VEGETATION: Record<ArtBiome, BiomeVegetation> = {
  coast: { trees: { pine: 5, oak: 2, palm: 2 }, young: .18, dead: .05, understory: { drygrass_a: 5, drygrass_b: 4, juniper: 1, heather_a: 2, heather_b: 1 }, density: 14, rocks: ['tide_boulders_a', 'boulder_c', 'boulder_d'], landmarks: ['sea_stack_a', 'cliff_face_a', 'wave_shelf_a'] },
  forest: { trees: { spruce: 4, fir: 2, beech: 3, birch: 2, oak: 2, pine: 1 }, young: .3, dead: .08, understory: { fern_a: 5, fern_b: 4, bilberry_a: 5, bilberry_b: 4, shrub_hazel: 1, grass_a: 3, branch_litter: 1 }, density: 34, rocks: ['boulder_a', 'boulder_b', 'boulder_e'], landmarks: ['ledge_a'] },
  grassland: { trees: { oak: 4, birch: 4, beech: 1 }, young: .25, dead: .03, understory: { grass_a: 6, grass_b: 6, meadow_mix: 3, meadow_white: 2, heather_b: .3, shrub_oak: .2 }, density: 40, rocks: ['boulder_b', 'boulder_d'], landmarks: ['ledge_a'] },
  wetland: { trees: { birch: 5, pine: 2, spruce: 1 }, young: .35, dead: .14, understory: { reed_a: 5, reed_b: 5, shrub_willow: 2, grass_b: 4, fern_b: 1 }, density: 36, rocks: ['boulder_e'], landmarks: [] },
  arid: { trees: { pine: 4, oak: 1, palm: 1 }, young: .2, dead: .18, understory: { drygrass_a: 6, drygrass_b: 5, juniper: 1.5, heather_b: .5 }, density: 10, rocks: ['boulder_c', 'boulder_d'], landmarks: ['mesa_a', 'arch_a', 'hoodoo_a'] },
  alpine: { trees: { spruce: 6, fir: 2 }, young: .3, dead: .12, understory: { drygrass_b: 4, juniper: 2, bilberry_b: 1 }, density: 8, rocks: ['boulder_a', 'boulder_c', 'scree_a'], landmarks: ['crag_a', 'crag_b', 'ridge_a'] },
  mountain: { trees: { spruce: 4, pine: 3, fir: 2 }, young: .25, dead: .12, understory: { drygrass_a: 3, juniper: 2, heather_a: 3, heather_b: 2, bilberry_a: 1 }, density: 12, rocks: ['boulder_a', 'boulder_c', 'boulder_e', 'scree_a', 'scree_b'], landmarks: ['crag_a', 'crag_b', 'ridge_a', 'ledge_a'] },
};

/**
 * Explicit, reversible material routes for the future terrain shader integration.
 * `null` means that no suitable source has been delivered. Callers must preserve
 * the existing terrain layer for those roles instead of silently substituting a
 * different surface. Only the rock substrate currently has approved source maps.
 */
export type TerrainMaterialRole = 'ground' | 'rock' | 'shore' | 'snow';
export type TerrainMaterialRoute = Readonly<Record<TerrainMaterialRole, string | null>>;
export const BIOME_TERRAIN_MATERIALS: Record<ArtBiome, TerrainMaterialRoute> = {
  coast: { ground: null, rock: 'textures-v3/cliff-rock', shore: null, snow: null },
  forest: { ground: null, rock: 'textures-v4/granite', shore: null, snow: null },
  grassland: { ground: null, rock: 'textures-v4/granite', shore: null, snow: null },
  wetland: { ground: null, rock: 'textures-v4/granite', shore: null, snow: null },
  arid: { ground: null, rock: 'textures-v4/sandstone', shore: null, snow: null },
  alpine: { ground: null, rock: 'textures-v4/granite', shore: null, snow: null },
  mountain: { ground: null, rock: 'textures-v4/granite', shore: null, snow: null },
};
export function terrainMaterialFamily(biome: string, role: TerrainMaterialRole): string | null {
  return BIOME_TERRAIN_MATERIALS[artBiome(biome)][role];
}
/** Large bushes; fruit-bearing `berry_bush` and `flax_*` are resource nodes and must not be scattered as decoration. */
export const RESOURCE_PLANTS = { fiber: ['flax_a', 'flax_b'], berries: ['berry_bush'] } as const;

/** Deterministic hash of integers to 0..1. */
export function hash01(x: number, z: number, seed: number, salt = 0): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(salt | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
function standNoise(x: number, z: number, seed: number, salt: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - ix), v = f(z - iz), h = (a: number, b: number) => hash01(ix + a, iz + b, seed, salt);
  return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
}
/** Side of the variant lattice. Adjacent cells never repeat a variant of the same species and age. */
export const VARIANT_CELL = 7;
const STAND_SIZE = 46;
/** Lattice colouring: with n >= 2 variants, cells sharing an edge always get different indices. */
export function latticeVariant(cx: number, cz: number, n: number, offset: number): number {
  if (n <= 1) return 0; const k = n === 2 ? cx + cz : cx + 2 * cz; return (((k + offset) % n) + n) % n;
}
const speciesOffset = (s: TreeSpecies, seed: number) => Math.floor(hash01(s.length, s.charCodeAt(0), seed, 91) * 64);

export interface TreePick { asset: string; species: TreeSpecies; age: 'adult' | 'young' | 'dead'; yaw: number; scale: number; lean: number; stump: string; log: string }
/**
 * Asset for one tree position. Same world seed and position always give the same tree. Three layers keep the map
 * from repeating: species stands (~46 m), a variant lattice (7 m) and per-tree yaw, scale (0.86..1.16) and lean.
 */
export function pickTree(x: number, z: number, biome: string, seed: number): TreePick {
  const b = artBiome(biome), rule = BIOME_VEGETATION[b], ix = Math.round(x * 8), iz = Math.round(z * 8), h = (salt: number) => hash01(ix, iz, seed, salt);
  let species: TreeSpecies = 'spruce', best = -1;
  (Object.entries(rule.trees) as [TreeSpecies, number][]).forEach(([s, w], i) => {
    // weighted choice (Efraimidis-Spirakis key) on mostly-stand, partly-individual randomness
    const r = Math.min(.9999, Math.max(.0001, standNoise(x / STAND_SIZE, z / STAND_SIZE, seed, 11 + i) * .72 + h(31 + i) * .28)), key = r ** (1 / w); if (key > best) { best = key; species = s; }
  });
  const roll = h(3), age = roll < rule.dead ? 'dead' : roll < rule.dead + rule.young ? 'young' : 'adult', v = TREE_VARIANTS[species], cx = Math.floor(x / VARIANT_CELL), cz = Math.floor(z / VARIANT_CELL);
  const conifer = species === 'spruce' || species === 'fir' || species === 'pine', list = age === 'dead' ? [conifer ? 'snag_conifer' : 'snag_broad'] : age === 'young' ? v.young : BIOME_ADULTS[b]?.[species] ?? v.adult;
  return { asset: list[latticeVariant(cx, cz, list.length, speciesOffset(species, seed))]!, species, age, yaw: h(5) * Math.PI * 2, scale: .86 + h(6) * .3, lean: (h(7) - .5) * (b === 'coast' || b === 'alpine' ? .10 : .05), stump: v.stump, log: v.log };
}
export function pickWeighted(table: Readonly<Record<string, number>>, r: number): string {
  const e = Object.entries(table), total = e.reduce((s, [, w]) => s + w, 0); let t = r * total; for (const [k, w] of e) { t -= w; if (t < 0) return k; } return e[e.length - 1]![0];
}
export function pickUnderstory(x: number, z: number, biome: string, seed: number): string { return pickWeighted(BIOME_VEGETATION[artBiome(biome)].understory, hash01(Math.round(x * 16), Math.round(z * 16), seed, 41)); }
export function pickRock(x: number, z: number, biome: string, seed: number): string { const l = BIOME_VEGETATION[artBiome(biome)].rocks; return l[latticeVariant(Math.floor(x / VARIANT_CELL), Math.floor(z / VARIANT_CELL), l.length, Math.floor(hash01(1, 2, seed, 51) * 64))]!; }

// ---------- resources ----------
export type MinedKind = 'stone' | 'metal' | 'sulfur' | 'hqmetal';
export const RESOURCE_NODE: Record<MinedKind, { variants: readonly string[]; depleted: string }> = Object.fromEntries((['stone', 'metal', 'sulfur', 'hqmetal'] as const).map(k => [k, { variants: ['a', 'b', 'c'].map(v => `node_${k}_${v}`), depleted: `node_${k}_depleted` }])) as unknown as Record<MinedKind, { variants: readonly string[]; depleted: string }>;
export function pickNode(kind: MinedKind, x: number, z: number, seed: number): string { return RESOURCE_NODE[kind].variants[Math.floor(hash01(Math.round(x * 8), Math.round(z * 8), seed, 61) * 3)]!; }
/** Host rock follows the biome, the ore follows the resource. */
export function rockFamily(biome: string): 'textures-v4/sandstone' | 'textures-v3/cliff-rock' | 'textures-v4/granite' { return terrainMaterialFamily(biome, 'rock') as 'textures-v4/sandstone' | 'textures-v3/cliff-rock' | 'textures-v4/granite'; }
export const ORE_FAMILY: Partial<Record<MinedKind, string>> = { metal: 'textures-v4/ore-iron', sulfur: 'textures-v4/ore-sulfur', hqmetal: 'textures-v4/ore-hq' };

// ---------- wildlife ----------
export type AnimalClip = 'idle' | 'forage' | 'walk' | 'trot' | 'run' | 'attack' | 'hit' | 'death' | 'warn' | 'swim';
export type ScavengerClip = 'idle' | 'idle_rifle' | 'walk' | 'run' | 'walk_rifle' | 'run_rifle' | 'attack_melee' | 'aim_rifle' | 'fire_rifle' | 'aim_bow' | 'draw_bow' | 'fire_bow' | 'hit' | 'death';
/** Ground speed of each gait at timeScale 1 (metres per second), exported by the Blender scripts into <species>.json. */
export const GAITS: Record<WildlifeSpecies, readonly { clip: 'walk' | 'trot' | 'run'; speed: number }[]> = {
  islandWolf: [{ clip: 'walk', speed: .719 }, { clip: 'trot', speed: 3.319 }, { clip: 'run', speed: 7.609 }],
  coastalBoar: [{ clip: 'walk', speed: .592 }, { clip: 'trot', speed: 2.784 }, { clip: 'run', speed: 6.349 }],
  islandDeer: [{ clip: 'walk', speed: .815 }, { clip: 'trot', speed: 4.221 }, { clip: 'run', speed: 9.667 }],
  // Authored about one metre long, so these are the exported speeds times SPECIES.scale.
  islandFox: [{ clip: 'walk', speed: 0.48 }, { clip: 'trot', speed: 2.2 }, { clip: 'run', speed: 5.238 }],
  islandHare: [{ clip: 'walk', speed: 0.348 }, { clip: 'trot', speed: 1.697 }, { clip: 'run', speed: 5.044 }],
  mountainGoat: [{ clip: 'walk', speed: 0.64 }, { clip: 'trot', speed: 3.234 }, { clip: 'run', speed: 7.457 }],
  brownBear: [{ clip: 'walk', speed: 0.74 }, { clip: 'trot', speed: 3.077 }, { clip: 'run', speed: 7.269 }],
  polarBear: [{ clip: 'walk', speed: .808 }, { clip: 'trot', speed: 3.359 }, { clip: 'run', speed: 7.934 }],
  snake: [{ clip: 'walk', speed: .493 }, { clip: 'trot', speed: 1.044 }, { clip: 'run', speed: 2.002 }],
  crocodile: [{ clip: 'walk', speed: .405 }, { clip: 'trot', speed: 1.929 }, { clip: 'run', speed: 3.914 }],
  chicken: [{ clip: 'walk', speed: .324 }, { clip: 'trot', speed: .965 }, { clip: 'run', speed: 2.023 }],
  shark: [{ clip: 'walk', speed: 1.8 }, { clip: 'trot', speed: 3.4 }, { clip: 'run', speed: 6.4 }],
  islandScavenger: [{ clip: 'walk', speed: .939 }, { clip: 'run', speed: 3.451 }],
};
/** Gait whose natural speed is closest (as a ratio) to the measured actor speed; timeScale keeps the feet planted. */
export function gaitFor(species: WildlifeSpecies, metresPerSecond: number): { clip: 'idle' | 'walk' | 'trot' | 'run'; timeScale: number } {
  if (!(metresPerSecond > .06)) return { clip: 'idle', timeScale: 1 };
  let best = GAITS[species][0]!; for (const g of GAITS[species]) if (Math.abs(Math.log(metresPerSecond / g.speed)) < Math.abs(Math.log(metresPerSecond / best.speed))) best = g;
  return { clip: best.clip, timeScale: metresPerSecond / best.speed };
}
/** How each existing state is animated: `gait` follows the measured speed, `once` plays through and then returns to it. */
export const STATE_ANIMATION: Record<WildlifeState, { mode: 'gait' | 'once' | 'hold'; clip?: AnimalClip; rest: AnimalClip }> = {
  wander: { mode: 'gait', rest: 'forage' }, investigate: { mode: 'gait', rest: 'idle' }, chase: { mode: 'gait', rest: 'idle' }, reposition: { mode: 'gait', rest: 'idle' }, return: { mode: 'gait', rest: 'idle' },
  raid: { mode: 'once', clip: 'attack', rest: 'idle' }, attack: { mode: 'once', clip: 'attack', rest: 'idle' }, flee: { mode: 'gait', rest: 'idle' }, watch: { mode: 'gait', rest: 'idle' }, warn: { mode: 'once', clip: 'warn', rest: 'idle' }, stagger: { mode: 'once', clip: 'hit', rest: 'idle' }, dead: { mode: 'hold', clip: 'death', rest: 'death' },
};
/** Clip to play. The deer has no attack, scavengers have weapon-specific clips. */
export function wildlifeClip(species: WildlifeSpecies, state: WildlifeState, metresPerSecond: number, weapon: 'melee' | 'rifle' | 'bow' = 'melee', afloat = false): { clip: AnimalClip | ScavengerClip; timeScale: number; loop: boolean } {
  const rule = STATE_ANIMATION[state], human = species === 'islandScavenger';
  // A crocodile swims with its tail, and a shark that circles somebody keeps swimming.
  if (species === 'crocodile' && afloat && (rule.mode === 'gait' || rule.clip === 'warn')) return { clip: 'swim', timeScale: Math.max(.5, metresPerSecond / 1.485), loop: true };
  if (rule.clip === 'warn' && (species === 'shark' || species === 'islandScavenger')) return { clip: gaitFor(species, metresPerSecond).clip, timeScale: gaitFor(species, metresPerSecond).timeScale, loop: true };
  if (rule.clip === 'warn') return { clip: 'warn', timeScale: 1, loop: true };
  if (rule.mode !== 'gait' && !(rule.clip === 'attack' && (species === 'islandDeer' || species === 'mountainGoat' || species === 'chicken'))) {
    const clip = human && rule.clip === 'attack' ? (state === 'raid' || weapon === 'melee' ? 'attack_melee' : weapon === 'rifle' ? 'fire_rifle' : 'fire_bow') : rule.clip!; return { clip, timeScale: 1, loop: false };
  }
  const g = gaitFor(species, metresPerSecond); if (g.clip === 'idle') return { clip: human ? (weapon === 'rifle' ? 'idle_rifle' : 'idle') : rule.rest, timeScale: 1, loop: true };
  return { clip: human && weapon === 'rifle' ? (g.clip === 'walk' ? 'walk_rifle' : 'run_rifle') : g.clip, timeScale: g.timeScale, loop: true };
}

// ---------- stations, buildings, items ----------
/** stations.glb node prefix equals the StationKind; front faces glTF +Z like the current StationRenderer. */
export const stationAsset = (kind: StationKind): string => kind;
export const STATION_PARTS: Partial<Record<StationKind, readonly string[]>> = { recycler: ['drum', 'drum2'], generator: ['fan'], powerSwitch: ['toggle'], lamp: ['bulb'], homesteadCore: ['beacon'], campfire: ['fire'], furnace: ['fire'], secureCache: ['latch'], dryingRack: ['hides', 'meat'], largeFurnace: ['fire'], campStove: ['fire'], barrelFire: ['ember'], rainCollector: ['water'], windGenerator: ['rotor', 'meter'], waterWheel: ['rotor', 'meter'], solarPanel: ['meter'], batteryBank: ['needle', 'meter'], repairBench: ['wheel'], wallLamp: ['bulb'], electricFurnace: ['heat', 'lamp'], mixingTable: ['flame'] };
/** Rotation pivots copied from the verified stations.json source manifest, in station-local metres. */
export const STATION_PIVOTS: Partial<Record<StationKind,Readonly<Record<string,readonly [number,number,number]>>>> = { recycler:{drum:[-.44,.9,.13],drum2:[-.44,.9,-.13]},generator:{fan:[-.355,.29,-.01]},powerSwitch:{toggle:[0,.47,.09]},homesteadCore:{beacon:[0,1.6,0]},furnace:{door:[-.17,.55,.52]}, ...{cookingBench:{fire:[.52,.36,.04]}}, rainCollector:{water:[0,.5,0]}, windGenerator:{rotor:[0,4.98,.36]}, waterWheel:{rotor:[0,1.12,0]}, batteryBank:{needle:[-.045,.545,.125]}, repairBench:{wheel:[.42,1.086,-.02]}, autoTurret:{head:[0,.98,0]} };
/** building_<grade>.glb; same origin and size as StructureRenderer. */
export const structureAsset = (piece: PieceType, grade: StructureGrade): { file: string; asset: string } => ({ file: `building_${grade}.glb`, asset: `${piece}_${grade}` });
/** items.glb node prefix equals the ItemId; kits of placeable stations reuse the station model at reduced scale. */
export const itemAsset = (item: ItemId): string => item;

// ---------- materials ----------
/** GLB slot -> shared texture family and metres per tile. Prop UVs are in metres, so divide them by `tile`. */
export const PROP_SLOT: Readonly<Record<string, { family: string; tile: number; metal?: number }>> = {
  wood: { family: 'textures-v3/old-wood', tile: 1.2 }, planks: { family: 'textures-v3/building-wood', tile: 1.6 }, bark: { family: 'textures-v2/bark', tile: 1 }, steel: { family: 'textures-v4/metal-worn', tile: 1, metal: .12 }, grating: { family: 'textures-v4/metal-worn', tile: 1, metal: .12 },
  paint: { family: 'textures-v3/painted-metal', tile: 1, metal: .05 }, sheet: { family: 'textures-ind/steel-sheet-rust', tile: 1.5, metal: .08 }, rust: { family: 'textures-v3/rust-metal', tile: 1, metal: .05 }, canvas: { family: 'textures-v4/canvas', tile: .3 },
  leather: { family: 'textures-v4/leather', tile: .45 }, concrete: { family: 'textures-ind/concrete-old', tile: 2 }, plaster: { family: 'textures-v4/plaster', tile: 2 }, brick: { family: 'textures-v4/brick', tile: 1 }, slab: { family: 'textures-v4/slab', tile: 3 }, stone: { family: 'textures-v4/granite', tile: 1.2 }, gravel: { family: 'textures-v4/granite', tile: .5 }, oreiron: { family: 'textures-v4/ore-iron', tile: .5 }, oresulfur: { family: 'textures-v4/ore-sulfur', tile: .5 },
  orehq: { family: 'textures-v4/ore-hq', tile: .5 }, fur: { family: 'textures-v4/fur', tile: .36 }, plastic: { family: 'textures-ind/plastic-dark', tile: 1 }, hide: { family: 'textures-v4/hide', tile: .5 }, poly: { family: 'textures-v4/suede', tile: .12 },
};
/** Skinned slots: the tile is baked into the UVs. `eye` uses vertex colour only. */
export const SKIN_SLOT: Readonly<Record<string, string>> = { fur: 'textures-v4/fur', hide: 'textures-v4/hide', canvas: 'textures-v4/canvas', leather: 'textures-v4/leather', skin: 'textures-v4/skin', steel: 'textures-v4/metal-worn', wood: 'textures-v3/old-wood' };
export const HAND_SLOT: Readonly<Record<string, string>> = { V4_glove: 'textures-v4/suede', V4_sleeve: 'textures-v4/canvas', V4_strap: 'textures-v4/leather', V4_metal: 'textures-v4/metal-worn' };
export const TREE_SLOT: Readonly<Record<string, string>> = { cbark: 'textures-v3/conifer-bark', bark: 'textures-v2/bark', birchbark: 'textures-v4/birch-bark-b' };
