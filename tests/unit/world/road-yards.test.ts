// @ts-nocheck — Node built-in typings are not part of this browser-only project.
import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {freshWaterDistance} from '../../../src/world/freshWater';
import {planOutposts} from '../../../src/world/outposts';
import {planTransport,shapeGround} from '../../../src/world/transport';

/** Metres by which the ground under the middle of a paved road misses its planned height, bridges left out. */
function misses(seed:number){
  const t=new IslandTerrain(seed,5,13),fresh=t.fresh!,layout=generateWorldLayout(t,t.spawn,[],seed,13),wet=(x:number,z:number,m:number)=>freshWaterDistance(fresh,x,z)<=m;
  layout.pois.push(...planOutposts({halfSize:t.halfSize,heightAt:(x,z)=>t.heightAt(x,z),slopeAt:(x,z)=>t.slopeAt(x,z),biomeAt:(x,z)=>t.biomeAt(x,z),revision:13,wet},layout.pois.map(p=>p.position),layout.trails,t.spawn,seed));
  const places=layout.pois.map(p=>({id:p.id,kind:p.kind,x:p.position.x,z:p.position.z}));
  const plan=planTransport({halfSize:t.halfSize,spawn:t.spawn,fresh,heightAt:(x,z)=>t.heightAt(x,z)},places);
  t.shape(shapeGround(plan,{halfSize:t.halfSize,step:t.step,resolution:t.resolution,heights:t.heights,wet:(x,z)=>wet(x,z,.6)}).heights);
  const out:{road:string;x:number;z:number;off:number}[]=[];
  for(const road of plan.roads){if(road.kind==='track')continue;road.points.forEach((p,i)=>{if(road.bridges.some(b=>i>=b.from-1&&i<=b.to+1))return;const off=t.heightAt(p.x,p.z)-p.y;if(Math.abs(off)>1)out.push({road:road.id,x:Math.round(p.x),z:Math.round(p.z),off:+off.toFixed(2)});});}
  return out;
}
describe('roads beside levelled yards',()=>{
  it.each([2026,424242,731942,1234567,42,99,4242,7])('the ground of island %i follows its roads past the car parks',seed=>{const bad=misses(seed);if(process.env.SHOW)console.log(seed,bad.length,JSON.stringify(bad.slice(0,6)));expect(bad).toEqual([]);});
});
