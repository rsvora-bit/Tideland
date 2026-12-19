import {CUES} from './cues';
import {hashString} from './spatial';
import {renderLoop,renderOneShot,type LoopKind} from './synth';

/** A synthesis request: one cue variation or one loop buffer at the context sample rate. */
export type SynthRequest={id:number;type:'cue';cueId:string;index:number;sampleRate:number}|{id:number;type:'loop';kind:LoopKind;sampleRate:number};
export interface SynthResult{id:number;data:Float32Array<ArrayBuffer>|null;ms:number}

/** Seeds are derived from the cue id and variation, so main-thread and worker renders are identical. */
export function cueSeed(cueId:string,index:number){return hashString(`${cueId}#${index}`);}
export function loopSeed(kind:LoopKind){return hashString(`loop:${kind}`);}

/** Pure render of a request; shared by the worker and the main-thread fallback. */
export function runSynthRequest(request:SynthRequest):SynthResult{
  const started=performance.now();
  if(request.type==='loop')return {id:request.id,data:renderLoop(request.kind,request.sampleRate,loopSeed(request.kind)),ms:performance.now()-started};
  const cue=CUES[request.cueId];
  if(!cue||request.index<0||request.index>=cue.variations)return {id:request.id,data:null,ms:0};
  return {id:request.id,data:renderOneShot(cue.recipe,request.sampleRate,cueSeed(request.cueId,request.index)),ms:performance.now()-started};
}
