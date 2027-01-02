// @ts-expect-error Node built-in typings are not part of this browser-only project.
import {existsSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {BENCHMARK_MODES,CINEMATIC_SCENES,GRAND_SCENES,JOURNEY_SCENES,QUICK_SCENES,SCENE_NOTES,benchmarkScenes,benchmarkSeconds} from '../../../src/benchmark/protocol';
import {summarizeFrames} from '../../../src/benchmark/metrics';
import {isRecord} from '../../../src/benchmark/history';

const metrics={frames:100,averageFps:60,minimumFps:40,maximumFps:80,onePercentLow:45,p95FrameMs:20,averageFrameMs:16.7,graph:[16,17]};
const record=(mode:'grand'|'custom'|'cinematic',ids:string[])=>({id:'r',protocol:`tideland-${mode}`,protocolVersion:BENCHMARK_MODES[mode].protocolVersion,mode,sceneIds:ids.join(','),width:1920,height:1080,pixelRatio:1,settings:'{}',renderer:'x',createdAt:'2026-12-26',gameVersion:'0.20.0',commit:'c',results:ids.map(id=>({id,name:id,metrics,drawCalls:1,triangles:1})),summary:metrics,seed:731942,routeVersion:'6.0.0'});
describe('journeys of the large benchmark',()=>{
  it('leaves the quick and the cinematic run as they were, so old results stay comparable',()=>{
    expect(QUICK_SCENES).toHaveLength(6);expect(CINEMATIC_SCENES).toHaveLength(14);expect(CINEMATIC_SCENES.some(scene=>scene.group)).toBe(false);expect(BENCHMARK_MODES.cinematic.protocolVersion).toBe(6);expect(BENCHMARK_MODES.quick.protocolVersion).toBe(5);
  });
  it('has every place once, with a line about it and a preview from the game',()=>{
    expect(benchmarkScenes('grand')).toBe(GRAND_SCENES);expect(new Set(GRAND_SCENES.map(scene=>scene.id)).size).toBe(CINEMATIC_SCENES.length+JOURNEY_SCENES.length);
    for(const scene of GRAND_SCENES){expect(SCENE_NOTES[scene.id]?.cs,scene.id).toBeTruthy();expect(SCENE_NOTES[scene.id]?.en,scene.id).toBeTruthy();expect(existsSync(`public/assets/world-art/ui-v19/bench-${scene.id}.webp`),scene.id).toBe(true);}
    for(const scene of JOURNEY_SCENES)expect(scene.motion,scene.id).toBeTruthy();
  });
  it('changes the world once at most: the scene of another island is the last one',()=>{const other=GRAND_SCENES.map(scene=>!!scene.world);expect(other.indexOf(true)).toBe(GRAND_SCENES.length-1);});
  it('runs an own choice in the order of the island and knows its length',()=>{
    expect(benchmarkScenes('custom',['ocean-dive','sunrise-shore','nothing']).map(scene=>scene.id)).toEqual(['sunrise-shore','ocean-dive']);expect(benchmarkScenes('custom')).toEqual([]);expect(benchmarkSeconds('custom',2)).toBe(32);
  });
  it('keeps the records of both new runs and refuses broken ones',()=>{
    const all=GRAND_SCENES.map(scene=>scene.id);expect(isRecord(record('grand',all))).toBe(true);expect(isRecord(record('grand',all.slice(1)))).toBe(false);expect(isRecord(record('custom',['ocean-dive']))).toBe(true);expect(isRecord(record('custom',['ocean-dive','ocean-dive']))).toBe(false);expect(isRecord(record('cinematic',CINEMATIC_SCENES.map(scene=>scene.id)))).toBe(true);
  });
  it('still reads the large runs of older versions and knows how many places they had',()=>{
    const all=GRAND_SCENES.map(scene=>scene.id),old=(version:number,count:number)=>({...record('grand',all.slice(0,count)),protocolVersion:version});
    expect(isRecord(old(1,31))).toBe(true);expect(isRecord(old(2,42))).toBe(true);expect(isRecord(old(2,31))).toBe(false);expect(isRecord(old(4,all.length))).toBe(false);
  });
  it('writes down p99 and the five longest frames, and refuses nonsense in them',()=>{
    const m=summarizeFrames([...Array.from({length:195},()=>10),50,40,30,20,60]);expect(m.worstFramesMs).toEqual([60,50,40,30,20]);expect(m.p99FrameMs).toBe(40);expect(m.p95FrameMs).toBe(10);
    const one=record('custom',['ocean-dive']);one.summary={...one.summary,p99FrameMs:22,worstFramesMs:[30,20]} as typeof metrics;expect(isRecord(one)).toBe(true);one.summary={...one.summary,worstFramesMs:['x']} as unknown as typeof metrics;expect(isRecord(one)).toBe(false);
  });
});
