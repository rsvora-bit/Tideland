// @ts-expect-error node types are not part of the test project
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {beforeAll,describe,expect,it} from 'vitest';
import {initPhysics,PhysicsWorld} from '../../../src/physics/PhysicsWorld';
import {v4TreeCollision} from '../../../src/physics/collisionBounds';
import {trunkHitGeometry} from '../../../src/rendering/trunkHitGeometry';

// species -> file and variant drawn in production (src/rendering/envArt/v4TreeAdapters.ts)
const DRAWN=[['spruce','spruce_a'],['oak','oak_a'],['fir','fir_a'],['pine','pine_a'],['birch','birch_a'],['palm','palm_a'],['spruce','spruce_alpine'],['birch','birch_b'],['pine','pine_b'],['beech','beech_a']] as const;
const PLAYER_RADIUS=.3;
function trunkOf(file:string,variant:string,lod:number):THREE.BufferGeometry{
  const bytes=readFileSync(`public/assets/world-art/models-v4/${file}.glb`),length=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+length).toString()),bin=bytes.subarray(28+length);
  const node=json.nodes.find((n:any)=>n.name?.startsWith(`${variant}__lod${lod}__`)&&!/foliage|frond|leaf/.test(n.name)),primitive=json.meshes[node.mesh].primitives[0];
  const read=(id:number,size:number)=>{const a=json.accessors[id],v=json.bufferViews[a.bufferView],start=(v.byteOffset??0)+(a.byteOffset??0),out:number[]=[];
    const width=a.componentType===5126||a.componentType===5125?4:2,stride=v.byteStride??size*width;for(let i=0;i<a.count;i++)for(let k=0;k<size;k++){const at=start+i*stride+k*width;out.push(a.componentType===5126?bin.readFloatLE(at):a.componentType===5125?bin.readUInt32LE(at):bin.readUInt16LE(at));}return out;};
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(read(primitive.attributes.POSITION,3),3));if(primitive.indices!==undefined)g.setIndex(read(primitive.indices,1));return g;
}
/** Median bark distance from the axis at chest height: branches and flared roots do not count. */
function barkRadius(trunk:THREE.BufferGeometry):number{
  const mesh=new THREE.Mesh(trunk,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})),ray=new THREE.Raycaster(),found:number[]=[];
  for(const y of [.6,1,1.4])for(let i=0;i<12;i++){const a=i/12*Math.PI*2;ray.set(new THREE.Vector3(Math.cos(a)*.9,y,Math.sin(a)*.9),new THREE.Vector3(-Math.cos(a),0,-Math.sin(a)));const hit=ray.intersectObject(mesh)[0];if(hit)found.push(Math.hypot(hit.point.x,hit.point.z));}
  return found.sort((a,b)=>a-b)[Math.floor(found.length/2)]!;
}

describe('V4 tree trunks',()=>{
  beforeAll(async()=>{await initPhysics();});
  for(const [species,[file,variant]] of DRAWN.entries()){
    it(`${variant}: collision follows the drawn bark in every LOD`,()=>{
      for(const lod of [0,1,2]){const bark=barkRadius(trunkOf(file,variant,lod)),radius=v4TreeCollision({x:0,y:0,z:0},1,species).halfExtents.x;expect(Math.abs(radius-bark),`lod${lod} bark ${bark.toFixed(3)} collider ${radius}`).toBeLessThan(.08);}
    });
    it(`${variant}: the player walks up to the bark from every side at both ends of the size range`,()=>{
      for(const scale of [.75,1.35])for(let side=0;side<8;side++){
        const floor=new THREE.PlaneGeometry(30,30,1,1);floor.rotateX(-Math.PI/2);const a=side/8*Math.PI*2,box=v4TreeCollision({x:0,y:0,z:0},scale,species),physics=new PhysicsWorld(floor,[box],{x:Math.cos(a)*3,y:0,z:Math.sin(a)*3});
        // Real walking steps: 4.4 m/s at 60 Hz. The player may slide around a round trunk but never sinks into it.
        try{let near=Infinity;for(let i=0;i<120;i++){physics.move({x:-Math.cos(a)*.0733,y:-.02,z:-Math.sin(a)*.0733});const p=physics.position();near=Math.min(near,Math.hypot(p.x,p.z)-box.halfExtents.x-PLAYER_RADIUS);}expect(near,`scale ${scale} side ${side}`).toBeGreaterThan(-.05);expect(near).toBeLessThan(.1);}
        finally{physics.dispose();floor.dispose();}
      }
    });
  }
  it('aims at the bark, not at an invisible cylinder around it',()=>{
    for(const [file,variant] of DRAWN){const trunk=trunkOf(file,variant,0),aim=trunkHitGeometry(trunk),material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),ray=new THREE.Raycaster(new THREE.Vector3(2,1.4,0),new THREE.Vector3(-1,0,0));
      const bark=ray.intersectObject(new THREE.Mesh(trunk,material))[0]!,hit=ray.intersectObject(new THREE.Mesh(aim,material))[0]!;expect(hit.point.distanceTo(bark.point),variant).toBeLessThan(.05);expect(aim.getAttribute('position').count/3).toBeLessThan(1500);}
  });
});
