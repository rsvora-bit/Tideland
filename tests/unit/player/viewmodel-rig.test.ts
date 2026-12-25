import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HeldItem} from '../../../src/rendering/HeldItem';
import {readViewmodelAsset} from '../../viewmodel-asset-bytes';
import type {ViewmodelOverlay} from '../../../src/rendering/viewmodel/types';
import manifest from '../../../src/rendering/viewmodel/assets/viewmodel-proto-manifest.json';

const stubDocument=()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{}})})});
async function parse(file:string){
  const bytes=readViewmodelAsset(file);
  return new GLTFLoader().parseAsync(bytes.slice().buffer,'');
}
async function loadRig(){
  const {ViewmodelRig}=await import('../../../src/rendering/viewmodel/ViewmodelRig');
  return new ViewmodelRig({arms:await parse('fp_arms_proto.glb'),hatchet:await parse('stone_hatchet_proto.glb'),pickaxe:await parse('stone_pickaxe_proto.glb')});
}
const pose={x:0,y:0,z:0,pitch:0,yaw:0,roll:0};

describe('CP03 viewmodel prototype rig',()=>{
  beforeEach(stubDocument);
  afterEach(()=>vi.unstubAllGlobals());

  it('mounts the hatchet under the GripR socket and swaps authored slots for runtime materials',async()=>{
    const rig=await loadRig();
    const grip=rig.root.getObjectByName('GripR')!;
    expect(grip.getObjectByName('CP03 stone hatchet prototype')).toBeTruthy();
    const materials=new Set<THREE.Material>();let skinned=0;
    rig.root.traverse(object=>{if(object instanceof THREE.Mesh){expect(object.frustumCulled).toBe(false);expect(object.renderOrder).toBe(100);(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>materials.add(material));}if(object instanceof THREE.SkinnedMesh)skinned++;});
    expect(skinned).toBeGreaterThan(0);
    expect(materials.size).toBe(manifest.assets.arms.materials.length+manifest.assets.stoneHatchet.materials.length);
    for(const material of materials)expect(material).toBeInstanceOf(THREE.MeshStandardMaterial);
    // Wood keeps the shared Tideland grain maps; flint is toned per facet through vertex colours.
    expect([...materials].some(material=>(material as THREE.MeshStandardMaterial).map)).toBe(true);
    expect([...materials].some(material=>material.vertexColors)).toBe(true);
    expect(rig.diagnostics().triangles.total).toBeLessThan(13000);
    rig.dispose();
  });

  it('keeps the tool authored in GripR bone space (handle along socket +Y, edge towards +Z)',async()=>{
    // Regression: exporting the tool with a Y-up conversion rotated it a second time under the
    // socket node (glTF bone nodes keep Blender bone axes), turning the handle sideways in game.
    const hatchet=await parse('stone_hatchet_proto.glb');
    hatchet.scene.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(hatchet.scene),size=box.getSize(new THREE.Vector3());
    expect(size.y).toBeGreaterThan(size.x*2);expect(size.y).toBeGreaterThan(size.z*1.5);
    expect(box.max.y).toBeGreaterThan(-box.min.y);
    let stone:THREE.Mesh|undefined;
    hatchet.scene.traverse(object=>{if(object instanceof THREE.Mesh&&(Array.isArray(object.material)?object.material:[object.material]).some(material=>material.name==='TL_stone'))stone=object;});
    const head=new THREE.Box3().setFromObject(stone!).getCenter(new THREE.Vector3());
    expect(head.y).toBeGreaterThan(size.y*.25);expect(head.z).toBeGreaterThan(0);
  });

  it('stays hidden for unsupported items and animates the hatchet from equip to idle',async()=>{
    const rig=await loadRig();
    rig.setItem('rock');rig.update(1/60,pose);expect(rig.root.visible).toBe(false);
    rig.setItem('hatchet');rig.update(1/60,pose);expect(rig.root.visible).toBe(true);expect(rig.diagnostics().clip).toBe('equip');
    const hand=rig.root.getObjectByName('Hand_R')!,start=hand.getWorldPosition(new THREE.Vector3());
    for(let i=0;i<40;i++)rig.update(1/60,pose);
    expect(rig.diagnostics().clip).toBe('idle');
    expect(hand.getWorldPosition(new THREE.Vector3()).distanceTo(start)).toBeGreaterThan(.05);
    rig.dispose();
  });

  it('warms each authored item variant and restores the active visibility state',async()=>{
    const rig=await loadRig(),camera=new THREE.PerspectiveCamera(),compiled:string[]=[];
    rig.setItem('hatchet');const before=new Map<string,boolean>();
    rig.root.traverse(object=>{if(object.name)before.set(object.name,object.visible);});
    const renderer={compile:(scene:THREE.Scene)=>{let visible='';scene.traverse(object=>{if(object.visible&&object.name.includes('prototype'))visible=object.name;});compiled.push(visible);}} as unknown as THREE.WebGLRenderer;
    rig.warmup(renderer,camera);
    expect(compiled).toEqual(['CP03 stone hatchet prototype','CP03 stone pickaxe prototype']);
    expect(rig.root.visible).toBe(true);
    rig.root.traverse(object=>{if(object.name&&before.has(object.name))expect(object.visible).toBe(before.get(object.name));});
    rig.dispose();
  });

  it('turns hit + confirmed impact into swing, impact and recovery without touching gameplay',async()=>{
    const rig=await loadRig();rig.setItem('hatchet');for(let i=0;i<40;i++)rig.update(1/60,pose);
    rig.swing();rig.impact();
    for(let i=0;i<60;i++)rig.update(1/60,pose);
    expect(rig.diagnostics().events).toMatchObject({contact:1,impact:1});
    expect(rig.diagnostics().clip).toBe('idle');
    rig.dispose();
  });

  it('freezes a clip time for deterministic QA captures',async()=>{
    const rig=await loadRig();rig.setItem('hatchet');
    rig.freeze('swing',.1);rig.update(1/60,pose);
    const hand=rig.root.getObjectByName('Hand_R')!,a=hand.getWorldPosition(new THREE.Vector3());
    rig.update(.5,pose);expect(hand.getWorldPosition(new THREE.Vector3()).distanceTo(a)).toBeLessThan(1e-9);
    expect(rig.diagnostics()).toMatchObject({frozen:true,clip:'swing',time:.1});
    rig.dispose();
  });

  it('disposes geometries, skeletons and its materials exactly once and detaches from the scene',async()=>{
    const rig=await loadRig();const scene=new THREE.Scene();scene.add(rig.root);
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
    rig.root.traverse(object=>{if(object instanceof THREE.Mesh){geometries.add(object.geometry);(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>materials.add(material));}});
    let geometryDisposals=0,materialDisposals=0;
    geometries.forEach(geometry=>geometry.addEventListener('dispose',()=>geometryDisposals++));
    materials.forEach(material=>material.addEventListener('dispose',()=>materialDisposals++));
    rig.dispose();rig.dispose();
    expect(geometryDisposals).toBe(geometries.size);
    expect(materialDisposals).toBe(materials.size);
    expect(rig.root.parent).toBeNull();expect(scene.children).toHaveLength(0);
    expect(()=>rig.update(1/60,pose)).not.toThrow();
  });
});

describe('HeldItem overlay hook (inert without an overlay)',()=>{
  beforeEach(stubDocument);
  afterEach(()=>vi.unstubAllGlobals());

  function fakeOverlay(){
    const calls:string[]=[];
    const overlay:ViewmodelOverlay={root:new THREE.Group(),supports:item=>item==='hatchet',setItem:item=>{calls.push(`set:${item}`);},unequip:()=>{calls.push('unequip');},
      swing:()=>{calls.push('swing');},impact:()=>{calls.push('impact');},update:()=>{calls.push('update');},diagnostics:()=>({fake:true}),dispose:()=>{calls.push('dispose');}};
    return {overlay,calls};
  }

  it('keeps legacy behaviour when no overlay is attached',()=>{
    const held=new HeldItem();held.set('hatchet',true);held.hit();held.impact();held.update(.05,0);
    const diagnostics=held.diagnostics();
    expect(diagnostics.overlay).toBeNull();expect(diagnostics.overlayActive).toBe(false);expect(diagnostics.swing).toBeGreaterThan(0);
  });

  it('routes visual calls to a supporting overlay and hides only the procedural hand',()=>{
    const held=new HeldItem();held.set('hatchet',true);const {overlay,calls}=fakeOverlay();
    held.setOverlay(overlay);
    expect(overlay.root.parent).toBe(held.scene);expect(held.diagnostics().overlayActive).toBe(true);
    const hand=held.scene.children.find(child=>child instanceof THREE.Group&&child!==overlay.root)!;
    expect(hand.visible).toBe(false);
    held.hit();held.impact();held.update(1/60,0);
    expect(calls).toEqual(['set:hatchet','swing','impact','update']);
  });

  it('lowers through unequip and falls back to the procedural hand for unsupported items',()=>{
    const held=new HeldItem();held.set('hatchet',true);const {overlay,calls}=fakeOverlay();held.setOverlay(overlay);
    held.set('rock');expect(calls).toContain('unequip');
    held.update(.2,0);
    expect(held.diagnostics().active).toBe('rock');expect(calls).toContain('set:rock');expect(held.diagnostics().overlayActive).toBe(false);
    const hand=held.scene.children.find(child=>child instanceof THREE.Group&&child!==overlay.root)!;expect(hand.visible).toBe(true);
    held.hit();expect(calls.filter(call=>call==='swing')).toHaveLength(0);
  });

  it('detaches cleanly',()=>{
    const held=new HeldItem();held.set('hatchet',true);const {overlay}=fakeOverlay();held.setOverlay(overlay);held.setOverlay(null);
    expect(overlay.root.parent).toBeNull();expect(held.diagnostics().overlayActive).toBe(false);
  });
});
