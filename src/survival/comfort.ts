import type {Vec3} from '../core/types';
import {stationStatus,type Station} from './stations';

/** How much of the cold still reaches somebody here: 1 in the open, less by a fire, least in a closed room with a stove and a rug. */
export function coldLeft(stations:readonly Station[],p:Vec3,underRoof:boolean,closed=0):number{
  let heat=0,rug=false;
  for(const s of stations){
    const reach=s.kind==='campStove'?6:s.kind==='barrelFire'?4.5:s.kind==='campfire'?3.2:s.kind==='furRug'?3:0;if(!reach||Math.abs(s.position.y-p.y)>2.6||Math.hypot(s.position.x-p.x,s.position.z-p.z)>reach)continue;
    if(s.kind==='furRug'){rug=true;continue;}const status=stationStatus(s);if(status==='ON'||status==='PROCESSING')heat=Math.max(heat,s.kind==='campStove'?(underRoof?.75:.45):(underRoof?.5:.4));
  }
  // A roof alone stops the snow; walls keep the wind out and the warmth in.
  return (1-heat)*(underRoof?.85-.3*closed:1)*(rug&&underRoof?.8:1);
}
/** A bed takes a tired survivor from evening until morning, unless something hostile is close. */
export const SLEEP={FROM:19,UNTIL:6.5,DANGER:26} as const;
export const sleepHours=(hour:number)=>hour>=SLEEP.FROM?24-hour+SLEEP.UNTIL:hour<SLEEP.UNTIL-1?SLEEP.UNTIL-hour:0;
/** Everything light enough to carry away again once it is empty. */
export const CARRIED_BACK:ReadonlySet<string>=new Set(['repairBench','campStove','fieldBed','rainCollector','windGenerator','solarPanel','batteryBank','wallLamp','woodenLadder','woodenSign','furRug','dryingRack','fishTrap','barrelFire','waterWheel','zipPost','woodBarricade','shotgunTrap','autoTurret','planterBox','smallPlanter']);
export const SIGN_LENGTH=36;
export const signText=(text:unknown)=>String(text??'').replace(/\s+/g,' ').trim().slice(0,SIGN_LENGTH);
/** Somebody standing at a ladder and between its foot and its top. */
export function ladderAt(stations:readonly Station[],p:Vec3,height:number):Station|undefined{return stations.find(s=>s.kind==='woodenLadder'&&p.y>s.position.y-.4&&p.y<s.position.y+height+.15&&Math.hypot(p.x-s.position.x,p.z-s.position.z)<.72);}
