import {describe,expect,it} from 'vitest';
import {evaluatePerformanceBudget} from '../../../src/benchmark/performanceBudget.js';

const budget={id:'fixture',rendererPattern:'ANGLE.*Metal.*Apple M5',fixture:{seed:731942,preset:'high',vsync:false,minimumFrames:480,resolution:'1280x720',dpr:1},budgets:{gpuP50MsMax:11.5,gpuP95MsMax:12.5,drawCallsMax:550,trianglesMax:2600000,sceneTextureEstimateBytesMax:33554432,menuReadyMsMax:5500,inGameStartupMsMax:350}};

const baseline={seed:731942,viewpoint:'spawn',preset:'high',vsync:false,sampleFrames:640,browser:{headless:false,angle:'metal',renderer:'ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)'},device:{renderer:'ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)',vendor:'Google Inc. (Apple)',browser:'Mozilla/5.0 Chrome/159.0.0.0 Safari/537.36',dpr:1,anisotropy:16},postFX:{aoParameters:{resolution:[1280,720]}},gpuTiming:{supported:true,valid:true,state:'valid',p50Ms:8.933499,p95Ms:9.597333,sampleCount:40,droppedDelta:0,disjointDelta:0},drawCalls:484,triangles:2318110,rendererMemory:{sceneTextureEstimate:{complete:true,scope:'scene-material-textures',estimatedBytes:27262076}},menuReadyMs:4628,inGameStartupMs:205,rafP95FrameMs:8.9,rafOnePercentLow:102};

describe('M5 High spawn performance budget',()=>{
  it('accepts a matched measurement that meets every measured-resource and GPU gate',()=>{
    const result=evaluatePerformanceBudget(baseline,budget);expect(result.pass).toBe(true);expect(result.checks.every(check=>check.pass)).toBe(true);expect(result.informational.rafP95FrameMs).toBe(8.9);
  });
  it('does not use RAF timing to replace unsupported GPU timer queries',()=>{
    const result=evaluatePerformanceBudget({...baseline,gpuTiming:{...baseline.gpuTiming,supported:false,valid:false,state:'unsupported'},rafP95FrameMs:1},budget);expect(result.pass).toBe(false);expect(result.checks.find(check=>check.name==='GPU timer window valid')?.pass).toBe(false);
  });
  it('rejects a scene texture estimate that is incomplete or over budget',()=>{
    const incomplete=evaluatePerformanceBudget({...baseline,rendererMemory:{sceneTextureEstimate:{...baseline.rendererMemory.sceneTextureEstimate,complete:false}}},budget);expect(incomplete.checks.find(check=>check.name==='complete scene texture estimate')?.pass).toBe(false);
    const over=evaluatePerformanceBudget({...baseline,rendererMemory:{sceneTextureEstimate:{...baseline.rendererMemory.sceneTextureEstimate,estimatedBytes:34000000}}},budget);expect(over.checks.find(check=>check.name==='complete scene texture estimate')?.pass).toBe(false);
  });
  it('rejects mismatched scene settings instead of comparing different fixtures',()=>{
    const result=evaluatePerformanceBudget({...baseline,seed:42,vsync:true},budget);expect(result.pass).toBe(false);expect(result.checks.find(check=>check.name==='fixed seed')?.pass).toBe(false);expect(result.checks.find(check=>check.name==='VSync disabled')?.pass).toBe(false);
  });
  it('rejects a different render resolution or device pixel ratio',()=>{
    const result=evaluatePerformanceBudget({...baseline,postFX:{aoParameters:{resolution:[1920,1080]}},device:{...baseline.device,dpr:2}},budget);expect(result.pass).toBe(false);expect(result.checks.find(check=>check.name==='render resolution')?.pass).toBe(false);expect(result.checks.find(check=>check.name==='device pixel ratio')?.pass).toBe(false);
  });
  it('reports the earlier p95 limit without letting it decide the result',()=>{
    const measured=(p95Ms:number)=>evaluatePerformanceBudget({...baseline,gpuTiming:{...baseline.gpuTiming,p95Ms}},{...budget,budgets:{...budget.budgets,gpuP95MsMax:14.5},reference:{gpuP95Ms:12.5}});
    expect(measured(13).pass).toBe(true);expect(measured(13).informational.reference).toEqual({gpuP95Ms:12.5,within:false});expect(measured(12).informational.reference?.within).toBe(true);
    expect(measured(14.6).pass).toBe(false);expect(evaluatePerformanceBudget(baseline,budget).informational.reference).toBeNull();
  });
});
