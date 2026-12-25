import type {Structure,StructureGrade,Vec3} from '../core/types';
import {DECK_PIECES,solidBoxes} from '../building/shapes';
import {structureGrade} from '../building/grades';
/** `closed` is the share of the sides with something in the way, 0 to 1. `cover` is the built roof overhead, if a piece of a base makes it. */
export interface Shelter {roof:boolean;closed:number;cover:StructureGrade|null}
export const OPEN_AIR:Shelter={roof:false,closed:0,cover:null};
const SIDES=12,REACH=7;
export function coverAbove(p:Vec3,structures:readonly Structure[]):StructureGrade|null{
  let best:Structure|null=null;
  for(const s of structures){
    if(!DECK_PIECES.has(s.pieceType)||s.position.y<p.y+1.2||s.position.y>p.y+9||best&&s.position.y>=best.position.y)continue;const dx=p.x-s.position.x,dz=p.z-s.position.z;if(Math.abs(dx)>2.2||Math.abs(dz)>2.2)continue;
    const c=Math.cos(s.rotation),n=Math.sin(s.rotation),x=dx*c-dz*n,z=dx*n+dz*c;if(solidBoxes(s.pieceType).some(([bx,,bz,w,,d])=>Math.abs(x-bx)<=w/2+.03&&Math.abs(z-bz)<=d/2+.03))best=s;
  }
  return best&&structureGrade(best);
}
export function shelterAt(p:Vec3,structures:readonly Structure[],roofed:()=>boolean,clearance:(from:Vec3,dx:number,dz:number,max:number)=>number):Shelter{
  const cover=coverAbove(p,structures);if(!cover&&!roofed())return OPEN_AIR;
  // At chest height, so that a railing or a low wall does not pass for a room.
  let shut=0;for(let i=0;i<SIDES;i++){const a=i*2*Math.PI/SIDES;if(clearance({x:p.x,y:p.y+1.35,z:p.z},Math.sin(a),Math.cos(a),REACH)<REACH)shut++;}
  return {roof:true,closed:shut/SIDES,cover};
}
