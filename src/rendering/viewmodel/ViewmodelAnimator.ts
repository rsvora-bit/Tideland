/**
 * Pure (no WebGL) state machine that sequences authored viewmodel clips.
 *
 * equip -> idle (loop); swing -> [impact if contact was confirmed] -> recovery -> idle.
 * `unequip` plays the equip clip backwards. Tools with an authored `hold` clip
 * (bow draw, revolver reload) also have a scrubbed state: `setHold(v)` with v > 0
 * blends idle (or recovery) into `hold`, whose clip time follows v (0-1) instead of
 * the clock; `swing()` from hold releases it and v back at 0 returns to idle.
 * Gameplay timing is never derived
 * from this class: it only turns `swing()` / `impact()` notifications into a
 * clip name and a clip-local time for the mixer.
 */
export type ViewmodelClip='equip'|'idle'|'swing'|'impact'|'recovery';
/** Clips including the optional scrubbed `hold` clip (bow draw, revolver reload). */
export type ViewmodelAnyClip=ViewmodelClip|'hold';
export type ViewmodelAnimatorState='hidden'|'equip'|'idle'|'swing'|'impact'|'recovery'|'unequip'|'hold';
export interface ViewmodelClipDurations {equip:number;idle:number;swing:number;impact:number;recovery:number;hold?:number}
export interface ViewmodelSample<C extends ViewmodelAnyClip=ViewmodelAnyClip> {clip:C;time:number;from:{clip:C;time:number}|null;blend:number}
/** Clip type a sampler can return: `hold` only when its durations can carry one. */
export type ViewmodelClipOf<D>='hold' extends keyof D?ViewmodelAnyClip:ViewmodelClip;
export type ViewmodelAnimatorEvent='equipped'|'contact'|'impact'|'recovered'|'unequipped';

export class ViewmodelAnimator<D extends ViewmodelClipDurations=ViewmodelClipDurations> {
  state:ViewmodelAnimatorState='hidden';
  private time=0;
  private idleTime=0;
  private impactQueued=false;
  private from:{clip:ViewmodelAnyClip;time:number}|null=null;
  private fade=0;
  private readonly events:ViewmodelAnimatorEvent[]=[];
  private holdValue=0;
  /** Hold values at or below this count as released (no hold pose). */
  static readonly HOLD_EPSILON=.02;

  constructor(readonly durations:D,readonly crossfade=.06,readonly unequipDuration=.17){}

  equip(){this.enter('equip',false);}
  unequip(){if(this.state!=='hidden'&&this.state!=='unequip')this.enter('unequip',true);}
  hide(){this.state='hidden';this.time=0;this.from=null;this.fade=0;this.impactQueued=false;this.holdValue=0;}

  /** Scrub value (0-1) of the authored hold clip; ignored by tools without one. */
  setHold(value:number){this.holdValue=this.durations.hold?Math.min(1,Math.max(0,Number.isFinite(value)?value:0)):0;}
  get hold(){return this.holdValue;}

  /** Returns false when the request is ignored (already swinging, hidden or lowering). */
  swing():boolean{
    if(this.state==='hidden'||this.state==='unequip'||this.state==='swing')return false;
    this.impactQueued=false;this.enter('swing',this.state!=='idle');return true;
  }

  /** Contact confirmed by gameplay. Plays at the contact frame of the current swing. */
  impact():boolean{
    if(this.state!=='swing')return false;
    this.impactQueued=true;return true;
  }

  /** Advances the machine; returns events raised during this step (cleared on each call). */
  update(dt:number):ViewmodelAnimatorEvent[]{
    this.events.length=0;
    if(this.state==='hidden')return this.events;
    this.fade=Math.max(0,this.fade-dt);
    const holding=this.holdValue>ViewmodelAnimator.HOLD_EPSILON;
    if(this.state==='hold'){
      this.idleTime=(this.idleTime+dt)%this.durations.idle;
      if(!holding)this.enterIdle(this.idleTime,true);
      return this.events;
    }
    if(holding&&(this.state==='idle'||this.state==='recovery')){this.enter('hold',true);return this.events;}
    if(this.state==='idle'){this.idleTime=(this.idleTime+dt)%this.durations.idle;return this.events;}
    this.time+=dt;
    for(let guard=0;guard<4;guard++){
      const length=this.stateLength();
      if(this.time<length)break;
      const overflow=this.time-length;
      if(this.state==='equip'){this.events.push('equipped');this.enterIdle(overflow);break;}
      if(this.state==='unequip'){this.events.push('unequipped');this.hide();break;}
      if(this.state==='swing'){
        this.events.push('contact');
        if(this.impactQueued){this.events.push('impact');this.enter('impact',false);}
        // A miss recovers from the contact pose; the recovery clip starts from the
        // settled impact pose, so blend the small difference away.
        else this.enter('recovery',true);
        this.time=overflow;continue;
      }
      if(this.state==='impact'){this.enter('recovery',false);this.time=overflow;continue;}
      if(this.state==='recovery'){this.events.push('recovered');this.enterIdle(overflow);break;}
    }
    return this.events;
  }

  sample():ViewmodelSample<ViewmodelClipOf<D>>|null{
    if(this.state==='hidden')return null;
    const blend=this.from&&this.crossfade>0?1-this.fade/this.crossfade:1;
    return {...this.current(),from:blend<1?this.from:null,blend:blend<1?blend:1} as ViewmodelSample<ViewmodelClipOf<D>>;
  }

  snapshot(){return {state:this.state,time:this.time,idleTime:this.idleTime,impactQueued:this.impactQueued,fading:this.fade>0,hold:this.holdValue};}

  private current():{clip:ViewmodelAnyClip;time:number}{
    switch(this.state){
      case 'idle':return {clip:'idle',time:this.idleTime};
      case 'hold':return {clip:'hold',time:(this.durations.hold??0)*this.holdValue};
      case 'unequip':return {clip:'equip',time:this.durations.equip*Math.max(0,1-this.time/this.unequipDuration)};
      case 'hidden':return {clip:'equip',time:0};
      default:return {clip:this.state,time:Math.min(this.time,this.durations[this.state])};
    }
  }

  private stateLength(){return this.state==='unequip'?this.unequipDuration:this.state==='hidden'||this.state==='idle'||this.state==='hold'?Infinity:this.durations[this.state];}

  private enter(state:ViewmodelAnimatorState,blend:boolean){
    const previous=this.state==='hidden'?null:this.current();
    this.state=state;this.time=0;
    if(blend&&previous){this.from=previous;this.fade=this.crossfade;}else{this.from=null;this.fade=0;}
  }

  private enterIdle(overflow:number,blend=false){
    const previous=blend?this.current():null;
    this.state='idle';this.time=0;this.idleTime=overflow%this.durations.idle;this.impactQueued=false;
    if(previous){this.from=previous;this.fade=this.crossfade;}
  }
}
