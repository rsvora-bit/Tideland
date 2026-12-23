/** Seconds between the click and the first flame: the hand lifts and strikes first. */
const STRIKE=.16,GROW=.42,DIE=.2,GESTURE=.55;
/** How far the hand torch burns, from cold (0) to steady (1) with a short flare while it catches. Drives flame size, light and the hand. */
export class TorchFlame {
  private on=false;private time=Infinity;private from=0;level=0;
  get lit(){return this.on;}
  set(on:boolean,immediate=false):void{
    if(immediate){this.on=on;this.time=Infinity;this.level=on?1:0;return;}
    if(on===this.on)return;this.on=on;this.from=this.level;this.time=0;
  }
  update(dt:number):void{
    if(this.time===Infinity)return;this.time+=Math.max(0,dt);
    if(this.on){const u=Math.min(1,Math.max(0,(this.time-STRIKE)/GROW)),grown=1-(1-u)**3;this.level=Math.max(this.from*(1-u),grown+Math.sin(Math.PI*u)*.3*u);}
    else this.level=this.from*Math.max(0,1-this.time/DIE)**1.5;
    if(this.time>GESTURE+.1){this.time=Infinity;this.level=this.on?1:0;}
  }
  /** Hand movement, 0 at rest and 1 at the peak of the strike; a smaller flick puts the torch out. */
  get gesture():number{return this.time<GESTURE?Math.sin(this.time/GESTURE*Math.PI)**2*(this.on?1:.45):0;}
}
