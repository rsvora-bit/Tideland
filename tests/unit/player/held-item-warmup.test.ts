// @vitest-environment node
import {beforeAll,afterAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {HeldItem} from '../../../src/rendering/HeldItem';

beforeAll(()=>{
  const context=new Proxy({},{get:(_t,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop:()=>{}}):key==='createImageData'||key==='getImageData'?(...args:number[])=>{const w=args.at(-2)!,h=args.at(-1)!;return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};}:()=>{},set:()=>true});
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,style:{},getContext:()=>context})});
});
afterAll(()=>vi.unstubAllGlobals());

describe('held item warm-up',()=>{
  it('links every tool once, restores the held item and keeps effect materials alive',()=>{
    const held=new HeldItem(),compiled:THREE.Material[]=[],disposed=new Set<THREE.Material>();
    held.set('hatchet',true);const before=held.diagnostics().active;
    const renderer={compile:(scene:THREE.Scene)=>{scene.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){compiled.push(m);m.addEventListener('dispose',()=>disposed.add(m));}});}} as unknown as THREE.WebGLRenderer;
    held.warmupTools(renderer);
    expect(held.diagnostics().active).toBe(before);
    const effects=compiled.filter(m=>m instanceof THREE.ShaderMaterial||m instanceof THREE.MeshBasicMaterial||m.side===THREE.DoubleSide);
    expect(effects.length).toBeGreaterThan(3);
    expect(effects.filter(m=>disposed.has(m))).toEqual([]);
  });
});
