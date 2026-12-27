import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {PieceBatches} from '../../../src/building/pieceBatches';
import {StructureRenderer} from '../../../src/building/StructureRenderer';
import {largeBase} from '../../fixtures/largeBase';
import type {Structure} from '../../../src/core/types';

afterEach(()=>vi.unstubAllGlobals());
const at=(x:number)=>new THREE.Matrix4().makeTranslation(x,0,0);
describe('building pieces drawn together',()=>{
  it('uses one mesh for a material and grows with the base',()=>{
    const parent=new THREE.Group(),batches=new PieceBatches(parent),wood=new THREE.MeshStandardMaterial(),steel=new THREE.MeshStandardMaterial();
    const shapes=Array.from({length:12},(_,i)=>new THREE.SphereGeometry(1,8+i,8));
    for(let i=0;i<300;i++)batches.put(`p${i}`,`k${i%12}`,[{name:'a',geometry:shapes[i%12]!,material:wood},...i%3?[]:[{name:'b',geometry:shapes[0]!,material:steel}]],at(i));
    expect(parent.children).toHaveLength(2);const mesh=batches.meshes.find(m=>m.material===wood)!,out=new THREE.Matrix4();expect(mesh.instanceCount).toBe(300);
    expect(new THREE.Vector3().setFromMatrixPosition(mesh.getMatrixAt(299,out) as unknown as THREE.Matrix4).x).toBe(299);
  });
  it('forgets removed pieces, reuses their place and hides an empty mesh',()=>{
    const parent=new THREE.Group(),batches=new PieceBatches(parent),wood=new THREE.MeshStandardMaterial(),box=new THREE.BoxGeometry();
    batches.put('a','wall',[{name:'a',geometry:box,material:wood}],at(1));batches.put('b','wall',[{name:'a',geometry:box,material:wood}],at(2));batches.keep(new Set(['b']));
    const mesh=batches.meshes[0]!;expect(mesh.instanceCount).toBe(1);batches.remove('b');expect(mesh.visible).toBe(false);batches.put('c','wall',[{name:'a',geometry:box,material:wood}],at(3));expect(mesh.visible).toBe(true);expect(mesh.instanceCount).toBe(1);
    batches.dispose();expect(parent.children).toHaveLength(0);
  });
});
describe('posts under raised floors',()=>{
  it('stand only where nothing carries the floor, never through a room',()=>{
    vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({}, {get:()=>()=>{}})})});
    const r=new StructureRenderer(new THREE.Scene(),()=>0),base=largeBase({x:0,y:0,z:0});r.sync(base);
    expect(base.filter(p=>p.pieceType==='floor'&&r.posts(p))).toHaveLength(0);
    const out:Structure={id:'out',pieceType:'floor',position:{x:-3,y:3.28,z:0},rotation:0,health:250,createdAt:0};r.sync([...base,out]);expect(r.boxes(out)).toHaveLength(5);
    const under:Structure={id:'under',pieceType:'foundation',position:{x:-3,y:0,z:0},rotation:0,health:250,createdAt:0};r.sync([...base,out,under]);expect(r.boxes(out)).toHaveLength(1);r.dispose();
  });
});
describe('doors, shutters and hatches',()=>{
  it('turn to their new place in time, while the collision changes at once',()=>{
    vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({}, {get:()=>()=>{}})})});
    const source=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(1,2,.1).translate(.5,1,0),new THREE.MeshStandardMaterial());mesh.name='door_wood__lod0__planks';source.add(mesh);
    const r=new StructureRenderer(new THREE.Scene(),()=>0,{wood:source}),door:Structure={id:'d',pieceType:'door',position:{x:0,y:0,z:0},rotation:0,health:250,createdAt:0,open:false};r.sync([door]);expect(r.leafParts.d).toBe(0);
    const closed=r.boxes(door)[0]!.rotation;door.open=true;r.sync([door]);expect(r.boxes(door)[0]!.rotation).not.toBe(closed);expect(r.leafParts.d).toBe(0);
    r.update(.1);const half=r.leafParts.d!;expect(half).toBeGreaterThan(.1);expect(half).toBeLessThan(.5);door.open=false;r.sync([door]);r.update(.05);expect(r.leafParts.d!).toBeLessThan(half);r.update(1);expect(r.leafParts.d).toBe(0);
    const old:Structure={...door,id:'loaded',open:true};r.sync([old]);expect(r.leafParts).toEqual({loaded:1});r.dispose();
  });
});
