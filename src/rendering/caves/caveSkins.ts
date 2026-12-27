import type {Cave} from '../../world/caves';
import {gridHeight,type HeightGrid} from '../../terrain/heightGrid';
import {caveSkin,type CaveSkin} from './caveShape';

/** Starts on the rock of the caves at once. Without workers, or when one fails, the same work is done here when it is asked for. */
export function caveSkins(caves:readonly Cave[],ground:HeightGrid):()=>Promise<CaveSkin[]>{
  const here=()=>caves.map(cave=>caveSkin(cave,(x,z)=>gridHeight(ground,x,z)));if(typeof Worker==='undefined'||!caves.length)return async()=>here();
  const made=new Promise<CaveSkin[]|null>(done=>{try{const worker=new Worker(new URL('./cave.worker.ts',import.meta.url),{type:'module'}),end=(skins:CaveSkin[]|null)=>{worker.terminate();done(skins);};worker.onmessage=(event:MessageEvent<CaveSkin[]>)=>end(event.data);worker.onerror=()=>end(null);worker.onmessageerror=()=>end(null);worker.postMessage({caves,ground});}catch{done(null);}});
  return async()=>await made??here();
}
