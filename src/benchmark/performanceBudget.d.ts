export interface PerformanceBudgetObservation {
  seed?:number;viewpoint?:string;preset?:string;vsync?:boolean;sampleFrames?:number;drawCalls?:number;triangles?:number;menuReadyMs?:number;inGameStartupMs?:number;rafP95FrameMs?:number;rafOnePercentLow?:number;browser?:string|{headless?:boolean;angle?:string;renderer?:string};
  device?:{renderer?:string;dpr?:number;browser?:string};
  postFX?:{aoParameters?:{resolution?:number[]}};
  gpuTiming?:{supported?:boolean;valid?:boolean;state?:string;p50Ms?:number;p95Ms?:number;sampleCount?:number;droppedDelta?:number;disjointDelta?:number};
  rendererMemory?:{sceneTextureEstimate?:{complete?:boolean;scope?:string;estimatedBytes?:number}};
}
export interface PerformanceBudget {id:string;rendererPattern:string;fixture:{seed:number;preset:string;vsync:boolean;minimumFrames:number;resolution:string;dpr:number};budgets:{gpuP50MsMax:number;gpuP95MsMax:number;drawCallsMax:number;trianglesMax:number;sceneTextureEstimateBytesMax:number;menuReadyMsMax:number;inGameStartupMsMax:number};reference?:{gpuP95Ms:number;note?:string}}
export function evaluatePerformanceBudget(observation:PerformanceBudgetObservation,budget:PerformanceBudget):{profile:string;pass:boolean;checks:{name:string;pass:boolean;actual:unknown;limit:unknown}[];informational:{reference:{gpuP95Ms:number;within:boolean}|null;rafP95FrameMs:number|null;rafOnePercentLow:number|null;note:string}};
