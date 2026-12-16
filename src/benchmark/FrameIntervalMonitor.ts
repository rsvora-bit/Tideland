export class FrameIntervalMonitor {
  private readonly values:number[];private cursor=0;private count=0;private previous=0;private hasPrevious=false;
  constructor(private readonly capacity=600){this.values=Array(capacity).fill(0);}
  push(timestamp:number):void{if(this.hasPrevious){const interval=timestamp-this.previous;if(Number.isFinite(interval)&&interval>0){this.values[this.cursor]=interval;this.cursor=(this.cursor+1)%this.capacity;this.count=Math.min(this.count+1,this.capacity);}}this.previous=timestamp;this.hasPrevious=true;}
  /** Exclude time when the browser suspended rendering while retaining the visible-frame history. */
  breakSequence():void{this.previous=0;this.hasPrevious=false;}
  reset():void{this.cursor=0;this.count=0;this.previous=0;this.hasPrevious=false;}
  snapshot():number[]{const start=(this.cursor-this.count+this.capacity)%this.capacity;return Array.from({length:this.count},(_,index)=>this.values[(start+index)%this.capacity]!);}
}
