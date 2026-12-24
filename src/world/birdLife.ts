import {randomSource} from './noise';

/** Birds of the island: where they are, what they do and when they call. No rendering and no sound here; both read this. */
export type BirdKind='gull'|'tit'|'robin'|'finch'|'raven'|'buzzard'|'owl';
export type BirdMode='circle'|'perch'|'fly'|'leave';
export interface Bird {
  id:number;kind:BirdKind;mode:BirdMode;x:number;y:number;z:number;
  /** Heading, climb and bank in radians. */
  yaw:number;pitch:number;bank:number;
  /** 0 wings spread, 1 folded. `beat` is the phase of the wings, `glide` how still they are held. */
  fold:number;beat:number;glide:number;alive:boolean;
}
/** One seat for one bird. A tree offers several; `tree` names it, `id` the seat. */
export interface Perch {id:string;tree?:string;x:number;y:number;z:number}
export interface BirdFlock {x:number;y:number;z:number;radius:number;forest:boolean;kind?:BirdKind}
export interface BirdWorld {
  heightAt(x:number,z:number):number;biomeAt(x:number,z:number):string;
  /** Places in trees where a bird can sit, near a point. */
  perches(x:number,z:number,reach:number):Perch[];
  /** False once the tree of a perch has been felled. */
  standing(id:string):boolean;
}
export interface BirdFrame {x:number;y:number;z:number;/** Where the viewer looks, on the ground plane. */fx:number;fz:number;hour:number;daylight:number;rain:number;storm:number}
export interface BirdCall {cue:string;kind:BirdKind;id:number;x:number;y:number;z:number;volume:number}

interface Species {/** Wing span in metres. */span:number;speed:number;beat:number;glide:number;/** How close the viewer may come. */wary:number;song?:string;call?:string;heard:number;lift:number}
export const BIRD_KINDS:Readonly<Record<BirdKind,Species>>={
  gull:{span:1.45,speed:7.2,beat:6.4,glide:.8,wary:13,call:'bird.gull.call',heard:140,lift:5},
  tit:{span:.3,speed:7.6,beat:17,glide:.12,wary:6.5,song:'bird.tit.song',call:'bird.chirp',heard:62,lift:2.4},
  robin:{span:.32,speed:7,beat:15,glide:.16,wary:6,song:'bird.robin.song',call:'bird.chirp',heard:64,lift:2.2},
  finch:{span:.34,speed:8,beat:16,glide:.22,wary:7,song:'bird.finch.song',call:'bird.chirp',heard:64,lift:2.6},
  raven:{span:1.2,speed:8.6,beat:5.2,glide:.5,wary:17,call:'bird.raven.call',heard:130,lift:5.5},
  buzzard:{span:1.45,speed:9,beat:3.2,glide:.95,wary:30,call:'bird.buzzard.call',heard:180,lift:9},
  owl:{span:1,speed:6.4,beat:4.2,glide:.6,wary:10,call:'bird.owl.call',heard:140,lift:3.5},
};
/** Room between two sitting birds: enough for both to open their wings half way. */
export const birdSpacing=(a:BirdKind,b:BirdKind)=>(BIRD_KINDS[a].span+BIRD_KINDS[b].span)/2+.15;
const PER_FLOCK=9,SITTERS=3,PERCHERS=22;
export const BIRD_LIMIT=14*PER_FLOCK+2*4+PERCHERS;
/** Birds appear and disappear only out here, or behind the viewer's back. */
export const APPEAR_NEAR=34,APPEAR_SEEN=52,FORGET=92;

/** Flocks live over the shore and the forest. The seed alone places them; they are scenery and take part in nothing else. */
export function placeFlocks(seed:number,halfSize:number,heightAt:(x:number,z:number)=>number,biomeAt:(x:number,z:number)=>string,count=14):BirdFlock[]{
  const rand=randomSource(seed^0x51f15e),flocks:BirdFlock[]=[];
  for(let i=0;i<900&&flocks.length<count;i++){const forest=flocks.length%3===2,x=(rand()-.5)*halfSize*1.8,z=(rand()-.5)*halfSize*1.8,h=heightAt(x,z);if(forest?biomeAt(x,z)!=='TEMPERATE FOREST':h<-2||h>4||biomeAt(x,z)==='WETLAND / MARSH')continue;if(flocks.some(f=>Math.hypot(f.x-x,f.z-z)<130))continue;flocks.push({x,z,y:Math.max(0,h)+(forest?24:13)+rand()*9,radius:(forest?16:22)+rand()*16,forest});}
  return flocks;
}
/** One buzzard in the air over each of up to four stretches of high ground. */
export function placeSoarers(seed:number,halfSize:number,heightAt:(x:number,z:number)=>number,biomeAt:(x:number,z:number)=>string,count=4):BirdFlock[]{
  const rand=randomSource(seed^0x2b62a4),out:BirdFlock[]=[];
  for(let i=0;i<900&&out.length<count;i++){const x=(rand()-.5)*halfSize*1.7,z=(rand()-.5)*halfSize*1.7,h=heightAt(x,z);if(h<26||!/ROCKY|ALPINE/.test(biomeAt(x,z))||out.some(f=>Math.hypot(f.x-x,f.z-z)<210))continue;out.push({x,z,y:h+30+rand()*16,radius:34+rand()*22,forest:false,kind:'buzzard'});}
  return out;
}

const bump=(hour:number,peak:number,width:number)=>{const d=Math.min(Math.abs(hour-peak),24-Math.abs(hour-peak));return Math.exp(-(d*d)/(2*width*width));};
/** 0..1: how much a kind of bird sings at this hour and in this weather. */
export function singing(kind:BirdKind,hour:number,daylight:number,rain:number,storm:number):number{
  const wet=Math.max(0,1-rain*.8)*(storm>.45?0:1-storm);
  if(kind==='owl')return daylight<.3?wet*(1-daylight/.3)*.75:0;
  if(daylight<.12)return 0;
  if(kind==='gull')return wet*(.45+.35*bump(hour,8,2));
  if(kind==='raven'||kind==='buzzard')return wet*.35;
  return wet*(.22+.78*bump(hour,6.4,1.5)+.36*bump(hour,18.8,1.3));
}
/** 0..1: how many birds of a kind are out. */
export function abroad(kind:BirdKind,daylight:number,rain:number,storm:number):number{
  if(kind==='owl')return daylight<.25&&storm<.5?1:0;
  if(daylight<.2||storm>.4)return 0;
  return Math.min(1,(daylight-.2)*3)*(1-rain*.6);
}
export function perchingKind(biome:string,night:boolean,roll:number):BirdKind|null{
  if(night)return /FOREST|WETLAND/.test(biome)?'owl':null;
  if(biome.includes('FOREST'))return roll<.36?'tit':roll<.68?'robin':roll<.93?'finch':'raven';
  if(/ROCKY|ALPINE/.test(biome))return roll<.55?'raven':roll<.8?'finch':null;
  if(biome==='COAST')return roll<.5?'finch':roll<.7?'robin':null;
  if(biome==='ARID')return roll<.4?'raven':roll<.7?'finch':null;
  return roll<.4?'finch':roll<.72?'robin':roll<.86?'tit':'raven';
}

interface Member extends Bird {
  // Circling birds
  flock?:BirdFlock;angle:number;turn:number;offset:number;height:number;/** Seats on the ground for gulls that rest on the beach. */seat?:{x:number;y:number;z:number};seated:number;calm:number;
  // Perching birds
  perch?:Perch;from?:{x:number;y:number;z:number};to?:Perch;progress:number;length:number;rise:number;wait:number;callIn:number;
}
const angleTo=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export class BirdLife {
  readonly birds:Member[]=[];readonly flocks:BirdFlock[];
  /** Kinds asked for by hand, for the test zone. */
  private wished:BirdKind|null=null;
  private random:()=>number;private time=0;private spawnIn=0;private quiet=2;
  readonly stats={calls:0,flushed:0,nearestAppearance:Infinity,lowest:Infinity};
  constructor(readonly seed:number,halfSize:number,private readonly world:BirdWorld,flocks?:BirdFlock[]){
    this.random=randomSource(seed^0x7b1d);
    this.flocks=flocks??[...placeFlocks(seed,halfSize,world.heightAt,world.biomeAt),...placeSoarers(seed,halfSize,world.heightAt,world.biomeAt)];
    let id=0;const blank=(kind:BirdKind,mode:BirdMode):Member=>({id:id++,kind,mode,x:0,y:-999,z:0,yaw:0,pitch:0,bank:0,fold:0,beat:this.random()*9,glide:0,alive:mode==='circle',angle:this.random()*Math.PI*2,turn:1,offset:0,height:0,seated:0,calm:0,progress:0,length:1,rise:0,wait:0,callIn:0});
    this.flocks.forEach((flock,f)=>{const kind=flock.kind??(flock.forest?'finch':'gull'),count=kind==='buzzard'?2:PER_FLOCK;
      for(let b=0;b<count;b++){const bird=blank(kind,'circle');bird.flock=flock;bird.offset=flock.radius*(.55+this.random()*.65);bird.height=(this.random()-.5)*6;bird.turn=f%2?1:-1;if(kind==='gull'&&b<SITTERS){bird.seat=this.seat(flock,this.birds.flatMap(other=>other.seat?[other.seat]:[]));if(bird.seat)bird.seated=1;}this.birds.push(bird);}});
    for(let i=0;i<PERCHERS;i++)this.birds.push(blank('finch','perch'));
  }
  /** A dry, level place on the beach under a flock. */
  private seat(flock:BirdFlock,taken:readonly {x:number;z:number}[]):{x:number;y:number;z:number}|undefined{
    for(let i=0;i<90;i++){const a=this.random()*Math.PI*2,r=4+this.random()*44,x=flock.x+Math.cos(a)*r,z=flock.z+Math.sin(a)*r,y=this.world.heightAt(x,z);if(y>.22&&y<1.15&&!taken.some(t=>Math.hypot(t.x-x,t.z-z)<birdSpacing('gull','gull'))&&Math.abs(this.world.heightAt(x+1,z)-y)<.22&&Math.abs(this.world.heightAt(x,z+1)-y)<.22)return{x,y,z};}
    return undefined;
  }
  /** The seat a bird sits on or is flying to. Both are taken. */
  private static claim(b:Member):Perch|undefined{return !b.alive||b.flock?undefined:b.mode==='perch'?b.perch:b.mode==='fly'?b.to:undefined;}
  private free(p:Perch,kind:BirdKind,self?:Member):boolean{
    for(const other of this.birds){if(other===self)continue;const seat=BirdLife.claim(other);if(seat&&(seat.id===p.id||Math.hypot(seat.x-p.x,seat.y-p.y,seat.z-p.z)<birdSpacing(kind,other.kind)))return false;}return true;
  }
  private stands(p:Perch):boolean{return this.world.standing(p.tree??p.id);}
  /** Closest pair of sitting birds and seats claimed twice, for tests. */
  seatingForTest():{sitting:number;shared:number;tight:number;nearest:number}{
    const seats=this.birds.flatMap(b=>{const p=BirdLife.claim(b);return p?[{p,kind:b.kind,sits:b.mode==='perch'}]:[];});let shared=0,tight=0,nearest=Infinity;
    seats.forEach((a,i)=>{for(const b of seats.slice(i+1)){const d=Math.hypot(a.p.x-b.p.x,a.p.y-b.p.y,a.p.z-b.p.z);nearest=Math.min(nearest,d);if(a.p.id===b.p.id)shared++;if(d<birdSpacing(a.kind,b.kind))tight++;}});return{sitting:seats.filter(s=>s.sits).length,shared,tight,nearest};
  }
  get visible():number{return this.birds.filter(b=>b.alive).length;}
  /** Starts again from the same state, so a measured route always meets the same birds. */
  reset():void{this.random=randomSource(this.seed^0x7b1d);this.time=0;this.spawnIn=0;this.quiet=2;for(const b of this.birds){b.beat=this.random()*9;b.angle=this.random()*Math.PI*2;b.calm=0;if(b.mode==='circle')b.seated=b.seat?1:0;else{b.alive=false;b.mode='perch';b.y=-999;}}}
  /** Brings one kind to the viewer, for testing; null returns to the island's own mix. */
  wish(kind:BirdKind|null):void{this.wished=kind;this.spawnIn=0;for(const b of this.birds)if(!b.flock&&b.alive&&kind&&b.kind!==kind){b.alive=false;b.y=-999;}}

  update(dt:number,view:BirdFrame,onCall?:(call:BirdCall)=>void):void{
    if(dt<=0)return;this.time+=dt;const night=view.daylight<.25;this.spawnIn-=dt;
    // A bird that leaves in this very step must not turn up elsewhere in it.
    const resting=this.spawnIn<=0?this.birds.filter(b=>!b.flock&&!b.alive):[];
    for(const b of this.birds)if(b.flock)this.circle(b,dt,view);else if(b.alive)this.perching(b,dt,view,onCall);
    if(this.spawnIn<=0){this.spawnIn=.35;this.populate(view,night,resting);}
    this.quiet-=dt;if(this.quiet<=0&&onCall)this.sing(view,onCall);
  }

  private circle(b:Member,dt:number,view:BirdFrame):void{
    const flock=b.flock!,rule=BIRD_KINDS[b.kind],present=b.kind==='buzzard'?view.daylight>.3&&view.storm<.3&&view.rain<.5:view.daylight>.3&&view.storm<.4,far=Math.hypot(flock.x-view.x,flock.z-view.z);
    // Flocks far from the viewer are frozen: nobody sees or hears them.
    if(far>430){b.alive=false;return;}
    const wasAlive=b.alive;b.calm+=dt;
    // Leaving birds climb and drift away until they are too far to see, and come back the same way.
    b.rise+=((present?0:1)-b.rise)*(1-Math.exp(-dt*(present?.22:.16)));b.alive=b.rise<.93;
    const r=b.offset*(1+.16*Math.sin(this.time*.21+b.angle*3))*(1+b.rise*3.2);b.progress+=dt*rule.speed*(b.kind==='buzzard'?.8:.9)/Math.max(8,b.offset);
    const a=b.turn*(b.angle+b.progress),airX=flock.x+Math.cos(a)*r,airZ=flock.z+Math.sin(a)*r,floor=Math.max(0,this.world.heightAt(airX,airZ))+5,airY=Math.max(floor,flock.y+b.height+Math.sin(this.time*.33+b.angle*5)*1.8+b.rise*70);
    let x=airX,y=airY,z=airZ;
    if(b.seat){
      const near=Math.hypot(b.seat.x-view.x,b.seat.z-view.z),scared=near<rule.wary||!present;
      if(scared&&b.wait>=0){if(b.seated>.98&&present)this.stats.flushed++;b.wait=-(24+b.angle*5);}b.wait=Math.min(0,b.wait+dt);
      const want=b.wait<0?0:near>38||b.seated>.5?1:0;b.seated=Math.min(1,Math.max(0,b.seated+(want>b.seated?dt/7:-dt/4.5)));
      const s=b.seated*b.seated*(3-2*b.seated);x+=(b.seat.x-x)*s;z+=(b.seat.z-z)*s;y+=(b.seat.y-y)*Math.pow(s,.8);if(s<1)y=Math.max(y,this.world.heightAt(x,z)+.05);
    }
    if(!wasAlive||b.y<-900){b.x=x;b.y=y;b.z=z;}
    const settled=b.seated>.995;this.steer(b,x,y,z,dt,settled);
    b.fold+=((settled?1:0)-b.fold)*(1-Math.exp(-dt*7));const landing=b.seat&&b.seated>.02&&!settled;
    b.glide=landing?0:rule.glide*Math.min(1,Math.max(0,.5+Math.sin(this.time*.42+b.angle*2.3)*1.2));b.beat+=dt*rule.beat*(1-b.glide*.75);
  }
  /** Moves a bird to a point and turns it the way it goes. */
  private steer(b:Member,x:number,y:number,z:number,dt:number,still:boolean):void{
    const dx=x-b.x,dy=y-b.y,dz=z-b.z,flat=Math.hypot(dx,dz);b.x=x;b.y=y;b.z=z;
    if(still||flat<1e-5){b.pitch*=Math.exp(-dt*6);b.bank*=Math.exp(-dt*6);return;}
    const turn=angleTo(b.yaw,Math.atan2(dx,dz)),k=1-Math.exp(-dt*7);b.yaw+=turn*k;b.pitch+=(Math.max(-.7,Math.min(.7,Math.atan2(dy,flat)))-b.pitch)*k;
    b.bank+=(Math.max(-.85,Math.min(.85,turn*k/Math.max(dt,1e-3)*.55))-b.bank)*(1-Math.exp(-dt*4));
  }

  private perching(b:Member,dt:number,view:BirdFrame,onCall?:(call:BirdCall)=>void):void{
    const rule=BIRD_KINDS[b.kind],away=Math.hypot(b.x-view.x,b.z-view.z);
    if(away>FORGET){b.alive=false;b.y=-999;return;}
    if(b.mode==='perch'){
      b.fold+=(1-b.fold)*(1-Math.exp(-dt*9));b.glide=0;b.pitch*=Math.exp(-dt*8);b.bank*=Math.exp(-dt*8);b.wait-=dt;
      // A look around now and then.
      if(this.random()<dt*.5)b.yaw+=(this.random()-.5)*1.5;
      const near=Math.hypot(away,b.y-view.y),scared=near<rule.wary,homeless=!!b.perch&&!this.stands(b.perch),leaving=!this.wished&&this.random()<dt*.3&&this.random()>abroad(b.kind,view.daylight,view.rain,view.storm);
      if(scared||homeless||leaving||b.wait<=0){
        if(scared){this.stats.flushed++;onCall?.({cue:'bird.flush',kind:b.kind,id:b.id,x:b.x,y:b.y,z:b.z,volume:b.kind==='raven'||b.kind==='owl'?1:.6});}
        this.takeOff(b,view,leaving||scared);
      }
      return;
    }
    b.fold+=(0-b.fold)*(1-Math.exp(-dt*12));b.progress=Math.min(1,b.progress+dt*rule.speed/b.length);const to=b.to!,from=b.from!,t=b.progress,s=t*t*(3-2*t)*.35+t*.65,arc=4*t*(1-t);
    // Small birds bound: a burst of wing beats, then a short fall with closed wings.
    const bound=b.kind==='tit'||b.kind==='finch'||b.kind==='robin'?Math.sin(this.time*5.4+b.angle)*.28*arc:0,x=from.x+(to.x-from.x)*s+Math.sin(b.angle)*b.rise*arc,z=from.z+(to.z-from.z)*s+Math.cos(b.angle)*b.rise*arc;
    let y=from.y+(to.y-from.y)*s+rule.lift*arc+bound;if(t>.06&&t<.94)y=Math.max(y,this.world.heightAt(x,z)+1.7);this.stats.lowest=Math.min(this.stats.lowest,y-this.world.heightAt(x,z));
    this.steer(b,x,y,z,dt,false);b.glide=t>.86?0:rule.glide*Math.max(0,Math.sin(this.time*3.1+b.angle));b.beat+=dt*rule.beat*(1-b.glide*.7);
    if(t>=1){if(b.mode==='leave'){if(away>APPEAR_SEEN||this.behind(b,view)&&away>APPEAR_NEAR){b.alive=false;b.y=-999;}else this.takeOff(b,view,true);return;}if(!this.stands(to)){this.takeOff(b,view,false);return;}b.mode='perch';b.perch=to;b.wait=3.5+this.random()*11;}
  }
  private behind(p:{x:number;z:number},view:BirdFrame):boolean{const dx=p.x-view.x,dz=p.z-view.z,d=Math.hypot(dx,dz)||1;return (dx*view.fx+dz*view.fz)/d<.1;}
  private takeOff(b:Member,view:BirdFrame,away:boolean):void{
    const leave=!this.wished&&this.random()>abroad(b.kind,view.daylight,view.rain,view.storm),options=this.world.perches(b.x,b.z,34).filter(p=>{const d=Math.hypot(p.x-b.x,p.z-b.z);return d>5&&d<34&&this.stands(p)&&this.free(p,b.kind,b)&&(!away||Math.hypot(p.x-view.x,p.z-view.z)>Math.hypot(b.x-view.x,b.z-view.z)+3);});
    const pick=options[Math.floor(this.random()*options.length)];
    if(pick&&!leave)b.to=pick;
    // Nowhere to sit: the bird leaves for good, up and away from the viewer.
    else{const dx=b.x-view.x,dz=b.z-view.z,d=Math.hypot(dx,dz)||1,reach=Math.max(30,APPEAR_SEEN+14-d),x=b.x+dx/d*reach,z=b.z+dz/d*reach;b.to={id:'',x,z,y:Math.max(b.y+5,this.world.heightAt(x,z)+14)};}
    b.mode=pick&&!leave?'fly':'leave';b.from={x:b.x,y:b.y,z:b.z};b.progress=0;b.length=Math.max(4,Math.hypot(b.to.x-b.x,b.to.y-b.y,b.to.z-b.z)*1.06);b.rise=(this.random()-.5)*7;b.angle=Math.atan2(b.to.x-b.x,b.to.z-b.z)+Math.PI/2;b.perch=undefined;
  }

  private populate(view:BirdFrame,night:boolean,free:readonly Member[]):void{
    if(!free.length)return;const alive=PERCHERS-free.length;
    const limit=this.wished?8:night?2:Math.round(PERCHERS*abroad('finch',view.daylight,view.rain,view.storm));if(alive>=limit)return;
    const from=this.wished?8:APPEAR_NEAR,places=this.world.perches(view.x,view.z,FORGET-10).filter(p=>{const d=Math.hypot(p.x-view.x,p.z-view.z);return d>from&&d<FORGET-10&&(this.wished!==null||d>APPEAR_SEEN||this.behind(p,view));});
    if(!places.length)return;const place=places[Math.floor(this.random()*places.length)]!,kind=this.wished??perchingKind(this.world.biomeAt(place.x,place.z),night,this.random());
    if(!kind||!this.stands(place)||!this.free(place,kind))return;
    const b=free[0]!;b.kind=kind;b.alive=true;b.mode='perch';b.perch=place;b.x=place.x;b.y=place.y;b.z=place.z;b.yaw=this.random()*Math.PI*2;b.pitch=b.bank=0;b.fold=1;b.wait=2+this.random()*12;b.angle=this.random()*Math.PI*2;
    if(!this.wished)this.stats.nearestAppearance=Math.min(this.stats.nearestAppearance,Math.hypot(place.x-view.x,place.z-view.z));
  }

  /** One bird at a time, then a pause: short at dawn, long at noon, longest at night. */
  private sing(view:BirdFrame,onCall:(call:BirdCall)=>void):void{
    let total=0;const heard:{b:Member;weight:number}[]=[];
    for(const b of this.birds){if(!b.alive||b.mode==='leave')continue;const rule=BIRD_KINDS[b.kind],d=Math.hypot(b.x-view.x,b.y-view.y,b.z-view.z);if(d>rule.heard||d<3)continue;const weight=singing(b.kind,view.hour,view.daylight,view.rain,view.storm)*(1-d/rule.heard*.6)*(b.flock?.34:1);if(weight>0){heard.push({b,weight});total+=weight;}}
    const lively=heard.reduce((most,h)=>Math.max(most,singing(h.b.kind,view.hour,view.daylight,view.rain,view.storm)),0);
    this.quiet=(1.1+this.random()*3.4)/Math.max(.16,lively)*(view.daylight<.25?2.6:1);if(!heard.length){this.quiet=1.5;return;}
    let roll=this.random()*total,chosen=heard[0]!.b;for(const h of heard){roll-=h.weight;if(roll<=0){chosen=h.b;break;}}
    const rule=BIRD_KINDS[chosen.kind],sings=rule.song&&chosen.mode==='perch'&&this.random()<.62,cue=(sings?rule.song:rule.call??rule.song)!;
    this.stats.calls++;onCall({cue,kind:chosen.kind,id:chosen.id,x:chosen.x,y:chosen.y,z:chosen.z,volume:(.72+this.random()*.4)*(1-view.rain*.35)});
  }
}
