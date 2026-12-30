import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {onFoot,planOutposts} from '../../../src/world/outposts';
import {insidePost,inSite,planTradingPost,POST} from '../../../src/world/outpostPlan';
import {TRADING_POST,placeLandmarkSites,siteAnchor,siteCovers} from '../../../src/world/landmarkSites';
import {freshWaterDistance} from '../../../src/world/freshWater';
import {planTransport} from '../../../src/world/transport';

function island(seed:number){
  const t=new IslandTerrain(seed,5,15),layout=generateWorldLayout(t,t.spawn,[],seed,15),fresh=t.fresh!,ground={halfSize:t.halfSize,heightAt:(x:number,z:number)=>t.heightAt(x,z),slopeAt:(x:number,z:number)=>t.slopeAt(x,z),biomeAt:(x:number,z:number)=>t.biomeAt(x,z),revision:15,wet:(x:number,z:number,m:number)=>freshWaterDistance(fresh,x,z)<=m};
  const large=layout.pois.map(p=>p.position),post=planTradingPost(ground,large,t.spawn,seed);if(post)layout.pois.push(post);layout.pois.push(...planOutposts(ground,layout.pois.map(p=>p.position),layout.trails,t.spawn,seed));return{t,layout,fresh,ground,large,post};
}
describe.each([731942,4242,42,1,7,99,2026,31337,555,123456])('trading post of island %i',seed=>{
  const {t,layout,fresh,ground,large,post}=island(seed);
  it('stands on dry, open ground away from the landing and from every other place, with a road to its gate',()=>{
    expect(post).not.toBeNull();const p=post!.position;expect(Math.hypot(p.x-t.spawn.x,p.z-t.spawn.z)).toBeGreaterThan(165);expect(onFoot(ground,t.spawn)(p.x,p.z)).toBe(true);expect(freshWaterDistance(fresh,p.x,p.z)).toBeGreaterThan(49);
    for(const q of large)expect(Math.hypot(q.x-p.x,q.z-p.z)).toBeGreaterThan(120);for(const q of layout.pois)if(q.id!==post!.id)expect(Math.hypot(q.position.x-p.x,q.position.z-p.z),q.id).toBeGreaterThan(115);
    const plan=planTransport({halfSize:t.halfSize,spawn:t.spawn,fresh,heightAt:(x,z)=>t.heightAt(x,z)},layout.pois.map(q=>({id:q.id,kind:q.kind,x:q.position.x,z:q.position.z})));
    layout.trails.splice(0,Infinity,...plan.roads.map(r=>r.points.map(q=>({...q}))));const site=placeLandmarkSites(t,layout).find(s=>s.kind===TRADING_POST)!;
    const road=plan.roads.find(r=>r.ends.includes(site.id));expect(road).toBeDefined();const end=[road!.points[0]!,road!.points.at(-1)!].sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]!,gate=inSite(site,end);
    expect(Math.abs(gate.x)).toBeLessThan(.6);expect(gate.z).toBeGreaterThan(POST.HALF_Z);expect(gate.z).toBeLessThan(POST.HALF_Z+4);expect(Math.abs(end.y-site.y)).toBeLessThan(.3);
    // No other way runs through the walls, neither do the rails above the ground.
    for(const r of plan.roads)for(const q of r.points)expect(insidePost(site,q),r.id).toBe(false);plan.rail?.points.forEach((q,i)=>{if(plan.rail!.bed[i]!=='tunnel')expect(insidePost(site,q,3)).toBe(false);});
    // Level inside the walls.
    for(let x=-26;x<=26;x+=4)for(let z=-21;z<=21;z+=4){const s=Math.sin(site.yaw),c=Math.cos(site.yaw);expect(Math.abs(t.heightAt(site.x+x*c+z*s,site.z-x*s+z*c)-site.y)).toBeLessThan(.06);}
    expect(siteCovers(site,site.x,site.z,0)).toBe(true);for(const name of ['recycler','bench','repair','fire','vend0','vend5','trader2','tower1'] as const){const at=siteAnchor(site,name);expect(at,name).not.toBeNull();expect(insidePost(site,at!),name).toBe(true);}
  },30000);
});
