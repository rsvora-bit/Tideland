import type {EngineKind} from './rollingStock';

/** Parts of a cab that move. */
export type CabPart='power'|'brake'|'horn'|'light'|'fan'|'stop'|'rotor';
export const CAB_PARTS:readonly CabPart[]=['power','brake','horn','light','fan','stop','rotor'];
/** What a hand can use while somebody drives or stands in the cab. */
export type CabControl='horn'|'light'|'fan'|'stop';
export type DialRead='speed'|'fuel'|'pressure'|'effort';
/** A round gauge on the board: to the driver's left and up from its middle, radius, all in metres. */
export interface Dial{u:number;v:number;r:number;read:DialRead}
export interface CabPlan{/** Pivots: to the driver's left, above the floor, behind the front wall. Same numbers as in tools/world-art/build_trains_v21.py. */parts:Readonly<Record<CabPart,readonly [number,number,number]>>;
  /** Axis on which the two levers turn, radians for a step of the power lever, and the brake released and applied. */turn:{axis:'x'|'y'|'z';brakeAxis:'x'|'y'|'z';step:number;brake:readonly [number,number]};/** The horn is pushed or pulled down by so many metres, or turned. */horn:{move?:number;turn?:number};dials:readonly Dial[];/** Share of the shaking of the heaviest engine and the beat of its motor, hertz. */shake:number;beat:number}
export const CABS:Readonly<Record<EngineKind,CabPlan>>={
  metro:{parts:{power:[.62,1,.34],brake:[-.62,1,.34],horn:[.30,1.72,.46],light:[-.28,.935,.43],fan:[-.14,.935,.43],stop:[.16,.845,.44],rotor:[.88,1.66,.20]},turn:{axis:'y',brakeAxis:'y',step:.27,brake:[-.7,.75]},horn:{move:-.09},dials:[{u:0,v:0,r:.108,read:'speed'},{u:.211,v:0,r:.078,read:'pressure'},{u:-.211,v:0,r:.078,read:'fuel'}],shake:1,beat:15},
  open:{parts:{power:[.64,.80,.52],brake:[-.64,1.10,.40],horn:[.30,.87,.42],light:[-.28,.87,.42],fan:[-.14,.87,.42],stop:[.14,.865,.42],rotor:[.94,1.03,.26]},turn:{axis:'x',brakeAxis:'z',step:.085,brake:[0,2.3]},horn:{move:-.014},dials:[{u:.400,v:.022,r:.094,read:'speed'},{u:-.400,v:.022,r:.094,read:'fuel'},{u:.140,v:.018,r:.080,read:'pressure'},{u:-.140,v:.018,r:.080,read:'effort'}],shake:.9,beat:13},
  covered:{parts:{power:[.66,1,.36],brake:[-.66,1,.36],horn:[.30,.885,.46],light:[-.28,.885,.46],fan:[-.14,.885,.46],stop:[.14,.877,.46],rotor:[.86,1.86,.26]},turn:{axis:'x',brakeAxis:'x',step:.17,brake:[.35,-.5]},horn:{move:-.014},dials:[{u:.400,v:.022,r:.094,read:'speed'},{u:-.400,v:.022,r:.094,read:'fuel'}],shake:.7,beat:13},
  heavy:{parts:{power:[.74,.98,.32],brake:[-.74,.98,.32],horn:[.90,1,.34],light:[-.28,.87,.46],fan:[-.14,.87,.46],stop:[.12,.864,.46],rotor:[1,1.72,.20]},turn:{axis:'x',brakeAxis:'x',step:.15,brake:[.4,-.45]},horn:{turn:-.5},dials:[{u:.1115,v:0,r:.106,read:'speed'},{u:-.1115,v:0,r:.106,read:'pressure'}],shake:.55,beat:8},
};
/** Metres a half door slides along the wall, and seconds it takes. */
export const DOOR_SLIDE=.70,DOOR_TIME=.55,DOOR_HIGH=1.08;
/** Seconds of the start: the needles sweep, the lamps are tested. */
export const START_TIME=1.6;
/** Needles during the start: up to the end of the scale and back. */
export const startSweep=(t:number):number=>t<=0||t>=1?0:Math.sin(t*Math.PI)**1.5;
/** Pressure in the brake pipe, 0 to 1, after `dt`: braking lets the air out fast, the pump fills it slowly, and only while the engine runs. */
export function brakePipe(now:number,brake:boolean,engine:boolean,dt:number):number{return brake?Math.max(.32,now-dt*(now>.32?1.5:0)):engine?Math.min(1,now+dt*.24):now;}
export interface Sway{x:number;y:number;pitch:number;roll:number}
/** How far the eye of somebody in a cab moves: millimetres of the motor, of the way over the rails and of the last joint, and a small nod with braking. Never enough to feel unwell. */
export function cabSway(plan:CabPlan,time:number,speed:number,power:number,jolt:number,slow:number):Sway{
  const way=Math.min(1,Math.abs(speed)/16),motor=power>0?.35+.65*power:0,w=time*Math.PI*2,s=plan.shake;
  return{x:s*(way*.0034*Math.sin(w*.83)*Math.sin(w*.31+1)+motor*.00022*Math.sin(w*plan.beat)),y:s*(way*.0021*Math.sin(w*1.37)+motor*.00030*Math.sin(w*plan.beat*1.07+.6)-jolt*.0032),pitch:Math.max(-.007,Math.min(.007,slow*.0045)),roll:s*way*.0019*Math.sin(w*.61+.4)};
}
