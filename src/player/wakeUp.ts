/** Waking up on the shore: darkness, eyes that open, a look at the sky, and one calm movement to the feet. */
export type WakePhase='off'|'dark'|'eyes'|'lying'|'rising';
export interface WakePose {/** 0 open, 1 closed */lid:number;/** eye height over the feet, metres */height:number;pitch:number;roll:number;forward:number}
const ease=(t:number)=>{const v=Math.max(0,Math.min(1,t));return v*v*v*(v*(v*6-15)+10);};
const track=(t:number,keys:readonly (readonly [number,number])[])=>{if(t<=keys[0]![0])return keys[0]![1];for(let i=1;i<keys.length;i++){const a=keys[i-1]!,b=keys[i]!;if(t<=b[0])return a[1]+(b[1]-a[1])*ease((t-a[0])/(b[0]-a[0]));}return keys.at(-1)![1];};
export const WAKE={EYE:1.65,LOW:.24,PITCH:.62,ROLL:.13,/** Looking at the hands while they push. */DOWN:-.62,DARK:1.1,EYES:2.9,RISE:3.6,SHORT_DARK:.45,SHORT_EYES:1.1,SHORT_RISE:2.3} as const;
export class WakeUp {
  phase:WakePhase='off';private time=0;private quick=false;private calm=false;private hurry=1;
  onPhase:(phase:WakePhase)=>void=()=>{};
  get active(){return this.phase!=='off';}
  get canRise(){return this.phase==='lying';}
  /** `short` after a death: the player knows the way and stands up without a key. `calm` keeps the view almost level, for players who limit camera motion. */
  start(short=false,calm=false){this.time=0;this.quick=short;this.calm=calm;this.hurry=1;this.enter('dark');}
  /** Any key or button. Early presses open the eyes at once; a press while rising finishes the movement. */
  press(){if(this.phase==='dark'||this.phase==='eyes')this.enter('rising');else if(this.phase==='lying')this.enter('rising');else if(this.phase==='rising')this.hurry=3.2;}
  stop(){if(this.active)this.enter('off');}
  /** How far the getting up is, 0 to 1. */
  get rise(){return this.phase==='rising'?Math.min(1,this.time/(this.quick?WAKE.SHORT_RISE:WAKE.RISE)):0;}
  private enter(phase:WakePhase){this.fromLid=this.phase==='off'?1:this.lid();this.phase=phase;this.time=0;this.onPhase(phase);}
  private fromLid=1;
  private lid():number{
    if(this.phase==='dark')return 1;if(this.phase==='lying'||this.phase==='off')return 0;
    if(this.phase==='rising')return this.fromLid*(1-ease(this.time/.7));
    const t=this.time/(this.quick?WAKE.SHORT_EYES:WAKE.EYES);return this.quick?1-ease(t):track(t,[[0,1],[.26,.55],[.44,.94],[.68,.22],[.78,.5],[1,0]]);
  }
  update(dt:number):WakePose|null{
    if(!this.active)return null;this.time+=dt*this.hurry;
    if(this.phase==='dark'&&this.time>=(this.quick?WAKE.SHORT_DARK:WAKE.DARK))this.enter('eyes');
    else if(this.phase==='eyes'&&this.time>=(this.quick?WAKE.SHORT_EYES:WAKE.EYES))this.enter(this.quick?'rising':'lying');
    else if(this.phase==='rising'&&this.time>=(this.quick?WAKE.SHORT_RISE:WAKE.RISE)){this.enter('off');return null;}
    const lid=this.lid(),tilt=this.calm?.3:1,lean=this.calm?0:WAKE.ROLL;if(this.phase!=='rising')return{lid,height:WAKE.LOW,pitch:WAKE.PITCH*tilt,roll:lean,forward:-.55};
    // Turn over the shoulder, look down at the hands, push the body up, one foot under it, stand. Height never goes back.
    const t=this.rise;
    return{lid,height:track(t,[[0,WAKE.LOW],[.3,.46],[.56,.86],[1,WAKE.EYE]]),pitch:tilt*track(t,[[0,WAKE.PITCH],[.38,WAKE.DOWN],[.52,WAKE.DOWN],[.96,0]]),roll:lean*track(t,[[0,1],[.2,1.25],[.5,0]]),forward:track(t,[[0,-.55],[.5,-.06],[1,0]])};
  }
}
