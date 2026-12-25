import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readViewmodelAsset} from '../../viewmodel-asset-bytes';
import manifest from '../../../src/rendering/viewmodel/assets/viewmodel-proto-manifest.json';

// CP03-B second tool: the one-handed stone pickaxe on the same arms rig and GripR socket.
const stubDocument=()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{}})})});
async function parse(file:string){
  const bytes=readViewmodelAsset(file);
  return new GLTFLoader().parseAsync(bytes.slice().buffer,'');
}
async function loadRig(){
  const {ViewmodelRig}=await import('../../../src/rendering/viewmodel/ViewmodelRig');
  return new ViewmodelRig({arms:await parse('fp_arms_proto.glb'),hatchet:await parse('stone_hatchet_proto.glb'),pickaxe:await parse('stone_pickaxe_proto.glb')});
}
type GltfJson={meshes:{primitives:{indices?:number}[]}[];accessors:{count:number}[];materials:{name:string}[];images?:unknown[]};
function readGlb(file:string):GltfJson{
  const bytes=readViewmodelAsset(file),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))));
}
const pose={x:0,y:0,z:0,pitch:0,yaw:0,roll:0};
const clips=manifest.clips as Record<string,{duration:number;loop:boolean;contactTime:number|null}>;

describe('CP03 stone pickaxe prototype asset',()=>{
  it('stays inside the per-tool budget with shared TL_* slots and no textures',()=>{
    const gltf=readGlb('stone_pickaxe_proto.glb');
    const triangles=gltf.meshes.flatMap(mesh=>mesh.primitives).reduce((sum,primitive)=>sum+gltf.accessors[primitive.indices!]!.count/3,0);
    expect(triangles).toBe(manifest.assets.stonePickaxe.triangles);
    expect(triangles).toBeLessThanOrEqual(3000);
    expect(gltf.images??[]).toHaveLength(0);
    expect(gltf.materials.map(material=>material.name).sort()).toEqual([...manifest.assets.stoneHatchet.materials].sort());
  });

  it('is authored in GripR bone space: haft along +Y, head across it with the point towards +Z',async()=>{
    const pickaxe=await parse('stone_pickaxe_proto.glb');pickaxe.scene.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(pickaxe.scene),size=box.getSize(new THREE.Vector3());
    expect(size.y).toBeGreaterThan(.5);expect(box.max.y).toBeGreaterThan(-box.min.y*2);
    let stone:THREE.Mesh|undefined;
    pickaxe.scene.traverse(object=>{if(object instanceof THREE.Mesh&&(Array.isArray(object.material)?object.material:[object.material]).some(material=>material.name==='TL_stone'))stone=object;});
    const head=new THREE.Box3().setFromObject(stone!);
    // The head crosses the haft near its top; the striking point (+Z) is longer than the back.
    expect(head.min.y).toBeGreaterThan(size.y*.4);
    expect(head.max.z).toBeGreaterThan(.2);expect(-head.min.z).toBeLessThan(head.max.z);
    expect(head.getSize(new THREE.Vector3()).x).toBeLessThan(.08);
  });

  it('authors its own clip set that fits the 0.62 s gather cooldown and ends the swing at contact',()=>{
    for(const clip of ['idle','equip','swing','impact','recovery'])expect(clips[`pickaxe_${clip}`]).toBeTruthy();
    expect(clips.pickaxe_idle!.loop).toBe(true);
    expect(clips.pickaxe_swing!.contactTime).toBeCloseTo(clips.pickaxe_swing!.duration);
    expect(clips.pickaxe_swing!.duration+clips.pickaxe_impact!.duration+clips.pickaxe_recovery!.duration).toBeLessThanOrEqual(.62+1e-9);
  });
});

describe('CP03 rig with two tools',()=>{
  beforeEach(stubDocument);
  afterEach(()=>vi.unstubAllGlobals());

  it('mounts both tools under GripR, shows only the active one and shares the material slots',async()=>{
    const rig=await loadRig();
    const grip=rig.root.getObjectByName('GripR')!;
    const hatchet=grip.getObjectByName('CP03 stone hatchet prototype')!,pickaxe=grip.getObjectByName('CP03 stone pickaxe prototype')!;
    expect(hatchet).toBeTruthy();expect(pickaxe).toBeTruthy();
    expect(rig.supports('hatchet')).toBe(true);expect(rig.supports('pickaxe')).toBe(true);expect(rig.supports('rock')).toBe(false);
    rig.setItem('pickaxe');rig.update(1/60,pose);
    expect(rig.root.visible).toBe(true);expect(pickaxe.visible).toBe(true);expect(hatchet.visible).toBe(false);
    rig.setItem('hatchet');rig.update(1/60,pose);
    expect(pickaxe.visible).toBe(false);expect(hatchet.visible).toBe(true);
    const materials=new Set<THREE.Material>();
    rig.root.traverse(object=>{if(object instanceof THREE.Mesh)(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>materials.add(material));});
    expect(materials.size).toBe(manifest.assets.arms.materials.length+manifest.assets.stoneHatchet.materials.length);
    const diagnostics=rig.diagnostics();
    expect(diagnostics.tools).toEqual(['hatchet','pickaxe']);
    expect(diagnostics.triangles.tools).toEqual({hatchet:manifest.assets.stoneHatchet.triangles,pickaxe:manifest.assets.stonePickaxe.triangles});
    rig.dispose();
  });

  it('plays the pickaxe clips (not the hatchet ones) from equip through a confirmed strike',async()=>{
    const rig=await loadRig();rig.setItem('pickaxe');
    expect(rig.animator!.durations.swing).toBeCloseTo(clips.pickaxe_swing!.duration);
    for(let i=0;i<40;i++)rig.update(1/60,pose);
    expect(rig.diagnostics().clip).toBe('idle');
    const point=new THREE.Vector3();
    const tip=()=>rig.root.getObjectByName('GripR')!.localToWorld(point.set(0,.326,.218)).clone();
    const idle=tip();
    rig.swing();rig.impact();
    for(let i=0;i<9;i++)rig.update(1/60,pose);
    const windup=tip();
    for(let i=0;i<9;i++)rig.update(1/60,pose);
    const contact=tip();
    // Wind up above the rest pose, then strike down and towards the screen centre.
    expect(windup.y).toBeGreaterThan(idle.y+.05);
    expect(contact.y).toBeLessThan(windup.y-.1);expect(contact.x).toBeLessThan(windup.x);
    for(let i=0;i<40;i++)rig.update(1/60,pose);
    expect(rig.diagnostics().events).toMatchObject({contact:1,impact:1});
    expect(rig.diagnostics().clip).toBe('idle');
    rig.dispose();
  });

  it('keeps each tool on its own animator when switching items',async()=>{
    const rig=await loadRig();rig.setItem('hatchet');for(let i=0;i<40;i++)rig.update(1/60,pose);
    rig.unequip();rig.setItem('pickaxe');rig.update(1/60,pose);
    expect(rig.diagnostics().clip).toBe('equip');expect(rig.diagnostics().item).toBe('pickaxe');
    rig.setItem('rock');rig.update(1/60,pose);
    expect(rig.root.visible).toBe(false);expect(rig.animator).toBeNull();
    expect(()=>{rig.swing();rig.impact();rig.unequip();}).not.toThrow();
    rig.dispose();
  });

  it('disposes the second tool too',async()=>{
    const rig=await loadRig();const geometries=new Set<THREE.BufferGeometry>();
    rig.root.getObjectByName('CP03 stone pickaxe prototype')!.traverse(object=>{if(object instanceof THREE.Mesh)geometries.add(object.geometry);});
    let disposed=0;geometries.forEach(geometry=>geometry.addEventListener('dispose',()=>disposed++));
    rig.dispose();
    expect(geometries.size).toBeGreaterThan(0);expect(disposed).toBe(geometries.size);
  });
});
