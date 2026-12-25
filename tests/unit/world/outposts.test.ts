import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {OUTPOST,placeLandmarkSites,siteAnchor,siteSolids} from '../../../src/world/landmarkSites';
import {APART,OUTPOSTS,nextOutpost,notePlace,planOutposts} from '../../../src/world/outposts';
import {messageText} from '../../../src/ui/v19/messages';
import {poiName} from '../../../src/crafting/craftingGuidance';

const build=(seed:number)=>{const terrain=new IslandTerrain(seed,5,8),layout=generateWorldLayout(terrain,terrain.spawn,[],seed,8),old=layout.pois.map(p=>({...p.position})),outposts=planOutposts(terrain,old,layout.trails,terrain.spawn,seed);layout.pois.push(...outposts);return{terrain,layout,old,outposts,sites:placeLandmarkSites(terrain,layout)};};
describe('abandoned places',()=>{
  for(const seed of [731942,1,42,99,20260101])it(`finds natural ground for them on island ${seed}`,()=>{
    const {terrain,layout,old,outposts,sites}=build(seed);expect(new Set(outposts.map(o=>o.kind))).toEqual(new Set(OUTPOST));expect(outposts.length).toBeGreaterThanOrEqual(8);expect(new Set(layout.pois.map(p=>p.id)).size).toBe(layout.pois.length);
    outposts.forEach((o,i)=>{for(const p of old)expect(Math.hypot(p.x-o.position.x,p.z-o.position.z)).toBeGreaterThan(APART-31);for(const q of outposts.slice(0,i))expect(Math.hypot(q.position.x-o.position.x,q.position.z-o.position.z)).toBeGreaterThanOrEqual(APART);});
    for(const site of sites.filter(s=>OUTPOST.includes(s.kind))){const label=`${seed} site ${site.kind}`,yard=[0,1,2,3,4,5,6,7].map(i=>terrain.heightAt(site.x-Math.sin(site.yaw)*3.5+Math.cos(i*Math.PI/4)*5,site.z-Math.cos(site.yaw)*3.5+Math.sin(i*Math.PI/4)*5));
      expect(Math.max(...yard)-Math.min(...yard),`${label} yard`).toBeLessThan(.7);const loot=siteAnchor(site,'loot')!,note=notePlace(site)!;expect(terrain.heightAt(loot.x,loot.z),`${label} is dry`).toBeGreaterThan(.6);expect(note.y).toBeGreaterThan(site.y+.8);expect(siteSolids(site).length).toBeGreaterThan(15);
      for(const trail of layout.trails)for(const p of trail)expect(Math.hypot(p.x-site.x,p.z-site.z),`${label} stands on a road`).toBeGreaterThan(14);
      if(site.kind===11)expect(Math.min(...[12,18,24,30].map(d=>terrain.heightAt(site.x+Math.sin(site.yaw)*d,site.z+Math.cos(site.yaw)*d))),`${label} faces the sea`).toBeLessThan(.3);}
  },30000);
  it('leaves the older landmarks exactly where they were',()=>{const terrain=new IslandTerrain(731942,5,7),layout=generateWorldLayout(terrain,terrain.spawn,[],731942,7);expect(build(731942).old).toEqual(layout.pois.map(p=>({...p.position})));},30000);
  it('the notes lead through every place and name it in both languages',()=>{
    const all=OUTPOST.map((kind,i)=>({kind,position:{x:i*10,z:0}}));let at=all[0]!;const seen=new Set<number>();for(let i=0;i<OUTPOST.length;i++){seen.add(at.kind);at=nextOutpost(all,{kind:at.kind,x:at.position.x,z:0})!;}expect(seen.size).toBe(OUTPOST.length);
    for(const kind of OUTPOST){expect(poiName('cs',kind)).toBe(OUTPOSTS[kind]!.name[1]);expect(poiName('en',kind)).toBe(OUTPOSTS[kind]!.name[0]);}expect(messageText('Marked on the map: Forest cabin',true)).toBe('Na mapě označeno: Lesní chata');});
});
