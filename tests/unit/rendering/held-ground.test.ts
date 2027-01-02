// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadHeld } from './v4-grips-fixture';
import { BARE_ITEMS } from '../../../src/rendering/envArt/heldItemsV4';
import { replaceModels, stationKits } from '../../../src/rendering/envArt/modelsV6';
import { WorldItems } from '../../../src/entities/WorldItems';

const pose = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 }, root = 'public/assets/world-art/';
beforeEach(() => { vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {} }) }) }); vi.stubGlobal('self', globalThis); });
const settle = () => new Promise(done => setTimeout(done, 0));

describe('materials and building kits in the hands', () => {
  it('every one of them shows its ground model, sized for the hands', async () => {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const load = async (file: string) => (await loader.parseAsync((await readFile(root + file)).slice().buffer, '')).scene;
    const models = await load('models-v4/items.glb'); models.add(await load('models-v5/kits.glb')); replaceModels(models, await load('models-v6/items_v6.glb')); replaceModels(models, await load('models-v7/items_v7.glb')); models.add(stationKits(await load('models-v7/stations_v7.glb'))); models.add(await load('models-v11/items_v11.glb')); models.add(await load('models-v14/items_v14.glb')); replaceModels(models, await load('models-v16/items_v16.glb')); models.add(stationKits(await load('models-v11/stations_v11.glb'))); models.add(await load('models-v21/items_v21.glb')); models.add(await load('models-v21/weapons_v21.glb')); models.add(stationKits(await load('models-v21/stations_v21.glb'))); models.add(stationKits(await load('models-v21/stations_defence_v21.glb'))); models.add(await load('models-v22/items_v22.glb')); models.add(stationKits(await load('models-v22/garden_v22.glb')));
    const { rig } = await loadHeld(readFile, new GLTFLoader()), lying = new WorldItems(new THREE.Scene(), async () => models);
    rig.setModels(item => lying.model(item)); lying.model('wood'); await settle();
    for (const item of BARE_ITEMS) {
      rig.setItem(item); for (let i = 0; i < 90; i++) rig.update(1 / 60, pose); rig.root.updateMatrixWorld(true);
      const held = rig.root.getObjectByName(`v4 held ${item}`)!, size = new THREE.Box3().setFromObject(held, true).getSize(new THREE.Vector3()), longest = Math.max(size.x, size.y, size.z);
      expect(held.visible && held.children.length > 0, `${item} is seen`).toBe(true); expect(longest, `${item} is not lost in the hand`).toBeGreaterThan(.05); expect(longest, `${item} fits the view`).toBeLessThan(.5);
    }
    // The next world brings its own models: nothing of the old one stays in the hands.
    rig.setModels(null); expect(BARE_ITEMS.every(item => rig.root.getObjectByName(`v4 held ${item}`)!.children.length === 0)).toBe(true); rig.dispose();
  });
  it('hands wait empty until the models are loaded, then fill by themselves', async () => {
    const { rig } = await loadHeld(readFile, new GLTFLoader()); let ready = false; const stick = new THREE.Mesh(new THREE.BoxGeometry(.4, .1, .1)); stick.name = 'wood__lod0__wood';
    rig.setModels(() => ready ? new THREE.Group().add(stick.clone()) : null); rig.setItem('wood'); rig.update(1 / 60, pose);
    const held = rig.root.getObjectByName('v4 held wood')!; expect(held.children.length).toBe(0); ready = true; rig.update(1 / 60, pose); expect(held.children.length).toBe(1); rig.update(1 / 60, pose); expect(held.children.length).toBe(1); rig.dispose();
  });
});
