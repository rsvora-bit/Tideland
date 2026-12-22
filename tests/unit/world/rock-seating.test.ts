import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {Environment} from '../../../src/rendering/environment';
import {rockSeatDrop} from '../../../src/world/models';

const slope=(x:number,z:number)=>x*.4+Math.sin(z)*.2;
const rock=()=>new THREE.IcosahedronGeometry(1,2);
/** Largest gap under the rim, measured independently of the implementation's sectors. */
function rimGap(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4){let worst=-Infinity;const p=geometry.getAttribute('position'),v=new THREE.Vector3();for(let a=0;a<360;a+=30){let low=Infinity;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);const dx=v.x-matrix.elements[12]!,dz=v.z-matrix.elements[14]!;if(Math.hypot(dx,dz)<.8)continue;const angle=(Math.atan2(dz,dx)*180/Math.PI+360)%360;if(Math.abs(((angle-a+540)%360)-180)<=30)low=Math.min(low,v.y-slope(v.x,v.z));}if(Number.isFinite(low))worst=Math.max(worst,low);}return worst;}

describe('rock seating',()=>{
  it('closes the gap under a rock on uneven ground without burying more than half of it',()=>{
    const geometry=rock(),matrix=new THREE.Matrix4().compose(new THREE.Vector3(3,slope(3,2)+1.1,2),new THREE.Quaternion(),new THREE.Vector3(2,1,2));
    expect(rimGap(geometry,matrix)).toBeGreaterThan(.2);const drop=rockSeatDrop(geometry,matrix,slope);matrix.elements[13]!-=drop;expect(rimGap(geometry,matrix)).toBeLessThanOrEqual(0);
    matrix.elements[13]!+=drop+40;expect(rockSeatDrop(geometry,matrix,slope)).toBeCloseTo(1,1);
  });
  it('never lifts a rock that is already seated',()=>{expect(rockSeatDrop(rock(),new THREE.Matrix4().makeTranslation(0,-5,0),slope)).toBe(0);});
  it('moves mesh and collider together and changes height only',()=>{
    const mesh=new THREE.InstancedMesh(rock(),new THREE.MeshBasicMaterial(),1),before=new THREE.Matrix4().compose(new THREE.Vector3(3,slope(3,2)+2,2),new THREE.Quaternion().setFromEuler(new THREE.Euler(.1,.8,0)),new THREE.Vector3(2,2,2));mesh.setMatrixAt(0,before);
    const collider={position:{x:3,y:slope(3,2)+2,z:2},halfExtents:{x:2,y:2,z:2},rotation:.8},environment=Object.create(Environment.prototype) as Environment;
    Object.assign(environment,{developmentIsland:false,worldRevision:6,terrain:{generation:5,heightAt:slope},heightAt:slope,outcropBatches:[{mesh,variant:0,collisionRefs:[collider]}],cliffBatches:[],resourceRockMeshes:[],colliders:[]});
    const result=environment.seatRocks(),after=new THREE.Matrix4();mesh.getMatrixAt(0,after);const drop=before.elements[13]!-after.elements[13]!;
    expect(result.instances).toBe(1);expect(drop).toBeGreaterThan(0);expect(collider.position.y).toBeCloseTo(slope(3,2)+2-drop,4);expect(collider).toMatchObject({position:{x:3,z:2},halfExtents:{x:2,y:2,z:2},rotation:.8});
    for(let i=0;i<16;i++)if(i!==13)expect(after.elements[i]).toBeCloseTo(before.elements[i]!,5);
    expect(environment.seatRocks().maximumDrop).toBeLessThan(1e-3);
  });
  it('keeps a small solid rock too tall to step over, yet touching the ground',()=>{
    const flat=(x:number)=>x*.35,mesh=new THREE.InstancedMesh(rock(),new THREE.MeshBasicMaterial(),1);mesh.setMatrixAt(0,new THREE.Matrix4().compose(new THREE.Vector3(0,.95,0),new THREE.Quaternion(),new THREE.Vector3(1.6,.7,1.6)));
    const collider={position:{x:0,y:.95,z:0},halfExtents:{x:1.6,y:.7,z:1.6},rotation:0},environment=Object.create(Environment.prototype) as Environment;
    Object.assign(environment,{developmentIsland:false,worldRevision:6,terrain:{generation:5,heightAt:flat},heightAt:flat,outcropBatches:[{mesh,variant:0,collisionRefs:[collider]}],cliffBatches:[],resourceRockMeshes:[],colliders:[]});
    environment.seatRocks();expect(collider.position.y+.7).toBeGreaterThan(1.1);
    const matrix=new THREE.Matrix4();mesh.getMatrixAt(0,matrix);const p=mesh.geometry.getAttribute('position'),v=new THREE.Vector3();let low=Infinity;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);low=Math.min(low,v.y-flat(v.x));}expect(low).toBeLessThan(0);
  });
  it('settles an ore node with its collider by at most a quarter of its height',()=>{
    const group=new THREE.Group(),mesh=new THREE.Mesh(rock());group.position.set(3,slope(3,2)+1.6,2);group.add(mesh);const collider={nodeId:'ore-1',position:{x:3,y:4,z:2},halfExtents:{x:1,y:1,z:1},rotation:0},other={position:{x:3,y:4,z:2},halfExtents:{x:1,y:1,z:1},rotation:0},start=group.position.y,environment=Object.create(Environment.prototype) as Environment;
    Object.assign(environment,{developmentIsland:false,worldRevision:6,terrain:{generation:5,heightAt:slope},heightAt:slope,outcropBatches:[],cliffBatches:[],resourceRockMeshes:[{mesh,nodeId:'ore-1',generatedLods:[mesh.geometry]}],colliders:[other,collider]});
    environment.seatRocks();const drop=start-group.position.y;expect(drop).toBeCloseTo(.5,1);expect(collider.position.y).toBeCloseTo(4-drop,6);expect(other.position.y).toBe(4);
  });
  it('leaves the comparison island and older worlds alone',()=>{const environment=Object.create(Environment.prototype) as Environment;for(const patch of [{developmentIsland:true,worldRevision:6,terrain:{generation:5}},{developmentIsland:false,worldRevision:5,terrain:{generation:5}},{developmentIsland:false,worldRevision:1,terrain:{generation:1}}]){Object.assign(environment,patch,{outcropBatches:null});expect(environment.seatRocks().instances).toBe(0);}});
});
