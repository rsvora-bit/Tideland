import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { EnvArtHost, EnvArtStats, EnvArtView } from './environmentArtShowcase';
import { asset, foliageMaterial, barkMaterial, groundMaterial, LodBatch, materialFiles, OVERHAUL_QUALITY, rng, TextureCache, triplanar, type GroundMode, type Part, type Pbr } from './environmentArtOverhaul';
import { VegetationSuppressor, type SuppressionStats, type VegetationSuppressionZone } from './vegetationSuppression';

/**
 * v0.19 industrial world-art showcase (QA/DEV only).
 *
 * Three deterministic compositions in the ordinary generated world, built from models-ind (harbor, warehouse,
 * scrapyard GLBs) plus the existing v3 vegetation and terrain materials (no second asset library):
 *   A. abandoned coastal harbor (captured in morning light)
 *   B. industrial warehouse, exterior and walkable interior (captured in rain)
 *   C. overgrown scrapyard (captured at night)
 * One shared texture cache, one material per surface family, LOD instancing. Purely visual: no colliders,
 * simulation or save state (collision boxes for integration are in models-ind/collision.json).
 */

export type IndustrialSiteId = 'harbor' | 'warehouse' | 'scrapyard';
export interface IndustrialCondition { hour: number; weather: 'clear' | 'rain' }
export interface IndustrialSite { id: IndustrialSiteId; center: { x: number; y: number; z: number }; views: EnvArtView[]; condition: IndustrialCondition; /** Harbor only: seaward direction (radians, atan2(z, x)). */ axis?: number }
export interface IndustrialStats extends EnvArtStats {
  set: 'industrial';
  quality: number;
  textureCache: { entries: number; bytes: number; files: string[] };
  sceneTextures: Record<string, { materials: string[]; textures: number; bytes: number }>;
  batches: Record<string, { lod: number[]; triangles: number }>;
  suppression: SuppressionStats & { zoneList: VegetationSuppressionZone[] };
}

/** Runtime material family per GLB slot (see tools/env-art/build_industrial_art.py). */
const SLOT_FAMILY: Record<string, string> = {
  wwood: 'wood-weathered', wetwood: 'wood-wet', sheet: 'steel-sheet-rust', rust: 'rust-metal', peel: 'peeled-paint-metal',
  paint: 'painted-metal', concrete: 'concrete-old', floor: 'concrete-wet', plastic: 'plastic-dark', galv: 'building-metal',
};
/** Big structures keep LOD0 and shadows further out than vegetation does. */
const IND_LOD = [30, 90, 320];
const SMALL: Record<string, number> = { cleat: 30, jerrycan: 45, plastic_crate_dark: 55, tyre_fender: 55, debris_a: 70, debris_b: 70, pallet: 80, drum_peel: 80, drum_rust: 80, cargo_crate: 100, cable_reel: 100, shelf_unit: 45, railing: 90, railing_broken: 90, fence_panel: 110, fence_broken: 110, fern: 42, marram: 70, seagrass: 45, bilberry: 36, pebbles: 38, twigs: 30 };
const SCENE_MATERIALS: Record<IndustrialSiteId, string[]> = {
  harbor: ['coastal-sand', 'wet-sand', 'concrete-old', 'rubble', 'wood-weathered', 'wood-wet', 'steel-sheet-rust', 'rust-metal', 'peeled-paint-metal', 'painted-metal', 'plastic-dark', 'building-metal', 'foliage-atlas'],
  warehouse: ['dry-grass', 'concrete-wet', 'concrete-old', 'steel-sheet-rust', 'rust-metal', 'peeled-paint-metal', 'painted-metal', 'building-metal', 'wood-weathered', 'plastic-dark', 'foliage-atlas', 'birch-bark'],
  scrapyard: ['rubble', 'dry-grass', 'green-grass', 'concrete-old', 'concrete-wet', 'steel-sheet-rust', 'rust-metal', 'peeled-paint-metal', 'painted-metal', 'building-metal', 'wood-weathered', 'moss', 'foliage-atlas', 'birch-bark', 'conifer-bark'],
};

export class IndustrialArtShowcase {
  private root?: THREE.Group;
  private sitesCache?: IndustrialSite[];
  private batches: LodBatch[] = [];
  private disposables: { dispose(): void }[] = [];
  private cache?: TextureCache;
  private readonly matFiles = new Map<string, string[]>();
  private lodCounts: [number, number, number] = [0, 0, 0];
  private lastUpdate = 0;
  private suppressor?: VegetationSuppressor;
  constructor(private readonly host: EnvArtHost) {}

  sites(): IndustrialSite[] {
    if (this.sitesCache) return this.sitesCache;
    const h = this.host, sites: IndustrialSite[] = [];
    const g = (x: number, z: number) => Math.max(h.heightAt(x, z), 0);
    const pt = (x: number, z: number, lift = 1.7) => ({ x, y: g(x, z) + lift, z });
    const search = (ok: (x: number, z: number) => boolean, from: { x: number; z: number }, maxR = 700, minR = 20) => { for (let r = minR; r < maxR; r += 6) for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2 + r * .013, x = from.x + Math.cos(a) * r, z = from.z + Math.sin(a) * r; if (ok(x, z)) return { x, z }; } return undefined; };
    const seaDir = (x: number, z: number, r = 24) => { let best = 0, low = Infinity; for (let i = 0; i < 48; i++) { const t = i / 48 * Math.PI * 2, y = h.heightAt(x + Math.cos(t) * r, z + Math.sin(t) * r); if (y < low) { low = y; best = t; } } return best; };
    const farFromPois = (x: number, z: number, d: number) => h.pois.every(p => Math.hypot(p.position.x - x, p.position.z - z) > d);
    const flat = (x: number, z: number, hw: number, hd: number, max: number) => { const y0 = h.heightAt(x, z); for (const [dx, dz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, -hd], [0, hd], [-hw, 0], [hw, 0]]) if (Math.abs(h.heightAt(x + dx!, z + dz!) - y0) > max) return false; return true; };
    // A) harbor: shoreline 1.2-2.4 m above the sea whose water is at least 1 m deep 20 m out
    const harbor = search((x, z) => { const y = h.heightAt(x, z); if (y < 1.2 || y > 2.4 || !farFromPois(x, z, 45)) return false; const t = seaDir(x, z); return h.heightAt(x + Math.cos(t) * 20, z + Math.sin(t) * 20) < -1 && h.heightAt(x - Math.cos(t) * 14, z - Math.sin(t) * 14) > .8 && h.slopeAt(x, z) < .3; }, h.spawn, 900);
    if (harbor) {
      const t = seaDir(harbor.x, harbor.z), sx = Math.cos(t), sz = Math.sin(t), ax = -sz, az = sx, y = h.heightAt(harbor.x, harbor.z);
      const P = (s: number, a: number) => ({ x: harbor.x + sx * s + ax * a, z: harbor.z + sz * s + az * a });
      const w = P(-26, -15), d = P(-1, -.2), k = P(-3, -15);
      const deck = Math.max(y + .3, 1.9);
      sites.push({ id: 'harbor', center: { x: harbor.x, y, z: harbor.z }, axis: t, condition: { hour: 7.1, weather: 'clear' }, views: [
        { id: 'harbor-wide', from: pt(w.x, w.z, 2.0), to: { ...P(14, 2), y: deck + 1.5 } },
        { id: 'harbor-deck', from: { ...d, y: deck + 1.7 }, to: { ...P(20, 2.5), y: deck + 1.2 } },
        { id: 'harbor-tanks', from: pt(k.x, k.z, 1.7), to: { ...P(-15, -2), y: y + 2.2 } },
      ] });
    }
    // B) warehouse: flat ground for an 18 x 12 m building and its yard
    const wh = search((x, z) => { const b = h.biomeAt(x, z); return (b === 'TEMPERATE GRASSLAND' || b === 'TEMPERATE FOREST') && h.heightAt(x, z) > 3 && h.slopeAt(x, z) < .06 && flat(x, z, 14, 12, .9) && farFromPois(x, z, 40) && (!harbor || Math.hypot(x - harbor.x, z - harbor.z) > 150); }, h.spawn, 900, 40);
    if (wh) {
      const y = h.heightAt(wh.x, wh.z);
      // door faces +Z (Blender -Y -> glTF +Z). The building centre is wh; the yard is in front of the door.
      sites.push({ id: 'warehouse', center: { x: wh.x, y, z: wh.z }, condition: { hour: 11, weather: 'rain' }, views: [
        { id: 'warehouse-exterior', from: pt(wh.x + 13, wh.z + 21, 1.8), to: { x: wh.x - 1, y: y + 3.4, z: wh.z + 3 } },
        { id: 'warehouse-interior', from: { x: wh.x + .3, y: y + .15 + 1.7, z: wh.z + 5.2 }, to: { x: wh.x - .8, y: y + 1.6, z: wh.z - 5.5 } },
        { id: 'warehouse-aisle', from: { x: wh.x + 5.9, y: y + .15 + 1.7, z: wh.z + 4.6 }, to: { x: wh.x + 5.6, y: y + 2.2, z: wh.z - 6 } },
      ] });
    }
    // C) scrapyard: gentle open ground away from the other two
    const sy = search((x, z) => { const b = h.biomeAt(x, z); return (b === 'TEMPERATE GRASSLAND' || b === 'TEMPERATE FOREST' || b === 'COAST') && h.heightAt(x, z) > 2.5 && h.slopeAt(x, z) < .12 && flat(x, z, 14, 14, 1.8) && farFromPois(x, z, 40) && (!wh || Math.hypot(x - wh.x, z - wh.z) > 150) && (!harbor || Math.hypot(x - harbor.x, z - harbor.z) > 150); }, h.spawn, 1000, 60);
    if (sy) {
      const y = h.heightAt(sy.x, sy.z);
      sites.push({ id: 'scrapyard', center: { x: sy.x, y, z: sy.z }, condition: { hour: 23, weather: 'clear' }, views: [
        { id: 'scrapyard-wide', from: pt(sy.x - 17, sy.z - 15, 1.9), to: { x: sy.x + 3, y: y + 1.4, z: sy.z + 3 } },
        { id: 'scrapyard-close', from: pt(sy.x + 4, sy.z - 6, 1.7), to: { x: sy.x - 2, y: g(sy.x - 2, sy.z + 4) + .8, z: sy.z + 4 } },
      ] });
    }
    return this.sitesCache = sites;
  }

  suppressionZones(): VegetationSuppressionZone[] {
    const R: Record<IndustrialSiteId, number> = { harbor: 36, warehouse: 30, scrapyard: 32 };
    return this.sites().map(s => ({ id: s.id, x: s.center.x, z: s.center.z, radius: R[s.id] }));
  }

  async enable(): Promise<IndustrialStats> {
    if (this.root) return this.stats();
    const h = this.host, cache = this.cache = new TextureCache(h.anisotropy), Q = OVERHAUL_QUALITY, wet = h.wetness;
    const own = <T extends { dispose(): void }>(x: T) => { this.disposables.push(x); return x; };
    const pbr = async (name: string, flipY = true): Promise<Pbr> => { const f = materialFiles(name, Q); this.matFiles.set(name, [f.albedo, f.nr]); const [albedo, nr] = await Promise.all([cache.get(f.albedo, true, flipY), cache.get(f.nr, false, flipY)]); return { name, albedo, nr }; };
    const atlasRel = 'textures-v2/foliage-atlas/albedo-alpha-512.webp'; this.matFiles.set('foliage-atlas', [atlasRel]);
    const families = [...new Set([...Object.values(SLOT_FAMILY), 'coastal-sand', 'wet-sand', 'rubble', 'dry-grass', 'green-grass', 'moss', 'concrete-old'])];
    const load = (rel: string) => new GLTFLoader().loadAsync(asset(rel));
    const [P, birchP, cbarkP, atlas, harborGl, whGl, scrapGl, vegGl] = await Promise.all([
      Promise.all(families.map(n => pbr(n))).then(l => Object.fromEntries(l.map(p => [p.name, p])) as Record<string, Pbr>),
      pbr('birch-bark', false), pbr('conifer-bark', false), cache.get(atlasRel, true, false),
      load('models-ind/harbor.glb'), load('models-ind/warehouse.glb'), load('models-ind/scrapyard.glb'), load('models-v3/vegetation.glb'),
    ]);
    atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
    const M: Record<string, THREE.Material> = {};
    for (const [slot, fam] of Object.entries(SLOT_FAMILY)) {
      const metal = ['rust', 'sheet', 'peel', 'paint', 'galv'].includes(slot) ? (slot === 'galv' ? .12 : .05) : 0;
      const m = own(triplanar(`industrial ${slot}`, P[fam]!, { wet, metal, cavity: .72, moss: slot === 'concrete' || slot === 'wetwood' ? P.moss : undefined }));
      if (slot === 'sheet') m.side = THREE.DoubleSide;
      M[slot] = m;
    }
    M.foliage = own(foliageMaterial(atlas, h)); M.birchbark = own(barkMaterial('birch bark', birchP, wet)); M.cbark = own(barkMaterial('conifer bark', cbarkP, wet)); M.bark = M.cbark;
    const lib = new Map<string, Part[][]>();
    for (const gl of [harborGl, whGl, scrapGl, vegGl]) gl.scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return; const [name, lodTag, slot] = o.name.split('__'); if (!name || !lodTag || !slot) return;
      let e = lib.get(name); if (!e) { e = [[], [], []]; lib.set(name, e); }
      const geo = o.geometry as THREE.BufferGeometry; geo.applyMatrix4(o.matrixWorld); e[Number(lodTag.slice(3))]!.push({ geometry: geo, slot }); own(geo); (o.material as THREE.Material).dispose();
    });
    const BIG = new Set(['warehouse_shell', 'tank_vertical', 'tank_horizontal', 'dock_section', 'dock_broken', 'dock_platform', 'container', 'container_open', 'scrap_frame', 'scrap_truss_a', 'scrap_truss_b']);
    const VEG = new Set(['spruce', 'pine', 'fir', 'oak', 'birch', 'bush', 'fern', 'juniper', 'bilberry', 'marram', 'seagrass', 'stump', 'log', 'twigs']);
    const root = new THREE.Group(); root.name = 'Industrial world art showcase';
    const batch = (name: string) => { let b = this.batches.find(x => x.name === name); if (!b) { const veg = VEG.has(name); b = new LodBatch(name, lib.get(name)!, slot => M[slot] ?? M.rust!, SMALL[name] ?? (veg ? 220 : IND_LOD[2]!), veg ? [18, 58, 220] : IND_LOD, BIG.has(name) ? 2 : 1); this.batches.push(b); } return b; };
    /** Place `name` at world x/z; yaw rotates the asset's Blender +Y (glTF -Z) axis; y defaults to the terrain. */
    const place = (name: string, x: number, z: number, yaw: number, opts: { y?: number; scale?: number; sink?: number; tilt?: number } = {}) => {
      if (!lib.has(name)) return; const s = opts.scale ?? 1, y = (opts.y ?? h.heightAt(x, z)) - (opts.sink ?? 0);
      batch(name).add(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(opts.tilt ?? 0, yaw, (opts.tilt ?? 0) * .5, 'YXZ')), new THREE.Vector3(s, s, s)));
    };
    const disc = (cx: number, cz: number, R: number, mode: GroundMode, a: string, b: string, laneFn: (x: number, z: number) => number = () => 1) => {
      const seg = 56, pos: number[] = [], rim: number[] = [], lane: number[] = [], idx: number[] = [];
      for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) { const x = cx + (i / seg * 2 - 1) * R, z = cz + (j / seg * 2 - 1) * R, d = Math.hypot(x - cx, z - cz) / R; pos.push(x, h.heightAt(x, z) + .04, z); rim.push(Math.max(0, Math.min(1, (1 - d) * 3.5))); lane.push(laneFn(x, z)); }
      for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const q = j * (seg + 1) + i; idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); }
      const geo = own(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('rim', new THREE.Float32BufferAttribute(rim, 1)); geo.setAttribute('lane', new THREE.Float32BufferAttribute(lane, 1)); geo.setIndex(idx); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, own(groundMaterial(mode, P[a]!, P[b]!, wet))); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = `industrial ground ${a}/${b}`; root.add(mesh);
    };

    for (const site of this.sites()) {
      const r = rng(site.id.length * 104729 + Math.round(site.center.x) * 31 + Math.round(site.center.z)), c = site.center;
      if (site.id === 'harbor') {
        const t = site.axis ?? 0;
        // frame: s = seaward, a = along shore; yaw aligning Blender +Y (glTF -Z) with s
        const sx = Math.cos(t), sz = Math.sin(t), ax = -sz, az = sx, yawS = Math.atan2(-sx, -sz), yawA = yawS + Math.PI / 2;
        const at = (s: number, a: number) => ({ x: c.x + sx * s + ax * a, z: c.z + sz * s + az * a });
        const deck = Math.max(c.y + .3, 1.9);
        disc(c.x - sx * 6, c.z - sz * 6, 34, 'coast', 'coastal-sand', 'wet-sand');
        const yard = at(-12, -2); disc(yard.x, yard.z, 15, 'yard', 'coastal-sand', 'concrete-old', (x, z) => Math.min(1, Math.hypot(x - yard.x, z - yard.z) / 11));
        // jetty: root section on land, two sections (one broken) and the loading head; stairs and fenders at the head
        [[3, 'dock_section'], [9, 'dock_section'], [15, 'dock_broken']].forEach(([s, n]) => { const p = at(s as number, 0); place(n as string, p.x, p.z, yawS, { y: deck }); });
        const head = at(21, 0); place('dock_platform', head.x, head.z, yawS, { y: deck });
        const st = at(19.2, -3.05); place('dock_stairs', st.x, st.z, yawA + Math.PI, { y: deck });
        for (const [s, side, n] of [[1.5, 1, 'railing'], [4.5, 1, 'railing'], [7.5, 1, 'railing_broken'], [10.5, 1, 'railing'], [1.5, -1, 'railing'], [4.5, -1, 'railing'], [10.5, -1, 'railing_broken']] as const) { const p = at(s, side * 1.48); place(n, p.x, p.z, yawA, { y: deck }); }
        for (const a of [-3.1, 3.1]) for (const s of [19, 22.5]) { const p = at(s, a); place('tyre_fender', p.x, p.z, yawS, { y: deck - .55 }); }
        for (const [s, a] of [[17.6, 1.5], [21.5, 2.4], [24, -.5]]) { const p = at(s, a); place('cleat', p.x, p.z, yawA, { y: deck }); }
        // cargo on the head and the jetty
        for (const [s, a, n, y] of [[22.8, 1.2, 'pallet', 0], [22.8, 1.2, 'cargo_crate', .144], [20.2, 1.8, 'drum_rust', 0], [20.8, 2.2, 'drum_peel', 0], [23.2, -1.8, 'cable_reel', 0], [6, .7, 'jerrycan', 0], [12, -.6, 'plastic_crate_dark', 0]] as const) { const p = at(s, a); place(n, p.x, p.z, yawA + r() * .4, { y: deck + y }); }
        // land side: tanks, pipe run to the jetty, container, cargo clusters, a concrete apron
        const tv = at(-16, -9); place('tank_vertical', tv.x, tv.z, yawS, { sink: .15 });
        const th = at(-13, 8); place('tank_horizontal', th.x, th.z, yawS, { sink: .1 });
        for (const s of [-7.5, -1.5]) { const p = at(s, -4.5); place('pipe_run', p.x, p.z, yawA, { sink: .05 }); }
        const cn = at(-20, 3); place('container', cn.x, cn.z, yawS + .08, { sink: .05 }); const co = at(-6, 10); place('container_open', co.x, co.z, yawS - .3, { sink: .05 });
        for (let i = 0; i < 9; i++) { const p = at(-8 + r() * 6, 2 + r() * 6), k = r(); place(k < .3 ? 'pallet' : k < .55 ? 'drum_rust' : k < .75 ? 'drum_peel' : k < .9 ? 'cargo_crate' : 'plastic_crate_dark', p.x, p.z, r() * 6.28, { sink: .02 }); }
        for (let i = 0; i < 3; i++) { const p = at(-4 - i * .9, -1.6); place('pallet', p.x, p.z, yawS, { y: h.heightAt(p.x, p.z) + i * .144 }); }
        for (const [s, a] of [[-10, -1], [-2.5, 6.5]]) { const p = at(s, a); place('cable_reel', p.x, p.z, r() * 6.28); }
        for (const [s, a, n] of [[-17, -4, 'concrete_block_a'], [-15.3, -4.2, 'concrete_block_b'], [-9, 13, 'debris_a'], [-2, -8, 'debris_b'], [-21, 9, 'driftwood_a'], [-1, 9.5, 'driftwood_b']] as const) { const p = at(s, a); place(n, p.x, p.z, r() * 6.28, { sink: .08 }); }
        // coastal vegetation from the v3 set, kept off the jetty and the yard
        for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = 6 + Math.sqrt(r()) * 28, x = c.x - sx * 6 + Math.cos(a) * d, z = c.z - sz * 6 + Math.sin(a) * d, yy = h.heightAt(x, z); const ls = (x - c.x) * sx + (z - c.z) * sz, la = (x - c.x) * ax + (z - c.z) * az; if (yy < 1.2 || (ls > -3 && Math.abs(la) < 4) || Math.hypot(x - yard.x, z - yard.z) < 9) continue; place(r() < .6 ? 'marram' : 'seagrass', x, z, r() * 6.28, { scale: .75 + r() * .6, sink: .02 }); }
        for (let i = 0; i < 8; i++) { const a = r() * 6.28, d = 18 + r() * 14, x = c.x - sx * 8 + Math.cos(a) * d, z = c.z - sz * 8 + Math.sin(a) * d; if (h.heightAt(x, z) > 2) place(r() < .6 ? 'juniper' : 'bush', x, z, r() * 6.28, { scale: .8 + r() * .5, sink: .05 }); }
      } else if (site.id === 'warehouse') {
        // footprint 18 x 12 m, floor on the highest corner so the slab never sinks; plinths reach 1.2 m below
        let top = -Infinity; for (const [dx, dz] of [[-9, -6], [9, -6], [-9, 6], [9, 6], [0, 0]]) top = Math.max(top, h.heightAt(c.x + dx!, c.z + dz!));
        const fy = top + .02, L = (x: number, y: number) => ({ x: c.x + x, z: c.z - y }); // Blender-style local (x, y) -> world
        place('warehouse_shell', c.x, c.z, 0, { y: fy });
        disc(c.x, c.z + 13, 18, 'yard', 'dry-grass', 'concrete-wet', (x, z) => Math.min(1, Math.hypot((x - c.x) / 12, (z - c.z - 11) / 7)));
        // interior: four rack rows perpendicular to the door, an aisle down the middle, shelving, floor stock
        for (const x of [-7.4, -4.4, 4.4, 7.4]) for (const [k, y] of [1.2, 3.9].entries()) { const p = L(x, y); place((x + y + k) % 2 ? 'rack_bay_loaded' : r() < .5 ? 'rack_bay' : 'rack_bay_loaded', p.x, p.z, Math.PI / 2, { y: fy + .15 }); }
        for (const [x, y] of [[-6.8, -4.6], [6.6, -4.9]]) { const p = L(x, y); place('shelf_unit', p.x, p.z, 0, { y: fy + .15 }); }
        for (const [x, y, n, rot] of [[-1.2, 2.6, 'pallet', .1], [-1.2, 2.6, 'cargo_crate', .1], [1.4, 1.2, 'pallet', -.3], [1.1, -1.5, 'drum_rust', 0], [1.6, -1.2, 'drum_peel', 0], [1.4, -.6, 'drum_peel', 0], [-2.3, -3.5, 'cable_reel', 1.2], [2.8, 4.6, 'plastic_crate_dark', .4], [-1.9, .2, 'jerrycan', .7], [-7.2, -2.4, 'pallet', 0], [-7.2, -2.4, 'plastic_crate_dark', 0]] as const) {
          const p = L(x, y), base = n === 'cargo_crate' || (n === 'plastic_crate_dark' && x < -7) ? .144 : 0; place(n, p.x, p.z, rot, { y: fy + .15 + base });
        }
        // yard: containers, stacked pallets, drums, blocks, fence remains, debris, and overgrowth at the edges
        for (const [x, y, n, rot] of [[-15.5, -4, 'container', Math.PI / 2 + .05], [14.5, 3, 'container_open', Math.PI / 2 - .1], [14.8, -4.5, 'container', Math.PI / 2 + .04]] as const) { const p = L(x, y); place(n, p.x, p.z, rot, { sink: .05 }); }
        for (let i = 0; i < 4; i++) { const p = L(-2.6, -9.5); place('pallet', p.x, p.z, .2, { y: h.heightAt(p.x, p.z) + i * .144 }); }
        for (const [x, y, n] of [[2.4, -8.6, 'drum_rust'], [3.0, -8.9, 'drum_rust'], [2.7, -9.4, 'drum_peel'], [-10.5, -8, 'concrete_block_a'], [-10.7, -9, 'concrete_block_b'], [11, -10, 'debris_a'], [-12, 3, 'debris_b'], [9.8, -9.5, 'cable_reel']] as const) { const p = L(x, y); place(n, p.x, p.z, r() * 6.28, { sink: .03 }); }
        for (let i = 0; i < 6; i++) { const p = L(-15 + i * 3, -21); place(i === 3 ? 'fence_broken' : 'fence_panel', p.x, p.z, 0); }
        for (let i = 0; i < 4; i++) { const p = L(15, -19.5 + i * 3 + 1.5); place(i === 1 ? 'fence_broken' : 'fence_panel', p.x, p.z, Math.PI / 2); }
        for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = 10.5 + Math.sqrt(r()) * 16, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d * .9; if (Math.abs(x - c.x) < 10 && Math.abs(z - c.z) < 7) continue; if (z - c.z > 6 && Math.abs(x - c.x) < 9 && z - c.z < 18) continue; const k = r(); place(k < .45 ? 'marram' : k < .75 ? 'bilberry' : k < .9 ? 'fern' : 'bush', x, z, r() * 6.28, { scale: .7 + r() * .6, sink: .03 }); }
        for (const [x, y] of [[-12.5, 8.5], [11.8, 9.2], [-14, -3]]) { const p = L(x, y); place('birch', p.x, p.z, r() * 6.28, { scale: .9 + r() * .3, sink: .1 }); }
      } else {
        // scrapyard: rubble ground with dry grass breaking through; structures, sheets, blocks, machines, fences, overgrowth
        disc(c.x, c.z, 30, 'slope', 'rubble', 'dry-grass');
        const pl = (n: string, x: number, z: number, yaw: number, sink = .06, tilt = 0) => place(n, c.x + x, c.z + z, yaw, { sink, tilt });
        pl('scrap_frame', -4, 6, .4, .1); pl('scrap_truss_a', 7, 2, -.7, .15); pl('scrap_truss_b', -9, -4, 2.1, .15);
        pl('sheet_pile_a', 2, 8, 2.6); pl('sheet_pile_b', -2.5, -3, -.9); pl('sheet_pile_a', 10, -7, 1.3);
        pl('machine_pump', 4, -2.5, .8, .04, .05); pl('machine_gearbox', -6, 1.5, 2.2, .1, .08); pl('tank_horizontal', 12, 9, 1.2, .5, .12);
        for (const [x, z, n, yaw] of [[0, 12, 'concrete_block_a', .1], [1.7, 12.2, 'concrete_block_b', .05], [.8, 12.1, 'concrete_block_a', .05], [-11, 7, 'concrete_pipe', 1.1], [-12.4, 8.6, 'concrete_pipe', 1.3], [6, -9, 'concrete_block_b', 2]] as const) pl(n, x, z, yaw, .05);
        pl('concrete_block_b', .85, 12.1, .08, -.82); // stacked
        for (const [x, z, n] of [[-1, 2, 'drum_rust'], [-.4, 2.6, 'drum_rust'], [5.4, 4.8, 'drum_rust'], [-7.5, 9.5, 'drum_peel'], [8.5, -1.5, 'debris_a'], [-3, -9, 'debris_b'], [1.5, -6.5, 'debris_a'], [-12, -10, 'driftwood_a'], [13, -3, 'driftwood_b'], [-5.2, 11.8, 'container_open']] as const) pl(n, x, z, r() * 6.28, n.startsWith('drum') ? .02 : .08, n === 'drum_rust' && x > 5 ? 1.45 : 0);
        for (let i = 0; i < 7; i++) pl(i === 2 || i === 5 ? 'fence_broken' : 'fence_panel', -12 + i * 3, 16, 0, .05);
        for (let i = 0; i < 5; i++) pl(i === 1 ? 'fence_broken' : 'fence_panel', -15.5, 13.5 - i * 3 - 1.5, Math.PI / 2, .05);
        // overgrowth: young birches and bushes through the scrap, ferns and grass at the bases
        for (const [x, z] of [[-3, 7.5], [9, 4], [-8, -7], [3.5, -11], [14, 13], [-13, 12]]) pl('birch', x, z, r() * 6.28, .1);
        for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 3 + Math.sqrt(r()) * 24; pl(r() < .55 ? 'bush' : 'juniper', Math.cos(a) * d, Math.sin(a) * d, r() * 6.28, .05); }
        for (let i = 0; i < 160; i++) { const a = r() * 6.28, d = 1 + Math.sqrt(r()) * 27, k = r(); place(k < .5 ? 'marram' : k < .75 ? 'fern' : k < .9 ? 'bilberry' : 'twigs', c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, r() * 6.28, { scale: .7 + r() * .6, sink: .03 }); }
        { const fx = c.x - 1.3, fz = c.z + .2, fy = h.heightAt(fx, fz); pl('drum_rust', -1.3, .2, .3, .02);
          const light = new THREE.PointLight(0xff8a3a, 30, 16, 1.6); light.position.set(fx, fy + 1.3, fz); light.name = 'industrial scrapyard fire'; root.add(light);
          const ember = new THREE.Mesh(own(new THREE.CircleGeometry(.26, 12)), own(new THREE.MeshBasicMaterial({ color: 0xff7a26 }))); ember.rotation.x = -Math.PI / 2; ember.position.set(fx, fy + .9, fz); root.add(ember); }
        for (const [x, z] of [[20, -12], [-21, 10], [12, 19]]) pl(r() < .5 ? 'spruce' : 'pine', x, z, r() * 6.28, .1);
      }
    }
    for (const b of this.batches) b.build(root);
    const driverGeo = own(new THREE.BufferGeometry()); driverGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    const driver = new THREE.Mesh(driverGeo, own(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); driver.frustumCulled = false; driver.name = 'industrial lod driver';
    driver.onBeforeRender = (_r, _s, cam) => { const now = performance.now(); if (now - this.lastUpdate < 200) return; this.lastUpdate = now; this.updateLod(cam.position); };
    root.add(driver); h.scene.add(root); this.root = root;
    this.suppressor = new VegetationSuppressor(h.scene, this.suppressionZones(), root);
    return this.stats();
  }

  updateLod(cam: THREE.Vector3) { const c = [0, 0, 0]; for (const b of this.batches) b.update(cam, c); this.lodCounts = [c[0]!, c[1]!, c[2]!]; }

  stats(): IndustrialStats {
    const instances: Record<string, number> = {}, batches: IndustrialStats['batches'] = {}; let draw = 0, tris = 0;
    for (const b of this.batches) { instances[b.name] = b.size; const e = batches[b.name] = { lod: b.meshes.map(p => p[0]?.count ?? 0), triangles: 0 }; b.meshes.forEach(parts => parts.forEach(m => { if (m.count) { draw++; const t = (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3 * m.count; tris += t; e.triangles += t; } })); }
    const cache = this.cache, sceneTextures: IndustrialStats['sceneTextures'] = {};
    for (const s of this.sites()) { const mats = SCENE_MATERIALS[s.id], files = mats.flatMap(m => this.matFiles.get(m) ?? []); sceneTextures[s.id] = { materials: mats, textures: new Set(files).size, bytes: cache?.bytesOf(files) ?? 0 }; }
    const files = cache ? [...cache.entries.keys()].map(k => k.split('|')[0]!) : [];
    return { set: 'industrial', quality: OVERHAUL_QUALITY, active: !!this.root, sites: this.sites() as unknown as EnvArtStats['sites'], instances, drawCalls: draw, lodCounts: this.lodCounts, textures: files.length, textureBytesEstimate: cache?.bytes ?? 0, geometryTriangles: Math.round(tris), textureCache: { entries: files.length, bytes: cache?.bytes ?? 0, files }, sceneTextures, batches, suppression: { ...(this.suppressor?.stats() ?? { zones: 0, meshes: 0, hiddenInstances: 0, hiddenMeshes: 0 }), zoneList: this.suppressionZones() } };
  }

  disable(): IndustrialStats {
    this.suppressor?.dispose(); this.suppressor = undefined;
    this.root?.removeFromParent(); this.root = undefined; this.batches = [];
    for (const d of this.disposables) d.dispose(); this.disposables = [];
    void this.cache?.dispose(); this.cache = undefined; this.matFiles.clear(); this.lodCounts = [0, 0, 0];
    return this.stats();
  }
}
