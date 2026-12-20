import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readViewmodelAsset} from '../../viewmodel-asset-bytes';
import {ViewmodelAnimator} from '../../../src/rendering/viewmodel/ViewmodelAnimator';
import {HeldItem} from '../../../src/rendering/HeldItem';
import type {ViewmodelOverlay} from '../../../src/rendering/viewmodel/types';
import manifest from '../../../src/rendering/viewmodel/assets/viewmodel-proto-manifest.json';

// CP03-B weapons: hunting bow (left fist, scrubbed draw, runtime string and arrow), field spear
// (two-handed thrust) and salvage revolver (recoil, scrubbed reload, cylinder and muzzle flash).
const stubDocument=()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{}})})});
async function parse(file:string){
  const bytes=readViewmodelAsset(file);
  return new GLTFLoader().parseAsync(bytes.slice().buffer,'');
}
async function loadRig(){
  const {ViewmodelRig}=await import('../../../src/rendering/viewmodel/ViewmodelRig');
  return new ViewmodelRig({arms:await parse('fp_arms_proto.glb'),hatchet:await parse('stone_hatchet_proto.glb'),pickaxe:await parse('stone_pickaxe_proto.glb'),
    rock:await parse('held_rock_proto.glb'),torch:await parse('hand_torch_proto.glb'),hammer:await parse('builders_hammer_proto.glb'),
    bow:await parse('hunting_bow_proto.glb'),spear:await parse('field_spear_proto.glb'),salvageRevolver:await parse('salvage_revolver_proto.glb')});
}
type GltfJson={nodes:{name?:string;children?:number[]}[];meshes:{primitives:{indices?:number;attributes:Record<string,number>}[]}[];accessors:{count:number}[];materials:{name:string}[];images?:unknown[]};
function readGlb(file:string):GltfJson{
  const bytes=readViewmodelAsset(file),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))));
}
const pose={x:0,y:0,z:0,pitch:0,yaw:0,roll:0};
const clips=manifest.clips as Record<string,{duration:number;loop:boolean;contactTime:number|null}>;
const ASSETS={bow:manifest.assets.huntingBow,spear:manifest.assets.fieldSpear,revolver:manifest.assets.salvageRevolver};
const step=(rig:{update(dt:number,p:typeof pose):void},frames:number)=>{for(let i=0;i<frames;i++)rig.update(1/60,pose);};

describe('CP03 weapon prototype assets',()=>{
  it.each(Object.entries(ASSETS))('%s stays inside the per-tool budget with toned shared slots and no textures',(_tool,asset)=>{
    const gltf=readGlb(asset.file);
    const triangles=gltf.meshes.flatMap(mesh=>mesh.primitives).reduce((sum,primitive)=>sum+gltf.accessors[primitive.indices!]!.count/3,0);
    expect(triangles).toBe(asset.triangles);
    expect(triangles).toBeLessThanOrEqual(3000);
    expect(gltf.images??[]).toHaveLength(0);
    expect(gltf.materials.map(material=>material.name).every(name=>/^TL_(wood|lashing|fibre|metal)$/.test(name))).toBe(true);
  });

  it('keeps the arrow and the revolver cylinder as child nodes the runtime can move',()=>{
    const bow=readGlb(ASSETS.bow.file),revolver=readGlb(ASSETS.revolver.file);
    const child=(gltf:GltfJson,parent:string,name:string)=>{const p=gltf.nodes.find(node=>node.name===parent)!;return (p.children??[]).some(index=>gltf.nodes[index]!.name===name);};
    expect(child(bow,'HuntingBow',ASSETS.bow.arrow.node)).toBe(true);
    expect(child(revolver,'SalvageRevolver',ASSETS.revolver.cylinder.node)).toBe(true);
  });

  it('bow: limbs along +Y in the left fist, string nocks behind the riser on the string side',async()=>{
    const bow=await parse(ASSETS.bow.file);bow.scene.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(bow.scene.getObjectByName('HuntingBow')!);
    expect(box.max.y).toBeGreaterThan(.55);expect(box.min.y).toBeLessThan(-.45);
    const side=new THREE.Vector3(...(ASSETS.bow.string.side as [number,number,number]));
    for(const nock of [ASSETS.bow.string.top,ASSETS.bow.string.bottom]){
      const point=new THREE.Vector3(...(nock as [number,number,number]));
      expect(point.dot(side)).toBeGreaterThan(.05);
    }
    expect(ASSETS.bow.string.drawLength).toBeGreaterThan(.25);
    expect(ASSETS.bow.socket).toBe('GripL');
  });

  it('spear: haft along +Y with the point ahead of the front grip',async()=>{
    const spear=await parse(ASSETS.spear.file);spear.scene.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(spear.scene);
    expect(box.max.y).toBeCloseTo(ASSETS.spear.tip[1]!,1);expect(box.min.y).toBeLessThan(-.3);
    expect(ASSETS.spear.tip[1]!).toBeGreaterThan(ASSETS.spear.frontGrip[1]!+.5);
    expect(Math.max(box.max.x,-box.min.x,box.max.z,-box.min.z)).toBeLessThan(.06);
  });

  it('revolver: muzzle ahead of the cylinder along the bore, cylinder axis parallel to the bore',()=>{
    const bore=new THREE.Vector3(...(ASSETS.revolver.bore as [number,number,number]));
    const axis=new THREE.Vector3(...(ASSETS.revolver.cylinder.axis as [number,number,number]));
    expect(axis.dot(bore)).toBeCloseTo(1,4);
    expect(new THREE.Vector3(...(ASSETS.revolver.fxMuzzle as [number,number,number])).dot(bore)).toBeGreaterThan(.15);
  });

  it('author clip sets that fit the gameplay timings',()=>{
    for(const prefix of ['bow','spear','revolver']){
      for(const clip of ['idle','equip','swing','impact','recovery'])expect(clips[`${prefix}_${clip}`]).toBeTruthy();
      expect(clips[`${prefix}_idle`]!.loop).toBe(true);
      expect(clips[`${prefix}_swing`]!.contactTime).toBeCloseTo(clips[`${prefix}_swing`]!.duration);
    }
    // Hold clips are scrubbed, not played: bow draw and revolver reload; the spear has none.
    expect(clips.bow_hold).toBeTruthy();expect(clips.revolver_hold).toBeTruthy();expect(clips.spear_hold).toBeUndefined();
    // Spear: use() cooldown 0.5 s (swing + recovery), wildlife strike 0.76 s (+ impact).
    expect(clips.spear_swing!.duration+clips.spear_recovery!.duration).toBeLessThan(.5);
    expect(clips.spear_swing!.duration+clips.spear_impact!.duration+clips.spear_recovery!.duration).toBeLessThanOrEqual(.76);
    // Revolver: every shot (fire + kick + recovery) ends inside the 0.42 s fire interval.
    expect(clips.revolver_swing!.duration+clips.revolver_impact!.duration+clips.revolver_recovery!.duration).toBeLessThan(.42);
    // Bow: the release reaches the loose within a few frames of the mouse-up.
    expect(clips.bow_swing!.duration).toBeLessThanOrEqual(.15);
  });

  it('leaves the previously approved tool clips in the manifest',()=>{
    for(const prefix of ['hatchet','pickaxe','rock','torch','hammer'])
      for(const clip of ['idle','equip','swing','impact','recovery'])expect(clips[`${prefix}_${clip}`]).toBeTruthy();
    expect(Object.keys(clips)).toHaveLength(25+17);
  });
});

describe('ViewmodelAnimator hold state',()=>{
  const durations={equip:.3,idle:4,swing:.13,impact:.13,recovery:.7,hold:2};
  it('blends idle into the scrubbed hold, releases with a swing and returns to idle',()=>{
    const animator=new ViewmodelAnimator(durations);animator.equip();
    for(let i=0;i<30;i++)animator.update(1/60);
    expect(animator.state).toBe('idle');
    animator.setHold(.5);animator.update(1/60);
    expect(animator.state).toBe('hold');
    for(let i=0;i<10;i++)animator.update(1/60);
    expect(animator.sample()).toMatchObject({clip:'hold',time:1,from:null});
    animator.setHold(.9);animator.update(1/60);expect(animator.sample()!.time).toBeCloseTo(1.8);
    expect(animator.swing()).toBe(true);animator.setHold(0);
    expect(animator.sample()!.from?.clip).toBe('hold');
    const events:string[]=[];for(let i=0;i<120;i++)events.push(...animator.update(1/60));
    expect(events).toEqual(['contact','recovered']);
    expect(animator.state).toBe('idle');
  });

  it('cancelling the hold blends back to idle without a release',()=>{
    const animator=new ViewmodelAnimator(durations);animator.equip();
    for(let i=0;i<30;i++)animator.update(1/60);
    animator.setHold(.4);for(let i=0;i<5;i++)animator.update(1/60);
    animator.setHold(0);expect(animator.update(1/60)).toEqual([]);
    expect(animator.state).toBe('idle');
    expect(animator.sample()!.from?.clip).toBe('hold');
  });

  it('ignores hold for tools without a hold clip and clamps the scrub value',()=>{
    const plain=new ViewmodelAnimator({equip:.3,idle:4,swing:.13,impact:.13,recovery:.7});plain.equip();
    for(let i=0;i<30;i++)plain.update(1/60);
    plain.setHold(1);plain.update(1/60);expect(plain.state).toBe('idle');expect(plain.hold).toBe(0);
    const animator=new ViewmodelAnimator(durations);animator.setHold(4);expect(animator.hold).toBe(1);animator.setHold(Number.NaN);expect(animator.hold).toBe(0);
  });

  it('a new hold may start during recovery (draw again, reload after a shot)',()=>{
    const animator=new ViewmodelAnimator(durations);animator.equip();
    for(let i=0;i<30;i++)animator.update(1/60);
    animator.swing();animator.impact();for(let i=0;i<20;i++)animator.update(1/60);
    expect(animator.state).toBe('recovery');
    animator.setHold(.2);animator.update(1/60);expect(animator.state).toBe('hold');
  });
});

describe('CP03 rig with weapons',()=>{
  beforeEach(stubDocument);
  afterEach(()=>vi.unstubAllGlobals());

  it('mounts eight tools, the bow under GripL and keeps eight shared material slots',async()=>{
    const rig=await loadRig();
    expect(rig.diagnostics().tools).toEqual(['hatchet','pickaxe','rock','torch','hammer','bow','spear','salvageRevolver']);
    for(const item of ['bow','spear','salvageRevolver'] as const)expect(rig.supports(item)).toBe(true);
    expect(rig.root.getObjectByName('GripL')!.getObjectByName('CP03 hunting bow prototype')).toBeTruthy();
    expect(rig.root.getObjectByName('GripR')!.getObjectByName('CP03 field spear prototype')).toBeTruthy();
    const standard=new Set<string>();
    rig.root.traverse(object=>{if(object instanceof THREE.Mesh)(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>{if(material instanceof THREE.MeshStandardMaterial)standard.add(material.uuid);});});
    expect(standard.size).toBe(8);
    expect(rig.diagnostics().triangles.tools).toMatchObject({bow:ASSETS.bow.triangles,spear:ASSETS.spear.triangles,salvageRevolver:ASSETS.revolver.triangles});
    rig.dispose();
  });

  it('bow: the draw bends the string to the string hand, nocks an arrow and the release snaps it back',async()=>{
    const rig=await loadRig();rig.setItem('bow');step(rig,40);
    expect(rig.diagnostics().weapon).toMatchObject({stringPull:0,arrowVisible:false});
    for(let i=1;i<=60;i++){rig.setHold(i/60);rig.update(1/60,pose);}
    const drawn=rig.diagnostics().weapon as {stringPull:number;arrowVisible:boolean;nock:number[]};
    expect(rig.diagnostics().clip).toBe('hold');
    expect(drawn.arrowVisible).toBe(true);
    // Full draw pulls the nock most of the authored draw length behind the braced string.
    expect(drawn.stringPull).toBeGreaterThan(ASSETS.bow.string.drawLength*.8);
    expect(drawn.stringPull).toBeLessThan(ASSETS.bow.string.drawLength*1.2);
    // The arrow points from the nock at the string to the rest on the riser.
    const arrow=rig.root.getObjectByName('BowArrow')!;
    const direction=new THREE.Vector3(0,1,0).applyQuaternion(arrow.quaternion);
    const expected=new THREE.Vector3(...(ASSETS.bow.arrow.rest as [number,number,number])).sub(new THREE.Vector3(...drawn.nock)).normalize();
    expect(direction.dot(expected)).toBeGreaterThan(.999);
    rig.swing();rig.setHold(0);step(rig,12);
    const released=rig.diagnostics().weapon as {stringPull:number;arrowVisible:boolean};
    expect(released.arrowVisible).toBe(false);expect(released.stringPull).toBeLessThan(.01);
    step(rig,60);expect(rig.diagnostics().clip).toBe('idle');
    rig.dispose();
  });

  it('spear: the thrust drives the point forward along the haft and lands an impact',async()=>{
    const rig=await loadRig();rig.setItem('spear');step(rig,40);
    const tip=()=>{rig.root.updateMatrixWorld(true);return rig.root.getObjectByName('GripR')!.localToWorld(new THREE.Vector3(...(ASSETS.spear.tip as [number,number,number])));};
    const idle=tip();
    rig.swing();step(rig,6);const windup=tip();
    rig.impact();step(rig,7);const contact=tip();
    // Rig space: -Z is forward. The windup draws back, the contact reaches past idle.
    expect(windup.z).toBeGreaterThan(idle.z);expect(contact.z).toBeLessThan(idle.z-.1);
    step(rig,40);
    expect(rig.diagnostics().events).toMatchObject({contact:1,impact:1});
    expect(rig.diagnostics().clip).toBe('idle');
    rig.dispose();
  });

  it('revolver: a shot flashes the muzzle, kicks and advances the cylinder one chamber; reload spins whole turns',async()=>{
    const rig=await loadRig();rig.setItem('salvageRevolver');step(rig,40);
    rig.fire();rig.swing();rig.impact();rig.update(1/60,pose);
    expect(rig.diagnostics().weapon).toMatchObject({fired:1,flashVisible:true});
    step(rig,6);expect(rig.diagnostics().weapon).toMatchObject({flashVisible:false});
    step(rig,30);
    expect((rig.diagnostics().weapon as {cylinderAngle:number}).cylinderAngle).toBeCloseTo(Math.PI/3,2);
    expect(rig.diagnostics().events).toMatchObject({contact:1,impact:1});
    const spins:number[]=[];
    for(let i=1;i<=93;i++){rig.setHold(i/93);rig.update(1/60,pose);spins.push((rig.diagnostics().weapon as {cylinderAngle:number}).cylinderAngle);}
    expect(rig.diagnostics().clip).toBe('hold');
    expect(Math.max(...spins)-Math.PI/3).toBeCloseTo(Math.PI*4,5);
    rig.setHold(0);step(rig,2);
    expect(rig.diagnostics().clip).toBe('idle');
    // Whole turns: the cylinder ends where it started the reload.
    expect((rig.diagnostics().weapon as {cylinderAngle:number}).cylinderAngle).toBeCloseTo(Math.PI/3,2);
    rig.dispose();
  });

  it('fire() is ignored by tools other than the revolver and the flash material is disposed with the rig',async()=>{
    const rig=await loadRig();rig.setItem('spear');rig.fire();rig.setItem('salvageRevolver');step(rig,2);
    expect(rig.diagnostics().weapon).toMatchObject({fired:0,flashVisible:false});
    const flash=rig.root.getObjectByName('CP03 revolver muzzle flash') as THREE.Mesh;
    let disposed=0;(flash.material as THREE.Material).addEventListener('dispose',()=>disposed++);
    rig.dispose();expect(disposed).toBe(1);
  });
});

describe('HeldItem feeds weapon holds and shots to the overlay',()=>{
  beforeEach(stubDocument);
  afterEach(()=>vi.unstubAllGlobals());

  function overlay(items:string[]){
    const calls:string[]=[];
    const value:ViewmodelOverlay={root:new THREE.Group(),supports:item=>!!item&&items.includes(item),setItem:item=>calls.push(`set:${item}`),unequip:()=>calls.push('unequip'),
      swing:()=>calls.push('swing'),impact:()=>calls.push('impact'),setHold:v=>calls.push(`hold:${v.toFixed(2)}`),fire:()=>calls.push('fire'),
      update:()=>calls.push('update'),diagnostics:()=>({}),dispose:()=>{}};
    return {value,calls};
  }

  it('passes the raw bow draw and revolver reload progress and the firearm shot',()=>{
    const held=new HeldItem();const {value,calls}=overlay(['bow','salvageRevolver']);
    held.set('bow',true);held.setOverlay(value);calls.length=0;
    held.update(1/60,0,false,false,.4,0);
    expect(calls).toEqual(['hold:0.40','update']);
    held.set('salvageRevolver',true);calls.length=0;
    held.update(1/60,0,false,false,.9,.25);held.firearmShot();
    expect(calls).toEqual(['hold:0.25','update','fire']);
  });
});
