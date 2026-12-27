import {CUES,cueLevel} from './cues';
import {hashString} from './spatial';
import {renderLoop,renderOneShot,setLoudness,type SynthLoop} from './synth';

/** A synthesis request: one cue variation or one loop buffer at the context sample rate. */
export type SynthRequest={id:number;type:'cue';cueId:string;index:number;sampleRate:number}|{id:number;type:'loop';kind:SynthLoop;sampleRate:number};
export interface SynthResult{id:number;data:Float32Array<ArrayBuffer>|null;ms:number}

/** Seeds are derived from the cue id and variation, so main-thread and worker renders are identical. */
export function cueSeed(cueId:string,index:number){return hashString(`${cueId}#${index}`);}
export function loopSeed(kind:SynthLoop){return hashString(`loop:${kind}`);}

/** Pure render of a request; shared by the worker and the main-thread fallback. */
export function runSynthRequest(request:SynthRequest):SynthResult{
  const started=performance.now();
  if(request.type==='loop')return {id:request.id,data:renderLoop(request.kind,request.sampleRate,loopSeed(request.kind)),ms:performance.now()-started};
  const cue=CUES[request.cueId];
  if(!cue||request.index<0||request.index>=cue.variations)return {id:request.id,data:null,ms:0};
  const data=renderOneShot(cue.takes?.[request.index%cue.takes.length]??cue.recipe,request.sampleRate,cueSeed(request.cueId,request.index)),level=cueLevel(request.cueId);
  return {id:request.id,data:level===undefined?data:setLoudness(data,request.sampleRate,level),ms:performance.now()-started};
}
