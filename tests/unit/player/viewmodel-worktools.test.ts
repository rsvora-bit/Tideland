import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readViewmodelAsset} from '../../viewmodel-asset-bytes';
import manifest from '../../../src/rendering/viewmodel/assets/viewmodel-proto-manifest.json';

// CP03-B work tools four and five: the hand torch (procedural flame at an authored socket) and the
// builder's hammer (forged metal head), on the same arms rig and GripR socket as the other tools.
const stubDocument=()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{}})})});
async function parse(file:string){
  const bytes=readViewmodelAsset(file);
  return new GLTFLoader().parseAsync(bytes.slice().buffer,'');
}
async function loadRig(){
  const {ViewmodelRig}=await import('../../../src/rendering/viewmodel/ViewmodelRig');
  return new ViewmodelRig({arms:await parse('fp_arms_proto.glb'),hatchet:await parse('stone_hatchet_proto.glb'),pickaxe:await parse('stone_pickaxe_proto.glb'),
    rock:await parse('held_rock_proto.glb'),torch:await parse('hand_torch_proto.glb'),hammer:await parse('builders_hammer_proto.glb')});
}
type GltfJson={meshes:{primitives:{indices?:number;attributes:Record<string,number>}[]}[];accessors:{count:number}[];materials:{name:string}[];images?:unknown[]};
function readGlb(file:string):GltfJson{
  const bytes=readViewmodelAsset(file),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))));
}
const pose={x:0,y:0,z:0,pitch:0,yaw:0,roll:0};
const clips=manifest.clips as Record<string,{duration:number;loop:boolean;contactTime:number|null}>;
const ASSETS={torch:manifest.assets.handTorch,hammer:manifest.assets.buildersHammer};

describe('CP03 torch and hammer prototype assets',()=>{
  it.each(Object.entries(ASSETS))('%s stays inside the per-tool budget with toned shared slots and no textures',(_tool,asset)=>{
    const gltf=readGlb(asset.file);
    const triangles=gltf.meshes.flatMap(mesh=>mesh.primitives).reduce((sum,primitive)=>sum+gltf.accessors[primitive.indices!]!.count/3,0);
    expect(triangles).toBe(asset.triangles);
    expect(triangles).toBeLessThanOrEqual(3000);
    expect(gltf.images??[]).toHaveLength(0);
    for(const primitive of gltf.meshes.flatMap(mesh=>mesh.primitives))expect(primitive.attributes.COLOR_0).toBeDefined();
    expect(gltf.materials.map(material=>material.name).every(name=>/^TL_(wood|lashing|fibre|metal)$/.test(name))).toBe(true);
  });

  it('torch: stick along +Y with the fibre head and the flame socket on top',async()=>{
    const torch=await parse('hand_torch_proto.glb');torch.scene.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(torch.scene);
    expect(box.max.y).toBeGreaterThan(.4);expect(box.min.y).toBeLessThan(-.1);
    expect(Math.max(box.max.x,-box.min.x,box.max.z,-box.min.z)).toBeLessThan(.05);
    const [x,y,z]=ASSETS.torch.fxFlame;
    expect(Math.hypot(x,z)).toBeLessThan(.01);expect(y).toBeGreaterThan(box.max.y-.01);expect(y).toBeLessThan(box.max.y+.02);
  });

  it('hammer: haft along +Y, metal head across it with the striking face towards +Z',async()=>{
    const hammer=await parse('builders_hammer_proto.glb');hammer.scene.updateMatrixWorld(true);
    let metal:THREE.Mesh|undefined;
    hammer.scene.traverse(object=>{if(object instanceof THREE.Mesh&&(Array.isArray(object.material)?object.material:[object.material]).some(material=>material.name==='TL_metal'))metal=object;});
    const head=new THREE.Box3().setFromObject(metal!);
    expect(head.min.y).toBeGreaterThan(.2);expect(head.max.z).toBeGreaterThan(.08);expect(head.min.z).toBeLessThan(-.08);
    expect(head.getSize(new THREE.Vector3()).x).toBeLessThan(.05);
  });

  it('author clip sets whose action (swing + recovery) fits the 0.5 s primary-use cooldown',()=>{
    for(const tool of ['torch','hammer']){
      for(const clip of ['idle','equip','swing','impact','recovery'])expect(clips[`${tool}_${clip}`]).toBeTruthy();
      expect(clips[`${tool}_idle`]!.loop).toBe(true);
      expect(clips[`${tool}_swing`]!.contactTime).toBeCloseTo(clips[`${tool}_swing`]!.duration);
      expect(clips[`${tool}_swing`]!.duration+clips[`${tool}_recovery`]!.duration).toBeLessThan(.5);
      expect(clips[`${tool}_swing`]!.duration+clips[`${tool}_impact`]!.duration+clips[`${tool}_recovery`]!.duration).toBeLessThanOrEqual(.62+1e-9);
    }
  });
});

describe('CP03 rig with five tools',()=>{
  beforeEach(stubDocument);
  afterEach(()=>vi.unstubAllGlobals());

  it('mounts five tools, shows only the active one and adds the metal and fibre slots only',async()=>{
    const rig=await loadRig();
    expect(rig.diagnostics().tools).toEqual(['hatchet','pickaxe','rock','torch','hammer']);
    for(const item of ['hatchet','pickaxe','rock','torch','hammer'] as const)expect(rig.supports(item)).toBe(true);
    rig.setItem('hammer');rig.update(1/60,pose);
    const grip=rig.root.getObjectByName('GripR')!;
    expect(grip.getObjectByName("CP03 builder's hammer prototype")!.visible).toBe(true);
    expect(grip.getObjectByName('CP03 hand torch prototype')!.visible).toBe(false);
    const standard=new Set<string>();
    rig.root.traverse(object=>{if(object instanceof THREE.Mesh)(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>{if(material instanceof THREE.MeshStandardMaterial)standard.add(material.uuid);});});
    expect(standard.size).toBe(8);
    expect(rig.diagnostics().triangles.tools).toMatchObject({torch:ASSETS.torch.triangles,hammer:ASSETS.hammer.triangles});
    rig.dispose();
  });

  it('keeps the torch flame upright in view space while the torch swings',async()=>{
    const rig=await loadRig();rig.setItem('torch');
    for(let i=0;i<40;i++)rig.update(1/60,pose);
    const flame=rig.root.getObjectByName('CP03 torch flame')!;
    const up=()=>{rig.root.updateMatrixWorld(true);return new THREE.Vector3(0,1,0).applyQuaternion(flame.getWorldQuaternion(new THREE.Quaternion()));};
    expect(up().y).toBeGreaterThan(.999);
    rig.swing();for(let i=0;i<8;i++)rig.update(1/60,{...pose,roll:.2,pitch:-.1});
    expect(rig.diagnostics().clip).toBe('swing');
    expect(up().y).toBeGreaterThan(.999);
    // The flame sits at the authored socket at the top of the torch.
    expect(flame.position.toArray()).toEqual(ASSETS.torch.fxFlame);
    rig.dispose();
  });

  it('plays the hammer tap from idle through contact and back without a gather impact',async()=>{
    const rig=await loadRig();rig.setItem('hammer');
    for(let i=0;i<40;i++)rig.update(1/60,pose);
    const face=()=>{rig.root.updateMatrixWorld(true);return rig.root.getObjectByName('GripR')!.localToWorld(new THREE.Vector3(0,.292,.092));};
    const idle=face();
    rig.swing();for(let i=0;i<5;i++)rig.update(1/60,pose);
    const windup=face();for(let i=0;i<6;i++)rig.update(1/60,pose);
    const contact=face();
    expect(windup.y).toBeGreaterThan(idle.y);expect(contact.y).toBeLessThan(windup.y-.05);expect(contact.x).toBeLessThan(windup.x);
    for(let i=0;i<30;i++)rig.update(1/60,pose);
    expect(rig.diagnostics().events).toMatchObject({contact:1,impact:0});
    expect(rig.diagnostics().clip).toBe('idle');
    rig.dispose();
  });

  it('disposes the flame shader materials with the rig',async()=>{
    const rig=await loadRig();const flames:THREE.Material[]=[];
    rig.root.getObjectByName('CP03 torch flame')!.traverse(object=>{if(object instanceof THREE.Mesh)flames.push(object.material as THREE.Material);});
    let disposed=0;flames.forEach(material=>material.addEventListener('dispose',()=>disposed++));
    rig.dispose();
    expect(flames).toHaveLength(2);expect(disposed).toBe(2);
  });
});
