import {frameInterval} from '../benchmark/metrics';

/**
 * Frame numbers for F3 and the counter. Three different times are kept apart:
 *  - the interval between two drawn frames: the browser's own frame time with VSync, the real clock without it, because spare frames
 *    may carry the stamp of the next refresh and would then vanish from the count;
 *  - the time the processor spent on one frame, from the start of the callback to its end;
 *  - the time of the graphics card, measured elsewhere by a timer query.
 * None of them says when a picture appeared on the screen: a browser does not tell. A frame drawn in the refresh callback can be shown,
 * a spare one between two refreshes is replaced by it, so `screenFps` is an upper limit and not a count.
 */
export interface FrameReading {
  /** Frames drawn per second over the last half second. */fps:number;
  /** The longest interval in that half second. */worstMs:number;
  /** Mean interval in that half second. */frameMs:number;
  /** Processor time per frame in that half second. */cpuMs:number;
  /** At most this many different pictures a second can have been shown. */screenFps:number;
  /** Shortest usual time between two refreshes, or the interval kept by a limit. */budgetMs:number;
}
const KEEP_MS=10_000,RECENT_MS=500;
export class FrameMeter {
  private readonly at:Float64Array;private readonly interval:Float64Array;private readonly cpu:Float64Array;private readonly spare:Uint8Array;
  private cursor=0;private count=0;private previous:{stamp:number;clock:number}|null=null;private open=false;
  constructor(private readonly capacity=4096){this.at=new Float64Array(capacity);this.interval=new Float64Array(capacity);this.cpu=new Float64Array(capacity);this.spare=new Uint8Array(capacity);}
  /** Start of a frame. `stamp` is the time given by the frame loop, `clock` the real time now. */
  begin(stamp:number,clock:number,vsync:boolean,spare=false):void{
    const now={stamp,clock},interval=this.previous?frameInterval(vsync,this.previous,now):0;this.previous=now;this.open=false;
    if(!(interval>0)||!Number.isFinite(interval))return;
    this.at[this.cursor]=clock;this.interval[this.cursor]=interval;this.cpu[this.cursor]=0;this.spare[this.cursor]=spare?1:0;
    this.cursor=(this.cursor+1)%this.capacity;this.count=Math.min(this.count+1,this.capacity);this.open=true;
  }
  /** End of the work of the processor on the frame that began last. */
  end(clock:number):void{if(!this.open)return;const i=(this.cursor-1+this.capacity)%this.capacity;this.cpu[i]=Math.max(0,clock-this.at[i]!);this.open=false;}
  /** After a pause of the page or a change of mode the next interval is not a frame. */
  breakSequence():void{this.previous=null;this.open=false;}
  reset():void{this.cursor=0;this.count=0;this.breakSequence();}
  private *newest():Generator<number>{for(let n=1;n<=this.count;n++)yield(this.cursor-n+this.capacity)%this.capacity;}
  /** Intervals of the last ten seconds, oldest first. */
  snapshot():number[]{const out:number[]=[];let total=0;for(const i of this.newest()){if(total>=KEEP_MS)break;total+=this.interval[i]!;out.push(this.interval[i]!);}return out.reverse();}
  recent(windowMs=RECENT_MS):FrameReading{
    let total=0,frames=0,worst=0,cpu=0,cpuFrames=0,refreshes=0;const steps:number[]=[];
    for(const i of this.newest()){
      if(total>=windowMs&&frames>1)break;const interval=this.interval[i]!;total+=interval;frames++;worst=Math.max(worst,interval);
      // The newest frame is still being worked on.
      if(!(frames===1&&this.open)){cpu+=this.cpu[i]!;cpuFrames++;}
      if(!this.spare[i])refreshes++;
    }
    if(!frames)return{fps:0,worstMs:0,frameMs:0,cpuMs:0,screenFps:0,budgetMs:0};
    // The rhythm the page can reach at best: nearly the shortest step between refreshes in the last ten seconds.
    let seen=0;for(const i of this.newest()){if(seen>=KEEP_MS)break;seen+=this.interval[i]!;if(!this.spare[i])steps.push(this.interval[i]!);}
    steps.sort((a,b)=>a-b);const perSecond=1000/total,screenFps=refreshes*perSecond;
    return{fps:frames*perSecond,worstMs:worst,frameMs:total/frames,cpuMs:cpuFrames?cpu/cpuFrames:0,screenFps,budgetMs:refreshes===frames?steps[Math.floor(steps.length*.05)]??0:screenFps?1000/screenFps:0};
  }
}
