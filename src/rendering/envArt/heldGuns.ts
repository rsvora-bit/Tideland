import * as THREE from 'three';
import type { ItemId } from '../../core/types';
import type { WeaponLook } from '../viewmodel/types';

/** Frame of the held weapons in the socket of the right hand, `held_weapons_v21-frame.json`: x runs along the bore, z up. */
const ORIGIN = new THREE.Vector3(0, .074, -.022), BORE = new THREE.Vector3(0, .31022, .95067).normalize(), UP = new THREE.Vector3(0, .95067, -.31022).normalize();
type Place = readonly [x: number, z: number];
interface GunSpec {
  muzzle: Place; /** Height of the sight line above the bore axis, metres. */ sight: number;
  /** Parts that jump back with a shot, or that the hand works after it. */ travel?: number; byHand?: boolean;
  mounts?: Partial<Record<'holosight' | 'silencer' | 'weaponFlashlight', Place>>; flash?: number;
}
export const GUNS: Partial<Readonly<Record<ItemId, GunSpec>>> = {
  crossbow: { muzzle: [.40, .03], sight: .060, flash: 0 }, pipeShotgun: { muzzle: [.457, .010], sight: .046, flash: 1.25 },
  pumpShotgun: { muzzle: [.560, .024], sight: .050, travel: .062, byHand: true, flash: 1.15, mounts: { holosight: [.02, .037], weaponFlashlight: [.42, .004] } },
  semiAutoPistol: { muzzle: [.161, .024], sight: .050, travel: .036, flash: .7, mounts: { holosight: [-.01, .041], silencer: [.150, .024], weaponFlashlight: [.105, .004] } },
  semiAutoRifle: { muzzle: [.584, .018], sight: .060, travel: .045, flash: .95, mounts: { holosight: [.03, .054], silencer: [.574, .018], weaponFlashlight: [.38, .006] } },
  fieldSmg: { muzzle: [.385, .018], sight: .051, travel: .050, flash: .8, mounts: { holosight: [.05, .0385], silencer: [.375, .018], weaponFlashlight: [.31, .001] } },
  huntingRifle: { muzzle: [.640, .020], sight: .060, travel: .070, byHand: true, flash: 1.1, mounts: { silencer: [.630, .020], weaponFlashlight: [.45, .010] } },
  assaultRifle: { muzzle: [.572, .014], sight: .060, travel: .050, flash: 1, mounts: { holosight: [.02, .051], silencer: [.562, .014], weaponFlashlight: [.36, .003] } },
};
/** Seconds of the flash, of an automatic action and of one worked by hand; the length of a silencer. */
const FLASH = .06, SNAP = .085, HAND = [.22, .78] as const, SILENCER = .148;
const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const at = ([x, z]: Place, target = new THREE.Vector3()) => target.copy(ORIGIN).addScaledVector(BORE, x).addScaledVector(UP, z);
interface Moving { mesh: THREE.Mesh; rest: THREE.Vector3 }
interface Gun { spec: GunSpec; group: THREE.Group; parts: Map<string, Moving[]> }

/** Moving parts, muzzle flash and fitted parts of the newer weapons. Purely visual. */
export class HeldGuns {
  private readonly guns = new Map<ItemId, Gun>();
  private readonly mounts = new Map<ItemId, THREE.Group>();
  private readonly flash: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>;
  private readonly dot: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private flashTime = 0; private since = 9; private look: WeaponLook = { parts: [], loaded: 0, aim: 0 }; private shown = '';

  constructor(groups: ReadonlyMap<string, THREE.Group>) {
    const cone = new THREE.ConeGeometry(.042, .17, 9, 1, true); cone.rotateX(Math.PI); cone.translate(0, .085, 0);
    this.flash = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.flash.name = 'v21 muzzle flash'; this.flash.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), BORE); this.flash.renderOrder = 104; this.flash.frustumCulled = false; this.flash.visible = false;
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(.00085, 12), new THREE.MeshBasicMaterial({ color: 0xff3a22, transparent: true, opacity: .95, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false }));
    this.dot.name = 'v21 sight dot'; this.dot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), BORE); this.dot.position.addScaledVector(UP, .031).addScaledVector(BORE, .015); this.dot.renderOrder = 105; this.dot.frustumCulled = false; this.dot.visible = false;
    for (const [id, spec] of Object.entries(GUNS) as [ItemId, GunSpec][]) {
      const group = groups.get(id); if (!group) continue; const parts = new Map<string, Moving[]>();
      for (const mesh of group.children) if (mesh instanceof THREE.Mesh) { const part = mesh.name.split('__')[2]; if (part) parts.set(part, [...parts.get(part) ?? [], { mesh, rest: mesh.position.clone() }]); }
      this.guns.set(id, { spec, group, parts });
    }
    for (const id of ['holosight', 'silencer', 'weaponFlashlight'] as const) { const mount = groups.get(`mount_${id}`); if (mount) this.mounts.set(id, mount); }
    this.mounts.get('holosight')?.add(this.dot);
  }
  has(item: ItemId | null): item is ItemId { return item !== null && this.guns.has(item); }
  /** Middle of the sight line of a weapon and its direction, in the space of the socket. */
  sight(item: ItemId | null, parts: readonly ItemId[]): { point: THREE.Vector3; bore: THREE.Vector3; up: THREE.Vector3 } | null {
    const gun = item && this.guns.get(item); if (!gun) return null; const mount = parts.includes('holosight') ? gun.spec.mounts?.holosight : undefined;
    return { point: mount ? at([mount[0] + .015, mount[1] + .031]) : at([-.04, gun.spec.sight]), bore: BORE, up: UP };
  }
  set(look: WeaponLook) { this.look = look; }
  /** What a shot looks like: a silencer keeps most of the flame in. */
  fire(item: ItemId) {
    const gun = this.guns.get(item); if (!gun) return; this.since = 0; const quiet = this.look.parts.includes('silencer') && gun.spec.mounts?.silencer, size = (gun.spec.flash ?? 1) * (quiet ? .3 : 1); if (size <= 0) return;
    gun.group.add(this.flash); at(quiet ? [quiet[0] + SILENCER, quiet[1]] : gun.spec.muzzle, this.flash.position); this.flash.scale.setScalar(size); this.flashTime = FLASH;
  }
  /** @param hold how far a reload has come, 0-1 */
  update(dt: number, item: ItemId, hold: number) {
    const gun = this.guns.get(item); if (!gun) return; this.since += dt; this.flashTime = Math.max(0, this.flashTime - dt);
    this.flash.visible = this.flashTime > 0; this.flash.material.opacity = Math.min(.9, this.flashTime / FLASH * 1.3);
    const key = `${item}|${this.look.parts.join()}`; if (key !== this.shown) { this.shown = key; this.fit(gun); }
    this.dot.visible = this.look.aim > .35;
    const { spec, parts } = gun, t = this.since, back = !spec.travel ? 0 : spec.byHand ? step(HAND[0], .42, t) * (1 - step(.52, HAND[1], t)) : t < SNAP ? Math.sin(t / SNAP * Math.PI) : 0;
    for (const name of ['slide', 'bolt', 'fore']) for (const { mesh, rest } of parts.get(name) ?? []) mesh.position.copy(rest).addScaledVector(BORE, -(spec.travel ?? 0) * back);
    const out = step(.16, .32, hold) * (1 - step(.58, .74, hold));
    for (const { mesh, rest } of parts.get('mag') ?? []) { mesh.position.copy(rest).addScaledVector(UP, -.16 * out); mesh.visible = out < .97; }
    if (item === 'crossbow') { const drawn = this.look.loaded > 0 || hold > .55; for (const [name, on] of [['drawn', drawn], ['loose', !drawn], ['bolt1', this.look.loaded > 0 || hold > .8]] as const) for (const { mesh } of parts.get(name) ?? []) mesh.visible = on; }
  }
  private fit(gun: Gun) {
    for (const [id, mount] of this.mounts) { const place = gun.spec.mounts?.[id as 'silencer']; if (!place || !this.look.parts.includes(id)) { mount.removeFromParent(); continue; } gun.group.add(mount); at(place, mount.position); }
  }
  /** Every material combination once, for the loading screen. */
  prepare(on: boolean) { const gun = this.guns.get('semiAutoRifle'); if (!gun) return; if (on) for (const mount of this.mounts.values()) gun.group.add(mount); this.shown = ''; this.flash.visible = this.dot.visible = on; if (on) gun.group.add(this.flash); else for (const mount of this.mounts.values()) mount.removeFromParent(); }
  dispose() { for (const mount of this.mounts.values()) if (!mount.parent) mount.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const m of [this.flash, this.dot]) { m.geometry.dispose(); m.material.dispose(); } }
}
