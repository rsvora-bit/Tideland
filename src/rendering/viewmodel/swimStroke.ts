/**
 * Where the hands of a swimmer are, in the space of the hand camera (x right, y up, -z forward). Pure numbers for the right hand;
 * the left hand mirrors x. The path follows the distance swum, so the hands never slide through the water.
 */
export interface HandPose {/** Wrist. */x:number;y:number;z:number;/** Direction of the fingers. */fx:number;fy:number;fz:number;/** Direction out of the palm. */px:number;py:number;pz:number;/** 0 flat hand, 1 half closed. */curl:number}
type Key=readonly [at:number,x:number,y:number,z:number,fx:number,fy:number,fz:number,px:number,py:number,pz:number,curl:number];
/** Front crawl: reach over the water, glide, pull down and back, leave the picture at the hip. */
const CRAWL:readonly Key[]=[
  [0,   .20,-.045,-.50, -.12,-.16,-.98, -.10,-.96,.20, .14],
  [.12, .15,-.075,-.63, -.12,-.10,-.98, -.06,-.97,.14, .06],
  [.26, .135,-.115,-.67, -.08,-.24,-.96, -.05,-.92,.38, .08],
  [.42, .15,-.19,-.60, -.12,-.62,-.78, -.05,-.66,.75, .14],
  [.57, .18,-.30,-.46, -.18,-.82,-.55, -.05,-.42,.90, .18],
  [.71, .29,-.44,-.30, -.05,-.70,-.70, -.25,-.55,.78, .30],
  [.86, .35,-.20,-.34, -.20,-.36,-.91, -.42,-.84,.34, .34],
];
/** Breaststroke under water, both hands together: forward, out and round to the chest. */
const BREAST:readonly Key[]=[
  [0,   .075,-.115,-.64, -.06,.02,-1, -.20,-.97,.05, .05],
  [.20, .08,-.11,-.68, -.02,.02,-1, .25,-.97,.05, .04],
  [.36, .21,-.10,-.65, .26,-.06,-.96, .66,-.70,.28, .10],
  [.50, .32,-.13,-.56, .36,-.24,-.90, .50,-.52,.68, .16],
  [.64, .28,-.23,-.46, .02,-.42,-.91, -.18,-.55,.80, .24],
  [.78, .12,-.235,-.42, -.30,-.04,-.95, -.76,-.62,.18, .28],
  [.89, .085,-.17,-.52, -.15,.05,-.99, -.55,-.83,.08, .14],
];
/** Treading water: a slow figure of eight at the sides. */
export function treadPose(time:number):HandPose{
  const a=time*1.7,s=Math.sin(a),c=Math.cos(a*2);
  return normPose({x:.25+s*.055,y:-.18+c*.014,z:-.52+s*.012,fx:-.30+s*.12,fy:-.16,fz:-.94,px:-.05+Math.cos(a)*.30,py:-.95,pz:.12,curl:.2+.05*s});
}
const FIELDS=['x','y','z','fx','fy','fz','px','py','pz','curl'] as const;
export function normPose(p:HandPose):HandPose{
  const f=Math.hypot(p.fx,p.fy,p.fz)||1;p.fx/=f;p.fy/=f;p.fz/=f;
  // The palm stays square to the fingers.
  const d=p.px*p.fx+p.py*p.fy+p.pz*p.fz;p.px-=d*p.fx;p.py-=d*p.fy;p.pz-=d*p.fz;const n=Math.hypot(p.px,p.py,p.pz)||1;p.px/=n;p.py/=n;p.pz/=n;return p;
}
/** Closed smooth curve through the keys (cubic Hermite with the uneven spacing of the keys). */
function along(keys:readonly Key[],phase:number):HandPose{
  const n=keys.length,u=phase-Math.floor(phase);let i=n-1;for(let k=0;k<n;k++)if(keys[k]![0]<=u)i=k;
  const key=(k:number)=>keys[(k%n+n)%n]!,time=(k:number)=>key(k)[0]+Math.floor(k/n),t0=time(i),t1=time(i+1),h=t1-t0,t=(u-t0)/h,out={} as HandPose;
  FIELDS.forEach((field,f)=>{const v=(k:number)=>key(k)[f+1]!,a=v(i),b=v(i+1),ma=(b-v(i-1))/(t1-time(i-1))*h,mb=(v(i+2)-a)/(time(i+2)-t0)*h,t2=t*t,t3=t2*t;out[field]=a*(2*t3-3*t2+1)+ma*(t3-2*t2+t)+b*(3*t2-2*t3)+mb*(t3-t2);});
  return normPose(out);
}
export const crawlPose=(phase:number)=>along(CRAWL,phase);
export const breastPose=(phase:number)=>along(BREAST,phase);
export function mixPose(a:HandPose,b:HandPose,t:number):HandPose{if(t<=0)return a;if(t>=1)return b;const out={} as HandPose;for(const f of FIELDS)out[f]=a[f]+(b[f]-a[f])*t;return normPose(out);}

/** Metres swum in one full cycle: two strokes on the surface, one under water. */
export const CYCLE_METRES={surface:4.2,dive:3.1} as const;
export interface SwimMotion {under:boolean;/** Speed through the water. */speed:number;/** Pull of the body up or down. */vertical:number}
const smooth=(v:number)=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t);};
export class SwimStroke {
  phase=.62;private time=0;private power=0;private depth=0;private lift=0;
  start(under:boolean){this.phase=under?.86:.62;this.power=0;this.depth=under?1:0;this.lift=0;}
  /** How much the hands stroke (1) or only hold the swimmer up (0). */
  get effort(){return this.power;}
  /** Holds one moment of the stroke, for pictures and tests; null runs on. */
  hold(at:{phase:number;effort:number;depth:number}|null):void{this.held=at;if(at){this.phase=at.phase;this.power=at.effort;this.depth=at.depth;this.lift=0;}}
  private held:{phase:number;effort:number;depth:number}|null=null;
  update(dt:number,m:SwimMotion):void{
    if(this.held)return;
    this.time+=dt;const ease=(from:number,to:number,rate:number)=>from+(to-from)*(1-Math.exp(-rate*dt)),speed=Math.max(0,m.speed);
    this.power=ease(this.power,smooth((speed-.25)/.9),speed>.4?5:2.6);this.depth=ease(this.depth,m.under?1:0,4);this.lift=ease(this.lift,Math.max(-1,Math.min(1,m.vertical/2.5)),4);
    // The last stroke is finished slowly instead of stopping in the middle of the picture.
    const metres=CYCLE_METRES.surface+(CYCLE_METRES.dive-CYCLE_METRES.surface)*this.depth;this.phase=(this.phase+Math.max(speed,this.power*.7)*dt/metres)%1;
  }
  /** Other work for the same bare hands, for example pushing up from the ground. */
  other:((side:1|-1)=>HandPose)|null=null;
  hand(side:1|-1):HandPose{
    if(this.other)return this.other(side);
    const rest=treadPose(this.time+(side<0?.35:0)),surface=crawlPose(this.phase+(side<0?.5:0)),stroke=mixPose(surface,breastPose(this.phase),smooth(this.depth)),pose=mixPose(rest,stroke,this.power);
    // Rising pushes the hands down, sinking lifts them.
    return{...pose,y:pose.y-this.lift*.035};
  }
  snapshot(){return{phase:this.phase,effort:this.power,depth:this.depth};}
}
