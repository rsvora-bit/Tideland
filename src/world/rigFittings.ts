import {rigLayout,type Rig,type RigLayout,type RigRoom,type RigSide} from './rigPlan';

/** What hangs, stands and leaks on an oil rig besides its plan: pipes with valves, cabinets, tanks, tyres, lamps of the alarm, vents and the ventilation shafts of the large one.
 * Same local metres as `rigPlan.ts`. Nothing here is in a save, and nothing stands where a guard walks. */
export interface RigFitting{name:string;x:number;y:number;z:number;yaw?:number;pitch?:number;roll?:number;scale?:number;/** Width, height, depth of what is solid, standing on the floor. */solid?:readonly [number,number,number]}
export interface RigPipe{a:readonly [number,number,number];b:readonly [number,number,number];r:number;color:'navy'|'red'|'steel'}
/** A shaft along the north edge from a deck to the next one: a crouching body gets past the guards. `x0` is the grate below, `x1` the one above. */
export interface RigDuct{low:number;high:number;x0:number;x1:number}
export const DUCT={/** Middle of the grates: the line of the railing. */back:.07,wide:1.08,high:1.62,door:1,clear:1.46,half:.62} as const;
const LARGE_DUCTS:readonly RigDuct[]=[{low:2,high:3,x0:-4.6,x1:2.4},{low:4,high:5,x0:-5.2,x1:1.6}];
export const rigDucts=(r:Pick<Rig,'size'>):readonly RigDuct[]=>r.size==='large'?LARGE_DUCTS:[];
/** Height of the floor of a shaft at `x`. */
export function ductFloor(l:RigLayout,d:RigDuct,x:number):number{const y0=l.decks[d.low]!.y,y1=l.decks[d.high]!.y,a=d.x0+DUCT.half,b=d.x1-DUCT.half;return y0+(y1-y0)*Math.min(1,Math.max(0,(x-a)/(b-a)));}
/** Where the alarm lamps of the vault turn: along its deck and at the heads of the flights. */
export const RIG_ALARMS=[[-14.6,5,-8.2],[-6.4,5,-8.2],[3.4,5,3.4],[-17.4,4,5.6],[7.4,4,-.6],[-17.4,3,8.6],[17.4,2,-1]] as const;
/** Number painted by the flights: the small rig counts its landing. */
export const rigDeckLabel=(r:Pick<Rig,'size'>,level:number):number=>r.size==='large'?level:level+1;

type Stand=readonly [name:string,level:number,x:number,z:number,yaw:number];
const SIZE:Readonly<Record<string,readonly [number,number,number]>>={pressureTank:[.86,1.9,.86],drumPallet:[1.24,1.02,1.24],steamVent:[.36,1.2,.36]};
/** Things that stand on the decks, away from the ways. */
const STANDS:{small:readonly Stand[];large:readonly Stand[]}={
  small:[['pressureTank',1,12.2,-4.3,-Math.PI/2],['drumPallet',1,12.1,12.1,.03],['drumPallet',1,-12.1,12.1,1.6],['steamVent',1,-12.45,-4,Math.PI/2],['drumPallet',2,-6.5,6.25,0],['pressureTank',2,0,-12.35,0],['steamVent',2,12.45,-4.5,-Math.PI/2],['steamVent',3,4.45,1,-Math.PI/2]],
  large:[['pressureTank',1,1.2,-16.4,0],['drumPallet',1,17.9,-14,1.55],['drumPallet',1,17.95,-16,.04],['steamVent',1,-18.5,7,Math.PI/2],['drumPallet',1,-10.5,17.9,0],['pressureTank',2,18.2,-15.5,-Math.PI/2],['drumPallet',2,15.5,11.9,.02],['steamVent',2,-18.5,-4.4,Math.PI/2],['drumPallet',3,1.5,9.9,0],['steamVent',3,8.45,-7,-Math.PI/2],['pressureTank',4,8.3,-16.5,-Math.PI/2],['steamVent',4,8.45,.8,-Math.PI/2],['drumPallet',5,4,-15.8,0],['pressureTank',5,-17.8,-17,0],['steamVent',6,-18.45,-4,Math.PI/2]]};
const SIDE:Readonly<Record<RigSide,readonly [number,number]>>={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]};

/** Free places on the outer walls of a room, away from doors with their open leaves, windows and corners. */
function walls(l:RigLayout,r:RigRoom):{side:RigSide;at:number}[]{
  const out:{side:RigSide;at:number}[]=[];for(const side of ['south','west','east','north'] as const){const flat=side==='north'||side==='south',lo=(flat?r.x0:r.z0)+.75,hi=(flat?r.x1:r.z1)-.75;let last=-Infinity;
    for(let at=lo;at<=hi;at+=.25){if(at-last<2.3)continue;const free=r.openings.every(o=>o.side!==side||Math.abs(o.at-at)>o.w/2+(o.door?1.9:.75)),x=flat?at:side==='east'?r.x1:r.x0,z=flat?side==='south'?r.z1:r.z0:at,[sx,sz]=SIDE[side];
      if(!free||l.goods.some(g=>g.level===r.level&&Math.abs(g.x-x-sx*.4)<g.w/2+.6&&Math.abs(g.z-z-sz*.4)<g.d/2+.6)||l.rooms.some(o=>o!==r&&o.level===r.level&&x+sx>o.x0-.6&&x+sx<o.x1+.6&&z+sz>o.z0-.6&&z+sz<o.z1+.6))continue;out.push({side,at});last=at;}}
  return out;
}
export function rigFittings(rig:Pick<Rig,'size'>):{props:RigFitting[];pipes:RigPipe[]}{
  const l=rigLayout(rig),large=rig.size==='large',props:RigFitting[]=[],pipes:RigPipe[]=[],put=(name:string,x:number,y:number,z:number,o:Partial<RigFitting>={})=>{props.push({name,x,y,z,...o});},floor=(i:number)=>l.decks[i]!.y;
  // Mains below the first deck: risers out of the sea by the legs, elbows, and a valve half way. The side of the landing stays open for boats.
  const leg=l.legAt-.2,q=leg-l.legR-.32,y0=floor(1)-1.35,in_=leg-.62,riser=(x:number,z:number,yaw:number)=>{put('pipeElbow',x,y0,z,{yaw});pipes.push({a:[x,-2.2,z],b:[x,y0-.94,z],r:.17,color:'navy'});};
  {const y=y0+.47;riser(-q,-in_,0);riser(q,-in_,Math.PI);pipes.push({a:[-q+.94,y,-in_],b:[-.5,y,-in_],r:.17,color:'navy'},{a:[.5,y,-in_],b:[q-.94,y,-in_],r:.17,color:'navy'});put('valve',0,y,-in_,{yaw:Math.PI,scale:1.05});for(const x of [-q*.5,q*.5])put('flange',x,y,-in_,{roll:Math.PI/2,scale:1.7});
    for(const s of [-1,1]){riser(s*in_,-q,-Math.PI/2);riser(s*in_,q,Math.PI/2);pipes.push({a:[s*in_,y,-q+.94],b:[s*in_,y,-.5],r:.17,color:'navy'},{a:[s*in_,y,.5],b:[s*in_,y,q-.94],r:.17,color:'navy'});put('valve',s*in_,y,0,{yaw:s*Math.PI/2,scale:1.05});for(const z of [-q*.5,q*.5])put('flange',s*in_,y,z,{pitch:Math.PI/2,scale:1.7});}}
  // Flanges on the pipes that the plan already has under the first ceiling.
  for(const [z,r] of [[6.2,.14],[6.6,.10],[-3.9,.12]] as const)for(let x=-l.half+3;x<l.half-2;x+=large?6.2:5.1)put('flange',x+z*.12,floor(2)-.7,z,{roll:Math.PI/2,scale:r/.1});
  // A drain with a valve beside the posts at the corners of every deck.
  for(let i=2;i<l.decks.length;i++)for(const [k,[x,z]] of (l.pillars[i]??[]).slice(0,4).entries()){const f=floor(i-1),top=floor(i)-.24,dz=z!>0?-1:1,pz=z!+dz*.34;pipes.push({a:[x!,f,pz],b:[x!,f+.74,pz],r:.12,color:k%2?'red':'navy'},{a:[x!,f+1.74,pz],b:[x!,top,pz],r:.12,color:k%2?'red':'navy'});put('valve',x!,f+1.24,pz,{roll:Math.PI/2,yaw:dz>0?0:Math.PI});put('flange',x!,f+.10,pz,{scale:1.2});}
  // Trays with cables under the ceilings, along the way of the guards.
  for(let i=2;i<l.decks.length;i++){const d=l.decks[i]!,w=l.walk[i-1]!,z=w.z0+(large?1.4:.9);for(let x=d.x0+1.6;x<d.x1-1;x+=2)put('cableTray',x,d.y-.40,z);}
  // On the walls of the rooms: a cabinet, a hose, a cabinet.
  for(const r of l.rooms)for(const [i,s] of walls(l,r).entries()){if(i>(large?3:2))break;const [sx,sz]=SIDE[s.side],flat=sz!==0,x=flat?s.at:sx>0?r.x1+.045:r.x0-.045,z=flat?sz>0?r.z1+.045:r.z0-.045:s.at,yaw=Math.atan2(sx,sz);i%2?put('hoseReel',x,floor(r.level)+1.05,z,{yaw}):put('junctionBox',x,floor(r.level)+1.12,z,{yaw});}
  for(const [name,level,x,z,yaw] of large?STANDS.large:STANDS.small)put(name,x,floor(level),z,{yaw,solid:SIZE[name]!});
  // The landing: tyres on its outer side, posts for the ropes.
  {const d=l.decks[0]!;for(let x=d.x0+1.3;x<d.x1-.6;x+=1.7)put('fender',x,d.y-.06,d.z1+.12);for(const x of [d.x0+2.6,d.x1-2.2])put('bollard',x,d.y,d.z1-.42);}
  if(large)for(const [x,level,z] of RIG_ALARMS)put('beacon',x,floor(level)+3.55,z);
  return{props,pipes};
}
/** Mouths from which steam comes, with the way it blows. */
export const rigSteam=(rig:Pick<Rig,'size'>):{x:number;y:number;z:number;yaw:number}[]=>rigFittings(rig).props.filter(p=>p.name==='steamVent').map(p=>({x:p.x+Math.sin(p.yaw??0)*.34,y:p.y+.84,z:p.z+Math.cos(p.yaw??0)*.34,yaw:p.yaw??0}));
