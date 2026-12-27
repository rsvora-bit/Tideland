import type {Cave} from '../../world/caves';
import {gridHeight,type HeightGrid} from '../../terrain/heightGrid';
import {caveSkin} from './caveShape';
/** Works out the rock of the caves beside the main thread, which plants the forest meanwhile. */
self.onmessage=(event:MessageEvent<{caves:readonly Cave[];ground:HeightGrid}>)=>{
  const {caves,ground}=event.data,skins=caves.map(cave=>caveSkin(cave,(x,z)=>gridHeight(ground,x,z)));
  (self as unknown as {postMessage(message:unknown,transfer:Transferable[]):void}).postMessage(skins,skins.flatMap(s=>[s.positions.buffer,s.normals.buffer,s.reach.buffer]));
};
