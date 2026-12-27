import {randomSource} from './noise';
import type {ContainerKind} from '../rendering/lootContainers';
import type {ItemId,ItemStack} from '../core/types';
import type {ContainerSpot} from '../survival/containers';
import type {Lab} from './labPlan';

/** The small oil rig: where it stands and how it is laid out. The picture, the solids, the guards, the loot and the map all come from this plan.
 * Local metres: +Z looks at the island and the boat landing, heights are above the sea. */
export interface Rig{id:string;x:number;z:number;yaw:number;/** Lowest and highest bed below it. */bed:readonly [number,number]}
export interface RigDeck{level:number;y:number;x0:number;x1:number;z0:number;z1:number}
export type RigSide='north'|'south'|'east'|'west';
/** An opening in a wall: its middle along the wall, width, and heights above the floor. */
export interface RigOpening{side:RigSide;at:number;w:number;y0:number;y1:number;door?:boolean;locked?:boolean}
export interface RigRoom{id:'generator'|'cabin'|'control'|'workshop';level:number;x0:number;x1:number;z0:number;z1:number;h:number;openings:readonly RigOpening[]}
/** A flight outside a deck: from its lower to its upper end. */
export interface RigStair{x0:number;z0:number;y0:number;x1:number;z1:number;y1:number}
export interface RigPad{y:number;x0:number;x1:number;z0:number;z1:number;/** Side on which the deck or a flight joins, so no railing there. */open:readonly RigSide[]}
export interface RigLoot{id:string;kind:ContainerKind;x:number;y:number;z:number;yaw:number}
export interface RigPost{id:string;archetype:'scavenger'|'lookout'|'guard';level:number;x:number;z:number}
export const RIG={STAIR:1.4,RAIL:1.1,LEG:.8,LEG_AT:11.9,DOOR:1.2,DOOR_H:2.2} as const;
export const RIG_DECKS:readonly RigDeck[]=[
  {level:0,y:1.4,x0:-8,x1:3,z0:13.2,z1:18},
  {level:1,y:5.8,x0:-13,x1:13,z0:-13,z1:13},
  {level:2,y:10.6,x0:-13,x1:13,z0:-13,z1:7},
  {level:3,y:15.2,x0:-13,x1:5,z0:-13,z1:5},
];
export const rigFloor=(level:number):number=>RIG_DECKS[level]!.y;
const door=(side:RigSide,at:number,locked=false):RigOpening=>({side,at,w:RIG.DOOR,y0:0,y1:RIG.DOOR_H,door:true,...(locked?{locked:true}:{})}),pane=(side:RigSide,at:number,w=1.6):RigOpening=>({side,at,w,y0:1.05,y1:2.15});
export const RIG_ROOMS:readonly RigRoom[]=[
  {id:'generator',level:1,x0:-11,x1:-4,z0:-11,z1:-4,h:3.2,openings:[door('south',-7.5)]},
  {id:'cabin',level:1,x0:2,x1:10,z0:-11,z1:-5,h:3,openings:[door('south',4),pane('south',7.6,2),pane('east',-8)]},
  {id:'control',level:2,x0:-11,x1:-3,z0:-11,z1:-4.5,h:3.2,openings:[door('south',-4.6,true),pane('south',-8.6,2.6),pane('west',-7.8,3),pane('north',-7,3.4)]},
  {id:'workshop',level:2,x0:6,x1:12,z0:-11.5,z1:-5.5,h:3,openings:[door('west',-8.2),pane('north',9,2)]},
];
/** The first one leads out of the water, for swimmers. */
export const RIG_STAIRS:readonly RigStair[]=[
  {x0:7.4,z0:16,y0:-1.7,x1:3,z1:16,y1:1.4},
  {x0:-6,z0:14.1,y0:1.4,x1:0,z1:14.1,y1:5.8},
  {x0:13.9,z0:6,y0:5.8,x1:13.9,z1:-.6,y1:10.6},
  {x0:-13.9,z0:4.3,y0:10.6,x1:-13.9,z1:-2,y1:15.2},
];
export const RIG_PADS:readonly RigPad[]=[
  {y:5.8,x0:0,x1:2.2,z0:13,z1:14.9,open:['north','west']},
  {y:5.8,x0:13,x1:14.7,z0:6,z1:8,open:['west','north']},
  {y:10.6,x0:13,x1:14.7,z0:-2.6,z1:-.6,open:['west','south']},
  {y:10.6,x0:-14.7,x1:-13,z0:4.3,z1:6.3,open:['east','north']},
  {y:15.2,x0:-14.7,x1:-13,z0:-4,z1:-2,open:['east','south']},
];
/** Foot of the drilling tower, the crane and the start of the flare boom. */
export const RIG_TOWER={x:8.2,z:2.6,half:2.5,level:2,top:35},RIG_CRANE={x:-9.5,z:10,level:1,r:.75},RIG_FLARE={from:[12.6,10.3,-12.6],to:[22,22,-22]} as const;
export const RIG_TANKS=[{x:9.6,z:10,r:1.6,h:3.6},{x:5.6,z:10.4,r:1.6,h:3.6}] as const;
/** The part of each deck that stays free of furniture, where its guards walk. */
export const RIG_WALK:Readonly<Record<number,{x0:number;x1:number;z0:number;z1:number}>>={1:{x0:-12,x1:12,z0:-3.2,z1:5.4},2:{x0:-12,x1:4.6,z0:-3.6,z1:5.4},3:{x0:-11.5,x1:2.5,z0:-11,z1:3}};
/** Boxes that stand on the decks: middle, size. All are solid. */
export const RIG_GOODS:readonly {level:number;x:number;z:number;w:number;h:number;d:number;what:'crate'|'container'|'pipes'|'mud'}[]=[
  {level:1,x:-1.2,z:-9.6,w:2.2,h:1.2,d:2.6,what:'crate'},{level:1,x:0,z:8.6,w:6,h:2.5,d:2.4,what:'container'},{level:1,x:-4.6,z:11.2,w:2.4,h:1.2,d:1.8,what:'crate'},
  {level:2,x:1.4,z:-9.6,w:4.4,h:.9,d:1.6,what:'pipes'},{level:2,x:1.4,z:-7.2,w:4.4,h:1.5,d:1.8,what:'mud'},{level:3,x:3.6,z:-6.8,w:1.4,h:1.1,d:2,what:'crate'},
];

type Place=Pick<Rig,'x'|'z'|'yaw'>;
const turned=(r:Place,lx:number,lz:number)=>({x:r.x+lx*Math.cos(r.yaw)+lz*Math.sin(r.yaw),z:r.z-lx*Math.sin(r.yaw)+lz*Math.cos(r.yaw)});
export function rigWorld(r:Place,lx:number,y:number,lz:number):{x:number;y:number;z:number}{return{...turned(r,lx,lz),y};}
export function rigLocal(r:Place,p:{x:number;y:number;z:number}):{x:number;y:number;z:number}{const dx=p.x-r.x,dz=p.z-r.z,c=Math.cos(r.yaw),s=Math.sin(r.yaw);return{x:dx*c-dz*s,y:p.y,z:dx*s+dz*c};}
export function rigRoomAt(r:Rig,p:{x:number;y:number;z:number}):RigRoom|null{const q=rigLocal(r,p);return RIG_ROOMS.find(o=>{const f=rigFloor(o.level);return q.x>o.x0&&q.x<o.x1&&q.z>o.z0&&q.z<o.z1&&q.y>f-.2&&q.y<f+o.h;})??null;}
/** Somebody stands on the rig or its flights. */
export function onRig(r:Rig,p:{x:number;y:number;z:number}):boolean{const q=rigLocal(r,p);return q.y>1.1&&q.y<19&&q.x>-15&&q.x<15&&q.z>-13.3&&q.z<18.3;}

export interface RigGround{seed:number;half:number;heightAt(x:number,z:number):number;/** Laboratories; nothing else may lie so near. */labs:readonly {x:number;z:number}[];/** Bridges, wrecks and moorings. */busy:readonly {x:number;z:number;r:number}[];start:{x:number;z:number}}
export const RIG_SITE={SHORE:[210,400],BEST:300,DEPTH:[12,27],LABS:160,STEEP:4.5,EDGE:70} as const;
/** Finds the place for the rig: deep enough, away from laboratories, off a coast that is not too far from the start. Always the same one for a seed. */
export function planRig(g:RigGround):Rig|null{
  const rand=randomSource((g.seed*29+417713)|0),land:{x:number;z:number}[]=[];for(let x=-g.half;x<=g.half;x+=24)for(let z=-g.half;z<=g.half;z+=24)if(g.heightAt(x,z)>.5)land.push({x,z});if(!land.length)return null;
  for(const strict of [true,false]){let best:{rig:Rig;score:number}|null=null;
    for(let i=0;i<700;i++){const x=(rand()*2-1)*(g.half-RIG_SITE.EDGE),z=(rand()*2-1)*(g.half-RIG_SITE.EDGE),mid=-g.heightAt(x,z);if(mid<RIG_SITE.DEPTH[0]||mid>RIG_SITE.DEPTH[1])continue;
      if(g.labs.some(l=>Math.hypot(l.x-x,l.z-z)<RIG_SITE.LABS)||g.busy.some(b=>Math.hypot(b.x-x,b.z-z)<b.r+45))continue;
      let d=Infinity,near=land[0]!;for(const l of land){const q=Math.hypot(l.x-x,l.z-z);if(q<d){d=q;near=l;}}if(d<RIG_SITE.SHORE[0]*(strict?1:.6)||d>RIG_SITE.SHORE[1]*(strict?1:1.6))continue;
      const yaw=Math.atan2(near.x-x,near.z-z);let low=Infinity,high=-Infinity;for(const [lx,lz] of [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]] as const){const p=turned({x,z,yaw},lx*RIG.LEG_AT,lz*RIG.LEG_AT),h=g.heightAt(p.x,p.z);low=Math.min(low,h);high=Math.max(high,h);}
      if(high-low>RIG_SITE.STEEP*(strict?1:2)||high>-RIG_SITE.DEPTH[0]*(strict?.9:.7))continue;
      const score=-Math.abs(d-RIG_SITE.BEST)/60-Math.hypot(x-g.start.x,z-g.start.z)/500;if(!best||score>best.score)best={rig:{id:'rig-0',x,z,yaw,bed:[low,high]},score};}
    if(best)return best.rig;}
  return null;
}
/** What can be taken, in the order of the climb. The best lies behind the locked door. */
const LOOT:readonly (readonly [string,ContainerKind,number,number,number,number])[]=[
  ['dock-barrel','barrelBlue',0,-7.2,17.2,.4],['generator-chest','toolChest',1,-10.2,-10.2,.8],['cabin-food','foodCrate',1,9.2,-10.2,-.8],['cabin-case','medicalCase',1,2.8,-10.2,.8],['deck-barrel-a','barrelYellow',1,11.8,-10.8,.2],['deck-barrel-b','redBarrel',1,11.9,-9.6,1.1],
  ['shop-chest','toolChest',2,11.2,-10.7,-.8],['shop-barrel','barrelYellow',2,11.3,-6.4,.3],['control-crate','supplyCrate',2,-10,-10,.8],['control-case','medicalCase',2,-3.8,-10.2,-.8],['control-chest','toolChest',2,-10.2,-5.3,2.3],
  ['pad-crate','supplyCrate',3,3.6,-11.4,-.7],['pad-chest','toolChest',3,3.9,-3.4,-1.57],
];
export function rigLoot(r:Rig):RigLoot[]{return LOOT.map(([name,kind,level,x,z,yaw])=>({id:`${r.id}-${name}`,kind,...rigWorld(r,x,rigFloor(level),z),yaw:r.yaw+yaw}));}
export const RIG_POSTS:readonly RigPost[]=[
  {id:'a',archetype:'scavenger',level:1,x:-6,z:2},{id:'b',archetype:'lookout',level:1,x:6,z:-1},
  {id:'c',archetype:'guard',level:2,x:-8,z:1},{id:'d',archetype:'scavenger',level:2,x:1,z:2},{id:'e',archetype:'guard',level:3,x:-4,z:-4},
];
/** Keeps somebody who walks a deck on its free part; returns the height of the floor there. */
export function keepOnDeck(r:Place,level:number,p:{x:number;y:number;z:number}):number{const w=RIG_WALK[level]!,q=rigLocal(r,p),x=Math.min(w.x1,Math.max(w.x0,q.x)),z=Math.min(w.z1,Math.max(w.z0,q.z));if(x!==q.x||z!==q.z){const s=turned(r,x,z);p.x=s.x;p.z=s.z;}return rigFloor(level);}
/** Solid floor by the landing, where a visitor may be put down. */
export const rigLanding=(r:Rig):{x:number;y:number;z:number;yaw:number}=>({...rigWorld(r,-2.5,rigFloor(0)+.05,16.6),yaw:r.yaw});
/** Guards of the rig for the world of animals and people. */
export const rigPosts=(r:Rig):{id:string;archetype:RigPost['archetype'];position:{x:number;y:number;z:number};yaw:number;floor(p:{x:number;y:number;z:number}):number}[]=>RIG_POSTS.map(o=>({id:`${r.id}-${o.id}`,archetype:o.archetype,position:rigWorld(r,o.x,rigFloor(o.level),o.z),yaw:r.yaw+o.x,floor:p=>keepOnDeck(r,o.level,p)}));
/** The way to the best rooms: a small laboratory gives a fuse and, behind its relay card, a blue card; the rig gives the red one; the store of the large laboratory pays for it. */
export function placePrizes(plan:ContainerSpot[],labs:readonly Lab[],rig:string):void{
  const give=(id:string|undefined,...items:ItemStack[])=>{const spot=plan.find(s=>s.id===id);if(spot)spot.prize=[...spot.prize??[],...items];},one=(itemId:ItemId,count=1):ItemStack=>({itemId,count});
  for(const lab of labs){const room=(kind:string,box:ContainerKind)=>{const r=lab.rooms.find(o=>o.kind===kind);return r&&lab.loot.find(l=>l.kind===box&&l.id.startsWith(`${lab.id}-r${r.id}-`))?.id;};
    if(lab.size==='small'){give(room('technical','toolChest'),one('electricFuse'));give(room('store','supplyCrate'),one('blueAccessCard'));}else give(room('store','supplyCrate'),one('blueprint',2),one('techParts',3),one('hqMetal',12));}
  give(`${rig}-generator-chest`,one('electricFuse'));give(`${rig}-control-crate`,one('redAccessCard'),one('techParts',2));give(`${rig}-control-chest`,one('blueprint'));
}
