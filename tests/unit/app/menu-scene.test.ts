import {describe,expect,it} from 'vitest';
import {MENU_FRAME_MS,MenuScene,menuHour} from '../../../src/app/menu/MenuScene';
import {CINEMATIC_SCENES,QUICK_SCENES} from '../../../src/benchmark/protocol';
import {blendHour} from '../../../src/benchmark/scenery';
describe('live menu island',()=>{
  it('moves its own clock and weather without touching the saved world',()=>{
    const menu=new MenuScene(),state={elapsed:5,timeOfDay:14,progression:{version:1,stations:[],lootGenerated:false,weather:{kind:'clear',blend:0,remaining:60}}} as never,before=JSON.stringify(state),kinds=new Set<string>();
    for(let i=0;i<4200;i++)kinds.add((menu.advance(.1,state) as never as {progression:{weather:{kind:string}}}).progression.weather.kind);
    expect(JSON.stringify(state)).toBe(before);expect([...kinds].sort()).toEqual(['clear','fog','rain','storm']);expect(menu.timeOfDay).not.toBe(8.1);
  });
  it('lets nights pass quicker than days',()=>{expect(menuHour(12,42)).toBeCloseTo(13);expect(menuHour(1,7)).toBeCloseTo(2);expect(menuHour(23.9,7)).toBeCloseTo(.9);});
  it('draws at most as often as a 60 Hz screen and rests when motion is off',()=>{const menu=new MenuScene();let live=0,still=0;for(let t=0;t<1000;t+=1000/240)live+=Number(menu.due(t,false));const quiet=new MenuScene();for(let t=0;t<1000;t+=1000/240)still+=Number(quiet.due(t,true));expect(live).toBeLessThanOrEqual(62);expect(live).toBeGreaterThan(1000/MENU_FRAME_MS*.75);expect(still).toBeLessThanOrEqual(5);});
});
describe('benchmark day',()=>{
  it('never blends the clock through the night between two scenes; only the last change of Cinematic goes into it',()=>{for(const scenes of [QUICK_SCENES,CINEMATIC_SCENES])for(let i=1;i<scenes.length;i++)for(let t=0;t<=1;t+=.1){const hour=blendHour(scenes[i-1]!.timeOfDay,scenes[i]!.timeOfDay,t);expect(hour).toBeGreaterThan(6.3);expect(hour).toBeLessThan(scenes[i]!.id==='night-camp'?21.6:18);}});
});
