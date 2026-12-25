import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readViewmodelAsset} from '../../viewmodel-asset-bytes';
import manifest from '../../../src/rendering/viewmodel/assets/viewmodel-proto-manifest.json';

// CP03-B third tool: the held rock, the first tool without a haft (own finger grip, same GripR socket).
const stubDocument=()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{}})})});
async function parse(file:string){
  const bytes=readViewmodelAsset(file);
  return new GLTFLoader().parseAsync(bytes.slice().buffer,'');
}
async function loadRig(){
  const {ViewmodelRig}=await import('../../../src/rendering/viewmodel/ViewmodelRig');
  return new ViewmodelRig({arms:await parse('fp_arms_proto.glb'),hatchet:await parse('stone_hatchet_proto.glb'),pickaxe:await parse('stone_pickaxe_proto.glb'),rock:await parse('held_rock_proto.glb')});
}
type GltfJson={meshes:{primitives:{indices?:number}[]}[];accessors:{count:number}[];materials:{name:string}[];images?:unknown[]};
function readGlb(file:string):GltfJson{
  const bytes=readViewmodelAsset(file),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))));
}
const pose={x:0,y:0,z:0,pitch:0,yaw:0,roll:0};
const clips=manifest.clips as Record<string,{duration:number;loop:boolean;contactTime:number|null}>;

describe('CP03 held rock prototype asset',()=>{
  it('stays inside the per-tool budget with the shared TL_stone slot only and no textures',()=>{
    const gltf=readGlb('held_rock_proto.glb');
    const triangles=gltf.meshes.flatMap(mesh=>mesh.primitives).reduce((sum,primitive)=>sum+gltf.accessors[primitive.indices!]!.count/3,0);
    expect(triangles).toBe(manifest.assets.heldRock.triangles);
    expect(triangles).toBeLessThanOrEqual(3000);
    expect(gltf.images??[]).toHaveLength(0);
    expect(gltf.materials.map(material=>material.name)).toEqual(['TL_stone']);
    expect(manifest.assets.stoneHatchet.materials).toContain('TL_stone');
  });

  it('is authored in GripR bone space as a fist-sized stone held in the palm, not along a haft',async()=>{
    const rock=await parse('held_rock_proto.glb');rock.scene.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(rock.scene),size=box.getSize(new THREE.Vector3()),centre=box.getCenter(new THREE.Vector3());
    // Hand-sized (8-13 cm on every axis), no long axis like the hafted tools.
    for(const extent of [size.x,size.y,size.z]){expect(extent).toBeGreaterThan(.08);expect(extent).toBeLessThan(.13);}
    // Close to the grip socket origin (inside the curled fingers).
    expect(centre.length()).toBeLessThan(.06);
  });

  it('authors its own clip set that fits the 0.62 s gather cooldown and ends the swing at contact',()=>{
    for(const clip of ['idle','equip','swing','impact','recovery'])expect(clips[`rock_${clip}`]).toBeTruthy();
    expect(clips.rock_idle!.loop).toBe(true);
    expect(clips.rock_swing!.contactTime).toBeCloseTo(clips.rock_swing!.duration);
    expect(clips.rock_swing!.duration+clips.rock_impact!.duration+clips.rock_recovery!.duration).toBeLessThanOrEqual(.62+1e-9);
  });
});

describe('CP03 rig with three tools',()=>{
  beforeEach(stubDocument);
  afterEach(()=>vi.unstubAllGlobals());

  it('mounts all three tools under GripR, shows only the active one and keeps the shared material slots',async()=>{
    const rig=await loadRig();
    const grip=rig.root.getObjectByName('GripR')!;
    const names=['CP03 stone hatchet prototype','CP03 stone pickaxe prototype','CP03 held rock prototype'];
    const [hatchet,pickaxe,rock]=names.map(name=>grip.getObjectByName(name)!);
    expect(hatchet&&pickaxe&&rock).toBeTruthy();
    for(const item of ['hatchet','pickaxe','rock'] as const)expect(rig.supports(item)).toBe(true);
    rig.setItem('rock');rig.update(1/60,pose);
    expect(rig.root.visible).toBe(true);expect(rock!.visible).toBe(true);expect(hatchet!.visible).toBe(false);expect(pickaxe!.visible).toBe(false);
    rig.setItem('pickaxe');rig.update(1/60,pose);
    expect(rock!.visible).toBe(false);expect(pickaxe!.visible).toBe(true);
    const materials=new Set<THREE.Material>();
    rig.root.traverse(object=>{if(object instanceof THREE.Mesh)(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>materials.add(material));});
    expect(materials.size).toBe(manifest.assets.arms.materials.length+manifest.assets.stoneHatchet.materials.length);
    const diagnostics=rig.diagnostics();
    expect(diagnostics.tools).toEqual(['hatchet','pickaxe','rock']);
    expect(diagnostics.triangles.tools).toEqual({hatchet:manifest.assets.stoneHatchet.triangles,pickaxe:manifest.assets.stonePickaxe.triangles,rock:manifest.assets.heldRock.triangles});
    rig.dispose();
  });

  it('plays the rock clips from equip through a confirmed strike: cock up, then bash down towards the centre',async()=>{
    const rig=await loadRig();rig.setItem('rock');
    expect(rig.animator!.durations.swing).toBeCloseTo(clips.rock_swing!.duration);
    for(let i=0;i<40;i++)rig.update(1/60,pose);
    expect(rig.diagnostics().clip).toBe('idle');
    const rock=rig.root.getObjectByName('CP03 held rock prototype')!,point=new THREE.Vector3();
    const stone=()=>{rig.root.updateMatrixWorld(true);return new THREE.Box3().setFromObject(rock).getCenter(point).clone();};
    const idle=stone();
    rig.swing();rig.impact();
    for(let i=0;i<7;i++)rig.update(1/60,pose);
    const windup=stone();
    for(let i=0;i<8;i++)rig.update(1/60,pose);
    const contact=stone();
    expect(windup.y).toBeGreaterThan(idle.y+.05);
    expect(contact.y).toBeLessThan(windup.y-.05);expect(contact.x).toBeLessThan(windup.x);
    for(let i=0;i<40;i++)rig.update(1/60,pose);
    expect(rig.diagnostics().events).toMatchObject({contact:1,impact:1});
    expect(rig.diagnostics().clip).toBe('idle');
    rig.dispose();
  });

  it('switches from rock to hatchet through the hatchet equip clip and disposes the rock',async()=>{
    const rig=await loadRig();rig.setItem('rock');for(let i=0;i<40;i++)rig.update(1/60,pose);
    rig.unequip();rig.setItem('hatchet');rig.update(1/60,pose);
    expect(rig.diagnostics().clip).toBe('equip');expect(rig.diagnostics().item).toBe('hatchet');
    const geometries=new Set<THREE.BufferGeometry>();
    rig.root.getObjectByName('CP03 held rock prototype')!.traverse(object=>{if(object instanceof THREE.Mesh)geometries.add(object.geometry);});
    let disposed=0;geometries.forEach(geometry=>geometry.addEventListener('dispose',()=>disposed++));
    rig.dispose();
    expect(geometries.size).toBeGreaterThan(0);expect(disposed).toBe(geometries.size);
  });
});
