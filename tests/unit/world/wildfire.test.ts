import {describe,expect,it} from 'vitest';
import {dryness,freshWildfire,scarLeft,stepFor,stepWildfire,strikeTree,struckTree,validWildfire,WILDFIRE,type Air,type Tree,type WildfireMemory,type Woods} from '../../../src/survival/wildfire';

const air=(o:Partial<Air>={}):Air=>({rain:0,soak:0,wind:.3,snow:()=>0,...o}),forest=(n=20,gap=5):Tree[]=>Array.from({length:n*n},(_,i)=>({id:`tree-${i}`,x:(i%n)*gap,y:4,z:Math.floor(i/n)*gap,top:11}));
const woods=(trees:Tree[],building=(_x:number,_z:number)=>999):Woods=>({near:(x,z,r)=>trees.filter(t=>Math.hypot(t.x-x,t.z-z)<=r),stands:id=>trees.some(t=>t.id===id),building});
const lit=(trees:Tree[],w:Woods,a=air(),seed=1):WildfireMemory=>{for(let s=seed;s<seed+60;s++){const m=freshWildfire();if(strikeTree(m,trees[Math.floor(trees.length/2)]!,a,w,s))return m;}throw new Error('nothing caught fire');};
const run=(m:WildfireMemory,w:Woods,a:Air,seconds:number,from=0,seed=7,each?:()=>void)=>{for(let t=0;t<seconds;t+=.25){stepWildfire(m,.25,from+t,a,w,seed);each?.();}return from+seconds;};
const share=(a:Air)=>{const trees=forest(20),w=woods(trees);return trees.filter((t,i)=>strikeTree(freshWildfire(),t,a,w,i)).length/trees.length;};

describe('lightning and burning trees',()=>{
  it('a bolt takes the nearest tree, and none in the open',()=>{const trees=forest(4),w=woods(trees);expect(struckTree({x:5.4,z:4.8},w)!.id).toBe('tree-5');expect(struckTree({x:900,z:0},w)).toBeNull();});
  it('a wet tree catches fire much less often, one under snow never',()=>{const dry=share(air()),wet=share(air({rain:1,soak:1}));expect(dry).toBeGreaterThan(.75);expect(wet).toBeLessThan(dry*.3);expect(wet).toBeGreaterThan(0);expect(share(air({snow:()=>1}))).toBe(0);expect(dryness(air({soak:.5}),{x:0,y:0,z:0})).toBeLessThan(1);});
  it('in a drought it jumps to a few neighbours, and every limit holds',()=>{
    let jumped=0;for(let seed=1;seed<=12;seed++){const trees=forest(),w=woods(trees),m=lit(trees,w,air(),seed*100);let most=0;const burnt=new Set<string>();run(m,w,air(),900,0,seed,()=>{most=Math.max(most,m.fires.length);m.fires.forEach(f=>{burnt.add(f.id);expect(f.jump).toBeLessThanOrEqual(WILDFIRE.JUMPS);});});expect(m.fires).toHaveLength(0);expect(most).toBeLessThanOrEqual(WILDFIRE.FIRES);expect(burnt.size).toBeLessThanOrEqual(WILDFIRE.FAMILY);if(burnt.size>1)jumped++;}
    expect(jumped).toBeGreaterThan(5);
  });
  it('on wet ground or in rain it stays on one tree',()=>{for(const a of [air({soak:.6}),air({rain:.3})]){const trees=forest(),w=woods(trees),m=lit(trees,w);run(m,w,a,400);expect(new Set(m.scars.map(s=>s.id)).size).toBe(1);}});
  it('the wind carries it down wind',()=>{let down=0,up=0;for(let seed=1;seed<=40;seed++){const trees=forest(),w=woods(trees),m=lit(trees,w,air(),seed*50),o={...m.fires[0]!};run(m,w,air({wind:1}),300,0,seed);for(const s of m.scars)if(s.id!==o.id)((s.x-o.x)*.85+(s.z-o.z)*.527>0)?down++:up++;}expect(down).toBeGreaterThan(up*2);});
  it('heavy rain lowers the flames step by step and puts them out',()=>{
    const trees=forest(),w=woods(trees),m=lit(trees,w);let now=run(m,w,air({soak:.5}),25);const before=m.fires[0]!.heat;now=run(m,w,air({rain:1,soak:.8}),4,now);const after=m.fires[0]!.heat;expect(before).toBeGreaterThan(.8);expect(after).toBeLessThan(before);expect(after).toBeGreaterThan(.2);
    run(m,w,air({rain:1,soak:.9}),20,now);expect(m.fires).toHaveLength(0);expect(m.scars).toHaveLength(1);
  });
  it('nothing burns beside a building',()=>{const trees=forest(),near=woods(trees,()=>WILDFIRE.CLEAR-1);expect(trees.every((t,i)=>!strikeTree(freshWildfire(),t,air(),near,i))).toBe(true);const half=woods(trees,(x,_z)=>x>52?5:40),m=lit(trees,half);run(m,half,air({wind:1}),600);expect(m.scars.every(s=>s.x<=52)).toBe(true);});
  it('ash fades and is forgotten, and a felled tree goes out',()=>{const trees=forest(),w=woods(trees),m=lit(trees,w);let now=run(m,w,air({soak:.5}),200);const s=m.scars[0]!;expect(scarLeft(s,now)).toBeGreaterThan(.5);expect(scarLeft(s,s.out+WILDFIRE.SCAR*.9)).toBeLessThan(.3);now+=WILDFIRE.SCAR;stepWildfire(m,2,now,air(),w,1);expect(m.scars).toHaveLength(0);const n=lit(trees,w);stepWildfire(n,.25,5,air(),{...w,stands:()=>false},1);expect(n.fires).toHaveLength(0);});
  it('far from the player it takes bigger steps and ends much the same',()=>{const trees=forest(),w=woods(trees),m=lit(trees,w);expect(stepFor(m,m.fires[0]!)).toBe(WILDFIRE.STEP);expect(stepFor(m,{x:2000,z:0})).toBe(WILDFIRE.SLOW);const a=structuredClone(m),b=structuredClone(m),end=(x:WildfireMemory,dt:number)=>{let t=0;while(x.fires.length&&t<1e3){t+=dt;stepWildfire(x,dt,t,air({soak:.5}),w,3);}return t;};expect(Math.abs(end(a,.25)-end(b,2))).toBeLessThan(12);});
  it('goes through a save in the middle of a fire; a broken one is refused',()=>{const trees=forest(),w=woods(trees),m=lit(trees,w);run(m,w,air(),40);const back=JSON.parse(JSON.stringify(m));expect(back).toEqual(m);expect(validWildfire(back,900,1000)).toBe(true);expect(validWildfire(undefined,900,0)).toBe(true);for(const bad of [null,{},{...m,fires:[{...m.fires[0],heat:3}]},{...m,scars:[{id:'a',x:0,y:0,z:0,top:9,burnt:.5,out:1e9}]},{...m,fires:Array.from({length:20},()=>m.fires[0])}])expect(validWildfire(bad,900,1000)).toBe(false);});
});
