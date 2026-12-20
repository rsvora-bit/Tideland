import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {ImpactFX} from '../../../src/rendering/ImpactFX';

describe('tree fall dust feedback',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('creates a short, low dust plume in the shared bounded particle pool',()=>{
    vi.stubGlobal('devicePixelRatio',1);
    const scene=new THREE.Scene(),fx=new ImpactFX(scene);
    fx.burst({x:2,y:3,z:4},'dust',1.5);
    const position=fx.points.geometry.getAttribute('position'),size=fx.points.geometry.getAttribute('particleSize');
    const alive:number[]=[];
    for(let i=0;i<size.count;i++)if(size.getX(i)>0)alive.push(i);
    expect(alive).toHaveLength(45);
    for(const i of alive){
      expect(position.getY(i)).toBeGreaterThanOrEqual(3.18);
      expect(position.getY(i)).toBeLessThan(3.47);
      expect(size.getX(i)).toBeGreaterThan(.1);
      expect(size.getX(i)).toBeLessThan(.36);
    }
    fx.update(1.2);
    expect([...Array(size.count).keys()].filter(i=>size.getX(i)>0)).toHaveLength(0);
    fx.dispose();expect(scene.children).toHaveLength(0);
  });
});
