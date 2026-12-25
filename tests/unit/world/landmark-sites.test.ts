import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {PIER,WRECK,placeLandmarkSites,siteAnchor,siteCovers,siteSolids,type LandmarkSite} from '../../../src/world/landmarkSites';
import type {CollisionBox} from '../../../src/physics/PhysicsWorld';

const build=(seed:number)=>{const terrain=new IslandTerrain(seed,5,7),layout=generateWorldLayout(terrain,terrain.spawn,[],seed,7),sites=placeLandmarkSites(terrain,layout);return{terrain,layout,sites};};
/** True when a point is inside the exact (oriented) box given by its eight corners. */
const inside=(box:CollisionBox,p:readonly [number,number,number])=>{const c=box.hulls![0]!,o=[c[0]!,c[1]!,c[2]!];return [1,2,4].every(i=>{const e=[c[i*3]!-o[0]!,c[i*3+1]!-o[1]!,c[i*3+2]!-o[2]!],d=(p[0]-o[0]!)*e[0]!+(p[1]-o[1]!)*e[1]!+(p[2]-o[2]!)*e[2]!;return d>=0&&d<=e[0]!**2+e[1]!**2+e[2]!**2;});};
describe('landmark sites',()=>{
  for(const seed of [731942,1,42,99])it(`seats all eight sites of island ${seed}`,()=>{
    const {terrain,layout,sites}=build(seed);expect(sites.map(s=>s.kind).sort()).toEqual([0,1,2,3,4,5,6,7]);
    for(const site of sites){const solids=siteSolids(site),label=`site ${site.kind}`;expect(solids.length,label).toBeGreaterThan(10);
      for(const name of ['loot','cache','recycler'] as const){const at=siteAnchor(site,name);if(!at)continue;const y=terrain.heightAt(at.x,at.z);expect(y,`${label} ${name} is dry`).toBeGreaterThan(.15);
        for(const height of [.3,.9])expect(solids.some(box=>inside(box,[at.x,y+height,at.z])),`${label} ${name} stands in a wall`).toBe(false);}
      expect(siteAnchor(site,'loot'),label).not.toBeNull();expect(!!siteAnchor(site,'cache'),label).toBe([1,2,4,5,6,7].includes(site.kind));expect(siteAnchor(site,'recycler'),`${label}: any site can receive a recycler when the usual two are missing`).not.toBeNull();
      if(site.kind!==WRECK&&site.kind!==PIER){// The yard is level and the buildings start at the ground.
        const yard=[0,1,2,3,4,5,6,7].map(i=>terrain.heightAt(site.x+Math.cos(i*Math.PI/4)*5,site.z+Math.sin(i*Math.PI/4)*5));expect(Math.max(...yard)-Math.min(...yard),`${label} yard`).toBeLessThan(.6);
        for(const trail of layout.trails)for(const p of trail)if(Math.hypot(p.x-site.x,p.z-site.z)<14)expect(solids.some(box=>inside(box,[p.x,terrain.heightAt(p.x,p.z)+1,p.z])),`${label} blocks its road`).toBe(false);}
      else{const sea=[10,16,22,28].map(d=>terrain.heightAt(site.x+Math.sin(site.yaw)*d,site.z+Math.cos(site.yaw)*d));expect(Math.min(...sea),`${label} reaches the water`).toBeLessThan(.3);}
      expect(siteCovers(site,site.x+60,site.z,2)).toBe(false);}
  },30000);
  it('repeats exactly',()=>{const a=build(7),b=build(7);expect(a.sites).toEqual(b.sites);for(let i=0;i<a.terrain.heights.length;i+=211)expect(a.terrain.heights[i]).toBe(b.terrain.heights[i]);},30000);
  it('turns solids and containers together with the model',()=>{const site:LandmarkSite={id:'x',kind:0,x:10,y:2,z:-5,yaw:0},turned={...site,yaw:Math.PI/2},a=siteAnchor(site,'loot')!,b=siteAnchor(turned,'loot')!;expect(b.x-10).toBeCloseTo(a.z+5,5);expect(b.z+5).toBeCloseTo(-(a.x-10),5);const s=siteSolids(site)[0]!,t=siteSolids(turned)[0]!;expect(t.position.x-10).toBeCloseTo(s.position.z+5,4);expect(t.position.y).toBeCloseTo(s.position.y,5);});
});
