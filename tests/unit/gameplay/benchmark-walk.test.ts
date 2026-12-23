import {describe,expect,it} from 'vitest';
import {CINEMATIC_SCENES} from '../../../src/benchmark/protocol';
import {quickSpan,sceneryRoute,SCENERY_PATHS,type SceneryWorld} from '../../../src/benchmark/scenery';
import {IslandTerrain} from '../../../src/terrain/island';
const terrain=new IslandTerrain(731942,5,7),world:SceneryWorld={halfSize:terrain.halfSize,heightAt:(x,z)=>terrain.heightAt(x,z),biomeAt:()=>'',trees:[],colliders:[]};
describe('benchmark walks',()=>{
  it('has one stored path for every scene',()=>{expect(Object.keys(SCENERY_PATHS).sort()).toEqual(CINEMATIC_SCENES.map(scene=>scene.id).sort());});
  for(const scene of CINEMATIC_SCENES)it(`${scene.id}: calm at walking height, the same every time`,()=>{
    const seconds=20,a=sceneryRoute(scene,world,seconds)!,b=sceneryRoute(scene,world,seconds)!;expect(a).not.toBeNull();
    expect(a.minimumTerrainClearance).toBeGreaterThanOrEqual(1.5);
    const n=400,points=Array.from({length:n+1},(_,i)=>a.positions.getPointAt(i/n)),dt=seconds/n;expect(points[137]!.toArray()).toEqual(b.positions.getPointAt(137/n).toArray());
    for(let i=1;i<=n;i++){const p=points[i]!,q=points[i-1]!;expect(Math.abs(p.y-q.y)/dt,'vertical speed').toBeLessThan(1.4);expect(p.distanceTo(q)/dt,'speed').toBeLessThan(3.2);const clear=p.y-terrain.heightAt(p.x,p.z);expect(clear,'above ground').toBeGreaterThan(1.5);expect(clear,'eye height, not a flight').toBeLessThan(5);}
    // No bouncing: the camera changes between rising and falling only a few times.
    let turns=0,last=0;for(let i=8;i<=n;i+=8){const d=points[i]!.y-points[i-8]!.y,sign=Math.abs(d)<.01?0:Math.sign(d);if(sign&&last&&sign!==last)turns++;if(sign)last=sign;}expect(turns).toBeLessThan(6);
    const [from,to]=quickSpan(scene.id);expect(from).toBeGreaterThanOrEqual(0);expect(to).toBeLessThanOrEqual(1);expect(to-from).toBeCloseTo(.4,6);
  });
});
