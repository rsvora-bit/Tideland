import type {Vec3} from '../core/types';
import {freshLevelAt,streamAt,type FreshWaterPlan} from '../world/freshWater';

/** Metres of water a wheel needs above the bed, and the most in which its axle stays dry. */
export const WHEEL={LEAST:.28,MOST:1,BANK:.2} as const;
export interface WheelSpot {/** Share of full power this river gives. */flow:number;/** Turn that sets the paddles across the current. */rotation:number}
/** A river turns the wheel; a lake and the sea do not. Steeper water gives more. */
export function wheelSpot(plan:FreshWaterPlan|null|undefined,p:Vec3,bed:number):WheelSpot|null{
  if(!plan)return null;const level=freshLevelAt(plan,p.x,p.z);if(level===null)return null;const deep=level-bed;if(deep<WHEEL.LEAST||deep>WHEEL.MOST)return null;
  let best:ReturnType<typeof streamAt>|null=null;for(const stream of plan.streams){const s=streamAt(stream,p.x,p.z);if(s.edge<-WHEEL.BANK&&Math.abs(s.level-level)<.25&&(!best||s.edge<best.edge))best=s;}
  return best?{flow:Math.min(1,.4+best.fall*7),rotation:Math.atan2(best.fx,best.fz)}:null;
}
