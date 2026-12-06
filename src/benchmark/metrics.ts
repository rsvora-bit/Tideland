export const BENCHMARK_PROTOCOL = 'tideland-cinematic';
export const BENCHMARK_PROTOCOL_VERSION = 1;

export interface FrameSummary {
  frames: number;
  averageFps: number;
  minimumFps: number;
  maximumFps: number;
  onePercentLow: number;
  p95FrameMs: number;
  averageFrameMs: number;
  graph: number[];
}

export function summarizeFrames(samples: readonly number[], graphPoints = 120, maxFrameMs = 1000): FrameSummary {
  const chronological = samples.filter(value => Number.isFinite(value) && value > 0 && value <= maxFrameMs);
  if (!chronological.length) return {frames:0,averageFps:0,minimumFps:0,maximumFps:0,onePercentLow:0,p95FrameMs:0,averageFrameMs:0,graph:[]};
  const valid=chronological.slice().sort((a,b)=>a-b),sum=valid.reduce((total,value)=>total+value,0), slowest=valid.slice().sort((a,b)=>b-a), lowCount=Math.max(1,Math.ceil(valid.length*.01));
  const averageFrameMs=sum/valid.length;
  const downsampled=Array.from({length:Math.min(graphPoints,chronological.length)},(_,index)=>{
    const start=Math.floor(index*chronological.length/Math.min(graphPoints,chronological.length));
    const end=Math.max(start+1,Math.floor((index+1)*chronological.length/Math.min(graphPoints,chronological.length)));
    return Math.round(chronological.slice(start,end).reduce((a,b)=>a+b,0)/(end-start)*100)/100;
  });
  return {frames:valid.length,averageFps:1000/averageFrameMs,minimumFps:1000/Math.max(...valid),maximumFps:1000/Math.min(...valid),onePercentLow:1000/(slowest.slice(0,lowCount).reduce((a,b)=>a+b,0)/lowCount),p95FrameMs:valid[Math.min(valid.length-1,Math.ceil(valid.length*.95)-1)]!,averageFrameMs,graph:downsampled};
}

export function compatibleBenchmark(a: Record<string,unknown>, b: Record<string,unknown>): boolean {
  return a.protocol===b.protocol && a.protocolVersion===b.protocolVersion && a.sceneIds===b.sceneIds && a.width===b.width && a.height===b.height && a.pixelRatio===b.pixelRatio && a.settings===b.settings && a.renderer===b.renderer;
}
