// CP04 — world -> Spatial Audio bridge. Turns game state into mixer inputs without touching
// simulation data: looping emitters for stations and a held torch, a throttled shore probe for
// directional surf, and wildlife vocal cues on state changes. Gameplay never reads anything here.

import type {LoopEmitter} from './AudioMixer';
import type {AudioMixer} from './AudioMixer';
import {probeShore,seededRandom,type HeightSampler,type Vec3Like} from './spatial';
import {stationStatus,type Station} from '../survival/stations';
import type {WildlifeActor,WildlifeSpecies,WildlifeState} from '../combat/wildlife';

export const STATION_LOOPS:Partial<Record<Station['kind'],{kind:LoopEmitter['kind'];gain:number;max:number;ref:number;running:(s:Station)=>boolean}>>={
  campfire:{kind:'fire',gain:.55,max:24,ref:2.5,running:s=>s.active&&stationStatus(s)!=='BLOCKED_NO_FUEL'},
  furnace:{kind:'furnace',gain:.6,max:28,ref:3,running:s=>s.active&&(stationStatus(s)==='ON'||stationStatus(s)==='PROCESSING')},
  generator:{kind:'machine',gain:.45,max:30,ref:3,running:s=>s.active&&stationStatus(s)==='ON'},
  recycler:{kind:'recycler',gain:.5,max:24,ref:3,running:s=>s.active&&stationStatus(s)==='PROCESSING'},
};

/** Looping emitters for running stations (only kinds with a loop; stations stay untouched). */
export function stationEmitters(stations:readonly Station[]):LoopEmitter[]{
  const out:LoopEmitter[]=[];
  for(const s of stations){const loop=STATION_LOOPS[s.kind];if(!loop||!loop.running(s))continue;out.push({id:`station:${s.id}`,kind:loop.kind,position:{x:s.position.x,y:s.position.y+.5,z:s.position.z},gain:loop.gain,max:loop.max,ref:loop.ref});}
  return out;
}

const ALERT_STATES:ReadonlySet<WildlifeState>=new Set(['chase','attack','flee','investigate','raid']);
// Hares and foxes run without a sound; goats and bears use the closest recorded-in-code voice.
const VOCAL:Partial<Record<WildlifeSpecies,{alert:string;idle?:string;idleChance:number}>>={
  islandWolf:{alert:'wildlife.wolf.growl',idleChance:0},
  coastalBoar:{alert:'wildlife.boar.grunt',idle:'wildlife.boar.grunt',idleChance:.035},
  islandDeer:{alert:'wildlife.deer.snort',idleChance:0},
  mountainGoat:{alert:'wildlife.deer.snort',idleChance:0},
  brownBear:{alert:'wildlife.wolf.growl',idleChance:0},
  islandScavenger:{alert:'wildlife.scavenger.whistle',idleChance:0},
};

/** Cue to emit when an actor changes state, or null. Pure so it can be unit tested. */
export function wildlifeVocal(species:WildlifeSpecies,previous:WildlifeState|undefined,next:WildlifeState){
  if(previous===undefined||previous===next||next==='dead')return null;
  if(ALERT_STATES.has(next)&&!ALERT_STATES.has(previous))return VOCAL[species]?.alert??null;
  return null;
}

export interface WorldAudioFrame {
  dt:number;
  listener:Vec3Like;
  stations:readonly Station[];
  actors:readonly WildlifeActor[];
  heightAt:HeightSampler;
  torchLit:boolean;
  torchPosition?:Vec3Like;
}

const SHORE_INTERVAL=.4;
const WILDLIFE_RANGE=60;

export class WorldAudio {
  private shoreTimer=0;private lastStates=new Map<string,WildlifeState>();private random=seededRandom(0xa0d10);
  constructor(private mixer:AudioMixer){}

  update(frame:WorldAudioFrame){
    const {listener:l}=frame;
    this.shoreTimer-=frame.dt;
    if(this.shoreTimer<=0){this.shoreTimer=SHORE_INTERVAL;this.mixer.setShore(probeShore(frame.heightAt,l.x,l.z));}
    const emitters=stationEmitters(frame.stations);
    if(frame.torchLit&&frame.torchPosition)emitters.push({id:'held:torch',kind:'torch',position:frame.torchPosition,gain:.22,max:10,ref:1});
    this.mixer.setEmitters(emitters);
    for(const actor of frame.actors){
      const previous=this.lastStates.get(actor.id);this.lastStates.set(actor.id,actor.state);
      const distance=Math.hypot(actor.position.x-l.x,actor.position.z-l.z);if(distance>WILDLIFE_RANGE)continue;
      const at={x:actor.position.x,y:actor.position.y+.8,z:actor.position.z};
      const cue=wildlifeVocal(actor.species,previous,actor.state);
      if(cue){this.mixer.emit({cueId:cue,position:at});continue;}
      const idle=VOCAL[actor.species];
      if(idle?.idle&&actor.state==='wander'&&this.random()<idle.idleChance*frame.dt)this.mixer.emit({cueId:idle.idle,position:at,volume:.7});
    }
  }

  reset(){this.lastStates.clear();this.shoreTimer=0;}
}
