export const BENCHMARK_PROTOCOL = 'tideland-cinematic';
export const BENCHMARK_PROTOCOL_VERSION = 6;
export const QUICK_BENCHMARK_PROTOCOL='tideland-quick';
export const QUICK_BENCHMARK_PROTOCOL_VERSION=5;

export interface FrameSummary {
  frames: number;
  averageFps: number;
  minimumFps: number;
  maximumFps: number;
  onePercentLow: number;
  p95FrameMs: number;
  /** Since v0.22; older records do not have these two. */
  p99FrameMs?: number;
  /** The five longest frames, longest first. */
  worstFramesMs?: number[];
  averageFrameMs: number;
  graph: number[];
}

/**
 * Time between two measured frames. With VSync the browser's own frame time is exact. Without it, spare frames share the clock of the
 * next refresh, so their stamps can be equal and would hide frames or give millions of FPS; there the real clock is used.
 */
export const frameInterval=(vsync:boolean,previous:{stamp:number;clock:number},now:{stamp:number;clock:number}):number=>vsync?now.stamp-previous.stamp:now.clock-previous.clock;

export function summarizeFrames(samples: readonly number[], graphPoints = 240): FrameSummary {
  // Keep every real frame interval. Severe interruptions invalidate the run
  // before aggregation; ordinary slow frames must remain visible in the data.
  const chronological = samples.filter(value => Number.isFinite(value) && value > 0);
  if (!chronological.length) return {frames:0,averageFps:0,minimumFps:0,maximumFps:0,onePercentLow:0,p95FrameMs:0,p99FrameMs:0,worstFramesMs:[],averageFrameMs:0,graph:[]};
  const valid=chronological.slice().sort((a,b)=>a-b),sum=valid.reduce((total,value)=>total+value,0), slowest=valid.slice().sort((a,b)=>b-a), lowCount=Math.max(1,Math.ceil(valid.length*.01));
  const averageFrameMs=sum/valid.length;
  const downsampled=Array.from({length:Math.min(graphPoints,chronological.length)},(_,index)=>{
    const start=Math.floor(index*chronological.length/Math.min(graphPoints,chronological.length));
    const end=Math.max(start+1,Math.floor((index+1)*chronological.length/Math.min(graphPoints,chronological.length)));
    return Math.round(chronological.slice(start,end).reduce((a,b)=>a+b,0)/(end-start)*100)/100;
  });
  return {frames:valid.length,averageFps:1000/averageFrameMs,minimumFps:1000/Math.max(...valid),maximumFps:1000/Math.min(...valid),onePercentLow:1000/(slowest.slice(0,lowCount).reduce((a,b)=>a+b,0)/lowCount),p95FrameMs:valid[Math.min(valid.length-1,Math.ceil(valid.length*.95)-1)]!,p99FrameMs:valid[Math.min(valid.length-1,Math.ceil(valid.length*.99)-1)]!,worstFramesMs:slowest.slice(0,5).map(v=>Math.round(v*100)/100),averageFrameMs,graph:downsampled};
}

export function compatibleBenchmark(a: Record<string,unknown>, b: Record<string,unknown>): boolean {
  const keys=['protocol','protocolVersion','sceneIds','width','height','pixelRatio','settings','renderer','mode','seed','routeVersion','measurementType','browser','hardwareSignature'] as const;
  const performanceEligible=(run:Record<string,unknown>)=>run.qaOnly!==true&&run.validity!=='QA ONLY'&&run.classification!=='software-qa'&&run.rendererClass!=='software';
  return keys.every(key=>a[key]===b[key])&&performanceEligible(a)&&performanceEligible(b);
}

export interface BenchmarkComparison {
  averageFpsChangePct:number;
  averageFrameMsChangePct:number;
  onePercentLowChangePct:number;
  p95FrameMsChangePct:number;
  scenes:{id:string;name:string;averageFpsChangePct:number;onePercentLowChangePct:number;p95FrameMsChangePct:number}[];
}
const change=(next:number,previous:number)=>previous>0?Number(((next-previous)/previous*100).toFixed(2)):0;
export function compareBenchmarks(previous:Record<string,any>,next:Record<string,any>):BenchmarkComparison|null{
  if(!compatibleBenchmark(previous,next)||!previous.summary||!next.summary||!Array.isArray(previous.results)||!Array.isArray(next.results))return null;
  const sceneKey=(result:any)=>String(result.id??result.name),previousScenes=new Map((previous.results as any[]).map(result=>[sceneKey(result),result]));
  const scenes=(next.results as any[]).map(result=>{const id=sceneKey(result),before=previousScenes.get(id);return before?{id,name:result.name,averageFpsChangePct:change(result.metrics.averageFps,before.metrics.averageFps),onePercentLowChangePct:change(result.metrics.onePercentLow,before.metrics.onePercentLow),p95FrameMsChangePct:change(result.metrics.p95FrameMs,before.metrics.p95FrameMs)}:null;}).filter((value):value is NonNullable<typeof value>=>value!==null);
  if(scenes.length!==(next.results as any[]).length||scenes.length!==(previous.results as any[]).length)return null;
  return {averageFpsChangePct:change(next.summary.averageFps,previous.summary.averageFps),averageFrameMsChangePct:change(next.summary.averageFrameMs,previous.summary.averageFrameMs),onePercentLowChangePct:change(next.summary.onePercentLow,previous.summary.onePercentLow),p95FrameMsChangePct:change(next.summary.p95FrameMs,previous.summary.p95FrameMs),scenes};
}
