import * as THREE from 'three';
import type { ItemId } from '../../core/types';

/** How a thing without a hand model of its own is held. palm: lies in the open right hand; carry: between both hands. `turn` spins it on its own foot, `tilt` leans it towards the eyes, `size` is its longest side in metres. */
export interface GroundPose { set: 'hold' | 'carry'; turn: number; tilt: number; size: number; /** Share of the height that lies between the hands. */ body?: number }
const palm = (size: number, turn = .4): GroundPose => ({ set: 'hold', turn, tilt: 0, size }), carry = (tilt = .25, turn = 0, size = .33): GroundPose => ({ set: 'carry', turn, tilt, size });
/** Materials, ammunition and building kits: the player sees the very model that lies on the ground. */
export const GROUND_POSES: Partial<Readonly<Record<ItemId, GroundPose>>> = {
  stone: palm(.125), metal: palm(.13), ore: palm(.125), scrap: palm(.14), gears: palm(.13), wiring: palm(.13), machineParts: palm(.135), techParts: palm(.13), pistolAmmo: palm(.10), shotgunShells: palm(.11),
  charcoal: palm(.13), sulfur: palm(.12), gunpowder: palm(.12), hqMetal: palm(.13), animalFat: palm(.12), spring: palm(.12), herbs: palm(.16), airFilter: palm(.115), metalBlade: palm(.17),
  wood: carry(.30, Math.PI / 2), fiber: carry(.35), cloth: carry(.45), rope: carry(.45), leather: carry(.45), metalPipe: carry(.35), sheetMetal: carry(.55), glassPane: carry(.55), tarp: carry(.40),
  campfire: carry(.40), storage: carry(.25), largeStorage: carry(.25), furnace: carry(.15), bedroll: carry(.40), workbench1: carry(.25), workbench2: carry(.25), workbench3: carry(.25), generator: carry(.25), powerSwitch: carry(.10), lamp: carry(.05),
  dryingRack: carry(.15), repairBench: carry(.25), largeFurnace: carry(.10), campStove: carry(.15), fieldBed: carry(.45), rainCollector: carry(.25), windGenerator: carry(.05), solarPanel: carry(.20), batteryBank: carry(.35), wallLamp: carry(.10), woodenLadder: carry(.05), woodenSign: carry(.05), furRug: carry(.70),
  planterBox: carry(.35), smallPlanter: carry(.35), wateringCan: carry(.10, .5), berrySeeds: palm(.12), herbSeeds: palm(.12), flaxSeeds: palm(.12), feather: palm(.17, .8), saddle: carry(.25), prospectorKit: carry(.85), fieldRadio: { ...carry(.35), body: .40 }, fieldNotebook: carry(.55), balloonKit: carry(.20),
  medicalSyringe: palm(.20, .7), detoxPills: palm(.115), oreTea: palm(.135, 2.6), woodTea: palm(.135, 2.6), scrapTea: palm(.135, 2.6), electricFuse: palm(.17, .9), blueAccessCard: palm(.14, .9), redAccessCard: palm(.14, .9), sewingKit: palm(.12), blueprint: carry(.55), fieldPack: carry(.12), electricFurnace: carry(.15), mixingTable: carry(.25), gearLocker: carry(.10), woodBarricade: carry(.10), shotgunTrap: carry(.18), autoTurret: carry(.15),
  rifleAmmo: palm(.12), holosight: palm(.115), silencer: palm(.17, .9), weaponFlashlight: palm(.15, .9), semiAutoBody: palm(.18, .7), smgBody: palm(.19, .7), rifleBody: palm(.20, .7),
  coffeeCanHelmet: carry(.2), roadsignKilt: carry(.35), metalFacemask: carry(.45), hazmatSuit: carry(.55),
  ...{ cookingBench: carry(.25) }, bait: palm(.12), rawFish: palm(.27, 1.2), cookedFish: palm(.25, 1.2), fishTrap: carry(.15), divingTank: carry(.20), divingMask: carry(.5), divingFins: carry(.65), paddle: carry(.22), foldingKayak: carry(.17), bicycle: carry(.20), seaWater: palm(.24), barrelFire: carry(.20), waterWheel: carry(.10), zipPost: carry(.05),
};
/** Width between the palms and the limits of a carried thing, as in write_held of tools/world-art/build_items_v7.py. */
const CARRY_WIDTH = .256, CARRY_HEIGHT = .30, CARRY_MAX = 1.35;
/** Frames of the open palm and of the space between both palms, in the space of the GripR socket (Blender axes, z up), printed from build_grips.py. */
const PALM = new THREE.Matrix4().set(0, -.639202, .769039, 0, 1, 0, 0, 0, 0, .769039, .639202, 0, 0, 0, 0, 1);
const PALM_AT = new THREE.Vector3(.0152, 0, -.0123);
const BETWEEN = new THREE.Matrix4().set(-.754598, -.61551, .227441, .121177, .118722, .212826, .96985, -.017682, -.645358, .75885, -.087524, .070095, 0, 0, 0, 1);
/** glTF is y up. */
const TO_GLTF = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1), TO_BLENDER = TO_GLTF.clone().invert();

/** Matrix from the space of a model on the ground (glTF, metres) to the socket of the right hand. */
export function groundMatrix(pose: GroundPose, bounds: THREE.Box3): THREE.Matrix4 {
  const size = bounds.getSize(new THREE.Vector3()), centre = bounds.getCenter(new THREE.Vector3()), step = new THREE.Matrix4(), out = new THREE.Matrix4(), c = Math.abs(Math.cos(pose.turn)), s = Math.abs(Math.sin(pose.turn));
  if (pose.set === 'hold') out.makeTranslation(PALM_AT).multiply(PALM).multiply(step.makeRotationZ(pose.turn)); else out.copy(BETWEEN).multiply(step.makeRotationX(pose.tilt)).multiply(step.makeRotationZ(pose.turn));
  /* A long aerial stands above the hands: only the body of the thing counts. */const tall = size.y * (pose.body ?? 1), middle = bounds.min.y + tall / 2, scale = pose.set === 'hold' ? Math.min(1.2, pose.size / Math.max(size.x, size.y, size.z, .01)) : Math.min(CARRY_WIDTH / Math.max(size.x * c + size.z * s, .01), Math.min(pose.size, CARRY_HEIGHT) / Math.max(tall, .01), CARRY_MAX);
  out.multiply(step.makeScale(scale, scale, scale)).multiply(TO_BLENDER);
  return out.multiply(step.makeTranslation(-centre.x, pose.set === 'hold' ? -bounds.min.y : -middle, -centre.z));
}
/** Puts the nearest level of a ground model into an empty group of the hand. Geometry stays with the ground models; `materials` of the hand replace theirs where the hand has the same surface. */
export function fillFromGround(group: THREE.Group, model: THREE.Object3D, pose: GroundPose, materials: ReadonlyMap<string, THREE.Material>): number {
  const level = model instanceof THREE.LOD ? model.levels[0]!.object : model, bounds = new THREE.Box3(), meshes: THREE.Mesh[] = []; let triangles = 0;
  level.position.set(0, 0, 0); level.updateMatrixWorld(true); level.traverse(o => { if (o instanceof THREE.Mesh) { meshes.push(o); bounds.expandByObject(o, true); } });
  const inverse = level.matrixWorld.clone().invert(); bounds.applyMatrix4(inverse);
  const matrix = groundMatrix(pose, bounds);
  for (const source of meshes) {
    const mesh = new THREE.Mesh(source.geometry, materials.get(source.name.split('__')[2]!) ?? source.material); mesh.name = source.name; mesh.frustumCulled = false; mesh.renderOrder = 100;
    matrix.clone().multiply(inverse).multiply(source.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale); group.add(mesh);
    triangles += (source.geometry.index?.count ?? source.geometry.getAttribute('position').count) / 3;
  }
  return triangles;
}
