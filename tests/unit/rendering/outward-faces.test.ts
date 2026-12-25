import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {faceOutwards,signedVolume} from '../../../src/rendering/viewmodel/outwardFaces';
describe('outward faces',()=>{
  it('turns an inside-out mesh round, normals included, and leaves a correct one alone',()=>{
    const box=new THREE.BoxGeometry(1,2,3);expect(signedVolume(box)).toBeCloseTo(6);expect(faceOutwards(box)).toBe(false);
    const index=box.index!,normal=box.getAttribute('normal');for(let i=0;i<index.count;i+=3){const b=index.getX(i+1);index.setX(i+1,index.getX(i+2));index.setX(i+2,b);}for(let i=0;i<normal.count;i++)normal.setXYZ(i,-normal.getX(i),-normal.getY(i),-normal.getZ(i));
    expect(signedVolume(box)).toBeCloseTo(-6);expect(faceOutwards(box)).toBe(true);expect(signedVolume(box)).toBeCloseTo(6);const fresh=new THREE.BoxGeometry(1,2,3).getAttribute('normal');expect(Array.from(normal.array,v=>v+0)).toEqual(Array.from(fresh.array,v=>v+0));
  });
});
