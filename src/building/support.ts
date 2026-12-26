import {BUILD} from '../config/balance';
import type {PieceType,Structure,Vec3} from '../core/types';
import {APOTHEM,DECK_PIECES,GROUND_PIECES,isTriangle,pieceHeight,WALL_PIECES} from './shapes';
/**
 * How well every piece is held. The load comes up from the ground: a foundation holds fully, a wall passes on most of it,
 * a floor hanging on the edge of another floor only half. The best way to the ground counts, so the order of building never matters.
 */
export const MIN_SUPPORT=.12;
const WALL=.92,DECK=.86,OVERHANG=.5;
const S=BUILD.SIZE,T=BUILD.THICKNESS,F=BUILD.FOUNDATION_HEIGHT;
type Piece=Pick<Structure,'pieceType'|'position'|'rotation'>;
type Joint={key:string;role:'top'|'foot'|'edge'};
const key=(p:Vec3):string=>`${Math.round(p.x*8)},${Math.round(p.y*8)},${Math.round(p.z*8)}`;
/** Rounding splits points that fall on a border: neighbours in space are looked up in every cell within reach. */
const reach=(p:Vec3):string[]=>{const out=new Set<string>();for(const x of [-.05,.05])for(const y of [-.05,.05])for(const z of [-.05,.05])out.add(key({x:p.x+x,y:p.y+y,z:p.z+z}));return [...out];};
function at(piece:Piece,x:number,y:number,z:number):Vec3{const c=Math.cos(piece.rotation),s=Math.sin(piece.rotation);return {x:piece.position.x+x*c+z*s,y:piece.position.y+y,z:piece.position.z-x*s+z*c};}
function edges(piece:Piece,y:number):Vec3[]{
  const n=isTriangle(piece.pieceType)?3:4,r=n===3?APOTHEM:S/2;
  return Array.from({length:n},(_,i)=>{const yaw=i*2*Math.PI/n;return at(piece,-Math.sin(yaw)*r,y,-Math.cos(yaw)*r);});
}
/** Where a piece meets others: what stands on it (top), what it stands on (foot) and the rim of a deck (edge). */
function joints(piece:Piece):{role:Joint['role'];point:Vec3}[]{
  const type=piece.pieceType;
  if(GROUND_PIECES.has(type))return edges(piece,F).map(point=>({role:'top' as const,point}));
  if(DECK_PIECES.has(type))return [...edges(piece,T).map(point=>({role:'top' as const,point})),...edges(piece,0).map(point=>({role:'edge' as const,point}))];
  if(WALL_PIECES.has(type))return [{role:'foot',point:at(piece,0,0,0)},...type==='lowWall'?[]:[{role:'top' as const,point:at(piece,0,pieceHeight(type),0)}]];
  return [];
}
const pass=(from:PieceType,fromRole:Joint['role'],to:PieceType,toRole:Joint['role']):number=>{
  if(fromRole==='top'&&toRole==='foot'&&WALL_PIECES.has(to))return WALL;
  if(fromRole==='top'&&toRole==='edge'&&WALL_PIECES.has(from))return DECK;
  if(fromRole==='edge'&&toRole==='edge')return OVERHANG;
  return 0;
};
function byJoint(structures:readonly Structure[]):Map<string,{piece:Structure;role:Joint['role']}[]>{
  const map=new Map<string,{piece:Structure;role:Joint['role']}[]>();
  for(const piece of structures)for(const {role,point} of joints(piece)){const k=key(point),list=map.get(k);if(list)list.push({piece,role});else map.set(k,[{piece,role}]);}
  return map;
}
function solve(structures:readonly Structure[]):{values:Map<string,number>;map:ReturnType<typeof byJoint>}{
  const map=byJoint(structures),values=new Map<string,number>(),byId=new Map(structures.map(piece=>[piece.id,piece])),hung=new Map<string,Structure[]>();let front:Structure[]=[];
  for(const piece of structures){
    if(GROUND_PIECES.has(piece.pieceType)){values.set(piece.id,1);front.push(piece);}
    // Doors, shutters, hatches, stairs and ramps are carried by the piece they are fixed to.
    else if(!joints(piece).length&&piece.parentId&&byId.has(piece.parentId)){const list=hung.get(piece.parentId);if(list)list.push(piece);else hung.set(piece.parentId,[piece]);}
  }
  while(front.length){
    const next=new Set<Structure>(),raise=(piece:Structure,value:number)=>{if(value>(values.get(piece.id)??0)+1e-9){values.set(piece.id,value);next.add(piece);}};
    for(const piece of front){
      const value=values.get(piece.id)!;for(const child of hung.get(piece.id)??[])raise(child,value);
      for(const {role,point} of joints(piece))for(const k of reach(point))for(const other of map.get(k)??[])if(other.piece!==piece){const share=pass(piece.pieceType,role,other.piece.pieceType,other.role);if(share)raise(other.piece,value*share);}
    }
    front=[...next];
  }
  return {values,map};
}
let last:{structures:readonly Structure[];length:number;tail?:string;result:ReturnType<typeof solve>}|undefined;
const solved=(structures:readonly Structure[])=>{const tail=structures.at(-1)?.id;if(!last||last.structures!==structures||last.length!==structures.length||last.tail!==tail)last={structures,length:structures.length,...tail?{tail}:{},result:solve(structures)};return last.result;};
/** Support of every standing piece, 0 to 1. A piece with no way to the ground is not in the map. */
export const supportValues=(structures:readonly Structure[]):Map<string,number>=>solve(structures).values;
/** Support a new piece would get where the preview shows it. */
export function supportOf(candidate:Piece&{parentId?:string},structures:readonly Structure[]):number{
  if(GROUND_PIECES.has(candidate.pieceType))return 1;
  const {values,map}=solved(structures),points=joints(candidate);if(!points.length)return candidate.parentId?values.get(candidate.parentId)??0:0;
  let best=0;for(const {role,point} of points)for(const k of reach(point))for(const other of map.get(k)??[])best=Math.max(best,(values.get(other.piece.id)??0)*pass(other.piece.pieceType,other.role,candidate.pieceType,role));
  return best;
}
