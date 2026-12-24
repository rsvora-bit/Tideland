import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {CONTAINER_KINDS,CONTAINER_SOLIDS,LootContainers,containerBox,type ContainerView} from './lootContainers';

const view=(id:string,kind:ContainerView['kind'],x:number,yaw=0):ContainerView=>({id,kind,x,y:2,z:0,yaw,shown:true});
const ahead=(x:number,y=2.3)=>new THREE.Ray(new THREE.Vector3(x,y,5),new THREE.Vector3(0,0,-1));

describe('loot containers',()=>{
  it('meets every kind with a ray at its solid surface, turned with the container',()=>{
    const loot=new LootContainers(new THREE.Scene());loot.sync(CONTAINER_KINDS.map((kind,i)=>view(kind,kind,i*4)));
    for(const [i,kind] of CONTAINER_KINDS.entries()){const hit=loot.raycast(ahead(i*4),10);expect(hit?.id).toBe(kind);expect(hit!.distance).toBeLessThan(5);expect(hit!.distance).toBeGreaterThanOrEqual(5-CONTAINER_SOLIDS[kind].half[2]-1e-6);expect(hit!.normal.z).toBeGreaterThan(.5);}
    expect(loot.raycast(ahead(0),4)).toBeNull();expect(loot.raycast(ahead(2),10)).toBeNull();
    loot.sync([view('crate','foodCrate',0,Math.PI/2)]);expect(loot.raycast(ahead(0),10)!.distance).toBeCloseTo(5-CONTAINER_SOLIDS.foodCrate.half[0],5);loot.dispose();
  });
  it('hides a broken container at once, clears its pieces and shows it again after it respawned',()=>{
    const scene=new THREE.Scene(),loot=new LootContainers(scene),barrel=view('b','barrelBlue',0);loot.sync([barrel]);loot.update(.016);expect(loot.stats.drawn).toBe(1);expect(loot.box('b')).not.toBeNull();
    loot.break('b');loot.break('b');loot.update(.016);expect(loot.stats).toMatchObject({shown:0,drawn:0,bursts:1});expect(loot.box('b')).toBeNull();expect(loot.raycast(ahead(0),10)).toBeNull();
    loot.sync([barrel]);expect(loot.stats.shown).toBe(0);for(let i=0;i<100;i++)loot.update(.016);expect(loot.stats.bursts).toBe(0);
    loot.sync([{...barrel,shown:false}]);loot.sync([barrel]);loot.update(.016);expect(loot.stats).toMatchObject({shown:1,drawn:1});loot.dispose();expect(scene.children).toHaveLength(0);
  });
  it('offers an interaction object that follows the visibility of its container',()=>{
    const loot=new LootContainers(new THREE.Scene());loot.sync([view('b','barrelYellow',0)]);const object=loot.objectFor('b')!,caster=new THREE.Raycaster(new THREE.Vector3(0,2.3,5),new THREE.Vector3(0,0,-1),0,8);
    expect(object.userData.containerId).toBe('b');expect(caster.intersectObject(object)).toHaveLength(1);loot.break('b');expect(caster.intersectObject(object)).toHaveLength(0);expect(loot.objectFor('none')).toBeNull();loot.dispose();
  });
  it('keeps the plain shapes when the pack cannot be loaded, and draws more containers than one buffer holds',async()=>{
    const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});vi.stubGlobal('document',{baseURI:'http://127.0.0.1:9/'});const loot=new LootContainers(new THREE.Scene());await loot.load(async()=>{});expect(loot.authored).toBe(false);expect(warn).toHaveBeenCalled();
    loot.sync(Array.from({length:70},(_,i)=>view(`b${i}`,'barrelBlue',i)));loot.update(.016,new THREE.Vector3(35,2,0));expect(loot.stats.drawn).toBe(70);loot.dispose();warn.mockRestore();vi.unstubAllGlobals();
  });
  it('gives physics convex pieces inside the quick box',()=>{
    for(const kind of CONTAINER_KINDS){const box=containerBox({kind,x:3,y:1,z:-2,yaw:0});for(const hull of box.hulls??[])for(let i=0;i<hull.length;i+=3){expect(Math.abs(hull[i]!-box.position.x)).toBeLessThanOrEqual(box.halfExtents.x+1e-5);expect(Math.abs(hull[i+1]!-box.position.y)).toBeLessThanOrEqual(box.halfExtents.y+1e-5);expect(Math.abs(hull[i+2]!-box.position.z)).toBeLessThanOrEqual(box.halfExtents.z+1e-5);}}
  });
});
