import {describe,expect,it} from 'vitest';
import {bandTemperature,coverAt,freshCover,frozenShare,placeTemperature,SNOW_BANDS,SNOW_STAGES,SNOW_TIME,snowStage,stepCover,stepSnowfall} from '../../../src/world/snow';
import {coldSpell,naturalWeatherKind} from '../../../src/survival/Weather';
import {validateGameState} from '../../../src/save/storage';
import {GameSimulation} from '../../../src/simulation/GameSimulation';

const run=(seconds:number,step:(dt:number,t:number)=>void)=>{for(let t=0;t<seconds;t+=.25)step(.25,t);};
describe('snowfall',()=>{
  it('brings clouds first, then flakes, and grows without a jump',()=>{
    const s={blend:0,flakes:0,spell:0};let cloudsAtFirstFlake=0,last=0,jump=0;run(120,(dt,t)=>{stepSnowfall(s,dt,true,.8,1,t);if(!cloudsAtFirstFlake&&s.flakes>0)cloudsAtFirstFlake=s.blend;jump=Math.max(jump,Math.abs(s.flakes-last));last=s.flakes;});
    expect(cloudsAtFirstFlake).toBeGreaterThan(.4);expect(jump).toBeLessThan(.02);expect(s.flakes).toBeGreaterThan(.55);
    run(60,(dt,t)=>stepSnowfall(s,dt,false,0,1,t));expect(s.flakes).toBe(0);
  });
  it('moves clouds faster in more wind',()=>{const calm={blend:0,flakes:0,spell:0},windy={blend:0,flakes:0,spell:0};run(10,(dt,t)=>{stepSnowfall(calm,dt,true,1,1,t);stepSnowfall(windy,dt,true,1,2,t);});expect(windy.blend).toBeCloseTo(calm.blend*2,5);});
  it('snows in the cold part and rains in the warm one',()=>{
    const cold=placeTemperature(0,60,-600,2048),mild=placeTemperature(0,5,0,2048),hot=placeTemperature(0,3,700,2048);
    expect(frozenShare(cold,0)).toBeGreaterThan(.99);expect(frozenShare(mild,0)).toBe(0);expect(frozenShare(mild,1)).toBeGreaterThan(.9);expect(frozenShare(mild,.5)).toBeLessThan(.2);expect(frozenShare(cold,.5)).toBeGreaterThan(.99);expect(frozenShare(hot,1)).toBeLessThan(.5);expect(frozenShare(hot,.7)).toBe(0);
  });
  it('covers the ground slowly, melts it more slowly than it came and keeps the peaks white',()=>{
    const cover=freshCover(),middle=SNOW_BANDS*.6|0;run(SNOW_TIME.cover*.5,dt=>stepCover(cover,dt,{falling:1,spell:1,daylight:.5}));expect(cover[middle]).toBeGreaterThan(.3);expect(cover[middle]).toBeLessThan(.7);
    run(SNOW_TIME.cover,dt=>stepCover(cover,dt,{falling:1,spell:1,daylight:.5}));expect(cover[middle]).toBeGreaterThan(.95);expect(cover[SNOW_BANDS-1]).toBe(0);
    let went=0;run(2000,dt=>{if((cover[middle]??0)>0)went+=dt;stepCover(cover,dt,{falling:0,spell:0,daylight:1});});expect(went).toBeGreaterThan(SNOW_TIME.cover);expect(cover[middle]).toBe(0);expect(cover[0]).toBeGreaterThan(.7);
    expect(coverAt(cover,bandTemperature(0))).toBeCloseTo(cover[0]!,6);
  });
  it('leaves hills and crowns outside the mountains green in ordinary weather',()=>{
    // Meadows and woods of the island begin at .30; a crown stands 12 m higher.
    const green=.30,crown=green-12*.006;expect(coverAt(freshCover(),green)).toBe(0);expect(coverAt(freshCover(),crown+.02)).toBeLessThan(.05);
    const cover=freshCover().map(()=>1);run(2400,dt=>stepCover(cover,dt,{falling:0,spell:0,daylight:.6}));expect(coverAt(cover,green)).toBeLessThan(.05);expect(cover[0]).toBeGreaterThan(.7);
  });
  it('leaves the known order of the weather alone and turns only some rain and fog into snow',()=>{
    let cold=0,wet=0;for(let i=0;i<400;i++){const at=240+i*217.3,kind=naturalWeatherKind(731942,at);if(kind==='rain'||kind==='fog'){wet++;if(coldSpell(731942,at,kind))cold++;}else expect(coldSpell(731942,at,kind)).toBe(false);}
    expect(cold/wet).toBeGreaterThan(.3);expect(cold/wet).toBeLessThan(.55);
  });
  it('stores the snow in a save, reads old saves and refuses damaged numbers',()=>{
    const state=new GameSimulation(17,{x:0,y:4,z:0}).state;state.progression??={version:1,stations:[],weather:{kind:'clear',blend:0,remaining:240},lootGenerated:false};expect(validateGameState(state)).toBe(true);
    for(const stage of SNOW_STAGES){snowStage(state.progression.weather,stage);expect(validateGameState(JSON.parse(JSON.stringify(state))),stage).toBe(true);}
    state.progression.weather.cover=[1,2];expect(validateGameState(state)).toBe(false);state.progression.weather.cover=freshCover().map(()=>2);expect(validateGameState(state)).toBe(false);
  });
});
