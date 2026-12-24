import {randomSource} from './noise';

/**
 * Small harmless animals around the player: squirrels, crabs, frogs, butterflies and dragonflies. Where they are, what they do and when
 * they call; no rendering and no sound here. They are scenery like the birds: never saved, never hunted, and they refill with time.
 */
export type CritterKind='squirrel'|'crab'|'frog'|'butterfly'|'dragonfly';
export type CritterMode='sit'|'run'|'climb'|'hide'|'dig'|'hop'|'fly'|'swim';
export interface Critter {
  id:number;kind:CritterKind;mode:CritterMode;alive:boolean;
  /** Feet of ground animals, body of flying ones. */
  x:number;y:number;z:number;
  yaw:number;pitch:number;bank:number;
  /** Direction of the ground (or bark) under it. */
  nx:number;ny:number;nz:number;
  /** 0..1 grows in and out where nobody can watch closely. */
  size:number;
  /** Phase of legs or wings; `gait` 0 still .. 1 full movement; `pose` is the resting shape (upright squirrel, closed wings, leaping frog); `accent` a short gesture. */
  beat:number;gait:number;pose:number;accent:number;
  /** 0..1, picks the colour of this animal. */
  tint:number;
}
export interface Trunk {id:string;x:number;y:number;z:number;/** Centre and radius of the bark at a height above the foot. */at(height:number):{x:number;z:number;r:number};/** How far up the bare trunk can be climbed. */top:number}
export interface Spot {x:number;y:number;z:number}
export interface CritterWorld {
  heightAt(x:number,z:number):number;biomeAt(x:number,z:number):string;
  /** Height of the sea surface. */
  seaAt(x:number,z:number):number;
  /** Nothing solid within `r` of a point on the ground. */
  free(x:number,z:number,r:number,lift:number):boolean;
  trunks(x:number,z:number,reach:number):Trunk[];standing(id:string):boolean;
  flowers(x:number,z:number,reach:number):Spot[];
  /** Middle of the marsh pools, at the water. */
  pools(x:number,z:number,reach:number):Spot[];
}
export interface CritterFrame {x:number;y:number;z:number;fx:number;fz:number;hour:number;daylight:number;rain:number;storm:number;/** Metres per second of the player, and whether they sneak. */speed:number;sneaking:boolean}
export interface CritterCall {cue:string;kind:CritterKind;id:number;x:number;y:number;z:number;volume:number}

interface Species {/** Most at once. */count:number;/** Distance at which a walking player scares it. */wary:number;/** Appears this far away even in view; nearer only behind the player. */seen:number;speed:number;radius:number}
export const CRITTER_KINDS:Readonly<Record<CritterKind,Species>>={
  squirrel:{count:4,wary:9.5,seen:38,speed:3.6,radius:.22},
  crab:{count:7,wary:5.2,seen:27,speed:1.15,radius:.18},
  frog:{count:6,wary:3.6,seen:24,speed:1.5,radius:.16},
  butterfly:{count:12,wary:1.9,seen:26,speed:1.5,radius:.2},
  dragonfly:{count:7,wary:2.6,seen:28,speed:5.5,radius:.25},
};
const KINDS=Object.keys(CRITTER_KINDS) as CritterKind[];
export const CRITTER_LIMIT=KINDS.reduce((sum,kind)=>sum+CRITTER_KINDS[kind].count,0);
/** Nearest place behind the player's back where one may appear, and the distance at which all are forgotten. */
export const CRITTER_NEAR=13,CRITTER_FORGET=54;

/** 0..1: how many of a kind are about at this time and in this weather. */
export function critterAbroad(kind:CritterKind,daylight:number,rain:number,storm:number):number{
  const day=Math.min(1,Math.max(0,(daylight-.25)*3));
  if(kind==='crab')return storm>.5?0:.55+.45*(1-day);
  if(kind==='frog')return storm>.75?.3:Math.min(1,.45+(1-day)*.55+rain*.5);
  if(kind==='squirrel')return storm>.35?0:day*(1-rain*.75);
  return storm>.2||rain>.15?0:day;
}
/** How much frogs sing: at dusk, through the night and in rain. */
export function croaking(hour:number,daylight:number,rain:number,storm:number):number{
  const dusk=Math.exp(-((hour-19.5)**2)/5);return storm>.6?0:Math.min(1,Math.max(dusk,daylight<.25?.6:.06,rain*.85));
}
/** Distance at which a player who moves like this scares the animal. */
export const alarmDistance=(kind:CritterKind,speed:number,sneaking:boolean):number=>CRITTER_KINDS[kind].wary*(speed<.3?.55:sneaking?.5:speed>4.6?1.45:1);

interface Member extends Critter {
  wait:number;speed:number;tx:number;ty:number;tz:number;fx:number;fy:number;fz:number;progress:number;length:number;hops:number;
  home:Spot;trunk?:Trunk;height:number;angle:number;fear:number;leaving:boolean;call:number;turn:number;rest:boolean;look:number;
}
const angleTo=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from)),clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));

export class CritterLife {
  readonly critters:Member[]=[];
  readonly stats={calls:0,scared:0,nearestAppearance:Infinity,deepest:0};
  private wished:CritterKind|null=null;private random:()=>number;private time=0;private spawnIn=0;private quiet=3;private share=1;
  constructor(readonly seed:number,private readonly world:CritterWorld){
    this.random=randomSource(seed^0x3c71e5);let id=0;
    for(const kind of KINDS)for(let i=0;i<CRITTER_KINDS[kind].count;i++)this.critters.push({id:id++,kind,mode:'sit',alive:false,x:0,y:-999,z:0,yaw:0,pitch:0,bank:0,nx:0,ny:1,nz:0,size:0,beat:0,gait:0,pose:0,accent:0,tint:0,wait:0,speed:0,tx:0,ty:0,tz:0,fx:0,fy:0,fz:0,progress:0,length:1,hops:0,home:{x:0,y:0,z:0},height:0,angle:0,fear:0,leaving:false,call:0,turn:1,rest:false,look:0});
  }
  get visible():number{let n=0;for(const c of this.critters)if(c.alive)n++;return n;}
  /** Share of the full numbers, by picture quality. */
  setShare(value:number):void{this.share=clamp(value);}
  /** Starts again from the same state, so a measured route always meets the same animals. */
  reset():void{this.random=randomSource(this.seed^0x3c71e5);this.time=0;this.spawnIn=0;this.quiet=3;for(const c of this.critters)this.forget(c);}
  /** Brings one kind to the viewer, for testing; null returns to the natural mix. */
  wish(kind:CritterKind|null):void{this.wished=kind;this.spawnIn=0;if(kind)for(const c of this.critters)if(c.kind!==kind)this.forget(c);}
  private forget(c:Member):void{c.alive=false;c.y=-999;c.size=0;c.trunk=undefined;}

  update(dt:number,view:CritterFrame,onCall?:(call:CritterCall)=>void):void{
    if(dt<=0)return;this.time+=dt;
    for(const c of this.critters)if(c.alive)this.live(c,dt,view,onCall);
    this.spawnIn-=dt;if(this.spawnIn<=0){this.spawnIn=.3;this.populate(view);}
    this.quiet-=dt;if(this.quiet<=0&&onCall)this.sing(view,onCall);
  }

  private live(c:Member,dt:number,view:CritterFrame,onCall?:(call:CritterCall)=>void):void{
    const rule=CRITTER_KINDS[c.kind],dx=c.x-view.x,dz=c.z-view.z,away=Math.hypot(dx,dz);
    if(away>CRITTER_FORGET){this.forget(c);return;}
    const gone=c.leaving&&(c.mode==='hide'||c.mode==='swim'||away>rule.seen);
    c.size=clamp(c.size+(gone?-dt*1.6:dt*1.5));if(gone&&c.size<=0){this.forget(c);return;}
    c.fear=Math.max(0,c.fear-dt);c.wait-=dt;c.accent=Math.max(0,c.accent-dt);c.call=Math.max(0,c.call-dt);
    // It leaves on its own when the hour or the weather is no longer right for it.
    if(!this.wished&&!c.leaving&&this.random()<dt*.25&&this.random()>critterAbroad(c.kind,view.daylight,view.rain,view.storm)*1.02+.02)c.leaving=true;
    const near=Math.hypot(away,(c.y-view.y+1.6)*.6),scared=near<alarmDistance(c.kind,view.speed,view.sneaking);
    if(scared&&c.fear<=0&&c.mode!=='climb'&&c.mode!=='hide'&&c.mode!=='dig'&&c.mode!=='swim')this.stats.scared++;
    if(scared)c.fear=1.6;
    if(c.kind==='squirrel')this.squirrel(c,dt,view,scared,onCall);else if(c.kind==='crab')this.crab(c,dt,view,scared,onCall);else if(c.kind==='frog')this.frog(c,dt,view,scared,onCall);
    else if(c.kind==='butterfly')this.butterfly(c,dt,view,scared);else this.dragonfly(c,dt,view,scared);
  }

  /** Puts it on the ground, along the slope. */
  private ground(c:Member,lift=0):void{
    const e=.14,w=this.world,h=w.heightAt(c.x,c.z),gx=(w.heightAt(c.x+e,c.z)-w.heightAt(c.x-e,c.z))/(2*e),gz=(w.heightAt(c.x,c.z+e)-w.heightAt(c.x,c.z-e))/(2*e),n=1/Math.hypot(gx,1,gz);
    c.y=h+lift;c.nx=-gx*n;c.ny=n;c.nz=-gz*n;
  }
  /** Free way on dry, walkable ground between two points. */
  private way(ax:number,az:number,bx:number,bz:number,r:number,low:number,skip=0):boolean{
    const d=Math.hypot(bx-ax,bz-az)-skip,steps=Math.max(1,Math.ceil(d/.45)),full=d+skip||1;let before=this.world.heightAt(ax,az);
    for(let i=1;i<=steps;i++){const t=i/steps*Math.max(0,d)/full,x=ax+(bx-ax)*t,z=az+(bz-az)*t,h=this.world.heightAt(x,z);if(h<low||Math.abs(h-before)>d/steps*.9||!this.world.free(x,z,r,.1))return false;before=h;}
    return true;
  }
  private turnTo(c:Member,yaw:number,dt:number,rate:number):number{const left=angleTo(c.yaw,yaw),step=clamp(left*(1-Math.exp(-dt*rate)),-dt*9,dt*9);c.yaw+=step;return Math.abs(left);}
  /** Runs towards the target; true once there. `side` turns the body across the way, for crabs. */
  private travel(c:Member,dt:number,speed:number,side=0):boolean{
    const dx=c.tx-c.x,dz=c.tz-c.z,left=Math.hypot(dx,dz);if(left<.03){c.speed=0;return true;}
    const off=this.turnTo(c,Math.atan2(dx,dz)+side,dt,11);c.speed+=(speed*(off>1?.25:1)-c.speed)*(1-Math.exp(-dt*9));const step=Math.min(left,c.speed*dt);c.x+=dx/left*step;c.z+=dz/left*step;
    c.gait+=(clamp(c.speed/Math.max(.1,speed))-c.gait)*(1-Math.exp(-dt*12));return left-step<.03;
  }

  private squirrel(c:Member,dt:number,view:CritterFrame,scared:boolean,onCall?:(call:CritterCall)=>void):void{
    const w=this.world;
    if(c.mode==='climb'||c.mode==='hide'){
      const trunk=c.trunk!;if(!w.standing(trunk.id)){// The tree is falling: down and off.
        c.mode='run';c.trunk=undefined;const a=this.random()*6.28;c.tx=c.x+Math.sin(a)*7;c.tz=c.z+Math.cos(a)*7;c.pitch=0;this.ground(c);c.leaving=true;return;}
      const mid=trunk.at(c.height),side=Math.atan2(mid.x-view.x,mid.z-view.z);
      // Always round the back of the trunk, away from whoever is watching.
      const turn=clamp(angleTo(c.angle,side),-dt*3.2/Math.max(.18,mid.r)*.55,dt*3.2/Math.max(.18,mid.r)*.55);c.angle+=turn;
      const up=c.mode==='climb'?c.turn:0,pace=up>0?2.3:1.7;c.height=clamp(c.height+up*pace*dt,0,trunk.top);
      const at=trunk.at(c.height);c.x=at.x+Math.sin(c.angle)*(at.r+.015);c.z=at.z+Math.cos(c.angle)*(at.r+.015);c.y=trunk.y+c.height+.1;c.nx=Math.sin(c.angle);c.ny=0;c.nz=Math.cos(c.angle);
      const moving=up!==0||Math.abs(turn)>dt*.3;c.gait+=((moving?1:0)-c.gait)*(1-Math.exp(-dt*10));c.beat+=dt*15*c.gait;c.pose=Math.max(0,c.pose-dt*6);c.pitch=up<0?Math.PI:0;
      if(c.mode==='climb'&&up>0&&c.height>=trunk.top){c.mode='hide';c.wait=9+this.random()*16;if(c.leaving)return;if(onCall&&this.random()<.75){c.call=1.4;this.shout(c,'critter.squirrel.chatter',.9,onCall);}}
      else if(c.mode==='hide'&&c.wait<=0&&!c.leaving){if(Math.hypot(c.x-view.x,c.z-view.z)>CRITTER_KINDS.squirrel.wary*1.7){c.mode='climb';c.turn=-1;}else c.wait=4;}
      else if(c.mode==='climb'&&up<0){if(scared)c.turn=1;else if(c.height<=.02){c.trunk=undefined;c.mode='sit';c.pitch=0;c.yaw=c.angle;c.x+=Math.sin(c.angle)*.16;c.z+=Math.cos(c.angle)*.16;c.wait=.6;this.ground(c);}}
      return;
    }
    c.look-=dt;if((scared||c.leaving)&&!c.trunk&&c.look<=0){
      c.look=.25;
      // The nearest trunk that does not lead past the player.
      const reach=c.leaving?24:15,ways=w.trunks(c.x,c.z,reach).map(t=>({t,d:Math.hypot(t.x-c.x,t.z-c.z)})).filter(({t,d})=>d<reach&&t.top>1.6&&Math.hypot(t.x-view.x,t.z-view.z)>d*.55).sort((a,b)=>a.d-b.d).slice(0,5),found=ways.find(({t})=>this.way(c.x,c.z,t.x,t.z,.1,.2,t.at(0).r+.5));
      if(found){c.trunk=found.t;c.mode='run';}else if(c.mode!=='run'||c.wait<=0){const a=Math.atan2(c.x-view.x,c.z-view.z)+(this.random()-.5)*1.5;this.aim(c,a,4+this.random()*4,.2);c.wait=.9;}
      if(scared&&onCall&&c.call<=0&&this.random()<.4){c.call=3;this.shout(c,'critter.squirrel.chatter',.7,onCall);}
    }
    if(c.trunk){
      const foot=c.trunk.at(0),a=Math.atan2(c.x-foot.x,c.z-foot.z);c.tx=foot.x+Math.sin(a)*(foot.r+.1);c.tz=foot.z+Math.cos(a)*(foot.r+.1);
      if(this.travel(c,dt,c.leaving&&!scared?2.2:4.6)){c.mode='climb';c.turn=1;c.height=0;c.angle=a;}
    }else if(c.mode==='run'){if(this.travel(c,dt,c.fear>0?4.4:2.1)){c.mode='sit';c.wait=c.fear>0?.3:1.4+this.random()*5;}}
    else{
      c.speed=0;c.gait*=Math.exp(-dt*14);if(this.random()<dt*.6&&c.accent<=0)c.accent=.55;
      if(c.wait<=0){this.aim(c,this.random()*6.28,1+this.random()*3.4,.2);c.wait=.7;}
    }
    // Upright only while it sits calmly.
    c.pose+=((c.mode==='sit'&&c.wait<4?1:0)-c.pose)*(1-Math.exp(-dt*(c.mode==='sit'?6:14)));
    // One bound for every 0.42 m.
    c.beat+=dt*(c.speed/.42)*Math.PI*2;if(c.mode!=='climb')this.ground(c,Math.max(0,Math.sin(c.beat))*.045*c.gait);
  }
  /** Chooses the next run in about this direction, if the way is free. */
  private aim(c:Member,yaw:number,length:number,low:number):boolean{
    for(let i=0;i<4;i++){const a=yaw+(i?(this.random()-.5)*i*1.1:0),d=length*(1-i*.2),x=c.x+Math.sin(a)*d,z=c.z+Math.cos(a)*d;if(!this.way(c.x,c.z,x,z,CRITTER_KINDS[c.kind].radius*.6,low))continue;c.tx=x;c.tz=z;c.mode='run';return true;}
    return false;
  }

  private crab(c:Member,dt:number,view:CritterFrame,scared:boolean,onCall?:(call:CritterCall)=>void):void{
    const w=this.world;
    if(c.mode==='dig'){// Sinks backwards into the sand, claws last.
      c.progress=Math.min(1,c.progress+dt/1.5);this.ground(c,-.13*c.progress);c.gait=1-c.progress;c.beat+=dt*22;c.pose=c.progress;if(c.progress>=1)this.forget(c);return;}
    if(c.mode==='swim'){const sea=w.seaAt(c.x,c.z);if(sea-w.heightAt(c.x,c.z)>.42||this.travel(c,dt,1.1,c.turn*Math.PI/2)){this.forget(c);return;}c.beat+=dt*c.speed*30;this.ground(c);return;}
    if((scared||c.leaving)&&c.mode!=='run'||scared&&c.hops===0){
      c.hops=1;// Down to the water if it is near, otherwise into the sand.
      let best:Spot|null=null;for(let i=0;i<10&&!best;i++){const a=this.angleDown(c)+(i%2?1:-1)*Math.ceil(i/2)*.32,d=6.5,x=c.x+Math.sin(a)*d,z=c.z+Math.cos(a)*d;if(w.heightAt(x,z)<-.3&&this.way(c.x,c.z,x,z,.1,-2))best={x,y:0,z};}
      if(best){c.tx=best.x;c.tz=best.z;c.mode='run';c.rest=true;}else{c.mode='dig';c.progress=0;if(onCall)this.shout(c,'critter.crab.dig',.8,onCall);return;}
      if(scared&&onCall)this.shout(c,'critter.crab.scuttle',.9,onCall);
    }
    if(c.mode==='run'){
      const there=this.travel(c,dt,c.fear>0?1.9:.75,c.turn*Math.PI/2);if(c.rest&&w.heightAt(c.x,c.z)<w.seaAt(c.x,c.z)-.06)c.mode='swim';else if(there){c.mode='sit';c.rest=false;c.hops=0;c.wait=1+this.random()*5;}
    }else{c.speed=0;c.gait*=Math.exp(-dt*10);if(this.random()<dt*.35&&c.accent<=0)c.accent=1.1;if(c.wait<=0){c.turn=this.random()<.5?1:-1;const a=this.random()*6.28,ok=this.aim(c,a,.6+this.random()*2.2,.07);if(ok&&w.heightAt(c.tx,c.tz)>1.7)c.mode='sit';c.wait=.8;if(ok&&onCall&&this.random()<.22&&Math.hypot(c.x-view.x,c.z-view.z)<9)this.shout(c,'critter.crab.scuttle',.45,onCall);}}
    c.beat+=dt*c.speed*30;this.ground(c);
  }
  private angleDown(c:Member):number{const w=this.world,e=1.5;return Math.atan2(w.heightAt(c.x-e,c.z)-w.heightAt(c.x+e,c.z),w.heightAt(c.x,c.z-e)-w.heightAt(c.x,c.z+e));}

  private frog(c:Member,dt:number,view:CritterFrame,scared:boolean,onCall?:(call:CritterCall)=>void):void{
    const w=this.world;
    if(c.mode==='hop'){
      c.progress=Math.min(1,c.progress+dt/c.length);const t=c.progress;c.x=c.fx+(c.tx-c.fx)*t;c.z=c.fz+(c.tz-c.fz)*t;const rise=4*t*(1-t),h=w.heightAt(c.x,c.z),far=Math.hypot(c.tx-c.fx,c.tz-c.fz);
      this.ground(c);c.y=Math.max(h,c.fy+(c.ty-c.fy)*t)+rise*far*.34;c.pose=clamp(Math.sin(Math.min(1,t*1.12)*Math.PI)*1.5);c.pitch=(.5-t)*1.1*Math.min(1,far*2);
      if(t>=1){c.pitch=0;c.pose=0;c.mode='sit';const wet=this.wet(c.x,c.z);if(wet&&(c.fear>0||c.leaving)){c.leaving=true;c.mode='swim';c.wait=.5;if(onCall)this.shout(c,'critter.frog.plop',.9,onCall);return;}c.hops--;c.wait=c.hops>0?.12+this.random()*.12:c.fear>0?.4:3+this.random()*9;}
      return;
    }
    if(c.mode==='swim'){this.ground(c,-.1*(1-c.size));c.pose=.4;return;}
    this.ground(c);this.turnTo(c,Math.atan2(c.tx-c.x,c.tz-c.z),dt,14);c.pose*=Math.exp(-dt*16);
    if(scared&&c.hops<=0){c.hops=3+Math.floor(this.random()*3);c.wait=0;}
    if(c.wait>0)return;
    const flee=c.fear>0||c.leaving,pool=w.pools(c.x,c.z,12).sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0],to=pool?Math.atan2(pool.x-c.x,pool.z-c.z):0,from=Math.atan2(c.x-view.x,c.z-view.z);
    const base=flee?(pool&&Math.abs(angleTo(from,to))<2?to:from):this.random()<.5&&pool?to:this.random()*6.28;
    for(let i=0;i<5;i++){const a=base+(this.random()-.5)*(.5+i*.8),d=(flee?.75+this.random()*.5:.3+this.random()*.4),x=c.x+Math.sin(a)*d,z=c.z+Math.cos(a)*d,h=w.heightAt(x,z);
      if(!flee&&(this.wet(x,z)||pool&&Math.hypot(x-pool.x,z-pool.z)>9)||h<.1||Math.abs(h-c.y)>.4||!this.way(c.x,c.z,x,z,.09,.1))continue;
      c.fx=c.x;c.fy=c.y;c.fz=c.z;c.tx=x;c.ty=h;c.tz=z;c.progress=0;c.length=.24+d*.2;c.mode='hop';c.yaw+=clamp(angleTo(c.yaw,a),-2.4,2.4);if(c.hops<=0)c.hops=1+Math.floor(this.random()*2);return;}
    c.wait=.5;c.hops=0;
  }
  private wet(x:number,z:number):boolean{return this.world.pools(x,z,1.15).some(p=>Math.hypot(p.x-x,p.z-z)<.95);}

  private butterfly(c:Member,dt:number,view:CritterFrame,scared:boolean):void{
    if(c.mode==='sit'){
      // Wings open and close slowly in the sun.
      c.gait+=(0-c.gait)*(1-Math.exp(-dt*8));c.beat+=dt*1.7;c.pose=.5+.5*Math.sin(c.beat+c.tint*9);c.pitch*=Math.exp(-dt*6);c.bank*=Math.exp(-dt*6);if(scared||c.wait<=0||c.leaving){c.mode='fly';c.wait=5+this.random()*9;c.rest=false;this.flutter(c,view,scared);}return;}
    c.gait+=(1-c.gait)*(1-Math.exp(-dt*10));c.beat+=dt*(34+Math.sin(this.time*2.1+c.id)*9);
    if(scared&&c.fear<1.55||c.progress>=1){
      if(c.rest){c.mode='sit';c.x=c.tx;c.y=c.ty;c.z=c.tz;c.nx=0;c.ny=1;c.nz=0;c.wait=3+this.random()*7;return;}
      this.flutter(c,view,scared);
    }
    // A tumbling way of short curves, up and down with every few beats.
    c.progress=Math.min(1,c.progress+dt*CRITTER_KINDS.butterfly.speed*(scared?1.7:1)/c.length);const t=c.progress,s=t*t*(3-2*t),loose=Math.sin(Math.PI*t),px=c.x,py=c.y,pz=c.z;
    c.x=c.fx+(c.tx-c.fx)*s+Math.sin(this.time*3.1+c.id*2)*.16*loose;c.z=c.fz+(c.tz-c.fz)*s+Math.cos(this.time*2.7+c.id*3)*.16*loose;c.y=c.fy+(c.ty-c.fy)*s+(Math.sin(this.time*7.3+c.id)*.07+.12)*loose;
    if(!c.rest||t<.9)c.y=Math.max(c.y,this.world.heightAt(c.x,c.z)+.16);this.steer(c,c.x-px,c.y-py,c.z-pz,dt,6,.5);
  }
  private flutter(c:Member,view:CritterFrame,scared:boolean):void{
    const w=this.world;c.fx=c.x;c.fy=c.y;c.fz=c.z;c.progress=0;c.rest=false;
    if(!scared&&!c.leaving&&c.wait<=0){const flowers=w.flowers(c.x,c.z,7).filter(f=>Math.hypot(f.x-c.x,f.z-c.z)>.4&&!this.critters.some(o=>o!==c&&o.alive&&o.kind==='butterfly'&&Math.hypot(o.x-f.x,o.z-f.z)<.35||o!==c&&o.alive&&o.rest&&Math.hypot(o.tx-f.x,o.tz-f.z)<.35)),f=flowers[Math.floor(this.random()*flowers.length)];
      if(f&&this.air(c.x,c.y,c.z,f.x,f.y+.12,f.z)){c.tx=f.x;c.ty=f.y;c.tz=f.z;c.rest=true;c.length=Math.max(.6,Math.hypot(f.x-c.x,f.y-c.y,f.z-c.z)*1.3);return;}}
    const back=Math.hypot(c.x-c.home.x,c.z-c.home.z)>6&&!c.leaving,from=Math.atan2(c.x-view.x,c.z-view.z);
    for(let i=0;i<5;i++){const a=scared||c.leaving?from+(this.random()-.5)*(1.6+i):back?Math.atan2(c.home.x-c.x,c.home.z-c.z)+(this.random()-.5)*1.4:this.random()*6.28,d=.7+this.random()*1.9,x=c.x+Math.sin(a)*d,z=c.z+Math.cos(a)*d,y=w.heightAt(x,z)+.35+this.random()*(scared?1.7:1);if(!this.air(c.x,c.y,c.z,x,y,z))continue;c.tx=x;c.ty=y;c.tz=z;c.length=Math.max(.5,Math.hypot(x-c.x,y-c.y,z-c.z)*1.25);return;}
    c.tx=c.x;c.ty=Math.min(c.y+.3,w.heightAt(c.x,c.z)+2.2);c.tz=c.z;c.length=.8;
  }
  /** Nothing solid between two points in the air. */
  private air(ax:number,ay:number,az:number,bx:number,by:number,bz:number):boolean{const steps=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.45));for(let i=1;i<=steps;i++){const t=i/steps,x=ax+(bx-ax)*t,z=az+(bz-az)*t,lift=ay+(by-ay)*t-this.world.heightAt(x,z);if(!this.world.free(x,z,.2,Math.max(.05,lift-.2)))return false;}return true;}
  private steer(c:Member,dx:number,dy:number,dz:number,dt:number,rate:number,tilt:number):void{const flat=Math.hypot(dx,dz);if(flat<1e-5)return;const turn=angleTo(c.yaw,Math.atan2(dx,dz)),k=1-Math.exp(-dt*rate);c.yaw+=turn*k;c.pitch+=(clamp(Math.atan2(dy,flat),-.5,.5)-c.pitch)*k;c.bank+=(clamp(turn*tilt,-.6,.6)-c.bank)*(1-Math.exp(-dt*5));}

  private dragonfly(c:Member,dt:number,view:CritterFrame,scared:boolean):void{
    c.beat+=dt*170;c.gait=1;const w=this.world;
    if(c.progress>=1&&(c.wait<=0||scared)){
      // Hangs in the air, then darts.
      c.fx=c.tx;c.fy=c.ty;c.fz=c.tz;const from=Math.atan2(c.x-view.x,c.z-view.z),back=Math.hypot(c.x-c.home.x,c.z-c.home.z)>5&&!c.leaving;c.wait=.5+this.random()*2.6;
      for(let i=0;i<5;i++){const a=scared||c.leaving?from+(this.random()-.5)*2:back?Math.atan2(c.home.x-c.x,c.home.z-c.z)+(this.random()-.5):this.random()*6.28,d=1+this.random()*3.2,x=c.fx+Math.sin(a)*d,z=c.fz+Math.cos(a)*d,floor=Math.max(w.heightAt(x,z),w.seaAt(x,z)),y=floor+.8+this.random()*1.1;if(!this.air(c.fx,c.fy,c.fz,x,y,z))continue;c.tx=x;c.ty=y;c.tz=z;c.progress=0;c.length=Math.max(.4,Math.hypot(x-c.fx,y-c.fy,z-c.fz));return;}
      return;
    }
    const px=c.x,py=c.y,pz=c.z;c.progress=Math.min(1,c.progress+dt*CRITTER_KINDS.dragonfly.speed/c.length);const t=c.progress,s=t*t*(3-2*t);
    c.x=c.fx+(c.tx-c.fx)*s+Math.sin(this.time*2.3+c.id)*.025;c.y=c.fy+(c.ty-c.fy)*s+Math.sin(this.time*3.7+c.id*2)*.03;c.z=c.fz+(c.tz-c.fz)*s+Math.cos(this.time*2.9+c.id)*.025;
    c.y=Math.max(c.y,w.heightAt(c.x,c.z)+.2);if(t<1)this.steer(c,c.x-px,(c.y-py)*.4,c.z-pz,dt,16,.45);else{c.pitch*=Math.exp(-dt*7);c.bank*=Math.exp(-dt*7);}
  }

  private behind(x:number,z:number,view:CritterFrame):boolean{const dx=x-view.x,dz=z-view.z,d=Math.hypot(dx,dz)||1;return(dx*view.fx+dz*view.fz)/d<-.05;}
  private allowed(kind:CritterKind,x:number,z:number,view:CritterFrame):boolean{const d=Math.hypot(x-view.x,z-view.z);if(d>CRITTER_FORGET-8)return false;if(this.wished)return d>5;return d>CRITTER_KINDS[kind].seen||d>CRITTER_NEAR&&this.behind(x,z,view);}
  private populate(view:CritterFrame):void{
    for(const kind of KINDS){
      if(this.wished&&kind!==this.wished)continue;
      const rule=CRITTER_KINDS[kind],limit=this.wished?Math.min(4,rule.count):Math.round(rule.count*this.share*critterAbroad(kind,view.daylight,view.rain,view.storm));
      let alive=0,free:Member|undefined;for(const c of this.critters)if(c.kind===kind)if(c.alive)alive++;else free??=c;if(!free||alive>=limit)continue;
      const place=this.place(kind,view);if(!place)continue;
      const c=free;Object.assign(c,{mode:'sit',alive:true,...place,home:{...place},yaw:this.random()*Math.PI*2,pitch:0,bank:0,nx:0,ny:1,nz:0,size:0,beat:this.random()*9,gait:0,pose:0,accent:0,tint:this.random(),wait:1+this.random()*4,speed:0,progress:1,length:1,hops:0,trunk:undefined,height:0,fear:0,leaving:false,call:0,turn:this.random()<.5?1:-1,rest:false});
      c.fx=c.tx=place.x+Math.sin(c.yaw);c.fz=c.tz=place.z+Math.cos(c.yaw);
      if(kind==='butterfly'||kind==='dragonfly'){c.mode='fly';if(kind==='dragonfly')c.y+=1.1;else c.y+=.4;c.fx=c.tx=c.x;c.fy=c.ty=c.y;c.fz=c.tz=c.z;c.wait=kind==='butterfly'?this.random()*6:.5;}else this.ground(c);
      if(!this.wished)this.stats.nearestAppearance=Math.min(this.stats.nearestAppearance,Math.hypot(c.x-view.x,c.z-view.z));
    }
  }
  /** A place that suits the kind, out of the player's sight. */
  private place(kind:CritterKind,view:CritterFrame):Spot|null{
    const w=this.world,rule=CRITTER_KINDS[kind],fit=(x:number,z:number)=>this.allowed(kind,x,z,view)&&!this.critters.some(c=>c.alive&&c.kind===kind&&Math.hypot(c.x-x,c.z-z)<1.2);
    const near=<T extends Spot>(list:T[])=>list[Math.floor(this.random()*list.length)];
    if(kind==='frog'||kind==='dragonfly'){
      const pool=near(w.pools(view.x,view.z,CRITTER_FORGET-6));if(!pool&&kind==='frog')return this.wished?this.anywhere(view):null;
      for(let i=0;i<5;i++){const a=this.random()*6.28,r=pool?1.5+this.random()*(kind==='frog'?2.2:4):13+this.random()*30,x=(pool?.x??view.x)+Math.sin(a)*r,z=(pool?.z??view.z)+Math.cos(a)*r;if(!fit(x,z))continue;const h=w.heightAt(x,z);
        // Without a pool, dragonflies hunt over quiet water at the edge of low, green land.
        if(!pool&&!(h<.1&&h>-1.2&&/WETLAND|GRASSLAND|FOREST/.test(w.biomeAt(x+Math.sin(a)*6,z+Math.cos(a)*6))))continue;if(!w.free(x,z,rule.radius,kind==='frog'?.1:.6))continue;return{x,y:Math.max(h,pool?-9:w.seaAt(x,z)),z};}
      return null;
    }
    if(kind==='butterfly'){const f=near(w.flowers(view.x,view.z,CRITTER_FORGET-8));if(f&&fit(f.x,f.z)&&w.free(f.x,f.z,.2,.2))return{...f};}
    if(kind==='squirrel'){const t=near(w.trunks(view.x,view.z,CRITTER_FORGET-8));if(!t||!this.wished&&!/FOREST/.test(w.biomeAt(t.x,t.z))||t.top<1.6)return null;const a=this.random()*6.28,r=t.at(0).r+.5+this.random()*1.6,x=t.x+Math.sin(a)*r,z=t.z+Math.cos(a)*r,h=w.heightAt(x,z);return fit(x,z)&&h>.4&&w.free(x,z,rule.radius,.1)?{x,y:h,z}:null;}
    for(let i=0;i<8;i++){const a=this.random()*6.28,r=(this.wished?5:CRITTER_NEAR)+this.random()*30,x=view.x+Math.sin(a)*r,z=view.z+Math.cos(a)*r;if(!fit(x,z))continue;const h=w.heightAt(x,z),biome=w.biomeAt(x,z);
      if(kind==='crab'?h<.14||h>1.25||/WETLAND/.test(biome)||Math.abs(w.heightAt(x+1,z)-h)>.4||Math.abs(w.heightAt(x,z+1)-h)>.4:h<1.4||!/GRASSLAND/.test(biome))continue;if(!w.free(x,z,rule.radius,.1))continue;return{x,y:h,z};}
    return this.wished?this.anywhere(view):null;
  }
  /** For testing only: any free dry ground close by. */
  private anywhere(view:CritterFrame):Spot|null{for(let i=0;i<6;i++){const a=this.random()*6.28,r=6+this.random()*8,x=view.x+Math.sin(a)*r,z=view.z+Math.cos(a)*r,h=this.world.heightAt(x,z);if(h>.15&&this.world.free(x,z,.2,.1))return{x,y:h,z};}return null;}

  private shout(c:Member,cue:string,volume:number,onCall:(call:CritterCall)=>void):void{this.stats.calls++;onCall({cue,kind:c.kind,id:c.id,x:c.x,y:c.y+.1,z:c.z,volume:volume*(.85+this.random()*.3)});}
  /** Frogs answer each other: one croaks, soon another. */
  private sing(view:CritterFrame,onCall:(call:CritterCall)=>void):void{
    const lively=croaking(view.hour,view.daylight,view.rain,view.storm),frogs=this.critters.filter(c=>c.alive&&c.kind==='frog'&&c.mode==='sit'&&c.fear<=0&&c.call<=0&&!c.leaving);
    this.quiet=(1.2+this.random()*3.2)/Math.max(.08,lively);if(!frogs.length){this.quiet=Math.min(this.quiet,3);return;}
    const c=frogs[Math.floor(this.random()*frogs.length)]!;c.call=3.2;c.accent=1.25;this.shout(c,'critter.frog.croak',1,onCall);
  }
}
