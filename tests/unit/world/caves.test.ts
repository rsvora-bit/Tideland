import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {freshWaterDistance} from '../../../src/world/freshWater';
import {planTransport} from '../../../src/world/transport';
import {CAVE_APART,CAVE_COVER,CAVE_LOW,caveDepth,caveSpace,planCaves,type CaveKeep} from '../../../src/world/caves';
import {Underground} from '../../../src/world/underground';
import {caveSkin} from '../../../src/rendering/caves/caveShape';

describe.each([731942,42])('caves of island %i',seed=>{
  const t=new IslandTerrain(seed,5,11),fresh=t.fresh!,layout=generateWorldLayout(t,t.spawn,[],seed,11),places=layout.pois.map(p=>({id:p.id,kind:p.kind,x:p.position.x,z:p.position.z}));
  const rail=planTransport({halfSize:t.halfSize,spawn:t.spawn,fresh,heightAt:(x,z)=>t.heightAt(x,z)},places).rail!,keep:CaveKeep[]=[...places.map(p=>({x:p.x,z:p.z,r:26})),...rail.points.map(p=>({x:p.x,z:p.z,r:9}))];
  const land={halfSize:t.halfSize,spawn:t.spawn,heightAt:(x:number,z:number)=>t.heightAt(x,z),wet:(x:number,z:number,m:number)=>freshWaterDistance(fresh,x,z)<=m},caves=planCaves(land,keep,seed);
  it('has several, the same every time and far from each other',()=>{expect(caves.length).toBeGreaterThanOrEqual(2);expect(JSON.stringify(planCaves(land,keep,seed))).toBe(JSON.stringify(caves));caves.forEach((c,i)=>caves.slice(i+1).forEach(d=>expect(Math.hypot(c.mouth.x-d.mouth.x,c.mouth.z-d.mouth.z)).toBeGreaterThanOrEqual(CAVE_APART)));});
  it('keeps out of the sea, rivers, tunnels and places, with rock above',()=>{for(const p of caves.flatMap(c=>c.runs.flat())){expect(p.y).toBeGreaterThanOrEqual(CAVE_LOW);expect(freshWaterDistance(fresh,p.x,p.z)).toBeGreaterThan(p.half+6);for(const k of keep)expect(Math.hypot(k.x-p.x,k.z-p.z)).toBeGreaterThanOrEqual(k.r+p.half+2);if(p.reach>=13)expect(t.heightAt(p.x,p.z)-p.y-p.top).toBeGreaterThanOrEqual(CAVE_COVER);}});
  it('stands ore and chests on open floor and knows the inside',()=>{const under=new Underground(null,caves);for(const c of caves){for(const s of [...c.ores,...c.loot])expect(caveSpace(c,s.x,s.y+.6,s.z).gap).toBeLessThan(-.2);const p=c.runs[0]!.at(-2)!;expect(under.depthAt(p)).toBeGreaterThan(20);expect(caveDepth(caves,{x:p.x,y:p.y+p.top+3,z:p.z})).toBe(-1);expect(under.depthAt({...c.mouth,x:c.mouth.x+Math.sin(c.mouth.out)*6,z:c.mouth.z+Math.cos(c.mouth.out)*6})).toBe(-1);}});
  it('draws floors that face up and a closed skin inside the hill',()=>{const c=caves[0]!,skin=caveSkin(c,land.heightAt),p=c.runs[0]!.find(q=>q.reach>=16)!;let best=Infinity,up=0;for(const i of new Set(skin.inside)){const d=Math.hypot(skin.positions[i*3]!-p.x,skin.positions[i*3+1]!-p.y,skin.positions[i*3+2]!-p.z);if(d<best){best=d;up=skin.normals[i*3+1]!;}}expect(best).toBeLessThan(.7);expect(up).toBeGreaterThan(.7);
    const edges=new Map<string,number>();for(let f=0;f<skin.inside.length;f+=3)for(let e=0;e<3;e++){const a=skin.inside[f+e]!,b=skin.inside[f+(e+1)%3]!,k=a<b?`${a},${b}`:`${b},${a}`;edges.set(k,(edges.get(k)??0)+1);}for(const [k,n] of edges)if(n===1)expect(skin.reach[Number(k.split(',')[0])]!).toBeLessThan(c.collar+3);});
});
