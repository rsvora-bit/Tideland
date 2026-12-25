import * as THREE from 'three';
import {expect,it} from 'vitest';
import {thickenLeader} from '../../../src/rendering/envArt/v4TreeAdapters';

it('widens a leaning conifer leader around its own centre and leaves the lower trunk and the source alone',()=>{
  const trunk=new THREE.CylinderGeometry(.015,.015,10,8,10,true);trunk.translate(.055,5,-.035);const before=[...trunk.getAttribute('position').array],p=thickenLeader(trunk,.06).getAttribute('position');
  for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i)-.055,p.getZ(i)+.035);const end=before[i*3+1]!>9.99;expect(p.getY(i)).toBeCloseTo(before[i*3+1]!+(end?.3:0));if(end)expect(r).toBeCloseTo(.06);else if(p.getY(i)>8.9)expect(r).toBeGreaterThan(.06);if(p.getY(i)<6)expect(r).toBeCloseTo(.015);}
  expect([...trunk.getAttribute('position').array]).toEqual(before);
});
