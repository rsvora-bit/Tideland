import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {landformCollider,planLandforms,type LandformHulls} from '../../../src/world/landforms';
import {surfaceClimate} from '../../../src/world/climate';
import {roadField} from '../../../src/rendering/envArt/landscape/landscapeGround';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import hulls from '../../../src/world/landformHulls.json';
const shapes=hulls as LandformHulls;
function world(seed:number){const terrain=new IslandTerrain(seed,5,7),layout=generateWorldLayout(terrain,terrain.spawn,[],seed,7),trail=layout.trails.flat(),plan=()=>planLandforms({heightAt:(x,z)=>terrain.heightAt(x,z),slopeAt:(x,z)=>terrain.slopeAt(x,z),biomeAt:()=>'',climateAt:(x,z)=>{const h=terrain.heightAt(x,z);return surfaceClimate(terrain.climateAtSample(x,z,h),h,terrain.slopeAt(x,z));},free:(x,z,r)=>Math.hypot(x-terrain.spawn.x,z-terrain.spawn.z)>30+r&&layout.pois.every(p=>Math.hypot(x-p.position.x,z-p.position.z)>17+r)&&trail.every(p=>Math.hypot(x-p.x,z-p.z)>2.8+r)},terrain.halfSize,seed,shapes);return{terrain,layout,plan};}
describe('world revision 7',()=>{
  it('keeps revision 6 ground untouched and repeats its own ground exactly',()=>{
    const six=new IslandTerrain(731942,5,6),seven=new IslandTerrain(731942,5,7),again=new IslandTerrain(731942,5,7);let changed=0;
    // Heights of the previous release, so a saved base never ends up in the air.
    expect([[0,0],[200,-120],[-310,250],[420,60]].map(([x,z])=>+six.heightAt(x!,z!).toFixed(3))).toMatchInlineSnapshot(`
      [
        40.44,
        44.823,
        21.47,
        14.076,
      ]
    `);
    for(let i=0;i<seven.heights.length;i+=97){expect(seven.heights[i]).toBe(again.heights[i]);if(Math.abs(seven.heights[i]!-six.heights[i]!)>.5)changed++;}expect(changed).toBeGreaterThan(300);
  },30000);
  it('leads every road over dry ground on different islands',()=>{for(const seed of [731942,42,99]){const {terrain,layout}=world(seed);expect(layout.pois).toHaveLength(8);for(const p of layout.trails.flat())expect(terrain.heightAt(p.x,p.z)).toBeGreaterThan(1.1);}},30000);
  it('plans the same varied landforms every time, seated in the ground, off the roads, landmarks and landing',()=>{
    const {terrain,layout,plan}=world(731942),a=plan();expect(a).toEqual(plan());expect(a.length).toBeGreaterThan(300);expect(new Set(a.map(form=>form.asset)).size).toBeGreaterThan(18);
    for(const form of a){expect(Math.hypot(form.x-terrain.spawn.x,form.z-terrain.spawn.z)).toBeGreaterThan(30);for(const poi of layout.pois)expect(Math.hypot(form.x-poi.position.x,form.z-poi.position.z)).toBeGreaterThan(17);
      const box=landformCollider(form,shapes,(x,z)=>terrain.heightAt(x,z));expect(box.hulls!.length).toBeGreaterThan(0);expect(box.position.y-box.halfExtents.y,`${form.asset} floats`).toBeLessThan(terrain.heightAt(form.x,form.z)+.12);
      // The quick box holds every exact piece.
      const bounds=new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(box.position.x,box.position.y,box.position.z),new THREE.Vector3(box.halfExtents.x,box.halfExtents.y,box.halfExtents.z).multiplyScalar(2)).expandByScalar(.01),p=new THREE.Vector3();for(const hull of box.hulls!)for(let i=0;i<hull.length;i+=3)expect(bounds.containsPoint(p.fromArray(hull,i))).toBe(true);}
  },30000);
  it('accepts new and old saves',()=>{const state=new GameSimulation(5,{x:0,y:4,z:0}).state;expect(state.worldRevision).toBe(16);expect(validateGameState(state)).toBe(true);expect(validateGameState({...state,worldRevision:9})).toBe(true);expect(validateGameState({...state,worldRevision:8})).toBe(true);expect(validateGameState({...state,worldRevision:7})).toBe(true);expect(validateGameState({...state,worldRevision:6})).toBe(true);expect(validateGameState({...state,worldRevision:10})).toBe(true);expect(validateGameState({...state,worldRevision:15})).toBe(true);expect(validateGameState({...state,worldRevision:17})).toBe(false);});
  it('paints a road from its distance, without gaps between its points',()=>{const {texture,size}=roadField([[{x:-20,z:0},{x:0,z:0},{x:20,z:10}]],128,256),data=texture.image.data as Uint8Array,at=(x:number,z:number)=>data[Math.floor((z+size/2)*2)*256+Math.floor((x+size/2)*2)]!;for(let x=-19;x<0;x+=.5)expect(at(x,0)).toBeGreaterThan(220);expect(at(-10,7)).toBe(0);expect(at(10,5)).toBeGreaterThan(220);texture.dispose();});
});
