import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {planLabs} from '../../../src/world/labPlan';
import {OCEAN_HALF} from '../../../src/world/seaFloor';
import {LARGE_SITE,planLargeRig,planRig,RIG_EDITION} from '../../../src/world/rigPlan';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';

const SEEDS=[42,99,1234,4242,731942,314159,5,20261,12345,777];
const place=(seed:number)=>{const terrain=new IslandTerrain(seed,5,14),heightAt=(x:number,z:number)=>terrain.heightAt(x,z),{labs}=planLabs({seed,half:terrain.halfSize,heightAt,start:terrain.spawn,busy:[]}),ground={seed,half:terrain.halfSize,heightAt,labs,busy:[],start:terrain.spawn},small=planRig(ground)!,sea={...ground,half:OCEAN_HALF};return{labs,small,large:planLargeRig(sea,small)!,first:planLargeRig(sea,small,1)!};};
const FIRST:readonly (readonly [number,number,number])[]=[[42,-433.234,1003.111],[99,-827.225,901.189],[1234,-956.331,811.190],[4242,-1036.418,701.320],[731942,-332.482,1066.718],[314159,-294.420,1131.359],[5,-1107.117,645.230],[20261,-1047.253,698.922],[12345,-917.659,804.318],[777,-299.320,1018.104]];
describe('the two oil rigs',()=>{
  for(const seed of SEEDS)it(`stand on opposite sides of the island on seed ${seed}`,()=>{
    const {labs,small,large}=place(seed),apart=Math.hypot(small.x-large.x,small.z-large.z),turn=Math.acos((small.x*large.x+small.z*large.z)/(Math.hypot(small.x,small.z)*Math.hypot(large.x,large.z)))*180/Math.PI;
    expect(apart).toBeGreaterThanOrEqual(LARGE_SITE.RIG);expect(turn,`${turn.toFixed(0)} degrees, ${apart.toFixed(0)} m apart`).toBeGreaterThan(120);expect(labs.every(l=>Math.hypot(l.x-large.x,l.z-large.z)>=LARGE_SITE.LABS)).toBe(true);
  });
  /** Places written down from the build before the second edition: a save made there finds its rig where it was. */
  for(const [seed,x,z] of FIRST)it(`keeps the place of the large rig in an island from before on seed ${seed}`,()=>{const {first}=place(seed);expect([+first.x.toFixed(3),+first.z.toFixed(3)]).toEqual([x,z]);});
  it('marks new islands only, and a save keeps what it says',()=>{
    const start={x:0,y:4,z:0},fresh=new GameSimulation(5,start).state;expect(fresh.progression!.rigEdition).toBe(RIG_EDITION);expect(validateGameState(fresh)).toBe(true);
    const old=structuredClone(fresh);delete old.progression!.rigEdition;expect(validateGameState(old)).toBe(true);expect(new GameSimulation(5,start,old).state.progression!.rigEdition).toBeUndefined();
    for(const wrong of [0,3,'2'])expect(validateGameState({...fresh,progression:{...fresh.progression!,rigEdition:wrong}})).toBe(false);
  });
});
