import {WIND_ALONG} from './stationSmoke';

/**
 * Trees that lightning sets on fire. A fire never harms a building and never takes wood away: a charred tree still gives what it gave.
 * Everything runs on the clock of the world, so a pause or a menu stops it and a save brings it back.
 */
export const WILDFIRE={/** Trees that burn at once, and all trees one bolt may set on fire. */FIRES:8,FAMILY:6,/** How many jumps away from the struck tree. */JUMPS:3,SCARS:24,/** Metres from the bolt to a tree it can hit, and of one jump. */HIT:45,JUMP:10,/** Nothing burns this close to what the player built. */CLEAR:14,/** Seconds between looks at the neighbours. */LOOK:6,/** Seconds a tree burns in dry weather. */BURN:115,SMOULDER:70,/** Seconds until black ground is green again. */SCAR:1500,/** Seconds of one step near the player and far away; beyond FAR metres. */STEP:.25,SLOW:2,FAR:220} as const;
export interface Burning{/** Tree of the world. */id:string;x:number;y:number;z:number;/** Metres of the tree. */top:number;/** 0 to 1, how big the flames are. */heat:number;/** 1 to 0, what is left to burn. */fuel:number;/** Jumps from the bolt. */jump:number;/** Number of the bolt. */bolt:number;/** Seconds until it looks at its neighbours. */look:number}
export interface Scar{id:string;x:number;y:number;z:number;top:number;/** 0 to 1, how much burned before the rain came. */burnt:number;/** Moment it went out. */out:number}
export interface WildfireMemory{bolt:number;fires:Burning[];scars:Scar[]}
export interface Air{/** 0 to 1. */rain:number;soak:number;wind:number;/** Snow at a place, 0 to 1. */snow(x:number,y:number,z:number):number}
export interface Tree{id:string;x:number;y:number;z:number;top:number}
export interface Woods{/** Standing trees round a place. */near(x:number,z:number,reach:number):Tree[];stands(id:string):boolean;/** Metres to the nearest thing the player or the people of the island built. */building(x:number,z:number):number}

export const freshWildfire=():WildfireMemory=>({bolt:0,fires:[],scars:[]});
const roll=(text:string,n:number):number=>{let h=2166136261^n;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);h^=h>>>15;h=Math.imul(h,2246822519);h^=h>>>13;return(h>>>0)/4294967296;};
/** How willingly a tree catches fire here: 1 bone dry, 0 soaked or under snow. */
export const dryness=(air:Air,t:{x:number;y:number;z:number}):number=>Math.max(0,(1-.72*air.soak)*(1-.45*Math.min(1,air.rain))*(1-air.snow(t.x,t.y,t.z)));
/** Fire jumps only in a drought: no rain and dry ground. */
export const drought=(air:Air):boolean=>air.rain<.08&&air.soak<.3;
const light=(m:WildfireMemory,t:Tree,bolt:number,jump:number):void=>{m.fires.push({id:t.id,x:t.x,y:t.y,z:t.z,top:t.top,heat:.08,fuel:1,jump,bolt,look:WILDFIRE.LOOK});m.scars=m.scars.filter(s=>s.id!==t.id);};
const free=(m:WildfireMemory,woods:Woods,t:Tree):boolean=>woods.building(t.x,t.z)>WILDFIRE.CLEAR&&!m.fires.some(f=>f.id===t.id)&&!m.scars.some(s=>s.id===t.id);
/** The tree that a bolt at this place hits, or null when none stands there. */
export function struckTree(at:{x:number;z:number},woods:Woods):Tree|null{let best:Tree|null=null,far=Infinity;for(const t of woods.near(at.x,at.z,WILDFIRE.HIT)){const d=Math.hypot(t.x-at.x,t.z-at.z)-t.top*.8;if(d<far){far=d;best=t;}}return best;}
/** A bolt hits a tree. True when it catches fire. */
export function strikeTree(m:WildfireMemory,tree:Tree,air:Air,woods:Woods,seed:number):boolean{
  m.bolt=(m.bolt+1)%1e9;if(m.fires.length>=WILDFIRE.FIRES||!free(m,woods,tree)||roll(tree.id,seed+m.bolt)>=.85*dryness(air,tree))return false;light(m,tree,m.bolt,0);return true;
}
/** Seconds of one step for a player this far away. */
export const stepFor=(m:WildfireMemory,at:{x:number;z:number}):number=>m.fires.some(f=>Math.hypot(f.x-at.x,f.z-at.z)<WILDFIRE.FAR)?WILDFIRE.STEP:WILDFIRE.SLOW;
/** Moves all fires on. `now` is the clock of the world. Returns true when a fire began or ended. */
export function stepWildfire(m:WildfireMemory,dt:number,now:number,air:Air,woods:Woods,seed:number):boolean{
  let changed=false;const rain=Math.min(1,air.rain),left:Burning[]=[],standing=[...m.fires];
  for(const f of standing){
    f.fuel=Math.max(0,f.fuel-dt*(.35+.65*f.heat)/WILDFIRE.BURN);/* Rain that is heavy enough wins, drizzle only holds the flames down. */
    const wish=Math.min(1,f.fuel*4)*(1-.45*rain),grow=wish>f.heat?.075:-.06;f.heat=grow>0?Math.min(wish,f.heat+(rain>.35?0:grow*dt)):Math.max(wish,f.heat+grow*dt);if(rain>.35)f.heat-=(rain-.25)*.075*dt;
    if(f.heat<=.01&&f.fuel<.97||f.fuel<=0||!woods.stands(f.id)||f.heat<=0){m.scars.unshift({id:f.id,x:f.x,y:f.y,z:f.z,top:f.top,burnt:Math.min(1,Math.max(.25,(1-f.fuel)*1.6)),out:now});m.scars.length=Math.min(m.scars.length,WILDFIRE.SCARS);changed=true;continue;}
    left.push(f);
  }
  m.fires=left;
  if(drought(air))for(const f of [...left]){
    if((f.look-=dt)>0)continue;f.look+=WILDFIRE.LOOK;if(f.heat<.5||f.jump>=WILDFIRE.JUMPS||m.fires.length>=WILDFIRE.FIRES)continue;
    const family=m.fires.filter(o=>o.bolt===f.bolt).length+m.scars.filter(s=>now-s.out<WILDFIRE.SCAR/2&&Math.hypot(s.x-f.x,s.z-f.z)<WILDFIRE.JUMP*WILDFIRE.JUMPS*2).length;if(family>=WILDFIRE.FAMILY)continue;
    const next=woods.near(f.x,f.z,WILDFIRE.JUMP).filter(t=>free(m,woods,t)).map(t=>{const d=Math.max(.5,Math.hypot(t.x-f.x,t.z-f.z)),down=((t.x-f.x)*WIND_ALONG.x+(t.z-f.z)*WIND_ALONG.z)/d;return{t,chance:.30*dryness(air,t)*(1-air.soak/.3)*Math.max(.1,1-d/(WILDFIRE.JUMP*1.25))*Math.max(.15,1+down*Math.min(1.4,air.wind*1.6))};}).sort((a,b)=>b.chance-a.chance)[0];
    if(next&&roll(next.t.id,seed+Math.floor(now/WILDFIRE.LOOK)*31+f.jump)<next.chance){light(m,next.t,f.bolt,f.jump+1);changed=true;}
  }
  const kept=m.scars.filter(s=>now-s.out<WILDFIRE.SCAR&&woods.building(s.x,s.z)>6);if(kept.length!==m.scars.length){m.scars=kept;changed=true;}return changed;
}
/** A burning tree hurts whoever stands this near to its trunk: health a second, and how high the flames must be. */
export const FIRE_HURT={REACH:2,EACH:3,HEAT:.2,/** Seconds between two wounds. */EVERY:.5} as const;
/** Is this place in the flames of a tree? Several trees at once hurt no more than one. */
export const inFlames=(m:WildfireMemory|undefined,p:{x:number;y:number;z:number}):boolean=>!!m?.fires.some(f=>f.heat>=FIRE_HURT.HEAT&&Math.hypot(f.x-p.x,f.z-p.z)<FIRE_HURT.REACH&&p.y>f.y-1.5&&p.y<f.y+f.top);
/** How black a place still is, 1 to 0. */
export const scarLeft=(s:Scar,now:number):number=>s.burnt*Math.min(1,Math.max(0,(WILDFIRE.SCAR-(now-s.out))/(WILDFIRE.SCAR*.45)));
export function validWildfire(value:unknown,half:number,now:number):value is WildfireMemory|undefined{
  if(value===undefined)return true;const v=value as WildfireMemory,n=(x:unknown,a:number,b:number)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b,place=(p:Burning|Scar)=>!!p&&typeof p==='object'&&typeof p.id==='string'&&p.id.length>0&&p.id.length<=96&&n(p.x,-half,half)&&n(p.z,-half,half)&&n(p.y,-200,2000)&&n(p.top,1,60);
  return !!v&&typeof v==='object'&&n(v.bolt,0,1e9)&&Array.isArray(v.fires)&&v.fires.length<=WILDFIRE.FIRES&&v.fires.every(f=>place(f)&&n(f.heat,0,1)&&n(f.fuel,0,1)&&n(f.jump,0,WILDFIRE.JUMPS)&&n(f.bolt,0,1e9)&&n(f.look,-10,WILDFIRE.LOOK))&&Array.isArray(v.scars)&&v.scars.length<=WILDFIRE.SCARS&&v.scars.every(s=>place(s)&&n(s.burnt,0,1)&&n(s.out,0,now));
}
