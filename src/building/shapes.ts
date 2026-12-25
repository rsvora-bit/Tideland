import {BUILD} from '../config/balance';
import type {PieceType} from '../core/types';
/** Outlines and solid parts of the building pieces in their own space: x along the wall, y up, -z outwards (or up the stairs). */
const S=BUILD.SIZE,H=BUILD.WALL_HEIGHT,T=BUILD.THICKNESS,F=BUILD.FOUNDATION_HEIGHT,DW=BUILD.DOOR_WIDTH,DH=BUILD.DOOR_HEIGHT;
/** Distance from the middle of an equal-sided triangle to its edge. */
export const APOTHEM=S/(2*Math.sqrt(3));
export const WINDOW={WIDTH:1.2,SILL:.95,HEIGHT:1.05};
export const HATCH=1.1,LOW_WALL=.95,STEPS=12,RISE=H+T,RAMP_FOOT=-.12;
/** Deepest ground a pile may stand on, below the piece's own origin. */
export const PILE_DEPTH=3.2;
export type SolidBox=readonly [x:number,y:number,z:number,w:number,h:number,d:number];

export const GROUND_PIECES:ReadonlySet<PieceType>=new Set<PieceType>(['foundation','triFoundation','pileFoundation']);
export const DECK_PIECES:ReadonlySet<PieceType>=new Set<PieceType>(['floor','triFloor','hatchFloor','roof']);
export const WALL_PIECES:ReadonlySet<PieceType>=new Set<PieceType>(['wall','doorway','window','halfWall','lowWall','frame']);
/** Leaves that open, and the piece each of them hangs in. */
export const LEAF_FRAME:Partial<Record<PieceType,PieceType>>={door:'doorway',shutter:'window',hatch:'hatchFloor'};
export const opens=(piece:PieceType):boolean=>LEAF_FRAME[piece]!==undefined;
export const isTriangle=(piece:PieceType):boolean=>piece==='triFoundation'||piece==='triFloor';
/** Something a person can stand on. */
export const isWalkable=(piece:PieceType):boolean=>GROUND_PIECES.has(piece)||DECK_PIECES.has(piece)||piece==='stairs'||piece==='ramp';

export function pieceHeight(piece:PieceType):number{
  if(GROUND_PIECES.has(piece)||piece==='ramp')return F;
  if(DECK_PIECES.has(piece))return T;
  switch(piece){case 'halfWall':return H/2;case 'lowWall':return LOW_WALL;case 'hatch':return T+.06;case 'stairs':return RISE;case 'shutter':return WINDOW.SILL+WINDOW.HEIGHT;default:return H;}
}
export function pieceBase(piece:PieceType):number{return piece==='shutter'?WINDOW.SILL:0;}
const rect=(x:number,z:number):[number,number][]=>[[-x,-z],[x,-z],[x,z],[-x,z]];
export function outline(piece:PieceType):[number,number][]{
  if(isTriangle(piece))return [[-S/2,-APOTHEM],[S/2,-APOTHEM],[0,2*APOTHEM]];
  if(WALL_PIECES.has(piece))return rect(S/2,T/2);
  switch(piece){case 'door':return rect(DW/2,T/2);case 'shutter':return rect(WINDOW.WIDTH/2,T/2);case 'hatch':return rect(HATCH/2,HATCH/2);case 'stairs':return rect(S/2-.1,S/2-.1);default:return rect(S/2,S/2);}
}
/** Solid parts of every piece that does not open. A triangle is cut into strips, stairs and ramps into steps the player walks over. */
export function solidBoxes(piece:PieceType):SolidBox[]{
  const across=(x0:number,x1:number,y0:number,y1:number):SolidBox=>[(x0+x1)/2,(y0+y1)/2,0,x1-x0,y1-y0,T];
  if(isTriangle(piece)){
    const h=piece==='triFoundation'?F:T,n=10,depth=3*APOTHEM/n;
    return Array.from({length:n},(_,i)=>[0,h/2,-APOTHEM+(i+.5)*depth,S*(1-(i+.5)/n),h,depth] as const);
  }
  switch(piece){
    case 'foundation':return [[0,F/2,0,S,F,S]];
    case 'pileFoundation':return [[0,F-.11,0,S,.22,S]];
    case 'wall':return [[0,H/2,0,S,H,T]];
    case 'halfWall':return [[0,H/4,0,S,H/2,T]];
    case 'lowWall':return [[0,LOW_WALL/2,0,S,LOW_WALL,T]];
    case 'doorway':return [across(-S/2,-DW/2,0,H),across(DW/2,S/2,0,H),across(-DW/2,DW/2,DH,H)];
    case 'window':{const w=WINDOW.WIDTH/2,top=WINDOW.SILL+WINDOW.HEIGHT;return [across(-S/2,-w,0,H),across(w,S/2,0,H),across(-w,w,0,WINDOW.SILL),across(-w,w,top,H)];}
    case 'frame':return [across(-S/2,-S/2+.18,0,H),across(S/2-.18,S/2,0,H),across(-S/2+.18,S/2-.18,H-.2,H)];
    case 'floor':case 'roof':return [[0,T/2,0,S,T,S]];
    case 'hatchFloor':{const side=(S-HATCH)/2,c=HATCH/2+side/2;return [[-c,T/2,0,side,T,S],[c,T/2,0,side,T,S],[0,T/2,-c,HATCH,T,side],[0,T/2,c,HATCH,T,side]];}
    case 'stairs':{const depth=S/STEPS;return Array.from({length:STEPS},(_,i)=>{const top=(i+1)*RISE/STEPS,h=Math.min(top,.42);return [0,top-h/2,S/2-(i+.5)*depth,S-.24,h,depth] as const;});}
    case 'ramp':{const n=12,depth=S/n;return Array.from({length:n},(_,i)=>{const top=RAMP_FOOT+(i+1)*(F-RAMP_FOOT)/n;return [0,top-.2,S/2-(i+.5)*depth,S-.24,.4,depth] as const;});}
    default:return [];
  }
}
/** Stairs and ramps are walked as one even slope: corners of that solid, up towards -z. The steps are only what is seen and aimed at. */
export function slopeCorners(piece:PieceType):[number,number,number][]|null{
  if(piece!=='stairs'&&piece!=='ramp')return null;const x=(S-.24)/2,[foot,head]=piece==='stairs'?[.1,RISE]:[RAMP_FOOT+.03,F];
  return [-x,x].flatMap(side=>[[side,foot,S/2],[side,foot-.35,S/2],[side,head,-S/2],[side,head-.35,-S/2]] as [number,number,number][]);
}
