/** Water in the rain collectors. Levels are fractions of a full barrel and are kept in the save by collector id. */
export const DRINK=1/12,POUCH_FILL=1.2/12,DRINK_THIRST=35,FILL_SECONDS=420;
export type CollectorLevels=Record<string,number>;
/** A barrel that nobody has touched yet: half to nearly full, always the same for a seed. */
export function startLevel(seed:number,index:number):number{const v=Math.sin(seed*.00137+index*91.7)*24634.6345;return .5+(v-Math.floor(v))*.42;}
export const levelOf=(levels:CollectorLevels,id:string,seed:number,index:number)=>levels[id]??startLevel(seed,index);
/** Rain fills every barrel alike, wherever the player is; a storm brings half as much again. Returns true when a level changed. */
export function refill(levels:CollectorLevels,ids:readonly string[],seed:number,dt:number,rain:number,storm:number):boolean{
  if(rain<=.04||!(dt>0))return false;const gain=dt*rain*(1+.5*storm)/FILL_SECONDS;ids.forEach((id,index)=>{levels[id]=Math.min(1,levelOf(levels,id,seed,index)+gain);});return ids.length>0;
}
/** Takes water; false and unchanged when there is not enough. */
export function take(levels:CollectorLevels,id:string,seed:number,index:number,amount:number):boolean{const level=levelOf(levels,id,seed,index);if(level+1e-6<amount)return false;levels[id]=Math.max(0,level-amount);return true;}
