import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { WildlifeSpecies } from '../../combat/wildlife';
import type { EnvArtHost, EnvArtStats, EnvArtView } from './environmentArtShowcase';
import { asset, groundMaterial, LodBatch, rng, TextureCache, TILE, triplanar, type GroundMode, type Part, type Pbr } from './environmentArtOverhaul';
import { VegetationSuppressor, type SuppressionStats, type VegetationSuppressionZone } from './vegetationSuppression';
import { gaitFor, hash01, ORE_FAMILY, pickNode, pickRock, pickTree, pickUnderstory, PROP_SLOT, rockFamily, SKIN_SLOT, TREE_SLOT, type MinedKind } from './worldArtCatalog';
import { barkV4, familyFiles, foliageV4, loadPair, matte, mergePlant, plantV4, propMaterial, surfaceFiles, surfaceMaterial, withShadowLod } from './worldArtMaterials';

/**
 * v0.19 complete world art showcase (QA/DEV only): v4 vegetation chosen by the biome rules of worldArtCatalog,
 * rocks and ore nodes, animals walking and trotting at their real speeds, stations, building pieces and items.
 * One texture cache, one material per surface family, LOD instancing. Purely visual: no colliders, simulation or save.
 */
export type WorldSiteId = 'forest' | 'alpine' | 'coast' | 'arid' | 'meadow' | 'camp' | 'workshop';
export interface WorldSite { id: WorldSiteId; biome: string; center: { x: number; y: number; z: number }; axis: number; views: EnvArtView[]; condition: { hour: number; weather: 'clear' | 'rain' } }
export interface WorldStats extends EnvArtStats {
  set: 'world'; textureCache: { entries: number; bytes: number; files: string[] };
  sceneTextures: Record<string, { materials: string[]; textures: number; bytes: number }>;
  batches: Record<string, { lod: number[]; triangles: number }>;
  animals: { id: string; clip: string; timeScale: number; lod: number; x: number; z: number }[];
  suppression: SuppressionStats & { zoneList: VegetationSuppressionZone[] };
}
Object.assign(TILE, { granite: 2.6, sandstone: 3, 'ore-iron': .9, 'ore-sulfur': .8, 'ore-hq': .7 });
const RADIUS: Record<WorldSiteId, number> = { forest: 42, alpine: 40, coast: 38, arid: 40, meadow: 40, camp: 26, workshop: 24 };
const GROUND: Record<WorldSiteId, [GroundMode, string, string]> = { forest: ['forest', 'forest-soil', 'moss'], alpine: ['slope', 'snow', 'gravel'], coast: ['coast', 'coastal-sand', 'wet-sand'], arid: ['slope', 'dirt', 'dry-grass'], meadow: ['slope', 'green-grass', 'dry-grass'], camp: ['yard', 'green-grass', 'dirt'], workshop: ['yard', 'green-grass', 'dirt'] };
const TREE_FILES = ['spruce', 'fir', 'pine', 'oak', 'birch', 'beech', 'palm', 'deadwood', 'understory'], ROCK_FILES = ['boulders', 'mountain', 'coastal', 'arid', 'ore_stone', 'ore_metal', 'ore_sulfur', 'ore_hqmetal'], PROP_FILES = ['stations', 'building_wood', 'building_stone', 'building_metal', 'items'], SPECIES: WildlifeSpecies[] = ['islandWolf', 'coastalBoar', 'islandDeer', 'islandScavenger'];
const ATLAS = 'textures-v4/foliage-atlas/albedo-alpha-1024.webp';
const LANDMARK = /^(crag|ridge|ledge|sea_stack|cliff_face|wave_shelf|mesa|arch|hoodoo)/, GROUND_PLANT = /^(fern|bilberry|grass|drygrass|meadow|flax|heather|reed|branch)/, MINERAL = /^(boulder|scree|tide|node)/;

/** Mutes the ground patch (the shared grass and moss albedo is much more saturated than the v4 plants). */
function calm(m: THREE.MeshStandardMaterial, saturation: number) { const prev = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,${saturation})*vec3(1.55,1.45,1.25);\n#include <lights_physical_fragment>`); }; m.customProgramCacheKey = () => `${key.call(m)}|calm${saturation}`; return m; }

interface Mover { id: string; root: THREE.Object3D; lods: THREE.Object3D[][]; mixer: THREE.AnimationMixer; clip: string; timeScale: number; path?: { x: number; z: number; r: number; speed: number; phase: number }; lod: number; site: WorldSiteId }

export class WorldArtShowcase {
  private root?: THREE.Group; private sitesCache?: WorldSite[]; private batches: LodBatch[] = []; private movers: Mover[] = [];
  private disposables: { dispose(): void }[] = []; private cache?: TextureCache; private suppressor?: VegetationSuppressor;
  private readonly used = new Map<string, Set<string>>(); private lodCounts: [number, number, number] = [0, 0, 0]; private lastLod = 0; private lastWind = NaN;
  constructor(private readonly host: EnvArtHost) {}

  sites(): WorldSite[] {
    if (this.sitesCache) return this.sitesCache;
    const h = this.host, out: WorldSite[] = [], H = (x: number, z: number) => h.heightAt(x, z), g = (x: number, z: number) => Math.max(H(x, z), 0);
    const clear = (x: number, z: number) => h.pois.every(p => Math.hypot(p.position.x - x, p.position.z - z) > 55) && out.every(s => Math.hypot(s.center.x - x, s.center.z - z) > 175) && Math.hypot(h.spawn.x - x, h.spawn.z - z) > 30;
    const spread = (x: number, z: number, r: number) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2, y = H(x + Math.cos(t) * r, z + Math.sin(t) * r); lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo; };
    const search = (ok: (x: number, z: number) => boolean) => { for (let r = 24; r < 1500; r += 9) for (let k = 0; k < 56; k++) { const a = k / 56 * Math.PI * 2 + r * .013, x = h.spawn.x + Math.cos(a) * r, z = h.spawn.z + Math.sin(a) * r; if (H(x, z) > .8 && ok(x, z) && clear(x, z)) return { x, z }; } return undefined; };
    const direction = (x: number, z: number, r: number, sign: number) => { let best = 0, v = -Infinity; for (let i = 0; i < 32; i++) { const t = i / 32 * Math.PI * 2, y = sign * H(x + Math.cos(t) * r, z + Math.sin(t) * r); if (y > v) { v = y; best = t; } } return best; };
    const add = (id: WorldSiteId, p: { x: number; z: number } | undefined, axis: number, hour: number, views: [string, number, number, number, number, number, number?][], weather: 'clear' | 'rain' = 'clear') => {
      if (!p) return; const c = Math.cos(axis), s = Math.sin(axis), at = (f: number, a: number) => ({ x: p.x + c * f - s * a, z: p.z + s * f + c * a });
      out.push({ id, biome: h.biomeAt(p.x, p.z), center: { x: p.x, y: g(p.x, p.z), z: p.z }, axis, condition: { hour, weather }, views: views.map(([n, f, a, tf, ta, ty, lift]) => { const e = at(f, a), t = at(tf, ta); return { id: `${id}-${n}`, from: { x: e.x, y: g(e.x, e.z) + (lift ?? 1.7), z: e.z }, to: { x: t.x, y: g(t.x, t.z) + ty, z: t.z } }; }) });
    };
    const biome = (b: string) => (x: number, z: number) => h.biomeAt(x, z) === b;
    const forest = search((x, z) => biome('TEMPERATE FOREST')(x, z) && spread(x, z, 24) < 5); add('forest', forest, forest ? direction(forest.x, forest.z, 20, 1) : 0, 10.5, [['wide', -17, 0, 10, 1, 4.5], ['floor', -6, 5, 4, 0, .5], ['up', 0, -3, 14, 6, 9]]);
    const coast = search((x, z) => { if (h.biomeAt(x, z) !== 'COAST' || H(x, z) > 2.6 || H(x, z) < 1.2) return false; const t = direction(x, z, 24, -1); return H(x + Math.cos(t) * 22, z + Math.sin(t) * 22) < -.6 && H(x - Math.cos(t) * 24, z - Math.sin(t) * 24) > 2; }); add('coast', coast, coast ? direction(coast.x, coast.z, 24, -1) : 0, 8, [['wide', -20, -9, 10, 5, 2.4], ['shore', 1, -14, 9, 8, 2.2]]);
    const meadow = search((x, z) => biome('TEMPERATE GRASSLAND')(x, z) && spread(x, z, 24) < 3); add('meadow', meadow, 0, 16.5, [['wide', -16, -7, 8, 3, 1.6], ['animals', -9, 1, 0, 0, .8, 1.35], ['trot', -8, 12, 2, 15, .8, 1.3]]);
    const camp = search((x, z) => (biome('TEMPERATE GRASSLAND')(x, z) || biome('TEMPERATE FOREST')(x, z)) && spread(x, z, 10) < .9 && spread(x, z, 20) < 3); add('camp', camp, 0, 9.5, [['wide', -11, -6, 2, 1, 1.4], ['bench', -4.2, 1.6, .2, 5.0, .7], ['people', -7, -3.5, -1.2, -4, 1.1]]);
    const workshop = search((x, z) => biome('TEMPERATE GRASSLAND')(x, z) && spread(x, z, 9) < .9 && spread(x, z, 18) < 3); add('workshop', workshop, 0, 12, [['wide', -10, -7, 2, 1, 1.3], ['machines', -4.5, 3.8, .5, 5, .7], ['items', -4.4, -4.6, -1.7, -4.4, .1, 1.55]]);
    const alpine = search((x, z) => /SNOW|MOUNTAIN/.test(h.biomeAt(x, z)) && spread(x, z, 16) < 9); add('alpine', alpine, alpine ? direction(alpine.x, alpine.z, 22, 1) : 0, 13, [['wide', -19, -3, 8, 0, 3.5], ['ore', -9.5, 0, -4.5, 0, .4]]);
    const arid = search((x, z) => h.biomeAt(x, z) === 'ARID' && spread(x, z, 20) < 7); add('arid', arid, arid ? direction(arid.x, arid.z, 22, 1) : 0, 15.5, [['wide', -19, -4, 8, 0, 2.6], ['ore', -9.5, 0, -4.5, 0, .4]]);
    return this.sitesCache = out;
  }
  suppressionZones(): VegetationSuppressionZone[] { return this.sites().map(s => ({ id: s.id, x: s.center.x, z: s.center.z, radius: RADIUS[s.id] })); }

  async enable(): Promise<WorldStats> {
    if (this.root) return this.stats();
    const h = this.host, sites = this.sites(), cache = this.cache = new TextureCache(h.anisotropy), wet = h.wetness, own = <T extends { dispose(): void }>(x: T) => { this.disposables.push(x); return x; };
    const tri = async (family: string): Promise<Pbr> => { const f = familyFiles(family), [albedo, nr] = await Promise.all([cache.get(f.albedo, true), cache.get(f.nr, false)]); return { name: family.split('/')[1]!, albedo, nr }; };
    const V1 = new Set(['coastal-sand', 'wet-sand', 'forest-soil', 'moss', 'gravel']), groundFamily = (n: string) => n === 'moss' ? 'textures-v4/moss' : `${V1.has(n) ? 'textures-v2' : 'textures-v3'}/${n}`;
    const load = (n: string) => new GLTFLoader().loadAsync(asset(`models-v4/${n}.glb`));
    const groundNames = [...new Set([...sites.flatMap(s => GROUND[s.id].slice(1) as string[]), 'moss', 'snow'])], triNames = ['textures-v4/granite', 'textures-v4/sandstone', 'textures-v3/cliff-rock', ...Object.values(ORE_FAMILY)];
    const [glbs, animalGl, atlas, grounds, tris, trees, props, skins] = await Promise.all([
      Promise.all([...TREE_FILES, ...ROCK_FILES, ...PROP_FILES].map(load)), Promise.all(SPECIES.map(load)), cache.get(ATLAS, true, false),
      Promise.all(groundNames.map(async n => [n, await tri(groundFamily(n))] as const)).then(e => new Map(e)), Promise.all(triNames.map(async n => [n, await tri(n)] as const)).then(e => new Map(e)),
      Promise.all(Object.entries(TREE_SLOT).map(async ([s, f]) => [s, await loadPair(cache, f)] as const)), Promise.all(Object.entries(PROP_SLOT).map(async ([s, d]) => [s, await loadPair(cache, d.family, d.tile)] as const)), Promise.all(Object.entries(SKIN_SLOT).map(async ([s, f]) => [s, await loadPair(cache, f)] as const)),
    ]);
    const M = new Map<string, THREE.Material>(), treeMat = new Map<string, THREE.Material>([['foliage', own(foliageV4(atlas, h))], ...trees.map(([s, p]) => [s, own(barkV4(s, p, h))] as const), ...trees.map(([s, p]) => [`foliage+${s}`, own(plantV4(s, atlas, p, h, s === 'birchbark'))] as const)]);
    for (const [s, p] of props) M.set(s, own(propMaterial(s, p, wet))); for (const s of ['glow', 'fire', 'glass']) M.set(s, own(propMaterial(s, null, wet)));
    const skin = new Map<string, THREE.Material>(skins.map(([s, p]) => [s, own(matte(surfaceMaterial(`skin ${s}`, p, { gain: s === 'canvas' ? 1.15 : 1.9, metal: s === 'steel' ? .12 : 0, double: s === 'canvas', wet }), s === 'steel' ? 1 : .35))])); skin.set('eye', own(surfaceMaterial('eye', null, { gain: 1, rough: .12 })));
    const rock = new Map<string, THREE.Material>(), rockMat = (family: string, cover: 'moss' | 'snow' | '') => { const k = `${family}|${cover}`; let m = rock.get(k); if (!m) { m = own(matte(triplanar(k, tris.get(family)!, { wet, moss: cover ? grounds.get(cover) : undefined, cavity: .62, tint: new THREE.Color().setScalar(family.endsWith('cliff-rock') ? 2.1 : family.endsWith('granite') ? 1.35 : 1.15) }), .5)); rock.set(k, m); } return m; };

    // library: every GLB node becomes one part; animated station parts are baked in their rest pose here
    const lib = new Map<string, { lods: Part[][]; file: string }>();
    [...TREE_FILES, ...ROCK_FILES, ...PROP_FILES].forEach((file, i) => { const sc = glbs[i]!.scene; sc.updateMatrixWorld(true); sc.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return; const [name, tag, slot] = o.name.split('__'); if (!name || !tag || !slot) return; const key = file === 'items' ? `item:${name}` : name; let e = lib.get(key); if (!e) lib.set(key, e = { lods: [[], [], []], file });
      const geometry = own((o.geometry as THREE.BufferGeometry).clone()); geometry.applyMatrix4(o.matrixWorld); e.lods[Number(tag.slice(3))]!.push({ geometry, slot }); (o.material as THREE.Material).dispose(); (o.geometry as THREE.BufferGeometry).dispose();
    }); });
    // plants with leaves and bark become one mesh and one material per LOD
    for (const e of lib.values()) if (TREE_FILES.includes(e.file)) e.lods = e.lods.map(parts => { const leaf = parts.find(p => p.slot === 'foliage'), bark = parts.find(p => p.slot !== 'foliage'); return parts.length === 2 && leaf && bark ? [{ geometry: own(mergePlant(leaf.geometry, bark.geometry)), slot: `foliage+${bark.slot}` }] : parts; });
    for (const e of lib.values()) if (TREE_FILES.includes(e.file) && e.file !== 'understory') { const a = e.lods[0]!, b = e.lods[1]!; if (a.length === 1 && b.length === 1) a[0] = { geometry: own(withShadowLod(a[0]!.geometry, b[0]!.geometry)), slot: a[0]!.slot }; }
    const root = new THREE.Group(); root.name = 'World art showcase';
    const batch = (name: string, site: WorldSite) => {
      const e = lib.get(name); if (!e) throw new Error(`world art: missing asset ${name}`); const isTree = TREE_FILES.includes(e.file), isRock = ROCK_FILES.includes(e.file), family = isRock ? rockFamily(site.biome) : '', cover = !isRock ? '' : site.id === 'alpine' ? 'snow' : site.id === 'arid' ? '' : 'moss', key = isRock ? `${name}@${site.id}` : name;
      const kind = /^node_([a-z]+)_/.exec(name)?.[1] as MinedKind | undefined, ore = kind && ORE_FAMILY[kind];
      for (const slot of new Set(e.lods.flat().flatMap(p => p.slot.split('+')))) { const p = { slot }; if (p.slot === 'foliage') this.use(site.id, { atlas: ATLAS }); else if (isRock) this.use(site.id, familyFiles(p.slot === 'ore' ? ore! : family)); else { const f = isTree ? TREE_SLOT[p.slot] : PROP_SLOT[p.slot]?.family; if (f) this.use(site.id, surfaceFiles(f)); } } if (cover) this.use(site.id, familyFiles(groundFamily(cover)));
      let b = this.batches.find(x => x.name === key); if (b) return b;
      const mat = (slot: string): THREE.Material => slot === 'ore' ? rockMat(ore!, '') : isRock ? rockMat(family, cover as 'moss') : isTree ? treeMat.get(slot)! : M.get(slot)!;
      const ground = GROUND_PLANT.test(name), big = LANDMARK.test(name) || e.file.startsWith('building'), item = e.file === 'items', cull = ground ? 42 : item ? 30 : big ? 170 : MINERAL.test(name) ? 90 : e.file === 'stations' ? 90 : 150;
      b = new LodBatch(key, e.lods, mat, cull, ground ? [6, 14, cull] : item ? [6, 14, cull] : big ? [30, 90, cull] : isTree ? [name === 'birch_b' ? 9 : 13, 37, cull] : [14, 40, cull], ground || item || e.file === 'understory' ? 0 : 1); this.batches.push(b); return b;
    };
    const place = (site: WorldSite, name: string, x: number, z: number, yaw = 0, o: { y?: number; s?: number; sink?: number; lean?: number } = {}) => { const s = o.s ?? 1; batch(name, site).add(new THREE.Matrix4().compose(new THREE.Vector3(x, (o.y ?? h.heightAt(x, z)) - (o.sink ?? 0), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.lean ?? 0, yaw, (o.lean ?? 0) * .6, 'YXZ')), new THREE.Vector3(s, s, s))); };
    const disc = (site: WorldSite, R: number, inner: number) => {
      const [mode, a, b] = GROUND[site.id], c = site.center, seg = 60, pos: number[] = [], rim: number[] = [], lane: number[] = [], idx: number[] = []; for (const n of [a, b]) this.use(site.id, familyFiles(groundFamily(n)));
      for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) { const x = c.x + (i / seg * 2 - 1) * R, z = c.z + (j / seg * 2 - 1) * R, d = Math.hypot(x - c.x, z - c.z); pos.push(x, h.heightAt(x, z) + .035, z); rim.push(Math.max(0, Math.min(1, (1 - d / R) * 3.2))); lane.push(Math.min(1, d / inner)); }
      for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const q = j * (seg + 1) + i; idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); }
      const geo = own(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('rim', new THREE.Float32BufferAttribute(rim, 1)); geo.setAttribute('lane', new THREE.Float32BufferAttribute(lane, 1)); geo.setIndex(idx); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, own(calm(matte(groundMaterial(mode, grounds.get(a)!, grounds.get(b)!, wet), .2), /green-grass|moss/.test(a + b) ? .58 : .85))); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = `world art ground ${site.id}`; root.add(mesh);
    };
    const animal = (site: WorldSite, id: string, species: WildlifeSpecies, spec: { clip?: string; at?: [number, number, number]; path?: Mover['path']; archetype?: string }) => {
      const gl = animalGl[SPECIES.indexOf(species)] as GLTF, obj = cloneSkinned(gl.scene), lods: THREE.Object3D[][] = [[], [], []];
      obj.traverse(o => { if (!(o instanceof THREE.Mesh)) return; const [, tag, slot, arch] = o.name.split('__'); if (arch && arch !== spec.archetype) { o.visible = false; return; } o.material = skin.get(slot!)!; o.castShadow = tag === 'lod0'; o.receiveShadow = true; o.frustumCulled = false; lods[Number(tag!.slice(3))]!.push(o); if (SKIN_SLOT[slot!]) this.use(site.id, surfaceFiles(SKIN_SLOT[slot!]!)); });
      const g = spec.path ? gaitFor(species, spec.path.speed) : null, clip = spec.clip ?? g!.clip, a = THREE.AnimationClip.findByName(gl.animations, clip); if (!a) throw new Error(`world art: ${species} has no clip ${clip}`);
      const mixer = new THREE.AnimationMixer(obj), action = mixer.clipAction(a); action.timeScale = g?.timeScale ?? 1; action.play(); mixer.update(hash01(id.length, this.movers.length, 7) * a.duration); root.add(obj);
      if (spec.at) { obj.position.set(spec.at[0], h.heightAt(spec.at[0], spec.at[1]), spec.at[1]); obj.rotation.y = spec.at[2]; }
      this.movers.push({ id, root: obj, lods, mixer, clip, timeScale: action.timeScale, path: spec.path, lod: -1, site: site.id });
    };

    for (const site of sites) {
      const c = site.center, r = rng(site.id.length * 7919 + Math.round(c.x) * 31 + Math.round(c.z)), R = RADIUS[site.id], SEED = 731942, ca = Math.cos(site.axis), sa = Math.sin(site.axis), at = (f: number, a: number) => ({ x: c.x + ca * f - sa * a, z: c.z + sa * f + ca * a }), faceYaw = Math.atan2(-ca, -sa);
      this.used.set(site.id, new Set()); disc(site, R - 1, site.id === 'camp' ? 9 : 10);
      /** Jittered grid through the biome rules, exactly what a world generator would do. */
      const wood = (step: number, inner: number, keep: number, free: (x: number, z: number) => boolean = () => true, species: readonly string[] = []) => { for (let i = -Math.ceil(R / step); i <= R / step; i++) for (let j = -Math.ceil(R / step); j <= R / step; j++) {
        const x = c.x + (i + (r() - .5) * .75) * step, z = c.z + (j + (r() - .5) * .75) * step, d = Math.hypot(x - c.x, z - c.z); if (r() > keep || d > R - 3 || d < inner || h.heightAt(x, z) < 1.4 || !free(x, z)) continue; const t = pickTree(x, z, site.biome, SEED); if (species.length && !species.includes(t.species)) continue; place(site, t.asset, x, z, t.yaw, { s: t.scale, sink: .06, lean: t.lean }); } };
      const under = (n: number, inner: number, reach: number, free: (x: number, z: number) => boolean = () => true) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = inner + Math.sqrt(r()) * (reach - inner), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (h.heightAt(x, z) < 1.25 || !free(x, z)) continue; place(site, pickUnderstory(x, z, site.biome, SEED), x, z, r() * 6.283, { s: .75 + r() * .55, sink: .02 }); } };
      const stones = (n: number, inner: number, reach: number) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = inner + r() * (reach - inner), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; place(site, pickRock(x, z, site.biome, SEED), x, z, r() * 6.283, { s: .7 + r() * .7, sink: .12 }); } };
      const nodes = (kinds: MinedKind[], f: number, gap: number) => kinds.forEach((k, i) => { const p = at(f + Math.abs(i - (kinds.length - 1) / 2) * -.3, (i - (kinds.length - 1) / 2) * gap); place(site, pickNode(k, p.x, p.z, SEED), p.x, p.z, faceYaw + r(), { sink: .06 }); });
      const lane = (w: number, from: number, to: number) => (x: number, z: number) => { const dx = x - c.x, dz = z - c.z, f = dx * ca + dz * sa, a = -dx * sa + dz * ca; return f < from || f > to || Math.abs(a) > w; };
      if (site.id === 'forest') {
        wood(5.4, 0, .88, lane(2.6, -22, 8)); under(1300, 0, 32); stones(9, 5, 30);
        for (const [f, a, n, y] of [[5, -4.5, 'log_mossy', .7], [-7, 6.5, 'log_birch', 2.1], [9, 5, 'stump_oak', 0], [-3, -4, 'stump_conifer', 1], [14, -9, 'windthrow_spruce', 2.6]] as const) { const p = at(f, a); place(site, n, p.x, p.z, y, { sink: .05 }); }
        for (const [f, a] of [[3, 3.4], [-2, 4.2], [7, -2.6]]) { const p = at(f!, a!); place(site, 'berry_bush', p.x, p.z, r() * 6, { sink: .04 }); }
      } else if (site.id === 'alpine' || site.id === 'arid') {
        const L = site.id === 'alpine' ? [['crag_a', 11, -9], ['crag_b', 17, 8], ['ridge_a', 25, -2], ['ledge_a', 4, 14]] as const : [['mesa_a', 14, -9], ['arch_a', 12, 7], ['hoodoo_a', 5, 12], ['hoodoo_a', 21, 1]] as const;
        for (const [n, f, a] of L) { const p = at(f, a); place(site, n, p.x, p.z, faceYaw + (r() - .5), { sink: .45, s: .95 + r() * .3 }); }
        wood(site.id === 'alpine' ? 7.5 : 11, 8, .6, lane(4.5, -26, 10)); stones(18, 6, 30); under(site.id === 'alpine' ? 210 : 420, 2, 32); nodes(['stone', 'metal', 'sulfur', 'hqmetal'], -4.5, 2.7);
        const p = at(-6, 6.8); place(site, 'node_metal_depleted', p.x, p.z, 1, { sink: .05 });
        if (site.id === 'alpine') { const q = at(-3, -9); animal(site, 'alpine-wolf', 'islandWolf', { path: { x: q.x, z: q.z, r: 5, speed: .585, phase: 0 } }); }
      } else if (site.id === 'coast') {
        for (const [n, f, a] of [['cliff_face_a', 3, 15], ['sea_stack_a', 17, 10], ['sea_stack_a', 24, 3], ['wave_shelf_a', 9, 6], ['tide_boulders_a', 6, -3], ['tide_boulders_a', 8.5, -9]] as const) { const p = at(f, a); place(site, n, p.x, p.z, faceYaw + (n === 'cliff_face_a' ? 0 : r() * 6), { sink: .5, s: .9 + r() * .4 }); }
        wood(8.5, 6, .75, (x, z) => ((x - c.x) * ca + (z - c.z) * sa) < -5 && lane(5, -24, 0)(x, z)); under(620, 2, 34, (x, z) => (x - c.x) * ca + (z - c.z) * sa < -1); stones(8, 6, 20);
        const p = at(-7, 4); animal(site, 'coast-boar', 'coastalBoar', { path: { x: p.x, z: p.z, r: 4.5, speed: .504, phase: 1 } });
      } else if (site.id === 'meadow') {
        wood(9.5, 17, .5); under(2300, 0, 31, (x, z) => { const d = Math.hypot(x - c.x - 2, z - c.z - 15); return Math.abs(d - 5) > .7; }); stones(5, 10, 28); const P = (f: number, a: number) => ({ x: c.x + f, z: c.z + a });
        for (const [f, a] of [[4, -6], [5.2, -5], [3.2, -7.4]]) { const p = P(f!, a!); place(site, r() < .5 ? 'flax_a' : 'flax_b', p.x, p.z, r() * 6); }
        const d1 = P(-1.5, -.9), d2 = P(1.6, 1.8), b = P(-1, 3.6); animal(site, 'deer-forage', 'islandDeer', { clip: 'forage', at: [d1.x, d1.z, .5] }); animal(site, 'deer-idle', 'islandDeer', { clip: 'idle', at: [d2.x, d2.z, 2.4] }); animal(site, 'boar-forage', 'coastalBoar', { clip: 'forage', at: [b.x, b.z, 1.2] });
        const t = P(2, 15); animal(site, 'wolf-trot', 'islandWolf', { path: { ...t, r: 5, speed: 3.25, phase: 0 } }); animal(site, 'boar-trot', 'coastalBoar', { path: { ...t, r: 5, speed: 2.8, phase: 2.2 } }); animal(site, 'deer-trot', 'islandDeer', { path: { ...t, r: 5, speed: 4.15, phase: 4.2 } });
      } else {
        // level pad height: highest ground corner, foundations hide the rest
        const camp = site.id === 'camp', grade = camp ? 'wood' : 'metal', bx = c.x + 3, bz = c.z, cells = [[0, 0], [3, 0]] as const; let top = -Infinity; for (const [dx, dz] of cells) for (const ex of [-1.5, 1.5]) for (const ez of [-1.5, 1.5]) top = Math.max(top, h.heightAt(bx + dx + ex, bz + dz + ez)); const y0 = top - .3, y1 = y0 + .48;
        const second = camp ? 'wood' : 'stone';
        for (const [i, [dx, dz]] of cells.entries()) { const gr = i ? second : grade, x = bx + dx, z = bz + dz; place(site, `foundation_${gr}`, x, z, 0, { y: y0 }); place(site, `roof_${gr}`, x, z, 0, { y: y1 + 2.8 }); for (const s of [-1, 1]) place(site, `wall_${gr}`, x, z + s * 1.5, 0, { y: y1 }); }
        place(site, `doorway_${grade}`, bx - 1.5, bz, Math.PI / 2, { y: y1 }); place(site, `wall_${second}`, bx + 4.5, bz, Math.PI / 2, { y: y1 });
        const st = (n: string, f: number, a: number, yaw: number) => place(site, n, c.x + f, c.z + a, yaw);
        const it = (n: string, f: number, a: number, yaw = 0) => place(site, `item:${n}`, c.x + f, c.z + a, yaw, { sink: -.03 }), W = -Math.PI / 2;
        if (camp) {
          st('campfire', -2.2, -.6, 0); st('storage', .4, 3.0, W); st('workbench1', .3, 5.2, W); st('furnace', .4, 7.6, W); st('bedroll', -1, -7.2, .4); st('loot', -4.5, 6.8, W + .5); place(site, 'log_conifer', c.x - 3.3, c.z - 2.2, 1.9, { s: .55, sink: .03 });
          { const l = new THREE.PointLight(0xff8a3a, 18, 11, 1.7); l.position.set(c.x - 2.2, h.heightAt(c.x - 2.2, c.z - .6) + .7, c.z - .6); root.add(l); }
          animal(site, 'scavenger-guard', 'islandScavenger', { clip: 'idle_rifle', at: [c.x - .6, c.z - 3.6, 1.5], archetype: 'guard' }); animal(site, 'scavenger-lookout', 'islandScavenger', { clip: 'aim_bow', at: [c.x - 1.4, c.z - 5.6, 1.1], archetype: 'lookout' }); animal(site, 'scavenger-walk', 'islandScavenger', { path: { x: c.x - 1, z: c.z - 4, r: 5.2, speed: .9, phase: 3 }, archetype: 'scavenger' });
        } else {
          st('generator', .4, 3.2, W); st('recycler', .5, 5.6, W); st('workbench2', .4, 8.2, W); st('workbench3', .4, 11.2, W); st('powerSwitch', .9, 1.9, W); st('lamp', -1, 1.6, 0); st('secureCache', -3.5, 7.6, W); st('homesteadCore', .2, -3, W);
          ['hatchet', 'pickaxe', 'hammer', 'bow', 'spear', 'salvageRevolver', 'fieldShotgun', 'docksideCleaver', 'quarryMaul', 'gears', 'scrap', 'techParts', 'wiring', 'berries', 'rawMeat', 'canteen', 'traumaKit', 'metal', 'wood', 'hide'].forEach((n, i) => it(n, -2.9 + Math.floor(i / 5) * .72, -5.8 + (i % 5) * .72, .9));
        }
        const free = (x: number, z: number) => { const dx = x - c.x, dz = z - c.z; return !(dx > -4.6 && dx < 8 && dz > -8.5 && dz < 12.5); }; wood(5.5, 9, .85, (x, z) => free(x, z) && !(x - c.x < -4 && Math.abs(z - c.z) < 9), camp ? ['spruce', 'fir', 'pine'] : ['oak', 'beech']); under(camp ? 700 : 900, 4, R - 3, free); if (camp) stones(4, 13, R - 5);
      }
    }
    for (const b of this.batches) b.build(root);
    const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 10);
    const driver = new THREE.Mesh(own(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Array(9).fill(0), 3))), own(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); driver.frustumCulled = false; driver.name = 'world art driver';
    driver.onBeforeRender = (_r, _s, cam) => { this.animate(cam.position); const now = performance.now(); if (now - this.lastLod > 50) { this.lastLod = now; const n = [0, 0, 0];
      frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const seen = (p: THREE.Vector3, d: number, radius: number, height: number, caster: boolean) => { if (caster && d < 13) return true; sphere.center.copy(p); sphere.center.y += height; sphere.radius = radius * 1.15 + .3; return frustum.intersectsSphere(sphere); }; // near casters stay: their shadows reach into view
      for (const b of this.batches) b.update(cam.position, n, seen); this.lodCounts = [n[0]!, n[1]!, n[2]!]; } };
    root.add(driver); h.scene.add(root); this.root = root; this.suppressor = new VegetationSuppressor(h.scene, this.suppressionZones(), root); return this.stats();
  }

  private use(site: string, files: Record<string, string>) { let u = this.used.get(site); if (!u) this.used.set(site, u = new Set()); for (const f of Object.values(files)) u.add(f); }
  /** Uses the world's wind clock, so pausing the game or a capture also pauses the animals. */
  private animate(cam: THREE.Vector3) {
    const t = this.host.wind.time.value, dt = Number.isNaN(this.lastWind) ? 0 : Math.min(.1, Math.max(0, t - this.lastWind)); this.lastWind = t;
    for (const m of this.movers) {
      const p = m.path; if (p) { p.phase += dt * p.speed / p.r; const x = p.x + Math.cos(p.phase) * p.r, z = p.z + Math.sin(p.phase) * p.r; m.root.position.set(x, this.host.heightAt(x, z), z); m.root.rotation.y = Math.atan2(Math.sin(p.phase), -Math.cos(p.phase)); }
      const d = m.root.position.distanceTo(cam), lod = d > 120 ? 3 : d < 14 ? 0 : d < 40 ? 1 : 2; if (lod !== m.lod) { m.lod = lod; m.lods.forEach((l, i) => l.forEach(o => { o.visible = i === lod; })); }
      if (lod < 3) m.mixer.update(dt);
    }
  }
  stats(): WorldStats {
    const instances: Record<string, number> = {}, batches: WorldStats['batches'] = {}, cache = this.cache; let draw = 0, total = 0;
    for (const b of this.batches) { instances[b.name] = b.size; const e = batches[b.name] = { lod: b.meshes.map(p => p[0]?.count ?? 0), triangles: 0 }; for (const parts of b.meshes) for (const m of parts) if (m.count) { draw++; const t = Math.min(m.geometry.drawRange.count, m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3 * m.count; e.triangles += t; total += t; } }
    const files = cache ? [...cache.entries.keys()].map(k => k.split('|')[0]!) : [], sceneTextures: WorldStats['sceneTextures'] = {};
    for (const [id, set] of this.used) { const list = [...set]; sceneTextures[id] = { materials: [...new Set(list.map(f => f.split('/').at(-2)!))], textures: list.length, bytes: cache?.bytesOf(list) ?? 0 }; }
    return { set: 'world', active: !!this.root, sites: this.sites() as unknown as EnvArtStats['sites'], instances, drawCalls: draw, lodCounts: this.lodCounts, textures: files.length, textureBytesEstimate: cache?.bytes ?? 0, geometryTriangles: Math.round(total), textureCache: { entries: files.length, bytes: cache?.bytes ?? 0, files }, sceneTextures, batches,
      animals: this.movers.map(m => ({ id: m.id, clip: m.clip, timeScale: +m.timeScale.toFixed(3), lod: m.lod, x: +m.root.position.x.toFixed(2), z: +m.root.position.z.toFixed(2) })), suppression: { ...(this.suppressor?.stats() ?? { zones: 0, meshes: 0, hiddenInstances: 0, hiddenMeshes: 0 }), zoneList: this.suppressionZones() } };
  }
  disable(): WorldStats {
    this.suppressor?.dispose(); this.suppressor = undefined; this.root?.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); }); this.root?.removeFromParent(); this.root = undefined; this.batches = []; this.movers = []; this.lastWind = NaN;
    for (const d of this.disposables) d.dispose(); this.disposables = []; void this.cache?.dispose(); this.cache = undefined; this.used.clear(); this.lodCounts = [0, 0, 0]; return this.stats();
  }
}
