// CP04 — world -> Spatial Audio bridge. Turns game state into mixer inputs without touching
// simulation data: looping emitters for stations and a held torch, a throttled shore probe for
// directional surf, and wildlife vocal cues on state changes. Gameplay never reads anything here.

import type {LoopEmitter} from './AudioMixer';
import type {AudioMixer} from './AudioMixer';
import {CUES} from './cues';
import {probeShore,seededRandom,type HeightSampler,type Vec3Like} from './spatial';
import {stationStatus,type Station} from '../survival/stations';
import type {WildlifeActor,WildlifeSpecies,WildlifeState} from '../combat/wildlife';

export const STATION_LOOPS:Partial<Record<Station['kind'],{kind:LoopEmitter['kind'];gain:number;max:number;ref:number;running:(s:Station)=>boolean}>>={
  campfire:{kind:'fire',gain:.55,max:24,ref:2.5,running:s=>s.active&&stationStatus(s)!=='BLOCKED_NO_FUEL'},
  cookingBench:{kind:'fire',gain:.4,max:18,ref:2,running:s=>s.active&&stationStatus(s)==='PROCESSING'},
  furnace:{kind:'furnace',gain:.6,max:28,ref:3,running:s=>s.active&&(stationStatus(s)==='ON'||stationStatus(s)==='PROCESSING')},
  largeFurnace:{kind:'furnace',gain:.75,max:34,ref:3.5,running:s=>s.active&&(stationStatus(s)==='ON'||stationStatus(s)==='PROCESSING')},
  campStove:{kind:'fire',gain:.4,max:16,ref:2,running:s=>s.active&&stationStatus(s)!=='BLOCKED_NO_FUEL'},
  barrelFire:{kind:'fire',gain:.45,max:20,ref:2.2,running:s=>s.active&&stationStatus(s)!=='BLOCKED_NO_FUEL'},
  waterWheel:{kind:'wheel',gain:.34,max:22,ref:3,running:s=>(s.level??0)>.05},
  windGenerator:{kind:'blades',gain:.30,max:26,ref:4,running:s=>(s.level??0)>.12},
  generator:{kind:'machine',gain:.45,max:30,ref:3,running:s=>s.active&&stationStatus(s)==='ON'},
  electricFurnace:{kind:'arc',gain:.42,max:20,ref:2.5,running:s=>s.active&&!!s.job&&s.job.remaining>0},
  mixingTable:{kind:'mixing',gain:.4,max:14,ref:1.8,running:s=>!!s.job&&s.job.remaining>0},
  recycler:{kind:'recycler',gain:.5,max:24,ref:3,running:s=>s.active&&stationStatus(s)==='PROCESSING'},
};

/** Looping emitters for running stations (only kinds with a loop; stations stay untouched). */
export function stationEmitters(stations:readonly Station[]):LoopEmitter[]{
  const out:LoopEmitter[]=[];
  for(const s of stations){const loop=STATION_LOOPS[s.kind];if(!loop||!loop.running(s))continue;out.push({id:`station:${s.id}`,kind:loop.kind,position:{x:s.position.x,y:s.position.y+.5,z:s.position.z},gain:loop.gain,max:loop.max,ref:loop.ref});}
  return out;
}

const ALERT_STATES:ReadonlySet<WildlifeState>=new Set(['chase','attack','flee','investigate','raid','warn','watch']);
interface Voice {
  /** Heard when the animal is startled or attacks. */
  alert?:string;
  /** Heard now and then from an animal that is left alone; several are taken in turn. */
  idle?:readonly string[];
  /** Chance per minute and animal in range, by the light and the weather. */
  often?:(m:{night:number;dusk:number;rain:number;storm:number})=>number;
}
/** Every animal of the island and what it says. A hare has no voice: it drums on the ground when it runs. */
export const VOCAL:Readonly<Record<WildlifeSpecies,Voice>>={
  islandWolf:{alert:'wildlife.wolf.growl',idle:['wildlife.wolf.howl'],often:m=>.05+m.night*.7+m.dusk*.25},
  coastalBoar:{alert:'wildlife.boar.grunt',idle:['wildlife.boar.grunt'],often:m=>1.1-m.night*.7},
  islandDeer:{alert:'wildlife.deer.snort',idle:['wildlife.deer.bark'],often:m=>.16+m.dusk*.45+m.night*.1},
  islandFox:{idle:['wildlife.fox.bark','wildlife.fox.scream'],often:m=>.04+m.dusk*.3+m.night*.5},
  islandHare:{},
  mountainGoat:{alert:'wildlife.goat.bleat',idle:['wildlife.goat.bleat'],often:m=>.6*(1-m.night)},
  brownBear:{alert:'wildlife.bear.growl',idle:['wildlife.bear.huff'],often:m=>.8-m.night*.4},
  polarBear:{alert:'wildlife.polarbear.roar',idle:['wildlife.bear.huff'],often:m=>.6-m.night*.2},
  snake:{alert:'wildlife.snake.hiss'},
  crocodile:{alert:'wildlife.crocodile.hiss',idle:['wildlife.crocodile.bellow'],often:m=>.18+m.dusk*.5+m.night*.2},
  chicken:{alert:'wildlife.chicken.alarm',idle:['wildlife.chicken.cluck','wildlife.chicken.cluck','wildlife.chicken.crow'],often:m=>1.5*(1-m.night)+m.dusk*.6},
  shark:{alert:'wildlife.shark.pass'},
  islandScavenger:{alert:'wildlife.scavenger.whistle',idle:[]},
};

/** Jaws and strikes that are heard on their own. */
const SNAPS:Partial<Record<WildlifeSpecies,string>>={snake:'wildlife.snake.strike',crocodile:'wildlife.crocodile.snap',shark:'wildlife.shark.bite'};
/** Cue to emit when an actor changes state, or null. Pure so it can be unit tested. */
export function wildlifeVocal(species:WildlifeSpecies,previous:WildlifeState|undefined,next:WildlifeState){
  if(previous===undefined||previous===next||next==='dead')return null;
  if((ALERT_STATES.has(next)&&!ALERT_STATES.has(previous)||next==='attack'&&previous!=='attack'&&SNAPS[species]))return next==='attack'&&SNAPS[species]?SNAPS[species]!:species==='coastalBoar'&&next==='flee'?'wildlife.boar.squeal':VOCAL[species]?.alert??null;
  return null;
}

export interface NatureMoment {hour:number;daylight:number;rain:number;storm:number;/** 0 calm .. 1 gale */wind:number;biome:string;/** Snow lying here, thawing now and thick ice on the water close by, 0 to 1. */snow?:number;thaw?:number;ice?:number}
/** How often a sound of the land itself is heard, per minute. */
export function landSounds(m:NatureMoment):Readonly<Record<string,number>>{
  const forest=m.biome.includes('FOREST'),marsh=m.biome.includes('WETLAND'),high=/ROCKY|ALPINE/.test(m.biome),coast=m.biome==='COAST',night=m.daylight<.22,dry=m.rain<.15,snow=m.snow??0,frost=snow>.25;
  return {
    'nature.crickets':night&&dry&&!high&&!frost?(coast?1.4:forest?2.2:3.4):0,
    'nature.frog':marsh&&!frost?(night?4:.7)+(m.rain>.1&&m.storm<.3?2:0):0,
    'nature.creak':forest?.5+m.wind*3.2:0,
    'nature.rustle':forest?1.4+m.wind*3:marsh||coast||high?.2:.7,
    'nature.gust':high?1.6+m.wind*3.4:m.wind>.55?m.wind*1.6:0,
    'nature.wave':0,
    'nature.snow.slip':forest?snow*(.6+m.wind*2+(m.thaw??0)*5):0,
    'nature.snow.gust':snow>.3?m.wind*2.2:0,
    'nature.ice.sing':(m.ice??0)*(1.6+(m.thaw??0)*2.5),
    'weather.drip':(m.thaw??0)*(forest?16:8),
  };
}

export interface WorldAudioFrame {
  dt:number;
  listener:Vec3Like;
  stations:readonly Station[];
  actors:readonly WildlifeActor[];
  heightAt:HeightSampler;
  torchLit:boolean;
  torchPosition?:Vec3Like;
  /** Sounds of moving things, such as the train. */
  more?:readonly LoopEmitter[];
  /** Nearest points of running fresh water. */
  streams?:readonly (Vec3Like&{loud:number})[];
  moment?:NatureMoment;
}

const SHORE_INTERVAL=.4;
const WILDLIFE_RANGE=60;
/** Silence kept after any voice of an unprovoked animal, in seconds. */
const HUSH=[9,26] as const;

export class WorldAudio {
  private shoreTimer=0;private lastStates=new Map<string,WildlifeState>();private spoke=new Map<string,number>();private random=seededRandom(0xa0d10);private hush=6;private time=0;private landIn=3;
  private shore:ReturnType<typeof probeShore>|null=null;
  /** The last voices, newest first, for the test zone and QA. */
  readonly heard:{cue:string;who:string;at:Vec3Like;distance:number;time:number}[]=[];
  constructor(private mixer:AudioMixer){}

  note(cue:string,who:string,at:Vec3Like,distance:number){this.heard.unshift({cue,who,at:{...at},distance,time:this.time});if(this.heard.length>40)this.heard.pop();}

  update(frame:WorldAudioFrame){
    const {listener:l,moment}=frame;this.time+=frame.dt;
    this.shoreTimer-=frame.dt;
    if(this.shoreTimer<=0){this.shoreTimer=SHORE_INTERVAL;this.shore=probeShore(frame.heightAt,l.x,l.z);this.mixer.setShore(this.shore);}
    const emitters=stationEmitters(frame.stations);
    if(frame.torchLit&&frame.torchPosition)emitters.push({id:'held:torch',kind:'torch',position:frame.torchPosition,gain:.22,max:10,ref:1});
    frame.streams?.forEach((s,i)=>emitters.push({id:`stream:${i}`,kind:'stream',position:{x:s.x,y:s.y,z:s.z},gain:.34*s.loud,max:26,ref:2.5}));
    if(frame.more)emitters.push(...frame.more);
    this.mixer.setEmitters(emitters);
    this.hush-=frame.dt;const night=moment?Math.max(0,1-moment.daylight/.3):0,dusk=moment?Math.max(0,1-Math.abs(moment.daylight-.35)/.35):0,rain=moment?.rain??0,storm=moment?.storm??0;
    for(const actor of frame.actors){
      const previous=this.lastStates.get(actor.id);this.lastStates.set(actor.id,actor.state);
      const distance=Math.hypot(actor.position.x-l.x,actor.position.z-l.z),at={x:actor.position.x,y:actor.position.y+.8,z:actor.position.z};
      // The drum of a startled hare is its feet, not a voice.
      const cue=distance>WILDLIFE_RANGE?null:actor.species==='islandHare'&&actor.state==='flee'&&previous&&previous!=='flee'?'wildlife.hare.thump':wildlifeVocal(actor.species,previous,actor.state);
      if(cue){if(this.mixer.emit({cueId:cue,position:at}))this.note(cue,actor.id,at,distance);this.spoke.set(actor.id,this.time);continue;}
      // An animal left alone speaks rarely, never twice in a row and never over another one.
      const voice=VOCAL[actor.species];if(!moment||this.hush>0||!voice?.idle?.length||actor.state!=='wander'||storm>.5||this.time-(this.spoke.get(actor.id)??-1e9)<45)continue;
      const say=voice.idle[Math.floor(this.random()*voice.idle.length)]!;if(distance>CUES[say]!.max*.95||distance<4)continue;
      if(this.random()<(voice.often?.({night,dusk,rain,storm})??0)*(1-rain*.6)*frame.dt/60&&this.mixer.emit({cueId:say,position:at,volume:.75+this.random()*.35})){this.spoke.set(actor.id,this.time);this.hush=HUSH[0]+this.random()*(HUSH[1]-HUSH[0]);this.note(say,actor.id,at,distance);}
    }
    if(moment)this.land(frame,moment);
  }

  /** Branches, gusts, insects and waves: placed around the listener where they belong. */
  private land(frame:WorldAudioFrame,moment:NatureMoment){
    this.landIn-=frame.dt;if(this.landIn>0)return;this.landIn=.5;const l=frame.listener,rates={...landSounds(moment)},shore=this.shore;
    if(shore&&shore.distance<34)rates['nature.wave']=5.5+moment.wind*4+moment.storm*4;
    for(const [cue,rate] of Object.entries(rates)){
      if(!rate||this.random()>=rate*.5/60)continue;const max=CUES[cue]!.max,d=5+this.random()*max*.5,a=this.random()*Math.PI*2;let x=l.x+Math.cos(a)*d,z=l.z+Math.sin(a)*d;
      if(cue==='nature.wave'){const near=Math.max(4,shore!.distance),side=(this.random()-.5)*26;x=l.x+shore!.dirX*near-shore!.dirZ*side;z=l.z+shore!.dirZ*near+shore!.dirX*side;}
      const ground=frame.heightAt(x,z);if(cue!=='nature.wave'&&ground<.2)continue;
      const at={x,y:Math.max(0,ground)+(cue==='nature.creak'||cue==='nature.rustle'?4:cue==='nature.snow.slip'?2:cue==='nature.gust'?9:.3),z};
      if(this.mixer.emit({cueId:cue,position:at,volume:.6+this.random()*.5}))this.note(cue,'land',at,Math.hypot(x-l.x,z-l.z));
    }
  }

  reset(){this.lastStates.clear();this.spoke.clear();this.shoreTimer=0;this.hush=6;this.landIn=3;this.heard.length=0;this.shore=null;}
}
