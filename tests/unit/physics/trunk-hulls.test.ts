// @ts-expect-error node types are not part of the test project
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {beforeAll,describe,expect,it} from 'vitest';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {WATER} from '../../../src/player/swimming';
import {initPhysics,PhysicsWorld,type CollisionBox} from '../../../src/physics/PhysicsWorld';
import {v4TreeCollision} from '../../../src/physics/collisionBounds';
import {trunkHulls,trunkSolid} from '../../../src/physics/trunkHulls';

// Every kind of tree the island grows, in the order of `TREE` in src/world/woods.ts.
const KINDS=['spruce/spruce_a','oak/oak_a','fir/fir_a','pine/pine_a','birch/birch_a','palm/palm_a','spruce/spruce_alpine','birch/birch_b','pine/pine_b','beech/beech_a','woods/alder_a','woods/alder_b','woods/willow_a','woods/willow_b','woods/pine_dune','woods/pine_wind','woods/aspen_a','woods/rowan_a','oak/oak_b','spruce/spruce_b'];
function trunkOf(kind:string):THREE.BufferGeometry{
  const [file,variant]=kind.split('/') as [string,string],bytes=readFileSync(`public/assets/world-art/${file==='woods'?'models-v5':'models-v4'}/${file}.glb`),length=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+length).toString()),bin=bytes.subarray(28+length);
  const node=json.nodes.find((n:any)=>n.name?.startsWith(`${variant}__lod0__`)&&!/foliage|frond|leaf/.test(n.name)),primitive=json.meshes[node.mesh].primitives[0];
  const read=(id:number,size:number)=>{const a=json.accessors[id],v=json.bufferViews[a.bufferView],pack=v.extensions?.EXT_meshopt_compression;let data=bin,start=(v.byteOffset??0)+(a.byteOffset??0);if(pack){const out=new Uint8Array(pack.count*pack.byteStride);MeshoptDecoder.decodeGltfBuffer(out,pack.count,pack.byteStride,bin.subarray(pack.byteOffset??0,(pack.byteOffset??0)+pack.byteLength),pack.mode,pack.filter);data=bytes.constructor.from(out.buffer);start=a.byteOffset??0;}const width=a.componentType===5126||a.componentType===5125?4:2,stride=v.byteStride??size*width,out:number[]=[];
    for(let i=0;i<a.count;i++)for(let k=0;k<size;k++){const at=start+i*stride+k*width;out.push(a.componentType===5126?data.readFloatLE(at):a.componentType===5125?data.readUInt32LE(at):data.readUInt16LE(at));}return out;};
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(read(primitive.attributes.POSITION,3),3));if(primitive.indices!==undefined)g.setIndex(read(primitive.indices,1));return g;
}
/** Whether a point lies in the wood: a ray from it leaves through the back of the bark. */
function inWood(bark:THREE.Mesh,eye:THREE.Vector3):boolean{let inside=0;for(const d of [[1,.13,.21],[-.3,.11,1],[-.6,.2,-.9]] as const){const hit=new THREE.Raycaster(eye,new THREE.Vector3(...d).normalize()).intersectObject(bark)[0];if(hit&&hit.face!.normal.dot(new THREE.Vector3(...d))>0&&hit.distance<.9)inside++;}if(inside<3)return false;
  // A branch thinner than an arm does not stop anybody; the shader thins it out in front of the eye.
  let wide=Infinity;for(let i=0;i<8;i++){const a=i/8*Math.PI,ways=[new THREE.Vector3(Math.cos(a),Math.sin(a),0),new THREE.Vector3(0,Math.sin(a),Math.cos(a)),new THREE.Vector3(Math.cos(a),0,Math.sin(a))];for(const w of ways)wide=Math.min(wide,[1,-1].reduce((n,s)=>n+(new THREE.Raycaster(eye,w.clone().multiplyScalar(s)).intersectObject(bark)[0]?.distance??9),0));}return wide>.14;}

describe('solid trunks of leaning and forked trees',()=>{
  beforeAll(async()=>{await Promise.all([initPhysics(),MeshoptDecoder.ready]);});
  it.each(KINDS.map((kind,species)=>[kind,species] as const))('%s: nobody gets his eyes into the wood',(kind,species)=>{
    const trunk=trunkOf(kind),solid=trunkSolid(trunk,species),hulls=trunkHulls(trunk),bark=new THREE.Mesh(trunk,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    if(/willow|dune/.test(kind))expect(solid,'a leaning tree has a solid of its own').not.toBeNull();expect(hulls.length).toBeLessThan(60);
    const box:CollisionBox={...v4TreeCollision({x:0,y:0,z:0},1,species),...(solid?{hulls:solid}:{})};let stuck=0;const eye=new THREE.Vector3();
    for(let side=0;side<12;side++)for(const aside of [-.5,0,.5]){
      const a=side/12*Math.PI*2,floor=new THREE.PlaneGeometry(30,30);floor.rotateX(-Math.PI/2);const physics=new PhysicsWorld(floor,[box],{x:Math.cos(a)*3-Math.sin(a)*aside,y:0,z:Math.sin(a)*3+Math.cos(a)*aside});
      try{for(let i=0;i<90;i++){physics.move({x:-Math.cos(a)*.0733,y:-.02,z:-Math.sin(a)*.0733});const p=physics.position();eye.set(p.x,p.y+WATER.EYE,p.z);if(Math.hypot(p.x,p.z)<2.4&&i%3===0&&inWood(bark,eye)){stuck++;break;}}}
      finally{physics.dispose();floor.dispose();}
    }
    expect(stuck).toBe(0);
  });
});
