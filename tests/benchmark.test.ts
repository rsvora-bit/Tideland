import {describe,it,expect} from 'vitest';
import {summarizeFrames,compatibleBenchmark} from '../src/benchmark/metrics';
import {BENCHMARK_HISTORY_KEY,importBenchmarkRecords,readBenchmarkHistory,storeBenchmarkRecord} from '../src/benchmark/history';
import {FrameIntervalMonitor} from '../src/benchmark/FrameIntervalMonitor';

class MemoryStorage implements Storage {private values=new Map<string,string>();get length(){return this.values.size;}clear(){this.values.clear();}getItem(key:string){return this.values.get(key)??null;}key(index:number){return [...this.values.keys()][index]??null;}removeItem(key:string){this.values.delete(key);}setItem(key:string,value:string){this.values.set(key,String(value));}}
const record=(id:string)=>({id,protocol:'tideland-cinematic',protocolVersion:1,sceneIds:'coastal,forest',width:1920,height:1080,pixelRatio:2,settings:'{}',renderer:'WebGL renderer',createdAt:'2026-12-05T00:00:00Z',results:[{name:'Coastal',metrics:{averageFps:60,onePercentLow:45,p95FrameMs:20,graph:[16.7]}}],gameVersion:'0.15.0',commit:'abc123'});

describe('benchmark metrics and local result history',()=>{
  it('calculates frame pacing statistics with bounded graph samples',()=>{
    const result=summarizeFrames([10,10,10,10,50,1200,Number.NaN],3);
    expect(result.frames).toBe(5);expect(result.averageFps).toBeCloseTo(1000/18);expect(result.minimumFps).toBe(20);expect(result.maximumFps).toBe(100);expect(result.onePercentLow).toBe(20);expect(result.p95FrameMs).toBe(50);expect(result.graph).toHaveLength(3);
  });
  it('matches only identical protocol and capture configuration',()=>{
    const a=record('a') as unknown as Record<string,unknown>,b=record('b') as unknown as Record<string,unknown>;
    expect(compatibleBenchmark(a,b)).toBe(true);expect(compatibleBenchmark(a,{...b,pixelRatio:1})).toBe(false);expect(compatibleBenchmark(a,{...b,protocolVersion:2})).toBe(false);
  });
  it('keeps bounded frame interval history in chronological order',()=>{const monitor=new FrameIntervalMonitor(3);[0,16,33,49,66,500].forEach(value=>monitor.push(value));expect(monitor.snapshot()).toEqual([16,17,434]);monitor.reset();expect(monitor.snapshot()).toEqual([]);});
  it('keeps bounded local history in its own storage key and validates imports',()=>{
    const storage=new MemoryStorage();for(let i=0;i<22;i++)storeBenchmarkRecord(record(String(i)),storage);
    expect(readBenchmarkHistory(storage)).toHaveLength(20);expect(storage.length).toBe(1);expect(storage.getItem(BENCHMARK_HISTORY_KEY)).not.toBeNull();
    expect(importBenchmarkRecords(JSON.stringify([record('external')]),storage)).toBe(1);expect(readBenchmarkHistory(storage).at(-1)?.id).toBe('external');
    expect(()=>importBenchmarkRecords('{"bad":true}',storage)).toThrow();expect(()=>importBenchmarkRecords('[{"id":"bad","protocol":"x","results":[]}]',storage)).toThrow();
  });
});
