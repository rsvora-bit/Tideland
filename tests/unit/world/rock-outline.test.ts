import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {hullOf} from '../../../src/world/solids';

/** The way it was worked out before the corners of a model were kept. */
const N=44,WAYS=Array.from({length:N},(_,i)=>{const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.399963;return[Math.cos(a)*r,y,Math.sin(a)*r];});
function plain(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4):number[]{
  const position=geometry.getAttribute('position'),points=new Float32Array(position.count*3),p=new THREE.Vector3(),best=Array(N).fill(-Infinity),at=Array(N).fill(0);
  for(let i=0;i<position.count;i++)p.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(points,i*3);
  const size=new THREE.Box3().setFromArray(points).getSize(new THREE.Vector3()).clampScalar(.02,1e6);
  for(let i=0;i<position.count;i++)for(let k=0;k<N;k++){const value=WAYS[k]![0]!*(points[i*3]!/size.x)+WAYS[k]![1]!*(points[i*3+1]!/size.y)+WAYS[k]![2]!*(points[i*3+2]!/size.z);if(value>best[k]){best[k]=value;at[k]=i;}}
  return [...new Set(at)].flatMap(i=>[...points.slice(i*3,i*3+3)]);
}
describe('outline of a rock',()=>{
  it('is the same to the last bit as from all corners, wherever the rock lies',()=>{
    for(let k=0;k<6;k++){
      const rock=new THREE.IcosahedronGeometry(1,5),position=rock.getAttribute('position');for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i),s=1+.2*Math.sin(x*5+k)*Math.cos(z*4+y*3);position.setXYZ(i,x*s,y*s*.6,z*s);}
      for(let j=0;j<4;j++){const matrix=new THREE.Matrix4().compose(new THREE.Vector3(j*130-200,j*7,k*90),new THREE.Quaternion().setFromEuler(new THREE.Euler(j*.4,j*1.3,k*.2)),new THREE.Vector3(1+j*.3,.7,1.2));expect([...hullOf(rock,matrix)]).toEqual(plain(rock,matrix));}
    }
  });
  it('follows a model that was changed',()=>{const box=new THREE.BoxGeometry(),before=Math.max(...hullOf(box,new THREE.Matrix4()));box.scale(2,2,2);expect(Math.max(...hullOf(box,new THREE.Matrix4()))).toBe(before*2);});
});
