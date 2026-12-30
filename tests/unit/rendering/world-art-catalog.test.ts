// @ts-expect-error node builtins are available under vitest; the project does not depend on @types/node
import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { artBiome, BIOME_TERRAIN_MATERIALS, BIOME_VEGETATION, gaitFor, GAITS, HAND_SLOT, latticeVariant, ORE_FAMILY, pickNode, pickRock, pickTree, pickUnderstory, PROP_SLOT, RESOURCE_NODE, RESOURCE_PLANTS, rockFamily, SKIN_SLOT, STATION_PARTS, terrainMaterialFamily, TREE_SLOT, TREE_VARIANTS, VARIANT_CELL, wildlifeClip } from '../../../src/rendering/envArt/worldArtCatalog';
import type { WildlifeSpecies, WildlifeState } from '../../../src/combat/wildlife';
import { STATION_KINDS } from '../../../src/survival/stations';
import { ITEMS } from '../../../src/items/definitions';

const { existsSync, readdirSync } = fs as { existsSync(p: string): boolean; readdirSync(p: string): string[] };
const readFileSync = (p: string, _enc: 'utf8') => fs.readFileSync(p, 'utf8') as string;
const DIR = 'assets-qa/env-art/models-v4/';
/** Stations and food of v0.19; at runtime this pack goes over the older one. */
const NEWER = 'assets-qa/env-art/models-v6/', NEWEST = 'assets-qa/env-art/models-v7/', V11 = 'assets-qa/env-art/models-v11/', V14 = 'assets-qa/env-art/models-v14/', V21 = 'assets-qa/env-art/models-v21/', V22 = 'assets-qa/env-art/models-v22/';
function glb(file: string, dir = DIR) { const b = new Uint8Array(fs.readFileSync(dir + file)), n = new DataView(b.buffer, b.byteOffset).getUint32(12, true); return JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n))) as { nodes: { name: string; mesh?: number }[]; animations?: { name: string }[]; materials?: { name: string }[] }; }
const nodes = new Map(readdirSync(DIR).filter(f => f.endsWith('.glb')).map(f => [f, glb(f)]));
const stationNodes = [...nodes.get('stations.glb')!.nodes, ...glb('stations_v6.glb', NEWER).nodes, ...glb('stations_v7.glb', NEWEST).nodes, ...glb('stations_v11.glb', V11).nodes, ...glb('stations_v21.glb', V21).nodes, ...glb('stations_defence_v21.glb', V21).nodes, ...glb('garden_v22.glb', V22).nodes];
const names = (f: string) => new Set(nodes.get(f)!.nodes.filter(n => n.mesh !== undefined).map(n => n.name.split('__')[0]!));
const world = new Set([...nodes.keys()].filter(f => !/^(items|stations|building|fp_|island|coastalBoar)/.test(f)).flatMap(f => [...names(f)]));
const BIOMES = ['COAST', 'TEMPERATE FOREST', 'TEMPERATE GRASSLAND', 'WETLAND / MARSH', 'ARID', 'SNOW / ALPINE', 'ROCKY MOUNTAIN', 'ROCKY UPLAND', 'FOREST', 'GRASSLAND'];
const SPEED = { islandWolf: 3.25, coastalBoar: 2.8, islandScavenger: 2.55, islandDeer: 4.15 } satisfies Partial<Record<WildlifeSpecies, number>>; // src/combat/wildlife.ts SPECIES

describe('world art catalog', () => {
  it('names only assets that exist in the v4 GLBs', () => {
    const used = [...Object.values(TREE_VARIANTS).flatMap(v => [...v.adult, ...v.young, v.stump, v.log]), ...Object.values(BIOME_VEGETATION).flatMap(b => [...Object.keys(b.understory), ...b.rocks, ...b.landmarks]), ...Object.values(RESOURCE_NODE).flatMap(n => [...n.variants, n.depleted]), ...Object.values(RESOURCE_PLANTS).flat()];
    expect(used.filter(a => !world.has(a))).toEqual([]);
  });
  it('covers every station, building piece and item id with three LODs', () => {
    for (const k of STATION_KINDS) for (const lod of [0, 1, 2]) expect(stationNodes.some(n => n.name.startsWith(`${k}__lod${lod}__`)), `${k} lod${lod}`).toBe(true);
    for (const g of ['wood', 'stone', 'metal']) for (const p of ['foundation', 'wall', 'doorway', 'floor', 'roof', 'door']) expect(names(`building_${g}.glb`).has(`${p}_${g}`), `${p}_${g}`).toBe(true);
    const meta = { ...JSON.parse(readFileSync(`${DIR}items.json`, 'utf8')), ...JSON.parse(readFileSync(`${NEWER}items_v6.json`, 'utf8')), ...JSON.parse(readFileSync(`${NEWEST}items_v7.json`, 'utf8')), ...JSON.parse(readFileSync(`${NEWEST}stations_v7.json`, 'utf8')), ...JSON.parse(readFileSync(`${V11}items_v11.json`, 'utf8')), ...JSON.parse(readFileSync(`${V11}stations_v11.json`, 'utf8')), ...JSON.parse(readFileSync(`${V14}items_v14.json`, 'utf8')), ...JSON.parse(readFileSync(`${V21}items_v21.json`, 'utf8')), ...JSON.parse(readFileSync(`${V21}weapons_v21.json`, 'utf8')), ...JSON.parse(readFileSync(`${V21}stations_v21.json`, 'utf8')), ...JSON.parse(readFileSync(`${V21}stations_defence_v21.json`, 'utf8')), ...JSON.parse(readFileSync(`${V22}items_v22.json`, 'utf8')), ...JSON.parse(readFileSync(`${V22}garden_v22.json`, 'utf8')) } as Record<string, unknown>;
    expect(Object.keys(ITEMS).filter(id => !(id in meta))).toEqual([]);
    for (const [k, parts] of Object.entries(STATION_PARTS)) for (const p of parts!) expect(stationNodes.some(n => n.name.startsWith(`${k}__`) && (n.name.endsWith(`__${p}`))), `${k} ${p}`).toBe(true);
  });
  it('points every slot at a shipped 512 texture pair', () => {
    const families = [...Object.values(PROP_SLOT).map(s => s.family), ...Object.values(SKIN_SLOT), ...Object.values(HAND_SLOT), ...Object.values(TREE_SLOT), ...Object.values(ORE_FAMILY), ...BIOMES.map(rockFamily)];
    for (const f of new Set(families)) for (const m of ['albedo-512', 'nr-512']) expect(existsSync(`assets-qa/env-art/${f}/${m}.webp`), `${f}/${m}`).toBe(true);
    const slots = (f: string) => new Set(nodes.get(f)!.nodes.filter(n => n.mesh !== undefined).map(n => n.name.split('__')[2]!));
    for (const f of ['stations.glb', 'items.glb', 'building_wood.glb', 'building_stone.glb', 'building_metal.glb']) expect([...slots(f)].filter(s => !(s in PROP_SLOT) && !['glow', 'fire', 'glass'].includes(s)), f).toEqual([]);
    expect(nodes.get('fp_arms_v4.glb')!.materials!.map(m => m.name).filter(n => !(n in HAND_SLOT))).toEqual([]);
  });
  it('routes only available terrain families and leaves missing biome surfaces explicit', () => {
    for (const [biome, route] of Object.entries(BIOME_TERRAIN_MATERIALS)) {
      expect(terrainMaterialFamily(biome, 'rock')).toBe(route.rock);
      expect(route.ground, `${biome} ground remains on its current implementation`).toBeNull();
      expect(route.shore, `${biome} shore has no approved map`).toBeNull();
      expect(route.snow, `${biome} snow has no approved map`).toBeNull();
      const family = route.rock!;
      for (const q of [512, 1024]) for (const file of ['albedo', 'nr']) expect(existsSync(`assets-qa/env-art/${family}/${file}-${q}.webp`), `${biome} ${family} ${file}-${q}`).toBe(true);
    }
    expect(terrainMaterialFamily('TEMPERATE FOREST', 'ground')).toBeNull();
    expect(terrainMaterialFamily('SNOW / ALPINE', 'snow')).toBeNull();
  });
  it('is deterministic and gives each biome its own trees', () => {
    const seen = new Map<string, Set<string>>();
    for (const b of BIOMES) for (let i = 0; i < 900; i++) { const x = (i % 30) * 6.3 - 90, z = Math.floor(i / 30) * 6.3 - 90, t = pickTree(x, z, b, 731942); expect(pickTree(x, z, b, 731942)).toEqual(t); expect(world.has(t.asset), t.asset).toBe(true); expect(BIOME_VEGETATION[artBiome(b)].trees[t.species]).toBeGreaterThan(0); (seen.get(b) ?? seen.set(b, new Set()).get(b)!).add(t.asset); expect(world.has(pickUnderstory(x, z, b, 1))).toBe(true); expect(world.has(pickRock(x, z, b, 1))).toBe(true); }
    expect(seen.get('TEMPERATE FOREST')!.size).toBeGreaterThanOrEqual(18); for (const b of BIOMES) expect(seen.get(b)!.size, b).toBeGreaterThanOrEqual(8);
    expect([...seen.get('SNOW / ALPINE')!].some(a => /oak|palm|beech/.test(a))).toBe(false);
  });
  it('never repeats a variant of one species and age in adjacent cells', () => {
    for (const n of [2, 3, 4]) for (let x = -6; x < 6; x++) for (let z = -6; z < 6; z++) { const v = latticeVariant(x, z, n, 5); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(n); expect(latticeVariant(x + 1, z, n, 5)).not.toBe(v); expect(latticeVariant(x, z + 1, n, 5)).not.toBe(v); }
    let same = 0; for (let i = -40; i < 40; i++) for (let j = -40; j < 40; j++) { const a = pickTree((i + .5) * VARIANT_CELL, (j + .5) * VARIANT_CELL, 'TEMPERATE FOREST', 9), b = pickTree((i + 1.5) * VARIANT_CELL, (j + .5) * VARIANT_CELL, 'TEMPERATE FOREST', 9); if (a.age === 'adult' && b.age === 'adult' && a.asset === b.asset) same++; } expect(same).toBe(0);
  });
  it('uses all three variants of each ore', () => { for (const k of ['stone', 'metal', 'sulfur', 'hqmetal'] as const) expect(new Set(Array.from({ length: 60 }, (_, i) => pickNode(k, i * 3.1, i * 1.7, 5))).size).toBe(3); });
  it('matches the gait speeds exported from Blender and keeps playback near natural at game speeds', () => {
    for (const s of Object.keys(SPEED) as (keyof typeof SPEED)[]) { // the later species: tests/unit/gameplay/varied-fauna.test.ts
      const meta = JSON.parse(readFileSync(`${DIR}${s}.json`, 'utf8')) as { clips: Record<string, { metresPerSecond?: number }> }; for (const g of GAITS[s]) expect(meta.clips[g.clip]!.metresPerSecond).toBe(g.speed);
      const chase = gaitFor(s, SPEED[s]); expect(chase.timeScale).toBeGreaterThan(.7); expect(chase.timeScale).toBeLessThan(1.3); const wander = gaitFor(s, SPEED[s] * .18); expect(wander.clip).toBe('walk'); expect(wander.timeScale).toBeGreaterThan(.45); expect(wander.timeScale).toBeLessThan(1.3);
    }
    expect(gaitFor('islandWolf', 0).clip).toBe('idle'); expect(gaitFor('islandWolf', NaN).clip).toBe('idle');
  });
  it('maps every wildlife state to a clip that exists in the model', () => {
    const states: WildlifeState[] = ['wander', 'investigate', 'chase', 'reposition', 'stagger', 'return', 'raid', 'attack', 'flee', 'dead'];
    for (const s of Object.keys(SPEED) as (keyof typeof SPEED)[]) { const clips = new Set(nodes.get(`${s}.glb`)!.animations!.map(a => a.name)); for (const st of states) for (const v of [0, .5, 3]) for (const w of ['melee', 'rifle', 'bow'] as const) { const c = wildlifeClip(s, st, v, w); expect(clips.has(c.clip), `${s} ${st} ${v} ${w} -> ${c.clip}`).toBe(true); } }
  });
});
