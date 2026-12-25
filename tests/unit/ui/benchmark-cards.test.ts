import {describe,expect,it} from 'vitest';
import {benchmarkSceneCards,frameCurve,frameRange} from '../../../src/ui/benchmarkCharts';
const scene=(id:string,graph:number[],averageFps=60)=>({id,name:`<${id}>`,weather:'rain',timeOfDay:7.1,metrics:{averageFps,onePercentLow:averageFps-5,p95FrameMs:17,graph}});
describe('benchmark result cards',()=>{
  it('uses one scale for every scene, so a slow place looks slower',()=>{const range=frameRange([scene('a',[8,8,8]),scene('b',[30,30,30])]);expect(range.low).toBe(0);expect(range.high).toBeGreaterThan(30);const top=(html:string)=>Number(html.match(/polyline points="0\.0,([\d.]+)/)![1]);expect(top(frameCurve(scene('a',[8,8]),range,''))).toBeGreaterThan(top(frameCurve(scene('b',[30,30]),range,'')));});
  it('draws nothing instead of an empty chart when a scene has no frames',()=>{expect(frameCurve(scene('a',[]),frameRange([]),'')).toBe('');});
  it('marks the slowest place, shows its picture and escapes names',()=>{const html=benchmarkSceneCards([scene('a',[16,17]),scene('b',[20,21],48)],new Map([['b','data:x']]),false,kind=>kind);expect(html.match(/<li[ >]/g)).toHaveLength(2);expect(html.match(/data-slowest/g)).toHaveLength(1);expect(html).toContain('&lt;a&gt;');expect(html.match(/<img/g)).toHaveLength(1);expect(html).toContain('7:06 · rain');});
});
