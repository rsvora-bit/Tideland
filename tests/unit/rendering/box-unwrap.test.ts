import {expect,it} from 'vitest';
import * as THREE from 'three';
import {boxUnwrapped} from '../../../src/rendering/environment';

it('gives a rock without texture coordinates one tile per two metres on every side and leaves the original alone',()=>{
  const box=new THREE.BoxGeometry(4,4,4);box.deleteAttribute('uv');const out=boxUnwrapped(box),p=out.getAttribute('position'),uv=out.getAttribute('uv');expect(box.getAttribute('uv')).toBeUndefined();expect(p.count).toBe(36);
  for(let i=0;i<p.count;i+=3){const span=(k:number)=>{const v=[0,1,2].map(n=>uv.array[(i+n)*2+k]!);return Math.max(...v)-Math.min(...v);};expect(span(0)).toBeCloseTo(2);expect(span(1)).toBeCloseTo(2);}
  expect([...out.getAttribute('color').array].every(value=>value===1)).toBe(true);
});
