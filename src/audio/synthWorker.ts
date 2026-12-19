/// <reference lib="webworker" />
// CP04: procedural sound synthesis off the main thread. Renders PCM and transfers it back.
import {runSynthRequest,type SynthRequest} from './synthJobs';

const scope=self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage=(event:MessageEvent<SynthRequest>)=>{
  const result=runSynthRequest(event.data);
  scope.postMessage(result,result.data?[result.data.buffer]:[]);
};
