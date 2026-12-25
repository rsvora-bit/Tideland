import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {NEW_PLACES,OUTPOST,SUNKEN_BOAT,placeLandmarkSites,siteAnchor,siteSolids} from '../../../src/world/landmarkSites';
import {OUTPOSTS,nextOutpost,notePlace,onFoot,planOutposts} from '../../../src/world/outposts';
import {freshLevelAt,freshWaterDistance,lakeEdge} from '../../../src/world/freshWater';
import {poiName} from '../../../src/crafting/craftingGuidance';
import {createStation} from '../../../src/survival/stations';
import {fillPoiLoot,fillSecureCacheLoot} from '../../../src/survival/economy';

const SEEDS=[731942,1,42,99,20260101];
const build=(seed:number,revision:9|10)=>{const terrain=new IslandTerrain(seed,5,revision),layout=generateWorldLayout(terrain,terrain.spawn,[],seed,revision),fresh=terrain.fresh;
  const outposts=planOutposts({halfSize:terrain.halfSize,heightAt:(x,z)=>terrain.heightAt(x,z),slopeAt:(x,z)=>terrain.slopeAt(x,z),biomeAt:(x,z)=>terrain.biomeAt(x,z),revision,wet:(x,z,margin)=>!!fresh&&freshWaterDistance(fresh,x,z)<=margin},layout.pois.map(p=>p.position),layout.trails,terrain.spawn,seed);
  layout.pois.push(...outposts);return{terrain,layout,outposts,sites:placeLandmarkSites(terrain,layout)};};
describe('island revision 10: rivers, lakes and the places of v0.20',()=>{
  for(const seed of SEEDS)it(`gives island ${seed} water that flows down to the sea and stays in its bed`,()=>{
    const {terrain,layout,sites}=build(seed,10),plan=terrain.fresh!;expect(plan.lakes.length).toBe(3);expect(plan.streams.length).toBeGreaterThanOrEqual(3);
    for(const l of plan.lakes){expect(l.level-terrain.heightAt(l.x,l.z)).toBeGreaterThan(1.9);expect(l.level).toBeGreaterThan(2);}
    // Someone who starts at the usual place has a lake within an easy walk, but not at the feet.
    const home=plan.lakes.map(l=>Math.hypot(l.x-terrain.spawn.x,l.z-terrain.spawn.z));expect(Math.min(...home)).toBeLessThan(430);expect(Math.min(...home)).toBeGreaterThan(85);
    let dry=0,points=0,open=0,edges=0;for(const s of plan.streams)for(let i=1;i<s.length;i++){const a=s[i-1]!,b=s[i]!;expect(b.level).toBeLessThanOrEqual(a.level);points++;if(terrain.heightAt(b.x,b.z)>b.level-.12)dry++;
      const l=Math.hypot(b.x-a.x,b.z-a.z)||1;for(const side of [-1,1]){const x=b.x-(b.z-a.z)/l*side*(b.half+1.9),z=b.z+(b.x-a.x)/l*side*(b.half+1.9);if(b.level<.3||freshWaterDistance(plan,x,z)<1.5)continue;edges++;if(terrain.heightAt(x,z)<b.level-.03)open++;}}
    expect(dry/points,'bed above the water').toBeLessThan(.02);expect(open/edges,'bank below the water').toBeLessThan(.02);
    expect(plan.streams.some(s=>s.at(-1)!.level<-.3),'reaches the sea').toBe(true);
    // Roads never lead through a lake, and no place stands in water.
    for(const trail of layout.trails)for(const p of trail)for(const l of plan.lakes)expect(lakeEdge(l,p.x,p.z)).toBeGreaterThan(0);
    for(const site of sites)if(site.kind!==SUNKEN_BOAT)expect(freshLevelAt(plan,site.x,site.z)).toBeNull();
  },30000);
  for(const seed of SEEDS)it(`finds ground for a garage, a boat shed, a clinic and two sunken boats on island ${seed}`,()=>{
    const {terrain,outposts,sites,layout}=build(seed,10),reach=onFoot(terrain,terrain.spawn);expect(outposts.map(o=>o.kind).filter(k=>k>14).sort()).toEqual([15,16,17,18,18]);
    for(const site of sites.filter(s=>NEW_PLACES.includes(s.kind))){const loot=siteAnchor(site,'loot')!,label=`${seed} site ${site.kind}`;expect(siteSolids(site).length).toBeGreaterThan(15);
      if(site.kind===SUNKEN_BOAT){for(const dx of [-4,0,4])for(const dz of [-4,0,4])expect(terrain.heightAt(site.x+dx,site.z+dz),label).toBeLessThan(-2);expect(terrain.heightAt(site.x,site.z)).toBeGreaterThan(-7);let shore=99;for(let a=0;a<24;a++)for(let d=10;d<60;d+=2)if(terrain.heightAt(site.x+Math.cos(a*Math.PI/12)*d,site.z+Math.sin(a*Math.PI/12)*d)>.3)shore=Math.min(shore,d);expect(shore,`${label} swim`).toBeLessThan(52);continue;}
      expect(reach(site.x,site.z),`${label} can be walked to`).toBe(true);
      expect(terrain.heightAt(loot.x,loot.z),`${label} is dry`).toBeGreaterThan(.6);expect(notePlace(site)!.y).toBeGreaterThan(site.y+.8);for(const trail of layout.trails)for(const p of trail)expect(Math.hypot(p.x-site.x,p.z-site.z),`${label} stands on a road`).toBeGreaterThan(14);
      if(site.kind===16)expect(Math.min(...[12,18,24,30].map(d=>terrain.heightAt(site.x+Math.sin(site.yaw)*d,site.z+Math.cos(site.yaw)*d))),`${label} faces the sea`).toBeLessThan(.3);}
  },30000);
  it('leaves islands of revision 9 without fresh water and without the new places',()=>{const {terrain,outposts}=build(731942,9);expect(terrain.fresh).toBeNull();expect(outposts.some(o=>o.kind>14)).toBe(false);},30000);
  it('names the places in both languages and leads the notes to the sunken boat',()=>{
    for(const kind of NEW_PLACES){expect(poiName('cs',kind)).toBe(OUTPOSTS[kind]!.name[1]);expect(poiName('en',kind)).toBe(OUTPOSTS[kind]!.name[0]);}
    const all=[...OUTPOST,...NEW_PLACES].map((kind,i)=>({kind,position:{x:i*10,z:0}}));expect(nextOutpost(all,{kind:17,x:0,z:0})!.kind).toBe(SUNKEN_BOAT);expect(nextOutpost(all,{kind:14,x:0,z:0})!.kind).toBe(15);
  });
  it('fills every new place with things that fit it',()=>{
    const expected:Record<number,string>={15:'gears',16:'rope',17:'bandage',18:'bandage'};
    for(const kind of NEW_PLACES){let hits=0;for(let i=0;i<40;i++){let n=i*7919+kind;const rand=()=>{n=(n*16807)%2147483647;return n/2147483647;},s=createStation(`t${i}`,'loot',{x:0,y:0,z:0},0);fillPoiLoot(s,kind,'decent',rand);expect(s.inventory.some(Boolean)).toBe(true);if(s.inventory.some(x=>x?.itemId===expected[kind]))hits++;}expect(hits,`${kind}`).toBeGreaterThan(18);
      const c=createStation('c','secureCache',{x:0,y:0,z:0},0);fillSecureCacheLoot(c,kind,()=>.5);expect(c.inventory.filter(Boolean).length).toBeGreaterThan(2);}
  });
});
