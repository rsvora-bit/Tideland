import {smoothstep} from './noise';
import {bandTemperature,coverAt,FREEZING,placeTemperature,SNOW_BANDS,SPELL} from './snow';
import {freshSheetAt,lakeEdge,tideAt,type FreshWaterPlan,type LakePlan} from './freshWater';

/**
 * Ice on fresh water. Like the snow it is kept by the temperature of a place in sixteen bands, 0 open water to 1 thick ice. A pond is quicker than
 * a lake, a calm river freezes along its banks only, rapids and the sea stay open.
 */
export const ICE={/** Seconds of hard frost until a lake is closed, and of mild weather until it is open. */freeze:400,melt:320,/** Closed but thin; carries a person; gives way again below this. */thin:.55,holds:.85,breaks:.80,pond:1.4,river:.28} as const;
export const freshIce=():number[]=>Array.from({length:SNOW_BANDS},()=>0);
const clamp=(v:number)=>v<0?0:v>1?1:v;
/** Only a long cold spell makes ice; the cold of the mountains alone does not. */
export function stepIce(ice:number[],dt:number,sky:{spell:number;daylight:number}):void{
  for(let i=0;i<SNOW_BANDS;i++){const now=bandTemperature(i)-sky.spell*SPELL,frost=smoothstep(0,.16,FREEZING+.03-now)*smoothstep(.15,.5,sky.spell),mild=Math.max(smoothstep(FREEZING-.02,FREEZING+.20,now),.35*(1-smoothstep(0,.3,sky.spell)));
    ice[i]=clamp((ice[i]??0)+dt*(frost/ICE.freeze-(frost>0?0:mild*(.6+.4*sky.daylight)/ICE.melt)));}
}
/** How readily a place freezes: 1 a lake, more a pond, up to .28 a calm river, 0 rapids, the mouth of a river and dry land. */
export function icing(plan:FreshWaterPlan,x:number,z:number):number{
  let lake=0;for(const l of plan.lakes)if(Math.abs(l.x-x)<l.rx*1.2+3&&Math.abs(l.z-z)<l.rz*1.2+3)lake=Math.max(lake,lakeIcing(l)*(1-smoothstep(.4,2.4,lakeEdge(l,x,z))));
  const at=freshSheetAt(plan,x,z),river=at?ICE.river*(1-smoothstep(.02,.05,at.fall)):0;return Math.max(lake,river)*(1-smoothstep(0,.3,tideAt(plan,x,z)));
}
export const lakeIcing=(l:LakePlan):number=>1+(ICE.pond-1)*(1-smoothstep(8,16,Math.min(l.rx,l.rz)));
export function iceAt(ice:readonly number[]|undefined,plan:FreshWaterPlan,x:number,y:number,z:number,size:number):number{return ice?clamp(coverAt(ice,placeTemperature(x,y,z,size))*icing(plan,x,z)):0;}
