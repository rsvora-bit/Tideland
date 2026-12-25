import {describe,expect,it} from 'vitest';
import {DEVELOPMENT_FRESH_WATER as PLAN,freshLevelAt,freshWaterDistance} from '../../../src/world/freshWater';
import {DEVELOPMENT_ISLAND,DEVELOPMENT_ZONES,developmentTerrainHeight} from '../../../src/world/developmentIsland';
import {seaHeightAt} from '../../../src/world/oceanSurface';

const ground=(x:number,z:number)=>developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z);
describe('fresh water of the Development Island',()=>{
  it('is held by its banks all the way round',()=>{
    // Wherever the water ends on land, the ground beside it is higher than the surface. The mouth of the stream opens into the sea.
    for(let x=0;x<74;x+=.5)for(let z=-90;z<0;z+=.5){const level=freshLevelAt(PLAN,x,z);if(level!==null)continue;for(const [dx,dz] of [[.5,0],[-.5,0],[0,.5],[0,-.5]] as const){const beside=freshLevelAt(PLAN,x+dx,z+dz);if(beside!==null)expect(ground(x,z),`${x} ${z}`).toBeGreaterThan(beside-.02);}}
  });
  it('is deep enough to swim and keeps its bed above the waves of the sea',()=>{
    const lake=PLAN.lakes[0]!;expect(lake.level-ground(lake.x,lake.z)).toBeGreaterThan(2);let sea=-Infinity;for(let clock=0;clock<400;clock+=3)sea=Math.max(sea,seaHeightAt(lake.x,lake.z,{clock,weather:1,storm:1,revision6:1}));
    expect(ground(lake.x,lake.z)).toBeGreaterThan(sea*.6);
  });
  it('only ever flows down and ends in the sea',()=>{for(const s of PLAN.streams)for(let i=1;i<s.length;i++)expect(s[i]!.level).toBeLessThanOrEqual(s[i-1]!.level);const mouth=PLAN.streams.at(-1)!.at(-1)!;expect(mouth.level).toBeLessThan(0);expect(ground(mouth.x,mouth.z)).toBeLessThan(0);});
  it('leaves every other yard as it was',()=>{for(const zone of DEVELOPMENT_ZONES)if(zone.id!=='fresh')expect(freshWaterDistance(PLAN,zone.position.x,zone.position.z),zone.id).toBeGreaterThan(14);});
});
