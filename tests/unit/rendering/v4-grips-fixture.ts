import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { readViewmodelAsset } from '../../viewmodel-asset-bytes';
import { HeldItemsV4 } from '../../../src/rendering/envArt/heldItemsV4';
import { replaceModels } from '../../../src/rendering/envArt/modelsV6';
import { HAND_SLOT, PROP_SLOT } from '../../../src/rendering/envArt/worldArtCatalog';

export const WEAPONS_CP03 = ['hatchet', 'pickaxe', 'rock', 'torch', 'hammer', 'bow', 'spear', 'salvageRevolver'];
const V4 = 'assets-qa/env-art/models-v4/';
/** The v4 rig as the QA bridge builds it, with plain materials instead of textures. */
export async function loadHeld(read: (file: string) => Promise<Uint8Array>, loader: GLTFLoader) {
  loader.setMeshoptDecoder(MeshoptDecoder);
  const parse = (b: Uint8Array) => loader.parseAsync(b.slice().buffer as ArrayBuffer, ''), cp03 = async (f: string) => parse(readViewmodelAsset(`${f}_proto.glb`));
  const [arms, grips, held] = await Promise.all(['fp_arms_v4.glb', 'fp_grips_v4.glb', 'held_v4.glb'].map(async f => parse(await read(V4 + f))));
  held!.scene.add((await parse(await read('assets-qa/env-art/models-v6/held_v6.glb'))).scene);
  replaceModels(held!.scene, (await parse(await read('assets-qa/env-art/models-v7/held_v7.glb'))).scene);
  held!.scene.add((await parse(await read('assets-qa/env-art/models-v11/held_v11.glb'))).scene);
  replaceModels(held!.scene, (await parse(await read('assets-qa/env-art/models-v16/held_v16.glb'))).scene);
  held!.scene.add((await parse(await read('assets-qa/env-art/models-v21/held_v21.glb'))).scene);
  held!.scene.add((await parse(await read('assets-qa/env-art/models-v21/held_weapons_v21.glb'))).scene);
  const info = JSON.parse(new TextDecoder().decode(await read(`${V4}fp_grips_v4-manifest.json`))) as { clips: Record<string, { duration: number }>; shotgun: { muzzle: number[]; bore: number[]; up: number[] } };
  const plain = (keys: string[]) => new Map(keys.map(k => [k, new THREE.MeshStandardMaterial({ name: k })])), items = new HeldItemsV4(grips!, held!, plain([...Object.keys(PROP_SLOT), 'enamel', 'glow', 'fire', 'glass', 'poly']), info.shotgun);
  const { ViewmodelRig } = await import('../../../src/rendering/viewmodel/ViewmodelRig');
  const rig = new ViewmodelRig({ arms: arms!, hatchet: await cp03('stone_hatchet'), pickaxe: await cp03('stone_pickaxe'), rock: await cp03('held_rock'), torch: await cp03('hand_torch'), hammer: await cp03('builders_hammer'), bow: await cp03('hunting_bow'), spear: await cp03('field_spear'), salvageRevolver: await cp03('salvage_revolver') }, plain(Object.keys(HAND_SLOT)), items);
  return { rig, grips: grips!, arms: arms!.scene, info };
}
