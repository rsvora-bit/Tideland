import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ViewmodelTool } from '../viewmodel/ViewmodelRig';
import type { TextureCache } from './environmentArtOverhaul';
import { enamelMaterial, loadPair, propMaterial } from './worldArtMaterials';
import { PROP_SLOT } from './worldArtCatalog';
import { replaceModels } from './modelsV6';

/** Nodes the rig moves on its own, by the third part of the mesh name (none = the tool itself). */
const NODES: Partial<Record<ViewmodelTool, Record<string, string>>> = { bow: { '': 'HuntingBow', arrow: 'BowArrow' }, salvageRevolver: { '': 'SalvageRevolver', cylinder: 'RevolverCylinder' } };
const TOOLS: readonly ViewmodelTool[] = ['hatchet', 'pickaxe', 'rock', 'torch', 'hammer', 'bow', 'spear', 'salvageRevolver'];
export const toolMaterialName = (slot: string) => `V4_tool_${slot}`;

/** Splits the pack into one scene per tool, with the node names the CP03 rig animates. */
export function groupTools(pack: THREE.Object3D): Map<ViewmodelTool, THREE.Group> {
  const tools = new Map<ViewmodelTool, THREE.Group>(), meshes: THREE.Mesh[] = []; pack.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
  for (const mesh of meshes) {
    const [name, slot, part = ''] = mesh.name.split('__') as [ViewmodelTool, string, string?], group = tools.get(name) ?? new THREE.Group(); tools.set(name, group);
    const label = NODES[name]?.[part]; let parent: THREE.Object3D = group;
    if (label) { const known = group.getObjectByName(label); if (known) parent = known; else { parent = new THREE.Group(); parent.name = label; parent.position.copy(mesh.position); group.add(parent); } mesh.position.set(0, 0, 0); }
    (mesh.material as THREE.Material).name = toolMaterialName(slot); parent.add(mesh);
  }
  for (const tool of TOOLS) if (!tools.has(tool)) throw new Error(`v4 hand tool missing: ${tool}`);
  return tools;
}

/** The V4 tools in hand: the same models as on the ground, posed in the hand sockets of the approved clips. */
export async function loadToolsV4(loader: GLTFLoader, cache: TextureCache, base: string): Promise<{ tools: Map<ViewmodelTool, THREE.Group>; materials: Map<string, THREE.MeshStandardMaterial> }> {
  const [{ scene }, reviewed] = await Promise.all([loader.loadAsync(`${base}models-v4/held_tools_v4.glb`), loader.loadAsync(`${base}models-v16/held_tools_v16.glb`).catch(error => { console.warn('Reviewed hand tools unavailable; keeping the older ones.', error); return null; })]), slots = new Set<string>();
  if (reviewed) replaceModels(scene, reviewed.scene);
  scene.traverse(o => { if (o instanceof THREE.Mesh) slots.add(o.name.split('__')[1]!); });
  const dry = { value: 0 }, materials = new Map(await Promise.all([...slots].map(async slot => [toolMaterialName(slot), (slot === 'enamel' ? enamelMaterial(await loadPair(cache, PROP_SLOT.paint!.family), dry) : propMaterial(slot, await loadPair(cache, PROP_SLOT[slot]!.family), dry)) as THREE.MeshStandardMaterial] as const)));
  return { tools: groupTools(scene), materials };
}
