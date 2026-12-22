export function evaluatePerformanceBudget(observation,budget){
  const checks=[];
  const check=(name,pass,actual,limit)=>checks.push({name,pass:!!pass,actual,limit});
  const fixture=budget.fixture,limits=budget.budgets,gpu=observation.gpuTiming??{},renderer=observation.device?.renderer??'',estimate=observation.rendererMemory?.sceneTextureEstimate;
  check('Apple M5 ANGLE Metal renderer',new RegExp(budget.rendererPattern).test(renderer),renderer,budget.rendererPattern);
  check('fixed seed',observation.seed===fixture.seed,observation.seed,fixture.seed);
  check('fixed spawn view',observation.viewpoint==='spawn',observation.viewpoint,'spawn');
  check('High preset',observation.preset===fixture.preset,observation.preset,fixture.preset);
  check('VSync disabled',observation.vsync===fixture.vsync,observation.vsync,fixture.vsync);
  const resolution=observation.postFX?.aoParameters?.resolution;
  check('render resolution',Array.isArray(resolution)&&resolution.join('x')===fixture.resolution,resolution??null,fixture.resolution);
  check('device pixel ratio',observation.device?.dpr===fixture.dpr,observation.device?.dpr??null,fixture.dpr);
  const browser=typeof observation.device?.browser==='string'?observation.device.browser:typeof observation.browser==='string'?observation.browser:'';
  check('Chrome browser',/Chrome\//.test(browser),browser||null,'Chrome user agent');
  check('sample window',Number.isInteger(observation.sampleFrames)&&observation.sampleFrames>=fixture.minimumFrames,observation.sampleFrames,`>= ${fixture.minimumFrames}`);
  check('GPU timer window valid',gpu.supported===true&&gpu.valid===true&&gpu.state==='valid'&&gpu.sampleCount>=30&&gpu.droppedDelta===0&&gpu.disjointDelta===0,{supported:gpu.supported,valid:gpu.valid,state:gpu.state,sampleCount:gpu.sampleCount,droppedDelta:gpu.droppedDelta,disjointDelta:gpu.disjointDelta},'supported; >=30 samples; no drops/disjoint');
  check('GPU p50',Number.isFinite(gpu.p50Ms)&&gpu.p50Ms<=limits.gpuP50MsMax,gpu.p50Ms,`<= ${limits.gpuP50MsMax} ms`);
  check('GPU p95',Number.isFinite(gpu.p95Ms)&&gpu.p95Ms<=limits.gpuP95MsMax,gpu.p95Ms,`<= ${limits.gpuP95MsMax} ms`);
  check('draw calls',Number.isFinite(observation.drawCalls)&&observation.drawCalls<=limits.drawCallsMax,observation.drawCalls,`<= ${limits.drawCallsMax}`);
  check('triangles',Number.isFinite(observation.triangles)&&observation.triangles<=limits.trianglesMax,observation.triangles,`<= ${limits.trianglesMax}`);
  check('complete scene texture estimate',estimate?.complete===true&&estimate.scope==='scene-material-textures'&&Number.isFinite(estimate.estimatedBytes)&&estimate.estimatedBytes<=limits.sceneTextureEstimateBytesMax,estimate??null,`complete estimate <= ${limits.sceneTextureEstimateBytesMax} decoded bytes`);
  check('menu readiness',Number.isFinite(observation.menuReadyMs)&&observation.menuReadyMs<=limits.menuReadyMsMax,observation.menuReadyMs,`<= ${limits.menuReadyMsMax} ms`);
  check('prepared world entry',Number.isFinite(observation.inGameStartupMs)&&observation.inGameStartupMs<=limits.inGameStartupMsMax,observation.inGameStartupMs,`<= ${limits.inGameStartupMsMax} ms`);
  // An earlier limit kept for comparison. It is reported and never decides the result.
  const p95Reference=budget.reference?.gpuP95Ms,reference=Number.isFinite(p95Reference)?{gpuP95Ms:p95Reference,within:Number.isFinite(gpu.p95Ms)&&gpu.p95Ms<=p95Reference}:null;
  return{profile:budget.id,pass:checks.every(item=>item.pass),checks,informational:{reference,rafP95FrameMs:observation.rafP95FrameMs??null,rafOnePercentLow:observation.rafOnePercentLow??null,note:'RAF metrics are informational and do not substitute for GPU timer results.'}};
}
