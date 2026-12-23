/** Lightning and thunder of a storm. Everything follows from a seed and a clock, so a benchmark can repeat the very same storm. */
export interface Strike {/** Seconds after the start of its bucket. */ at:number;/** Direction from the viewer, radians. */ azimuth:number;/** Metres to the bolt. */ distance:number;seed:number}
export const STRIKE_BUCKET=11,SOUND_SPEED=343,STORM_FROM=.4;
const roll=(seed:number,n:number)=>{const value=Math.sin(seed*.000173+n*127.1)*43758.5453;return value-Math.floor(value);};

/** Strikes of one 11 s window: none, one or two and never closer than 2.5 s, so a storm flashes about four times a minute. */
export function strikesInBucket(seed:number,bucket:number):Strike[]{
  const make=(at:number,salt:number):Strike=>({at,azimuth:roll(seed+salt,bucket*5+1)*Math.PI*2,distance:240+Math.pow(roll(seed+salt,bucket*5+2),1.4)*1500,seed:Math.floor(roll(seed+salt,bucket*5+3)*1e6)}),strikes:Strike[]=[];
  if(roll(seed,bucket)>.88)strikes.push(make(0,17));if(roll(seed+4099,bucket)<.62)strikes.push(make(2.5+roll(seed+911,bucket)*7,53));return strikes;
}
/** Brightness of the flash `age` seconds after the strike: two strokes, the second weaker, then an afterglow. With reduced flashes one slow, faint glow. */
export function flashLevel(age:number,distance:number,reduced:boolean):number{
  if(age<0)return 0;const near=1/(1+Math.pow(distance/900,2)),peak=.5+.85*near;
  if(reduced)return age>1?0:peak*.26*Math.sin(Math.PI*Math.min(1,age));
  const stroke=(start:number,gain:number,decay:number)=>age<start?0:gain*Math.min(1,(age-start)/.018)*Math.exp(-(age-start)/decay);
  return age>.9?0:peak*Math.min(1,Math.max(stroke(0,1,.07),stroke(.17,.72,.16)));
}
export const thunderDelay=(distance:number)=>distance/SOUND_SPEED;
/** Loudness 0.12 to 1 and the kind of sound: close lightning cracks, distant thunder only rolls. */
export function thunderVoice(distance:number):{cue:'weather.thunder.near'|'weather.thunder.mid'|'weather.thunder.far';volume:number}{
  return{cue:distance<430?'weather.thunder.near':distance<950?'weather.thunder.mid':'weather.thunder.far',volume:Math.max(.2,Math.min(1.25,1.35-distance/1500))};
}

export interface ThunderDue {x:number;z:number;distance:number}
export interface StormState {bucket:number;fired:number;age:number;distance:number;thunder:{wait:number;x:number;z:number;distance:number}[]}
/** Runs the plan: tells when a bolt starts, how bright the sky is and when its thunder arrives. */
export class StormClock {
  state:StormState={bucket:-1,fired:0,age:9,distance:900,thunder:[]};reduced=false;
  advance(dt:number,seed:number,clock:number,storm:number,x:number,z:number):{level:number;started:Strike|null;at:{x:number;z:number}|null;thunder:ThunderDue[]}{
    const s=this.state,due:ThunderDue[]=[];let started:Strike|null=null,at:{x:number;z:number}|null=null;
    for(const wave of s.thunder)wave.wait-=dt;s.thunder=s.thunder.filter(wave=>{if(wave.wait>0)return true;due.push({x:wave.x,z:wave.z,distance:wave.distance});return false;});
    s.age+=dt;const bucket=Math.floor(clock/STRIKE_BUCKET);if(bucket!==s.bucket){s.bucket=bucket;s.fired=0;}
    if(storm>=STORM_FROM){const plan=strikesInBucket(seed,bucket),next=plan[s.fired],local=clock-bucket*STRIKE_BUCKET;if(next&&local>=next.at){s.fired++;
      // A strike whose moment passed long ago (a loaded save, a jump in time) is skipped, not shown late.
      if(local-next.at<.5){started=next;s.age=0;s.distance=next.distance;at={x:x+Math.cos(next.azimuth)*next.distance,z:z+Math.sin(next.azimuth)*next.distance};s.thunder.push({wait:thunderDelay(next.distance),distance:next.distance,...at});}}}
    else s.age=9;
    return{level:storm>=STORM_FROM?flashLevel(s.age,s.distance,this.reduced):0,started,at,thunder:due};
  }
  reset():void{this.state={bucket:-1,fired:0,age:9,distance:900,thunder:[]};}
}
