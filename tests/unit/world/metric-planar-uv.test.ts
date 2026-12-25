import * as THREE from 'three';
import {expect,it} from 'vitest';
import {metricPlanarUv} from '../../../src/survival/WorldSurvival';

it('maps landmark faces in metres without moving a vertex',()=>{
  const source=new THREE.BoxGeometry(4,2,.2),expected=source.toNonIndexed().getAttribute('position').array.slice(),geometry=metricPlanarUv(source),uv=geometry.getAttribute('uv'),p=geometry.getAttribute('position');
  expect([...p.array]).toEqual([...expected]);let min=Infinity,max=-Infinity;for(let i=0;i<uv.count;i++)if(Math.abs(geometry.getAttribute('normal').getZ(i))>.9){min=Math.min(min,uv.getX(i));max=Math.max(max,uv.getX(i));expect(uv.getY(i)).toBeCloseTo(p.getY(i));}
  expect(max-min).toBeCloseTo(4);
});
