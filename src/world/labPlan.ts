import {randomSource} from './noise';

/** Laboratories on the sea bed: where they stand, their rooms and how those are joined. The picture, the solids, the water and the map all come from this plan. */
export type LabRoomKind='pool'|'corridor'|'research'|'technical'|'store'|'living'|'service'|'stairs'|'landing';
/** 0 +x, 1 +z, 2 -x, 3 -z of the laboratory. */
export type LabDir=0|1|2|3;
export interface LabDoor{dir:LabDir;to:number;/** Shut until the power is back and somebody holds a card to it. */locked:boolean}
export interface LabRoom{id:number;kind:LabRoomKind;gx:number;gz:number;level:number;doors:LabDoor[];/** Wall along which the stairs run. */stair?:LabDir}
export interface LabLoot{id:string;kind:'toolChest'|'medicalCase'|'foodCrate'|'supplyCrate'|'sunkenChest';x:number;y:number;z:number;yaw:number}
export interface Lab{id:string;size:'small'|'large';x:number;z:number;yaw:number;/** Height of the lowest floor. */floor:number;rooms:LabRoom[];/** Ways of the graph from the pool to every room. */loot:LabLoot[];/** Lowest and highest bed below it. */bed:readonly [number,number]}
/** Metres: grid of the rooms, half a room, height of a room, from floor to floor, and the pool. */
export const LAB={PITCH:8,HALF:3,NARROW:1.35,SMALL:2.2,HIGH:3,LEVEL:3.9,DOOR:.75,LINTEL:2.25,POOL_X:1.3,POOL_Z:1.6,WATER:.3,SKIRT:1.9,/** Between the bed and the lowest floor: a diver swims upright under the skirt of the pool. */CLEAR:4.7,/** Above the roof for boats. */ROOF:5} as const;
export const LAB_DIRS:readonly (readonly [number,number])[]=[[1,0],[0,1],[-1,0],[0,-1]];
export const labHalf=(k:LabRoomKind):number=>k==='corridor'?LAB.NARROW:k==='service'?LAB.SMALL:LAB.HALF;
const MOST:Record<LabRoomKind,number>={pool:3,corridor:4,research:2,technical:2,store:1,living:2,service:1,stairs:2,landing:3};
const SMALL:readonly LabRoomKind[]=['corridor','technical','research','living','store','service'];
const LARGE:readonly LabRoomKind[]=['corridor','technical','research','stairs','corridor','living','pool','service'],UPPER:readonly LabRoomKind[]=['corridor','research','store','living'];

/** Joins rooms cell by cell. Null when a room finds no free side; the caller tries again with the next number. */
export function growLab(size:Lab['size'],seed:number):LabRoom[]|null{
  const rand=randomSource(seed|0),rooms:LabRoom[]=[],at=(x:number,z:number,l:number)=>rooms.find(r=>r.gx===x&&r.gz===z&&r.level===l),join=(a:LabRoom,b:LabRoom,dir:LabDir,locked=false)=>{a.doors.push({dir,to:b.id,locked});b.doors.push({dir:((dir+2)%4) as LabDir,to:a.id,locked});};
  const make=(kind:LabRoomKind,gx:number,gz:number,level:number):LabRoom=>{const r:LabRoom={id:rooms.length,kind,gx,gz,level,doors:[]};rooms.push(r);return r;},far=size==='small'?2:3;
  const add=(kind:LabRoomKind,level:number):LabRoom|null=>{
    const free:{r:LabRoom;d:LabDir;w:number}[]=[];for(const r of rooms){if(r.level!==level||r.kind==='store'||r.doors.length>=MOST[r.kind])continue;if(kind==='store'&&r.kind==='pool')continue;/* the second pool lies away from the first */if(kind==='pool'&&(r.kind==='pool'||Math.hypot(r.gx,r.gz)<1))continue;
      LAB_DIRS.forEach(([dx,dz],d)=>{const x=r.gx+dx,z=r.gz+dz;if(Math.abs(x)>far||Math.abs(z)>far||at(x,z,level))return;free.push({r,d:d as LabDir,w:(r.kind==='corridor'?5:r.kind==='pool'?1:1.6)*(kind==='pool'?Math.hypot(x,z):1)});});}
    if(!free.length)return null;let pick=rand()*free.reduce((n,f)=>n+f.w,0);const f=free.find(q=>(pick-=q.w)<=0)??free[0]!,[dx,dz]=LAB_DIRS[f.d]!,room=make(kind,f.r.gx+dx,f.r.gz+dz,level);join(f.r,room,f.d,kind==='store');return room;};
  make('pool',0,0,0);let stairs:LabRoom|null=null;for(const kind of size==='small'?SMALL:LARGE){const r=add(kind,0);if(!r)return null;if(kind==='stairs')stairs=r;}
  if(stairs){make('landing',stairs.gx,stairs.gz,1);for(const kind of UPPER)if(!add(kind,1))return null;}
  // One way round, where two rooms lie side by side.
  const pairs:{a:LabRoom;b:LabRoom;d:LabDir}[]=[];for(const a of rooms)for(const d of [0,1] as const){const b=at(a.gx+LAB_DIRS[d]![0],a.gz+LAB_DIRS[d]![1],a.level);if(b&&!a.doors.some(q=>q.to===b.id)&&[a,b].every(r=>r.kind!=='store'&&r.kind!=='service'&&r.doors.length<MOST[r.kind]))pairs.push({a,b,d});}
  if(pairs.length){const p=pairs[Math.floor(rand()*pairs.length)]!;join(p.a,p.b,p.d);}
  if(stairs){const top=rooms.find(r=>r.kind==='landing')!,taken=new Set([...stairs.doors,...top.doors].map(d=>d.dir)),wall=([0,1,2,3] as LabDir[]).filter(d=>!taken.has(d));if(!wall.length)return null;stairs.stair=top.stair=wall[Math.floor(rand()*wall.length)]!;}
  return labFault(rooms)?null:rooms;
}
/** Rooms a visitor can reach from the pools without a card. */
export function labReach(rooms:readonly LabRoom[],card=false):Set<number>{const seen=new Set<number>(),todo=rooms.filter(r=>r.kind==='pool').map(r=>r.id);while(todo.length){const id=todo.pop()!;if(seen.has(id))continue;seen.add(id);const r=rooms[id]!;for(const d of r.doors)if(card||!d.locked)todo.push(d.to);if(r.stair!==undefined){const other=rooms.find(o=>o!==r&&o.stair!==undefined);if(other)todo.push(other.id);}}return seen;}
/** Why a set of rooms may not be built, or null. */
export function labFault(rooms:readonly LabRoom[]):string|null{
  if(!rooms.some(r=>r.kind==='pool'))return'no pool';if(labReach(rooms,true).size!==rooms.length)return'a room is cut off';
  const open=labReach(rooms);for(const r of rooms){if(!open.has(r.id)&&r.kind!=='store')return'locked in';if(r.kind==='technical'&&!open.has(r.id))return'the board is behind the lock';for(const d of r.doors){const o=rooms[d.to],back=o?.doors.find(q=>q.to===r.id);if(!o||!back||back.locked!==d.locked||(back.dir+2)%4!==d.dir||o.level!==r.level||o.gx!==r.gx+LAB_DIRS[d.dir]![0]||o.gz!==r.gz+LAB_DIRS[d.dir]![1])return'a door leads nowhere';}if(r.stair!==undefined&&r.doors.some(d=>d.dir===r.stair))return'a door behind the stairs';}
  if(new Set(rooms.map(r=>`${r.gx},${r.gz},${r.level}`)).size!==rooms.length)return'two rooms in one place';return null;
}
/** Used when nothing else fits: the smallest laboratory that works. */
const PLAIN=():LabRoom[]=>{const r:LabRoom[]=[{id:0,kind:'pool',gx:0,gz:0,level:0,doors:[{dir:0,to:1,locked:false}]},{id:1,kind:'corridor',gx:1,gz:0,level:0,doors:[{dir:2,to:0,locked:false},{dir:0,to:2,locked:false},{dir:1,to:3,locked:true},{dir:3,to:4,locked:false}]},{id:2,kind:'technical',gx:2,gz:0,level:0,doors:[{dir:2,to:1,locked:false}]},{id:3,kind:'store',gx:1,gz:1,level:0,doors:[{dir:3,to:1,locked:true}]},{id:4,kind:'research',gx:1,gz:-1,level:0,doors:[{dir:1,to:1,locked:false}]}];return r;};

export interface LabGround{seed:number;/** Half the edge of the finely drawn ground. */half:number;heightAt(x:number,z:number):number;start:{x:number;z:number};/** Bridges, sunken boats and other things to keep away from. */busy:readonly {x:number;z:number;r:number}[]}
export interface LabReport{tried:number;refused:Record<string,number>;fallback:number}
export const LAB_SITES={LARGE:1,SMALL:2,APART:260,SHORE:70,EDGE:60,STEEP:5.2} as const;
const turned=(x:number,z:number,yaw:number,lx:number,lz:number)=>({x:x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z:z-lx*Math.sin(yaw)+lz*Math.cos(yaw)});
/** Places the laboratories of an island. Always the same ones for a seed. */
export function planLabs(g:LabGround):{labs:Lab[];report:LabReport}{
  const rand=randomSource((g.seed+730211)|0),labs:Lab[]=[],report:LabReport={tried:0,refused:{},fallback:0},no=(why:string)=>{report.refused[why]=(report.refused[why]??0)+1;};
  const wanted:Lab['size'][]=[...Array<Lab['size']>(LAB_SITES.LARGE).fill('large'),...Array<Lab['size']>(LAB_SITES.SMALL).fill('small')];
  wanted.forEach((size,n)=>{
    let rooms:LabRoom[]|null=null;for(let i=0;i<40&&!rooms;i++)rooms=growLab(size,g.seed*31+n*977+i*7919);if(!rooms){rooms=PLAIN();report.fallback++;}
    // The first try is strict; the second takes a steeper place, because its legs are longer.
    for(const strict of [true,false]){for(let i=0;i<900;i++){report.tried++;const reach=g.half-LAB_SITES.EDGE-24,x=(rand()*2-1)*reach,z=(rand()*2-1)*reach,yaw=Math.floor(rand()*24)/24*Math.PI*2,mid=g.heightAt(x,z),tall=rooms.some(r=>r.level)?LAB.LEVEL:0;
      if(mid>-(LAB.ROOF+LAB.CLEAR+LAB.HIGH+tall)){no('too shallow');continue;}if(labs.some(l=>Math.hypot(l.x-x,l.z-z)<LAB_SITES.APART)){no('another laboratory');continue;}if(g.busy.some(b=>Math.hypot(b.x-x,b.z-z)<b.r+30)){no('bridge or wreck');continue;}
      let shore=false;for(let a=0;a<12&&!shore;a++)for(const r of [LAB_SITES.SHORE*.5,LAB_SITES.SHORE])if(g.heightAt(x+Math.cos(a*.5236)*r,z+Math.sin(a*.5236)*r)>-2)shore=true;if(shore){no('close to the shore');continue;}
      let low=Infinity,high=-Infinity;for(const r of rooms)for(const [ox,oz] of [[0,0],[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]] as const){const p=turned(x,z,yaw,r.gx*LAB.PITCH+ox,r.gz*LAB.PITCH+oz),h=g.heightAt(p.x,p.z);low=Math.min(low,h);high=Math.max(high,h);}
      if(high-low>LAB_SITES.STEEP*(strict?.6:1.4)){no('steep bed');continue;}const floor=high+LAB.CLEAR;if(floor+tall+LAB.HIGH>-LAB.ROOF){no('roof too high');continue;}
      const lab:Lab={id:`lab-${labs.length}`,size,x,z,yaw,floor,rooms:rooms!,loot:[],bed:[low,high]};lab.loot=lootOf(lab,g.seed);labs.push(lab);return;}}
    no('no place at all');});
  return{labs,report};
}
/** One laboratory at a place chosen by hand, on the bed that is there. */
export function layLab(id:string,seed:number,x:number,z:number,yaw:number,heightAt:(x:number,z:number)=>number):Lab{
  let rooms:LabRoom[]|null=null;for(let i=0;i<40&&!rooms;i++)rooms=growLab('small',seed+i);rooms??=PLAIN();let low=Infinity,high=-Infinity;
  for(const r of rooms)for(const [ox,oz] of [[0,0],[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]] as const){const p=turned(x,z,yaw,r.gx*LAB.PITCH+ox,r.gz*LAB.PITCH+oz),h=heightAt(p.x,p.z);low=Math.min(low,h);high=Math.max(high,h);}
  const lab:Lab={id,size:'small',x,z,yaw,floor:high+LAB.CLEAR,rooms,loot:[],bed:[low,high]};lab.loot=lootOf(lab,seed);return lab;
}
/** Dry floor beside the pool, where a visitor may be put down; `yaw` looks at the water. */
export function labLanding(lab:Lab):{x:number;y:number;z:number;yaw:number}{const pool=lab.rooms.find(r=>r.kind==='pool')!,x=pool.gx*LAB.PITCH,z=pool.gz*LAB.PITCH,p=labWorld(lab,x,pool.level*LAB.LEVEL+.05,z+(LAB.POOL_Z+LAB.HALF)/2);return{...p,yaw:lab.yaw};}
const HOLDS:Partial<Record<LabRoomKind,readonly LabLoot['kind'][]>>={pool:['sunkenChest'],technical:['toolChest'],research:['medicalCase'],living:['foodCrate','foodCrate'],service:['toolChest'],store:['supplyCrate','supplyCrate','medicalCase','toolChest']};
/** Corners of the rooms stay free of furniture; what can be taken stands there. */
function lootOf(lab:Lab,seed:number):LabLoot[]{const out:LabLoot[]=[];for(const r of lab.rooms){const rand=randomSource((seed*17+r.id*4099+lab.id.charCodeAt(4)*613)|0),h=labHalf(r.kind)-.72,from=Math.floor(rand()*4);(HOLDS[r.kind]??[]).forEach((kind,k)=>{const c=[[1,1],[-1,1],[-1,-1],[1,-1]][(from+k)%4]!,p=labWorld(lab,r.gx*LAB.PITCH+c[0]!*h,r.level*LAB.LEVEL,r.gz*LAB.PITCH+c[1]!*h);out.push({id:`${lab.id}-r${r.id}-${k}`,kind,...p,yaw:lab.yaw+Math.atan2(-c[0]!,-c[1]!)});});}return out;}

export function labWorld(lab:Pick<Lab,'x'|'z'|'yaw'|'floor'>,lx:number,ly:number,lz:number):{x:number;y:number;z:number}{return{...turned(lab.x,lab.z,lab.yaw,lx,lz),y:lab.floor+ly};}
export function labLocal(lab:Pick<Lab,'x'|'z'|'yaw'|'floor'>,p:{x:number;y:number;z:number}):{x:number;y:number;z:number}{const dx=p.x-lab.x,dz=p.z-lab.z,c=Math.cos(lab.yaw),s=Math.sin(lab.yaw);return{x:dx*c-dz*s,y:p.y-lab.floor,z:dx*s+dz*c};}
/** Room in which a point lies, its necks included; -1 outside. `pool` is true in the shaft below a pool. */
export function labRoomAt(lab:Lab,p:{x:number;y:number;z:number}):{room:number;pool:boolean}|null{
  const q=labLocal(lab,p);for(const r of lab.rooms){const x=q.x-r.gx*LAB.PITCH,z=q.z-r.gz*LAB.PITCH,y=q.y-r.level*LAB.LEVEL;if(Math.abs(x)>4.05||Math.abs(z)>4.05)continue;
    if(r.kind==='pool'&&Math.abs(x)<LAB.POOL_X+.05&&Math.abs(z)<LAB.POOL_Z+.05&&y>-LAB.SKIRT-1.75&&y<=0)return{room:r.id,pool:true};
    if(y<-.32||y>(r.kind==='stairs'?LAB.LEVEL-.48:LAB.HIGH)+.15)continue;const h=labHalf(r.kind)+.12;if(Math.abs(x)<h&&Math.abs(z)<h)return{room:r.id,pool:false};
    if(r.doors.some(d=>{const [dx,dz]=LAB_DIRS[d.dir]!;return x*dx+z*dz>0&&Math.abs(x*dz+z*dx)<LAB.DOOR+.12;}))return{room:r.id,pool:false};}
  return null;
}
/** Level of the water for somebody inside: that of the pool, whatever the sea outside does. Null outside. */
export function labWater(lab:Lab,p:{x:number;y:number;z:number}):number|null{return labRoomAt(lab,p)?lab.floor-LAB.WATER:null;}
/** First door on the shortest way from every room to a pool; -1 in the pools, 9 for the stairs. */
export function labWayOut(rooms:readonly LabRoom[]):number[]{const way=rooms.map(r=>r.kind==='pool'?-1:NaN),todo=rooms.filter(r=>r.kind==='pool').map(r=>r.id);for(let i=0;i<todo.length;i++){const r=rooms[todo[i]!]!;for(const d of r.doors)if(Number.isNaN(way[d.to]!)){way[d.to]=(d.dir+2)%4;todo.push(d.to);}if(r.stair!==undefined){const o=rooms.find(q=>q!==r&&q.stair!==undefined);if(o&&Number.isNaN(way[o.id]!)){way[o.id]=9;todo.push(o.id);}}}return way;}
/** Keeps plants and rocks away from a laboratory. */
export function labClear(labs:readonly Lab[],x:number,z:number,margin=3):boolean{return !labs.some(l=>{if(Math.hypot(l.x-x,l.z-z)>60)return false;const q=labLocal(l,{x,y:0,z});return l.rooms.some(r=>Math.max(Math.abs(q.x-r.gx*LAB.PITCH),Math.abs(q.z-r.gz*LAB.PITCH))<LAB.PITCH/2+margin);});}
