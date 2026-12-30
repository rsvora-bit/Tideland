import {randomSource} from './noise';

/** Where the freighter drops anchor. `yaw` turns the bow (+Z); it comes and goes on the straight line through the berth. `shore` is the nearest dry land. */
export interface ShipBerth{x:number;z:number;yaw:number;shore:{x:number;y:number;z:number}}
/** Half length and half width of the hull with its gangways, water it needs, and how far it keeps from rigs, laboratories and other places at sea. */
export const SHIP={HALF:46,WIDE:9.2,DECK:4.4,DRAFT:4,DEEP:9,LANE:6.5,RIGS:250,LABS:150,BUSY:75,SHORE:[110,330],BEST:170,RUN:820,EDGE:60} as const;
export interface ShipSea{seed:number;/** Half the edge of the whole sea. */half:number;/** Half the edge of the island itself. */land:number;heightAt(x:number,z:number):number;rigs:readonly {x:number;z:number}[];labs:readonly {x:number;z:number}[];busy:readonly {x:number;z:number}[];start:{x:number;z:number}}
export const shipWorld=(b:Pick<ShipBerth,'x'|'z'|'yaw'>,lx:number,lz:number)=>({x:b.x+lx*Math.cos(b.yaw)+lz*Math.sin(b.yaw),z:b.z-lx*Math.sin(b.yaw)+lz*Math.cos(b.yaw)});
export const shipLocal=(b:Pick<ShipBerth,'x'|'z'|'yaw'>,p:{x:number;z:number})=>{const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);return{x:dx*c-dz*s,z:dx*s+dz*c};};
/** Finds the berth: deep water under the whole hull, a clear lane both ways, away from everything built. The same one for a seed; null when the sea is too shallow. */
export function planBerth(sea:ShipSea):ShipBerth|null{
  if(sea.half<=sea.land)return null;const rand=randomSource((sea.seed*37+605113)|0),land:{x:number;y:number;z:number}[]=[];
  for(let x=-sea.land;x<=sea.land;x+=20)for(let z=-sea.land;z<=sea.land;z+=20){const y=sea.heightAt(x,z);if(y>.7&&y<9)land.push({x,y,z});}if(!land.length)return null;
  const reach=Math.min(sea.half-SHIP.EDGE,sea.land+SHIP.SHORE[1]),spots=Array.from({length:900},()=>({x:(rand()*2-1)*reach,z:(rand()*2-1)*reach,turn:rand()*Math.PI*2}));let best:{berth:ShipBerth;score:number}|null=null;
  for(const {x,z,turn} of spots){
    if(sea.heightAt(x,z)>-SHIP.DEEP||sea.rigs.some(r=>Math.hypot(r.x-x,r.z-z)<SHIP.RIGS)||sea.labs.some(l=>Math.hypot(l.x-x,l.z-z)<SHIP.LABS)||sea.busy.some(b=>Math.hypot(b.x-x,b.z-z)<SHIP.BUSY))continue;
    let d=Infinity,shore=land[0]!;for(const l of land){const q=Math.hypot(l.x-x,l.z-z);if(q<d){d=q;shore=l;}}if(d<SHIP.SHORE[0]||d>SHIP.SHORE[1])continue;
    const base=-Math.abs(d-SHIP.BEST)/60-Math.hypot(x-sea.start.x,z-sea.start.z)/700;if(best&&base<=best.score)continue;
    for(let k=0;k<12;k++){const yaw=turn+k*Math.PI/6,at={x,z,yaw};let clear=true;
      for(let s=-SHIP.HALF;clear&&s<=SHIP.HALF;s+=11.5)for(const w of [-SHIP.WIDE,0,SHIP.WIDE]){const p=shipWorld(at,w,s);if(sea.heightAt(p.x,p.z)>-SHIP.DEEP*.85){clear=false;break;}}
      for(let s=-SHIP.RUN-SHIP.HALF;clear&&s<=SHIP.RUN+SHIP.HALF;s+=18)for(const w of [-14,14]){const p=shipWorld(at,w,s);if(Math.abs(p.x)<sea.half&&Math.abs(p.z)<sea.half&&sea.heightAt(p.x,p.z)>-SHIP.LANE||[...sea.rigs,...sea.busy].some(b=>Math.hypot(b.x-p.x,b.z-p.z)<48)){clear=false;break;}}
      if(clear){best={berth:{x,z,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),shore:{...shore}},score:base};break;}}
  }
  return best?.berth??null;
}
