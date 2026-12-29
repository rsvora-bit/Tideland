import * as THREE from 'three';
import type { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { ItemId } from '../../core/types';
import type { ViewmodelAnyClip, ViewmodelClipDurations } from '../viewmodel/ViewmodelAnimator';
import type { TextureCache } from './environmentArtOverhaul';
import { enamelMaterial, loadPair, propMaterial } from './worldArtMaterials';
import { PROP_SLOT } from './worldArtCatalog';
import { replaceModels } from './modelsV6';
import { HeldGuns } from './heldGuns';
import { fillFromGround, GROUND_POSES } from './heldGround';

/** Clip set of every item the CP03 rig has no clips for; the models are in the space of the GripR socket. */
export const HELD_SETS: Partial<Readonly<Record<ItemId, string>>> = {
  docksideCleaver: 'cleaver', quarryMaul: 'maul', fieldShotgun: 'shotgun', plan: 'plan', canteen: 'canteen', emptyCanteen: 'hold', arrow: 'arrow',
  berries: 'hold', bandage: 'hold', rawMeat: 'hold', cookedMeat: 'hold', relayAccessCard: 'hold', sulfurOre: 'hold', hqMetalOre: 'hold', homesteadCore: 'hold',
  traumaKit: 'carry', shirt: 'carry', pants: 'carry', boots: 'carry', salvageVest: 'carry', yardPlate: 'carry', warmJacket: 'carry', protectiveHood: 'carry', hide: 'carry',
  steelHatchet: 'hatchet', steelPickaxe: 'pickaxe', huntingKnife: 'cleaver', waterJug: 'canteen',
  mushroom: 'hold', oilLantern: 'hold', mushroomSoup: 'hold', herbTea: 'hold', driedMeat: 'hold', cannedFruit: 'hold', cannedFish: 'hold', herbalSalve: 'hold',
  fishingRod: 'cleaver', pryBar: 'cleaver',
  salvagedAxe: 'hatchet', salvagedIcepick: 'pickaxe', chainsaw: 'shotgun', jackhammer: 'shotgun',
  crossbow: 'shotgun', pipeShotgun: 'shotgun', pumpShotgun: 'shotgun', semiAutoRifle: 'shotgun', fieldSmg: 'shotgun', huntingRifle: 'shotgun', assaultRifle: 'shotgun', semiAutoPistol: 'salvageRevolver',
  binoculars: 'carry', fuel: 'carry', leatherCap: 'carry', clothHeadwrap: 'carry', rainCape: 'carry',
  ...{ cannedFood: 'hold', berrySoup: 'hold', hunterStew: 'hold', islandGoulash: 'hold', waterBottle: 'canteen' },
};
/** Models of the newer pack: without the file these items are held as bare gloves. */
const FOOD_V6: ReadonlySet<string> = new Set(['crossbow', 'pipeShotgun', 'pumpShotgun', 'semiAutoRifle', 'fieldSmg', 'huntingRifle', 'assaultRifle', 'semiAutoPistol', 'cannedFood', 'berrySoup', 'hunterStew', 'islandGoulash', 'waterBottle', 'salvagedAxe', 'salvagedIcepick', 'chainsaw', 'jackhammer']);
/** Items without a hand model of their own: they show their ground model, see `heldGround.ts`. Until it is loaded the hands are empty. */
export const BARE_ITEMS = Object.keys(GROUND_POSES) as ItemId[];
/** Forged tools swing exactly like the stone ones. */
const ARM_SETS: ReadonlySet<string> = new Set(['hatchet', 'pickaxe', 'salvageRevolver']);
const CLIPS: ViewmodelAnyClip[] = ['equip', 'idle', 'swing', 'impact', 'recovery', 'hold'], FLASH = .07, BREAK = .42;
const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export interface HeldEntry { object: THREE.Object3D; clips: Map<ViewmodelAnyClip, THREE.AnimationClip>; durations: ViewmodelClipDurations; triangles: number; /** Moves with these approved clips of the arms, which the rig looks up, instead of `clips` and `durations`. */ armSet?: string }
interface ShotgunInfo { muzzle: number[]; bore: number[]; up: number[] }

/** Clips of one set (`<set>_<clip>`) and their durations, read from the clips themselves. */
export function clipSet(animations: readonly THREE.AnimationClip[], set: string): Pick<HeldEntry, 'clips' | 'durations'> {
  const clips = new Map<ViewmodelAnyClip, THREE.AnimationClip>();
  for (const c of CLIPS) { const a = animations.find(x => x.name === `${set}_${c}`); if (a) clips.set(c, a); else if (c !== 'hold') throw new Error(`v4 grips are missing clip ${set}_${c}`); }
  const d = (c: ViewmodelAnyClip) => clips.get(c)!.duration;
  return { clips, durations: { equip: d('equip'), idle: d('idle'), swing: d('swing'), impact: d('impact'), recovery: d('recovery'), ...(clips.has('hold') ? { hold: d('hold') } : {}) } };
}

/** QA only (`__tidelandHands='v4'`): models and clips for bare gloves, cleaver, maul, shotgun, plan, food, medicine and clothing. Visual only. */
export class HeldItemsV4 {
  private readonly items = new Map<ItemId | 'empty', HeldEntry>();
  private readonly barrel: THREE.Object3D[] = [];
  private readonly rest: THREE.Quaternion[] = [];
  private readonly axis = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private flash: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial> | null = null;
  private flashTime = 0;
  readonly guns: HeldGuns;
  private source: ((item: ItemId) => THREE.Object3D | null) | null = null;

  static async load(loader: GLTFLoader, cache: TextureCache, base: string): Promise<HeldItemsV4> {
    const [grips, held, newer, latest, fishing, reviewed, machines, weapons, info] = await Promise.all([loader.loadAsync(`${base}models-v4/fp_grips_v4.glb`), loader.loadAsync(`${base}models-v4/held_v4.glb`), loader.loadAsync(`${base}models-v6/held_v6.glb`).catch(error => { console.warn('Held food models unavailable; the gloves stay empty.', error); return null; }), loader.loadAsync(`${base}models-v7/held_v7.glb`).catch(error => { console.warn('Newer hand models unavailable; keeping the older ones.', error); return null; }), loader.loadAsync(`${base}models-v11/held_v11.glb`).catch(error => { console.warn('Fishing models unavailable; the gloves stay empty.', error); return null; }), loader.loadAsync(`${base}models-v16/held_v16.glb`).catch(error => { console.warn('Reviewed hand models unavailable; keeping the older ones.', error); return null; }), loader.loadAsync(`${base}models-v21/held_v21.glb`).catch(error => { console.warn('Salvaged tools unavailable; the gloves stay empty.', error); return null; }), loader.loadAsync(`${base}models-v21/held_weapons_v21.glb`).catch(error => { console.warn('Newer weapons unavailable; the gloves stay empty.', error); return null; }), fetch(`${base}models-v4/fp_grips_v4-manifest.json`).then(r => { if (!r.ok) throw new Error(`fp_grips_v4-manifest.json: ${r.status}`); return r.json() as Promise<{ shotgun: ShotgunInfo }>; })]);
    if (newer) held.scene.add(newer.scene);
    if (latest) replaceModels(held.scene, latest.scene);
    if (fishing) held.scene.add(fishing.scene);
    if (reviewed) replaceModels(held.scene, reviewed.scene);
    if (machines) held.scene.add(machines.scene);
    if (weapons) held.scene.add(weapons.scene);
    const slots = new Set<string>(); held.scene.traverse(o => { if (o instanceof THREE.Mesh) slots.add(o.name.split('__')[1]!); });
    const dry = { value: 0 }, materials = new Map(await Promise.all([...slots].map(async s => { const family = PROP_SLOT[s === 'enamel' ? 'paint' : s]?.family, pair = family ? await loadPair(cache, family) : null; return [s, s === 'enamel' ? enamelMaterial(pair!, dry) : propMaterial(s, pair, dry)] as const; })));
    return new HeldItemsV4(grips, held, materials, info.shotgun);
  }

  constructor(grips: Pick<GLTF, 'animations'>, held: Pick<GLTF, 'scene'>, private readonly materials: ReadonlyMap<string, THREE.Material>, shotgun: ShotgunInfo) {
    const groups = new Map<string, THREE.Group>(), triangles = new Map<string, number>(), meshes: THREE.Mesh[] = []; held.scene.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
    for (const m of meshes) {
      const [item, slot, part] = m.name.split('__') as [string, string, string?], material = materials.get(slot); if (!material) throw new Error(`Unmapped held item material ${slot}`);
      for (const old of Array.isArray(m.material) ? m.material : [m.material]) old.dispose();
      m.material = material; m.frustumCulled = false; m.renderOrder = 100; m.castShadow = m.receiveShadow = false;
      let g = groups.get(item); if (!g) { groups.set(item, g = new THREE.Group()); g.name = `v4 held ${item}`; } g.add(m);
      triangles.set(item, (triangles.get(item) ?? 0) + (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3);
      if (item === 'fieldShotgun' && part) { this.barrel.push(m); this.rest.push(m.quaternion.clone()); }
    }
    this.guns = new HeldGuns(groups);
    this.items.set('empty', { object: new THREE.Group(), ...clipSet(grips.animations, 'empty'), triangles: 0 });
    for (const [item, set] of Object.entries(HELD_SETS) as [ItemId, string][]) { const object = groups.get(item) ?? (item === 'emptyCanteen' ? groups.get('canteen')?.clone() : undefined); if (object) object.name = `v4 held ${item}`; if (!object) { if (FOOD_V6.has(item)) continue; throw new Error(`v4 held model missing: ${item}`); } this.items.set(item, { object, ...(ARM_SETS.has(set) ? { ...clipSet(grips.animations, 'cleaver'), armSet: set } : clipSet(grips.animations, set)), triangles: triangles.get(item) ?? triangles.get('canteen')! }); }
    for (const [item, pose] of Object.entries(GROUND_POSES) as [ItemId, NonNullable<(typeof GROUND_POSES)[ItemId]>][]) { const object = new THREE.Group(); object.name = `v4 held ${item}`; this.items.set(item, { object, ...clipSet(grips.animations, pose.set), triangles: 0 }); }
    const bore = new THREE.Vector3(...shotgun.bore as [number, number, number]), up = new THREE.Vector3(...shotgun.up as [number, number, number]); this.axis.crossVectors(up, bore).normalize();
    const cone = new THREE.ConeGeometry(.05, .20, 9, 1, true); cone.rotateX(Math.PI); cone.translate(0, .10, 0);
    this.flash = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xffa94c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.flash.position.set(...shotgun.muzzle as [number, number, number]); this.flash.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bore); this.flash.renderOrder = 104; this.flash.frustumCulled = false; this.flash.visible = false; groups.get('fieldShotgun')!.add(this.flash);
  }

  /** Shot of a weapon in the hand. */
  shot(item: ItemId | null) { if (item === 'fieldShotgun') this.fire(); else if (this.guns.has(item)) this.guns.fire(item); }

  entries() { return this.items.entries(); }
  /** Where ground models come from. A new world brings new ones, so what the hands borrowed from the last one goes. */
  setModels(source: ((item: ItemId) => THREE.Object3D | null) | null) { this.source = source; for (const item of BARE_ITEMS) this.items.get(item)?.object.clear(); }
  /** Fills the hand with the ground model of an item; true when nothing is left to do. */
  fill(item: ItemId | null): boolean {
    const pose = item && GROUND_POSES[item], entry = pose && this.items.get(item); if (!pose || !entry || entry.object.children.length) return true;
    const model = this.source?.(item); if (!model) return !this.source;
    entry.triangles = fillFromGround(entry.object as THREE.Group, model, pose, this.materials); return true;
  }
  fire() { this.flashTime = FLASH; }
  /** Shotgun only: muzzle flash and the barrels tipping open while the reload hold (0-1) runs. */
  update(dt: number, hold: number) {
    this.flashTime = Math.max(0, this.flashTime - dt);
    if (this.flash) { this.flash.visible = this.flashTime > 0; this.flash.material.opacity = Math.min(.9, this.flashTime / FLASH * 1.4); }
    this.turn.setFromAxisAngle(this.axis, BREAK * step(.20, .32, hold) * (1 - step(.70, .80, hold)));
    this.barrel.forEach((b, i) => b.quaternion.copy(this.turn).multiply(this.rest[i]!));
  }
  dispose() {
    this.guns.dispose();
    this.flash?.geometry.dispose(); this.flash?.material.dispose(); this.flash = null;
    for (const m of this.materials.values()) { if (m instanceof THREE.MeshStandardMaterial) { m.map?.dispose(); m.normalMap?.dispose(); } m.dispose(); }
  }
}
