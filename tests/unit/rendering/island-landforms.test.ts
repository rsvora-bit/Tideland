import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {IslandLandforms} from '../../../src/rendering/nature/islandLandforms';

const forms=Array.from({length:240},(_,i)=>{const a=i/240*Math.PI*2,d=110+i%7*18;return{asset:'rock',x:Math.cos(a)*d,y:0,z:Math.sin(a)*d,scale:1,radius:3,yaw:0,big:false};});
const make=()=>new IslandLandforms(forms as never,{get:()=>[0,1,2].map(()=>[{slot:'rock',geometry:new THREE.BoxGeometry()}])} as never,{rock:new THREE.MeshBasicMaterial()} as never,()=>0);
const look=(land:IslandLandforms,degrees:number,frames=1)=>{const camera=new THREE.PerspectiveCamera(60,16/9,.1,2000);camera.rotation.y=THREE.MathUtils.degToRad(degrees);camera.updateMatrixWorld(true);const seen=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),to=camera.getWorldDirection(new THREE.Vector3());for(let i=0;i<frames;i++)land.update(camera.position,to,seen);return seen;};
const drawn=(land:IslandLandforms)=>{const at=new THREE.Matrix4(),list:string[]=[];land.root.traverse(o=>{if(o instanceof THREE.InstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,at);list.push([at.elements[12],at.elements[14]].map(v=>v!.toFixed(2)).join());}});return list.sort();};

describe('IslandLandforms culling',()=>{
  it('draws the same rocks for the same view, however the view was reached',()=>{const direct=make(),turned=make();look(direct,20,3);look(turned,17,3);look(turned,20,3);expect(drawn(turned)).toEqual(drawn(direct));});
  it('keeps every rock in view during the small turns that reuse a selection',()=>{const land=make();look(land,0,3);for(const turn of [1,2,3,4,5]){const seen=look(land,turn),have=new Set(drawn(land));for(const f of forms)if(seen.intersectsSphere(new THREE.Sphere(new THREE.Vector3(f.x,0,f.z),5)))expect(have.has(`${f.x.toFixed(2)},${f.z.toFixed(2)}`)).toBe(true);}});
  it('leaves rocks behind the camera out',()=>{const land=make();look(land,0,3);expect(drawn(land).length).toBeLessThan(forms.length*.75);});
});
