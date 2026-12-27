import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {Kit} from '../../../src/rendering/transport/kit';
import {MOTIFS,motifOf} from '../../../src/rendering/transport/railWorks';
import {asphaltPatchGLSL} from '../../../src/rendering/asphalt';
import type {RailLine} from '../../../src/world/transport';

describe('looks of the stations',()=>{
  it('four motifs, the same for the same island, never twice in a row',()=>{
    expect(new Set(MOTIFS.map(m=>m.pattern)).size).toBe(4);const seen=new Set<number>();
    for(let n=500;n<540;n++){const line={length:n*4} as RailLine;for(let k=0;k<4;k++){const m=motifOf(line,k);expect(motifOf(line,k)).toBe(m);expect(motifOf(line,k+1)).not.toBe(m);seen.add(m.pattern);}}expect(seen.size).toBe(4);
  });
  it('the pattern travels in the light of the shape and leaves its phase readable',()=>{
    const kit=new Kit(),wall=[1,1,1] as const,plain=[.5,.5,.5] as const;kit.marks=true;kit.light=()=>[0,0,0,1,.4,0];kit.looks.set(wall,3);
    kit.box('enamel',new THREE.Matrix4(),[2,3,2],wall);kit.box('steel',new THREE.Matrix4(),[2,3,2],plain);const root=kit.build('t');
    const values=(slot:string)=>[...new Set(Array.from((root.children.find(c=>c.name.endsWith(slot)) as THREE.Mesh).geometry.getAttribute('live').array).filter((_,i)=>i%3===1).map(v=>+v.toFixed(3)))];
    for(const v of values('enamel')){expect(Math.floor(v/4)).toBe(3);expect((v-12)%2).toBeCloseTo(.4,3);}for(const v of values('steel'))expect(v).toBeLessThan(4);
  });
  it('pieces of a wall made one after another share one picture',()=>{
    const kit=new Kit(),ring=(z:number)=>[new THREE.Vector3(0,0,z),new THREE.Vector3(0,3,z)];kit.loft('concrete',[ring(0),ring(4)],false,[1,1,1],1,true,[0,4]);kit.loft('concrete',[ring(4),ring(8)],false,[1,1,1],1,true,[4,8]);
    const g=(kit.build('t').children[0] as THREE.Mesh).geometry,p=g.getAttribute('position'),uv=g.getAttribute('uv');for(let i=0;i<p.count;i++)expect(uv.getX(i)).toBeCloseTo(p.getZ(i),4);
  });
  it('roads and bridges share one rule for repairs',()=>{const body=(n:string,h:string)=>asphaltPatchGLSL(n,h).replaceAll(n,'F').replaceAll(h,'H');expect(body('lsMend','lsH')).toBe(body('dkMend','dkH'));});
});
