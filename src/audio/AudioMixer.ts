import type {StructureGrade} from '../core/types';
import type {Settings} from '../core/types';
import {CUES,LEGACY_PLAY_CUES,type CueSpec} from './cues';
import {clamp01,edgeFade,hashString,occlusionFilter,pickVariation,seededRandom,terrainOcclusion,type HeightSampler,type ShoreProbe,type SpatialSoundEvent,type Vec3Like} from './spatial';
import {thunderVoice} from '../survival/storm';
import {computeOceanFilterHz,computeRainFilterHz} from '../rendering/worldVisualEngine';
import type {SynthLoop} from './synth';
import {INSTRUMENT_HZ,MUSIC,MusicDirector,type MusicMoment,type MusicNote,type MusicOutput} from './music';
import {RECORDED,isRecorded,recordingUrl,type RecordedLoop} from './recordings';
export type LoopKind=SynthLoop|RecordedLoop;
import {runSynthRequest,type SynthRequest,type SynthResult} from './synthJobs';

export type FootstepSurface='sand'|'grass'|'forest'|'rock'|'wood'|'mud'|'water'|'snow'|'stone'|'metal';
export type GatherTool='rock'|'hatchet'|'pickaxe';
export type {SpatialSoundEvent} from './spatial';

export function ambientLayerLevels(biome:string):{ocean:number;foliage:number;wind:number}{
  const forest=biome.includes('FOREST'),wetland=biome.includes('WETLAND');
  return{ocean:biome==='COAST'?.68:.08,foliage:forest?.20:wetland?.13:biome==='COAST'?.025:biome==='ARID'?.015:.045,wind:/ROCKY|ALPINE/.test(biome)?1.5:forest?.78:biome==='COAST'?1.12:1};
}

/** A looping world emitter (campfire, furnace, generator…) supplied each frame by the world bridge. */
export interface LoopEmitter {id:string;kind:LoopKind;position:Vec3Like;gain:number;max:number;ref?:number;/** Speed of the sound, 1 as recorded. */rate?:number}

export type AudioState='idle'|'running'|'suspended'|'unavailable';

interface Voice {cue:string;source:AudioBufferSourceNode;gain:GainNode;nodes:AudioNode[];startedAt:number;released:boolean}
interface LoopVoice {id:string;kind:LoopKind;source:AudioBufferSourceNode;gain:GainNode;filter:BiquadFilterNode;panner:PannerNode|null;emitter:LoopEmitter;dyingUntil:number|null}

export const MAX_VOICES=24;
export const MAX_LOOPS=8;
const EMITTER_INTERVAL=.1;
const SHORE_EMITTER='__surf';

type AudioContextCtor=new()=>AudioContext;

function audioContextConstructor():AudioContextCtor|null{
  const w=globalThis as unknown as {AudioContext?:AudioContextCtor;webkitAudioContext?:AudioContextCtor};
  return w.AudioContext??w.webkitAudioContext??null;
}

function setParam(param:AudioParam|undefined,value:number,t:number,tau:number){if(!param)return;if(tau<=0)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,tau);}

function setPannerPosition(p:PannerNode,pos:Vec3Like,t:number,tau=0){
  if(p.positionX){setParam(p.positionX,pos.x,t,tau);setParam(p.positionY,pos.y,t,tau);setParam(p.positionZ,pos.z,t,tau);}
  else (p as unknown as {setPosition(x:number,y:number,z:number):void}).setPosition(pos.x,pos.y,pos.z);
}

/**
 * Spatial Audio 2.0 mixer (CP04). Backward compatible with the pre-CP04 call sites: every old
 * method keeps its signature and gains an optional world position. Buses:
 * master(limiter) ← sfx | ui | ambience(beds + world emitters) | music.
 */
interface RoofSound {hz:number;q:number;gain:number}
/** Boards knock low, stone swallows most of it, sheet metal rattles bright. */
const ROOF_SOUND:Record<StructureGrade,RoofSound>={wood:{hz:520,q:.8,gain:.85},stone:{hz:210,q:.7,gain:.4},metal:{hz:2700,q:1.5,gain:.95},armored:{hz:1500,q:1.2,gain:.6}};
export class AudioMixer {
  private ctx:AudioContext|null=null;
  private master:GainNode|null=null;private limiter:DynamicsCompressorNode|null=null;private meter:AnalyserNode|null=null;
  private sfx:GainNode|null=null;private ui:GainNode|null=null;private ambience:GainNode|null=null;private music:GainNode|null=null;private nature:GainNode|null=null;private animals:GainNode|null=null;
  private beds:GainNode|null=null;private emitterBus:GainNode|null=null;
  private wind:{gain:GainNode;filter:BiquadFilterNode}|null=null;private foliage:GainNode|null=null;private rain:{gain:GainNode;filter:BiquadFilterNode}|null=null;private oceanBed:{gain:GainNode;filter:BiquadFilterNode}|null=null;private roof:{gain:GainNode;filter:BiquadFilterNode}|null=null;
  private bedSources:AudioBufferSourceNode[]=[];private pools=new Map<string,AudioBuffer[]>();private loopBuffers=new Map<LoopKind,AudioBuffer>();private lastVariation=new Map<string,number>();private renderedVariations=new Map<string,Set<number>>();
  private worker:Worker|null=null;private nextJob=1;private jobs=new Map<number,(data:Float32Array<ArrayBuffer>)=>void>();private pendingLoops=new Set<LoopKind>();private pendingCues=new Set<string>();
  private voices:Voice[]=[];private loops=new Map<string,LoopVoice>();
  private emitters:LoopEmitter[]=[];private emitterTimer=0;
  private listener={x:0,y:0,z:0,fx:0,fy:0,fz:-1};
  private heightSampler:HeightSampler|null=null;
  private random=seededRandom(0x0c04);
  private lastRain=0;private biome='TEMPERATE GRASSLAND';private wind01=0;private storm=0;private shore:ShoreProbe={proximity:0,distance:Infinity,dirX:0,dirZ:0};private smoothedShore:ShoreProbe={proximity:0,distance:Infinity,dirX:0,dirZ:0};private hasSmoothedShore=false;private worldActive=false;
  private state:AudioState='idle';private starting:Promise<void>|null=null;private visibilityBound=false;private hidden=false;
  private stats={voicesStarted:0,voicesReleased:0,voicesStolen:0,voicesCulled:0,loopsStarted:0,loopsReleased:0,renderMs:0,workerRenderMs:0,renderedBuffers:0,syncRenders:0,warmSliceMaxMs:0,warmComplete:false,synthesis:'main' as 'main'|'worker',peakVoices:0,peakLoops:0,updateMs:0,updates:0};
  constructor(private settings:Settings){}

  /** Kept only so that the browser holds its directional hearing data ready. */
  private directional?:PannerNode;
  async start(){
    if(this.ctx){if(!this.hidden&&this.ctx.state!=='running'){try{await this.ctx.resume();}catch{/* stays suspended until the next gesture */}}this.syncState();return;}
    if(this.starting)return this.starting;
    this.starting=this.createGraph().finally(()=>{this.starting=null;});
    return this.starting;
  }

  private async createGraph(){
    const Ctor=audioContextConstructor();
    if(!Ctor){this.state='unavailable';return;}
    let ctx:AudioContext;
    try{ctx=new Ctor();}catch{this.state='unavailable';return;}
    this.ctx=ctx;
    const t=ctx.currentTime;
    // Master: gentle limiter so stacked impacts never clip, then a meter tap for QA diagnostics.
    this.limiter=ctx.createDynamicsCompressor();this.limiter.threshold.value=-6;this.limiter.knee.value=6;this.limiter.ratio.value=12;this.limiter.attack.value=.003;this.limiter.release.value=.25;
    this.master=ctx.createGain();this.master.gain.value=0;this.water=ctx.createBiquadFilter();this.water.type='lowpass';this.water.frequency.value=20000;this.water.Q.value=.5;this.master.connect(this.water);this.water.connect(this.limiter);this.limiter.connect(ctx.destination);
    this.meter=ctx.createAnalyser();this.meter.fftSize=2048;this.limiter.connect(this.meter);
    // What a closed cab keeps out passes through one more filter.
    this.outside=ctx.createBiquadFilter();this.outside.type='lowpass';this.outside.frequency.value=20000;this.outside.Q.value=.4;this.outside.connect(this.master);
    const bus=(to:AudioNode=this.master!)=>{const g=ctx.createGain();g.gain.value=0;g.connect(to);return g;};
    this.sfx=bus();this.ui=bus();this.ambience=bus(this.outside);this.music=bus();this.nature=bus(this.outside);this.animals=bus(this.outside);this.score=bus();this.duck=ctx.createGain();this.duck.gain.value=1;this.duck.connect(this.score);
    this.beds=ctx.createGain();this.beds.connect(this.ambience);this.emitterBus=ctx.createGain();this.emitterBus.connect(this.ambience);
    this.setListenerParams(t);
    // Ambient beds (non-spatial): wind, foliage, rain and a faint distant ocean bed.
    this.worker=createSynthWorker();this.stats.synthesis=this.worker?'worker':'main';
    if(this.worker)this.worker.onmessage=(event:MessageEvent<SynthResult>)=>this.onSynthResult(event.data);
    // Bed sources start as soon as their buffer exists (immediately on the fallback path).
    const bed=(kind:LoopKind,filter?:BiquadFilterNode,also?:BiquadFilterNode)=>{const gain=ctx.createGain();gain.gain.value=0;if(filter)filter.connect(gain);gain.connect(this.beds!);this.withLoopBuffer(kind,buffer=>{if(this.ctx!==ctx)return;const now=ctx.currentTime,entry=ctx.createGain();entry.gain.setValueAtTime(0,now);entry.gain.setTargetAtTime(1,now,.08);const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(entry);entry.connect(filter??gain);if(also)entry.connect(also);source.start(now,this.random()*buffer.duration);this.bedSources.push(source);});return gain;};
    const windFilter=ctx.createBiquadFilter();windFilter.type='lowpass';windFilter.frequency.value=700;windFilter.Q.value=.4;
    const rainFilter=ctx.createBiquadFilter();rainFilter.type='lowpass';rainFilter.frequency.value=1400;rainFilter.Q.value=.35;
    // The roof hears the same rain through a filter of its own.
    const roofFilter=ctx.createBiquadFilter(),roofGain=ctx.createGain();roofFilter.type='bandpass';roofFilter.frequency.value=520;roofFilter.Q.value=.8;roofGain.gain.value=0;roofFilter.connect(roofGain);roofGain.connect(this.beds);this.roof={gain:roofGain,filter:roofFilter};
    const oceanFilter=ctx.createBiquadFilter();oceanFilter.type='lowpass';oceanFilter.frequency.value=750;oceanFilter.Q.value=.35;
    this.wind={gain:bed('wind',windFilter),filter:windFilter};this.foliage=bed('foliage');this.rain={gain:bed('rain',rainFilter,roofFilter),filter:rainFilter};this.oceanBed={gain:bed('surf',oceanFilter),filter:oceanFilter};
    // Quiet drone of the menu; on the island the composed pieces take over.
    const pad=ctx.createGain();pad.gain.value=.24;this.pad=pad;pad.connect(this.music);const low=ctx.createOscillator(),high=ctx.createOscillator(),padFilter=ctx.createBiquadFilter();padFilter.type='lowpass';padFilter.frequency.value=260;low.type='sine';high.type='sine';low.frequency.value=82.4;high.frequency.value=123.5;low.connect(padFilter);high.connect(padFilter);padFilter.connect(pad);low.start();high.start();
    // The browser loads its directional hearing data with the first HRTF panner and drops it with the last one; until then a near sound has no direction.
    this.directional=ctx.createPanner();this.directional.panningModel='HRTF';
    this.bindVisibility();
    this.setSettings(this.settings);
    this.warmInBackground();
    if(!this.hidden){try{await ctx.resume();}catch{/* autoplay blocked: resumed by the next start() from a user gesture */}}
    this.syncState();
  }

  private bindVisibility(){
    if(this.visibilityBound||typeof document==='undefined')return;this.visibilityBound=true;
    const apply=()=>{this.hidden=document.visibilityState==='hidden';if(!this.ctx)return;if(this.hidden)void this.ctx.suspend().then(()=>this.syncState(),()=>{});else void this.ctx.resume().then(()=>this.syncState(),()=>{});};
    document.addEventListener('visibilitychange',apply);apply();
  }

  private syncState(){if(!this.ctx)return;this.state=this.ctx.state==='running'?'running':this.ctx.state==='closed'?'unavailable':'suspended';}

  get running(){return !!this.ctx&&this.ctx.state==='running';}

  setSettings(s:Settings){
    this.settings=s;if(!this.ctx)return;const t=this.ctx.currentTime;
    setParam(this.master?.gain,clamp01(s.masterVolume),t,.05);setParam(this.sfx?.gain,clamp01(s.effectsVolume),t,.05);setParam(this.ui?.gain,clamp01(s.effectsVolume),t,.05);
    setParam(this.music?.gain,clamp01(s.musicVolume)*.045,t,.05);setParam(this.score?.gain,clamp01(s.musicVolume)*2,t,.05);setParam(this.ambience?.gain,clamp01(s.ambientVolume),t,.05);setParam(this.nature?.gain,clamp01(s.natureVolume),t,.05);setParam(this.animals?.gain,clamp01(s.animalVolume),t,.05);
    this.updateBeds();
  }
  setWeather(rain:number,wind?:number,storm?:number){
    const next=clamp01(rain),w=wind===undefined?this.wind01:clamp01(wind),st=storm===undefined?this.storm:clamp01(storm);
    if(Math.abs(next-this.lastRain)<.015&&Math.abs(w-this.wind01)<.02&&Math.abs(st-this.storm)<.02)return;
    this.lastRain=next;this.wind01=w;this.storm=st;this.updateBeds();
  }
  private outside:BiquadFilterNode|null=null;private cabin=0;
  /** Walls of a vehicle round the ears, 0 open air to 1 a closed cab: the world outside turns dull, the levers inside stay clear. */
  setCabin(closed:number){const next=clamp01(closed);if(!this.ctx||Math.abs(next-this.cabin)<.02&&(next>0)===(this.cabin>0))return;this.cabin=next;setParam(this.outside?.frequency,next>0?20000*Math.pow(1100/20000,next):20000,this.ctx.currentTime,.18);}
  private lying=0;
  /** Lying snow swallows the leaves and takes the brightness off the wind. */
  setSnow(snow:number){const next=clamp01(snow);if(Math.abs(next-this.lying)<.04&&(next>0)===(this.lying>0))return;this.lying=next;this.updateBeds();}

  // --- Music
  private score:GainNode|null=null;private duck:GainNode|null=null;private pad:GainNode|null=null;private ducked=0;private hush=0;private parts=new Map<number,{gain:GainNode;until:number}>();private notes=0;
  private readonly musicOut:MusicOutput={
    note:(voice,note,after)=>this.playNote(voice,note,after),
    fade:(voice,seconds)=>{const part=this.parts.get(voice);if(!part||!this.ctx)return;setParam(part.gain.gain,0,this.ctx.currentTime,seconds/3.5);part.until=this.ctx.currentTime+seconds+1;},
  };
  readonly director=new MusicDirector(this.musicOut,(Date.now()%0x7fffffff)|1);
  /** Per frame: which mood the place has. */
  updateMusic(dt:number,moment:MusicMoment){
    if(!this.ctx||!this.running)return;const t=this.ctx.currentTime;if(this.settings.musicVolume>0)this.director.update(dt,moment);
    this.hush=Math.max(0,this.hush-dt);const goal=this.hush>0?1:0;if(goal!==this.ducked){this.ducked=goal;setParam(this.duck?.gain,goal?MUSIC.duck:1,t,goal?.12:.9);}
    for(const [id,part] of this.parts)if(t>part.until){part.gain.disconnect();this.parts.delete(id);}
  }
  /** Loud things push the music back for a while. */
  private loud(seconds:number){this.hush=Math.max(this.hush,seconds);}
  private playNote(voice:number,note:MusicNote,after:number){
    const ctx=this.ctx,pool=this.pools.get(`music.${note.instrument}`);if(!ctx||!this.duck||!pool?.length)return;const t=ctx.currentTime+after;let part=this.parts.get(voice);
    if(!part){const gain=ctx.createGain();gain.gain.value=1;gain.connect(this.duck);part={gain,until:Infinity};this.parts.set(voice,part);}if(part.until===Infinity||part.until<t+12&&part.gain.gain.value>.5)part.until=t+20;
    const source=ctx.createBufferSource(),gain=ctx.createGain(),nodes:AudioNode[]=[source,gain];source.buffer=pool[Math.floor(this.random()*pool.length)]!;source.playbackRate.value=note.hz/INSTRUMENT_HZ[note.instrument];gain.gain.value=note.gain;source.connect(gain);let tail:AudioNode=gain;
    if(typeof ctx.createStereoPanner==='function'){const pan=ctx.createStereoPanner();pan.pan.value=note.pan;gain.connect(pan);tail=pan;nodes.push(pan);}tail.connect(part.gain);source.onended=()=>{for(const n of nodes)n.disconnect();};source.start(t);this.notes++;
  }

  private cover:RoofSound|null=null;private closed=0;
  /** Rain on a roof: walls take the open rain away, the roof drums in the voice of what it is made of. */
  setShelter(shelter:{roof:boolean;closed:number;cover:StructureGrade|null}){const cover=shelter.roof?ROOF_SOUND[shelter.cover??'wood']:null;if(cover===this.cover&&Math.abs(shelter.closed-this.closed)<.05)return;this.cover=cover;this.closed=shelter.roof?shelter.closed:0;this.updateBeds();}
  private hall:{send:GainNode;wet:GainNode;room:ConvolverNode}|null=null;private echo=0;
  /** Bare walls round the player, 0 outside to 1 deep in a tunnel: steps and engines come back from them and the weather stays outside. */
  setEcho(amount:number){
    const next=Math.max(0,Math.min(1,amount));if(!this.ctx||Math.abs(next-this.echo)<.02&&(next>0)===(this.echo>0))return;this.echo=next;const ctx=this.ctx;
    if(!this.hall&&next>0&&typeof ctx.createConvolver==='function'){
      const seconds=1.7,n=Math.round(ctx.sampleRate*seconds),tail=ctx.createBuffer(2,n,ctx.sampleRate),random=seededRandom(0x3e7a1);for(let c=0;c<2;c++){const d=tail.getChannelData(c);let low=0;for(let i=0;i<n;i++){const t=i/ctx.sampleRate;low+=((random()*2-1)-low)*(.55*Math.exp(-t*1.8)+.05);d[i]=i<ctx.sampleRate*.018?0:low*Math.exp(-t*3.6);}}
      const room=ctx.createConvolver(),send=ctx.createGain(),wet=ctx.createGain();room.buffer=tail;wet.gain.value=0;send.gain.value=1;send.connect(room);room.connect(wet);wet.connect(this.outside!);this.sfx!.connect(send);this.emitterBus!.connect(send);this.hall={send,wet,room};
    }
    setParam(this.hall?.wet.gain,.85*next,ctx.currentTime,.35);setParam(this.beds?.gain,1-.93*next,ctx.currentTime,.4);
  }
  private water:BiquadFilterNode|null=null;private underWater=0;
  /** With the head under water everything above it turns dull and the sea itself comes close. */
  setUnderwater(depth:number){const next=depth>0?Math.min(1,.55+depth/12):0;if(!this.ctx||Math.abs(next-this.underWater)<.02&&(next>0)===(this.underWater>0))return;this.underWater=next;setParam(this.water?.frequency,next>0?900-560*next:20000,this.ctx.currentTime,next>0?.05:.09);this.updateBeds();}
  setBiome(biome:string){if(this.biome===biome)return;this.biome=biome;this.updateBeds();}
  /** Terrain sampler used for gentle line-of-sight occlusion (null disables it). */
  setOcclusionSampler(sampler:HeightSampler|null){this.heightSampler=sampler;}
  /** Whether a world is loaded; outside a world only wind, the distant ocean and music play. */
  setWorldActive(active:boolean){if(this.worldActive===active)return;this.worldActive=active;if(!active){for(const voice of [...this.voices])if(CUES[voice.cue]?.bus!=='ui')this.stealVoice(voice);this.emitters=[];this.shore={proximity:0,distance:Infinity,dirX:0,dirZ:0};this.smoothedShore={proximity:0,distance:Infinity,dirX:0,dirZ:0};this.hasSmoothedShore=false;}this.updateBeds();}
  setShore(probe:ShoreProbe){
    this.shore=probe;
    if(!this.hasSmoothedShore){
      this.smoothedShore={...probe};
      this.hasSmoothedShore=true;
    }
    this.updateBeds();
  }

  private dampShore(dt:number){
    const k=1-Math.exp(-Math.max(0,dt)/.40);
    const target=this.shore;
    const cur=this.smoothedShore;
    cur.proximity+=(target.proximity-cur.proximity)*k;
    if(cur.proximity<.002&&target.proximity===0)cur.proximity=0;
    const targetDist=Number.isFinite(target.distance)?target.distance:80;
    const curDist=Number.isFinite(cur.distance)?cur.distance:targetDist;
    cur.distance=Number.isFinite(target.distance)||cur.proximity>.01?curDist+(targetDist-curDist)*k:Infinity;
    const dx=cur.dirX+(target.dirX-cur.dirX)*k,dz=cur.dirZ+(target.dirZ-cur.dirZ)*k,len=Math.hypot(dx,dz);
    if(len>1e-4){cur.dirX=dx/len;cur.dirZ=dz/len;}
    else{cur.dirX=target.dirX;cur.dirZ=target.dirZ;}
  }

  private updateBeds(){
    if(!this.ctx||!this.wind)return;const t=this.ctx.currentTime,rain=this.lastRain,wind=this.wind01,storm=this.storm,layers=ambientLayerLevels(this.biome);
    const altitude=clamp01((this.listener.y-10)/45);
    /* walls of a tunnel keep the weather out */setParam(this.beds?.gain,1-.93*this.echo,t,.45);setParam(this.pad?.gain,this.worldActive?0:.24,t,1.5);
    setParam(this.wind.gain.gain,(.058+wind*.18+storm*.13)*layers.wind*(1+altitude*(.36+.34*wind)),t,.85);
    setParam(this.wind.filter.frequency,(400+wind*1050+storm*480)*(1-.22*this.lying),t,.85);
    setParam(this.foliage?.gain,layers.foliage*(.38+wind*.75)*(1-.65*this.lying)*(this.worldActive?1:.6),t,1.4);
    setParam(this.rain?.gain.gain,Math.pow(rain,1.15)*(.52+storm*.40)*(this.cover?.72-.5*this.closed:1),t,.70);
    setParam(this.rain?.filter.frequency,computeRainFilterHz(rain,storm)*(this.cover?.7-.4*this.closed:1),t,.70);
    setParam(this.roof?.gain.gain,this.cover?Math.pow(rain,1.1)*(.8+storm*.35)*this.cover.gain:0,t,.45);
    if(this.cover){setParam(this.roof?.filter.frequency,this.cover.hz,t,.2);setParam(this.roof?.filter.Q,this.cover.q,t,.2);}
    // Distant non-directional ocean bed crossfades smoothly into the directional surf emitter near shore.
    const near=this.worldActive?this.smoothedShore.proximity:0;
    setParam(this.oceanBed?.gain.gain,this.underWater>0?.34+.2*this.underWater:(layers.ocean*.15+.012)*(1-near*.60)*(1+storm*.25),t,this.underWater>0?.2:1.15);
    setParam(this.oceanBed?.filter.frequency,computeOceanFilterHz(near,storm),t,1.15);
  }

  setListener(position:Vec3Like,forward:Vec3Like){
    this.listener.x=position.x;this.listener.y=position.y;this.listener.z=position.z;this.listener.fx=forward.x;this.listener.fy=forward.y;this.listener.fz=forward.z;
    if(this.ctx)this.setListenerParams(this.ctx.currentTime);
  }
  private setListenerParams(t:number){
    const l=this.ctx!.listener,p=this.listener;
    if(l.positionX){l.positionX.setValueAtTime(p.x,t);l.positionY.setValueAtTime(p.y,t);l.positionZ.setValueAtTime(p.z,t);l.forwardX.setValueAtTime(p.fx,t);l.forwardY.setValueAtTime(p.fy,t);l.forwardZ.setValueAtTime(p.fz,t);l.upX.setValueAtTime(0,t);l.upY.setValueAtTime(1,t);l.upZ.setValueAtTime(0,t);}
    else {const legacy=l as unknown as {setPosition(x:number,y:number,z:number):void;setOrientation(a:number,b:number,c:number,d:number,e:number,f:number):void};legacy.setPosition(p.x,p.y,p.z);legacy.setOrientation(p.fx,p.fy,p.fz,0,1,0);}
  }

  /** Replaces the set of looping world emitters (applied at 10 Hz by update()). */
  setEmitters(list:LoopEmitter[]){this.emitters=list;}

  /** Per-frame upkeep: emitter culling/fades and finished-voice cleanup. */
  update(dt:number){
    if(!this.ctx||this.state==='unavailable')return;
    const started=performance.now();
    if(this.hasSmoothedShore){this.dampShore(dt);this.updateBeds();}
    this.emitterTimer-=dt;
    if(this.emitterTimer<=0){this.emitterTimer=EMITTER_INTERVAL;this.syncLoops();}
    this.stats.updateMs+=performance.now()-started;this.stats.updates++;
  }

  private allEmitters():LoopEmitter[]{
    const list=this.worldActive?[...this.emitters]:[];
    const shore=this.hasSmoothedShore?this.smoothedShore:this.shore;
    if(this.worldActive&&shore.proximity>.005){
      const d=Math.max(6,Math.min(shore.distance,40));
      list.push({id:SHORE_EMITTER,kind:'surf',position:{x:this.listener.x+shore.dirX*d,y:0,z:this.listener.z+shore.dirZ*d},gain:(.48+this.storm*.26)*Math.pow(shore.proximity,1.08),max:80,ref:8});
    }
    return list;
  }

  private syncLoops(){
    const ctx=this.ctx!,t=ctx.currentTime,l=this.listener;
    const ranked=this.allEmitters().map(e=>({e,d:Math.hypot(e.position.x-l.x,e.position.y-l.y,e.position.z-l.z)})).filter(x=>x.d<x.e.max&&x.e.gain>0).sort((a,b)=>a.d-b.d).slice(0,MAX_LOOPS);
    if(ranked.some(x=>(x.e.kind==='hornLow'||x.e.kind==='hornHigh'||x.e.kind==='heavyWork'||x.e.kind==='dieselWork')&&x.d<x.e.max*.3&&x.e.gain>.2))this.loud(1.2);
    const keep=new Set(ranked.map(x=>x.e.id));
    for(const {e,d} of ranked){
      let voice=this.loops.get(e.id);
      const occlusion=this.occlusion({x:e.position.x,y:e.position.y+.4,z:e.position.z}),filter=occlusionFilter(occlusion);
      if(!voice||voice.kind!==e.kind){
        if(!this.loopBuffers.has(e.kind)){this.withLoopBuffer(e.kind,()=>{});if(!this.loopBuffers.has(e.kind)){keep.delete(e.id);continue;}}
        if(voice)this.releaseLoop(voice);voice=this.createLoop(e,filter.cutoff);
      }
      voice.emitter=e;voice.dyingUntil=null;
      const tau=e.id===SHORE_EMITTER?.38:.16;
      setParam(voice.gain.gain,e.gain*edgeFade(d,e.max)*filter.gain,t,tau);
      if(e.rate)setParam(voice.source.playbackRate,e.rate,t,.12);
      setParam(voice.filter.frequency,filter.cutoff,t,e.id===SHORE_EMITTER?.42:.2);
      if(voice.panner)setPannerPosition(voice.panner,e.position,t,e.id===SHORE_EMITTER?.32:.08);
    }
    for(const voice of [...this.loops.values()]){
      if(keep.has(voice.id))continue;
      if(voice.dyingUntil===null){voice.dyingUntil=t+.6;setParam(voice.gain.gain,0,t,.20);}
      else if(t>=voice.dyingUntil)this.releaseLoop(voice);
    }
    this.stats.peakLoops=Math.max(this.stats.peakLoops,this.loops.size);
  }

  private createLoop(e:LoopEmitter,initialCutoff=16000):LoopVoice{
    const ctx=this.ctx!,source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
    source.buffer=this.loopBuffers.get(e.kind)!;source.loop=true;
    // Random start offset so two campfires never phase-lock.
    const offset=this.random()*source.buffer.duration;
    gain.gain.value=0;filter.type='lowpass';filter.frequency.value=initialCutoff;
    const panner=ctx.createPanner();panner.panningModel='equalpower';panner.distanceModel='inverse';panner.refDistance=e.ref??3;panner.maxDistance=10000;panner.rolloffFactor=1;
    setPannerPosition(panner,e.position,ctx.currentTime);
    source.connect(gain);gain.connect(filter);filter.connect(panner);panner.connect(this.emitterBus!);
    source.start(ctx.currentTime,offset);
    const voice:LoopVoice={id:e.id,kind:e.kind,source,gain,filter,panner,emitter:e,dyingUntil:null};
    this.loops.set(e.id,voice);this.stats.loopsStarted++;return voice;
  }

  private releaseLoop(voice:LoopVoice){
    try{voice.source.stop();}catch{/* already stopped */}
    for(const node of [voice.source,voice.gain,voice.filter,voice.panner])node?.disconnect();
    this.loops.delete(voice.id);this.stats.loopsReleased++;
  }

  private toBuffer(data:Float32Array<ArrayBuffer>){const ctx=this.ctx!,b=ctx.createBuffer(1,data.length,ctx.sampleRate);b.copyToChannel(data,0);return b;}

  /** Calls back with a loop buffer: at once when cached or on the fallback path, else when the worker delivers. */
  private withLoopBuffer(kind:LoopKind,done:(buffer:AudioBuffer)=>void){
    const cached=this.loopBuffers.get(kind);if(cached){done(cached);return;}
    if(isRecorded(kind)){this.recorded(kind,done);return;}
    const store=(data:Float32Array<ArrayBuffer>)=>{if(!this.ctx)return;let buffer=this.loopBuffers.get(kind);if(!buffer){const started=performance.now();buffer=this.toBuffer(data);this.noteMainThread(performance.now()-started);this.loopBuffers.set(kind,buffer);this.stats.renderedBuffers++;}this.pendingLoops.delete(kind);done(buffer);};
    if(this.worker){
      // One request per kind; later callers wait for the same buffer.
      if(this.pendingLoops.has(kind)){this.loopWaiters.push({kind,done});return;}
      const id=this.nextJob++;this.jobs.set(id,store);this.pendingLoops.add(kind);
      this.worker.postMessage({id,type:'loop',kind,sampleRate:this.ctx!.sampleRate} satisfies SynthRequest);
      return;
    }
    const started=performance.now(),result=runSynthRequest({id:0,type:'loop',kind,sampleRate:this.ctx!.sampleRate});
    this.stats.renderMs+=performance.now()-started;store(result.data!);
  }
  private recordings=new Map<RecordedLoop,Promise<AudioBuffer|null>>();
  /** The first engine that runs fetches the whole set, so the horn answers at once. A missing file leaves silence and is asked for again later. */
  private recorded(kind:RecordedLoop,done:(buffer:AudioBuffer)=>void):void{
    const ctx=this.ctx!;for(const k of RECORDED)if(!this.recordings.has(k))this.recordings.set(k,fetch(recordingUrl(k)).then(r=>{if(!r.ok)throw new Error(String(r.status));return r.arrayBuffer();}).then(data=>ctx.decodeAudioData(data)).then(buffer=>{if(this.ctx===ctx){this.loopBuffers.set(k,buffer);this.stats.renderedBuffers++;}return buffer;}).catch(error=>{console.warn('Train sound',k,error);this.recordings.delete(k);return null;}));
    void this.recordings.get(kind)!.then(buffer=>{if(buffer&&this.ctx===ctx)done(buffer);});
  }
  private loopWaiters:{kind:LoopKind;done:(buffer:AudioBuffer)=>void}[]=[];

  private onSynthResult(result:SynthResult){
    const job=this.jobs.get(result.id);this.jobs.delete(result.id);this.stats.workerRenderMs+=result.ms;
    if(job&&result.data)job(result.data);
    // Loop buffers requested again while in flight are served from the cache now.
    for(const waiter of [...this.loopWaiters]){const buffer=this.loopBuffers.get(waiter.kind);if(buffer){this.loopWaiters.splice(this.loopWaiters.indexOf(waiter),1);waiter.done(buffer);}}
    if(this.warmRequested&&this.jobs.size===0)this.stats.warmComplete=true;
  }
  private warmRequested=false;
  private noteMainThread(ms:number){this.stats.warmSliceMaxMs=Math.max(this.stats.warmSliceMaxMs,ms);}

  /** Rendered variations of a cue. Only when nothing is ready yet does it render variation 0 synchronously. */
  private pool(cueId:string,cue:CueSpec){
    let pool=this.pools.get(cueId);if(!pool){pool=[];this.pools.set(cueId,pool);}
    if(!pool.length){this.stats.syncRenders++;this.renderVariation(cueId,cue,0);}
    return pool;
  }

  private addVariation(cueId:string,index:number,data:Float32Array<ArrayBuffer>){
    let pool=this.pools.get(cueId);if(!pool){pool=[];this.pools.set(cueId,pool);}
    const rendered=this.renderedVariations.get(cueId)??new Set<number>();this.renderedVariations.set(cueId,rendered);
    if(rendered.has(index))return;
    const started=performance.now();pool.push(this.toBuffer(data));this.noteMainThread(performance.now()-started);rendered.add(index);this.stats.renderedBuffers++;
  }

  /** Renders one variation on the main thread (fallback path and empty-pool safety net). */
  private renderVariation(cueId:string,cue:CueSpec,index:number){
    if(this.renderedVariations.get(cueId)?.has(index)||index>=cue.variations)return;
    const started=performance.now(),result=runSynthRequest({id:0,type:'cue',cueId,index,sampleRate:this.ctx!.sampleRate});
    this.stats.renderMs+=performance.now()-started;if(result.data)this.addVariation(cueId,index,result.data);
  }

  /**
   * Renders every cue variation and world-loop buffer ahead of use: in a Web Worker when available
   * (the main thread only copies finished PCM into AudioBuffers), otherwise one buffer per idle slice.
   */
  private warmInBackground(){
    this.warmRequested=true;
    const loops:LoopKind[]=['fire','furnace','machine','recycler','torch'];
    if(this.worker){
      const worker=this.worker,sampleRate=this.ctx!.sampleRate;
      for(const [cueId,cue] of Object.entries(CUES))for(let index=0;index<cue.variations;index++){
        const key=`${cueId}#${index}`;if(this.pendingCues.has(key))continue;this.pendingCues.add(key);
        const id=this.nextJob++;this.jobs.set(id,data=>{this.pendingCues.delete(key);this.addVariation(cueId,index,data);});
        worker.postMessage({id,type:'cue',cueId,index,sampleRate} satisfies SynthRequest);
      }
      for(const kind of loops)this.withLoopBuffer(kind,()=>{});
      return;
    }
    const pending:(()=>void)[]=[
      ...Object.entries(CUES).flatMap(([id,cue])=>Array.from({length:cue.variations},(_,i)=>()=>this.renderVariation(id,cue,i))),
      ...loops.map(kind=>()=>this.withLoopBuffer(kind,()=>{})),
    ];
    type Deadline={timeRemaining():number;didTimeout:boolean};
    const g=globalThis as unknown as {requestIdleCallback?:(cb:(d:Deadline)=>void,o?:{timeout:number})=>number};
    const schedule=(fn:(d?:Deadline)=>void)=>g.requestIdleCallback?g.requestIdleCallback(fn,{timeout:250}):setTimeout(fn,30);
    const step=(deadline?:Deadline)=>{
      if(!this.ctx)return;
      do{
        const job=pending.shift();if(!job){this.stats.warmComplete=true;return;}
        const started=performance.now();job();this.noteMainThread(performance.now()-started);
      }while(deadline&&!deadline.didTimeout&&deadline.timeRemaining()>8);
      schedule(step);
    };
    schedule(step);
  }

  /** Renders every cue pool up front (QA / warm-up); otherwise pools render on first use. */
  warmCues(){if(!this.ctx)return 0;for(const [id,cue] of Object.entries(CUES))for(let i=0;i<cue.variations;i++)this.renderVariation(id,cue,i);return this.stats.renderMs;}

  private occlusion(position:Vec3Like){
    if(!this.heightSampler)return 0;
    return terrainOcclusion(this.heightSampler,this.listener,position);
  }

  /** Plays a cue; returns false when muted by context state, unknown cue or distance culling. */
  emit(event:SpatialSoundEvent):boolean{
    if(!this.ctx||!this.sfx||this.ctx.state==='closed')return false;
    const cue=CUES[event.cueId];if(!cue)return false;
    const ctx=this.ctx,t=ctx.currentTime,l=this.listener;
    const max=event.maxDistanceMeters??cue.max;
    let distance=0;
    if(event.position){distance=Math.hypot(event.position.x-l.x,event.position.y-l.y,event.position.z-l.z);if(distance>=max){this.stats.voicesCulled++;return false;}}
    const pool=this.pool(event.cueId,cue),index=pickVariation(pool.length,this.lastVariation.get(event.cueId)??-1,this.random);this.lastVariation.set(event.cueId,index);
    // Voice limits: per cue, then globally — steal the oldest with a short fade.
    if(/^(weapon|weather\.thunder\.(near|mid)|impact\.tree|ice\.break|ui\.alarm)/.test(event.cueId)&&distance<max*.5)this.loud(2.5);
    const same=this.voices.filter(v=>v.cue===event.cueId);if(same.length>=cue.maxVoices)this.stealVoice(same[0]);
    if(this.voices.length>=MAX_VOICES)this.stealVoice(this.voices.find(v=>!CUES[v.cue]?.keep)??this.voices[0]);
    const source=ctx.createBufferSource(),gain=ctx.createGain(),nodes:AudioNode[]=[source,gain];
    source.buffer=pool[index];
    const jitter=event.pitchJitter??cue.pitchJitter;source.playbackRate.value=1+(this.random()*2-1)*jitter;
    gain.gain.value=cue.gain*Math.max(0,Math.min(1.5,event.volume??1))*(event.position?edgeFade(distance,max):1);
    source.connect(gain);let tail:AudioNode=gain;
    if(event.position){
      const amount=Math.max(event.occluded?.6:0,this.occlusion(event.position));
      if(amount>0){const f=occlusionFilter(amount),filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=f.cutoff;gain.gain.value*=f.gain;tail.connect(filter);tail=filter;nodes.push(filter);}
      const panner=ctx.createPanner();panner.panningModel=distance<12?'HRTF':'equalpower';panner.distanceModel='inverse';panner.refDistance=cue.ref;panner.maxDistance=10000;panner.rolloffFactor=cue.rolloff;
      setPannerPosition(panner,event.position,t);tail.connect(panner);tail=panner;nodes.push(panner);
    }
    tail.connect({ui:this.ui!,sfx:this.sfx,weather:this.ambience!,nature:this.nature!,animals:this.animals!,music:this.sfx}[cue.bus]);
    const voice:Voice={cue:event.cueId,source,gain,nodes,startedAt:t,released:false};
    source.onended=()=>this.releaseVoice(voice);
    source.start(t);this.voices.push(voice);this.stats.voicesStarted++;this.stats.peakVoices=Math.max(this.stats.peakVoices,this.voices.length);
    return true;
  }

  private stealVoice(voice:Voice){
    const t=this.ctx!.currentTime;voice.gain.gain.setTargetAtTime(0,t,.008);
    try{voice.source.stop(t+.04);}catch{/* already stopping */}
    this.voices.splice(this.voices.indexOf(voice),1);this.stats.voicesStolen++;
  }

  private releaseVoice(voice:Voice){
    if(voice.released)return;voice.released=true;
    for(const node of voice.nodes)node.disconnect();
    const index=this.voices.indexOf(voice);if(index>=0)this.voices.splice(index,1);
    this.stats.voicesReleased++;
  }

  /** The listener's feet, for the player's own footsteps and landings. */
  private feet(side=0):Vec3Like{const l=this.listener,len=Math.hypot(l.fx,l.fz)||1;return {x:l.x-l.fz/len*side*.16,y:l.y-1.55,z:l.z+l.fx/len*side*.16};}
  private stepSide=1;

  footstep(surface:FootstepSurface,speed:number,position?:Vec3Like){
    const pace=Math.max(.65,Math.min(1.25,speed/5.2));this.stepSide=-this.stepSide;
    this.emit({cueId:`foley.step.${surface}`,position:position??this.feet(this.stepSide),volume:pace,pitchJitter:.05+.02*pace});
  }
  land(speed:number,surface:FootstepSurface='grass'){
    if(speed<3)return;
    this.emit({cueId:'foley.land',position:this.feet(),volume:Math.min(1,.35+speed/16)});
    this.emit({cueId:`foley.step.${surface}`,position:this.feet(),volume:.8});
  }

  gather(tool:GatherTool|null,resource:'tree'|'stone'|'metal'|'wood'|'fiber'|'berries',weakSpot=false,position?:Vec3Like){
    const hard=resource==='stone'||resource==='metal',material=resource==='metal'?'metal':hard?'stone':'wood';
    const grip=tool==='hatchet'?'axe':tool==='pickaxe'?'pick':'hand';
    const volume=(weakSpot?1.36:1)*(tool==='rock'?.82:1);
    this.emit({cueId:`impact.${material}.${grip}`,position,volume});
    if(weakSpot)this.emit({cueId:hard?'impact.weakspot.hard':'impact.weakspot.soft',position});
  }

  /** One of the player's own sounds, at their feet. */
  body(cueId:'foley.jump'|'foley.swim',volume=1){this.emit({cueId,position:this.feet(),volume});}

  treeFall(position?:Vec3Like){this.emit({cueId:'impact.tree.fall',position});}

  firearm(weight=1,position?:Vec3Like){this.emit({cueId:weight>1.2?'weapon.shotgun':'weapon.revolver',position});}

  combat(kind:'swing'|'flesh'|'wood'|'stone'|'reload'|'bow',strength=1,position?:Vec3Like){
    const scale=Math.max(.35,Math.min(1.25,strength));
    this.emit({cueId:`combat.${kind}`,position,volume:kind==='reload'?1:scale,pitchJitter:kind==='swing'?.09:undefined});
  }

  /** Thunder of a bolt at x, z: heard from its direction, level and colour by its distance. */
  thunder(at:{x:number;z:number;distance:number}){const l=this.listener,dx=at.x-l.x,dz=at.z-l.z,d=Math.hypot(dx,dz)||1,voice=thunderVoice(at.distance);return this.emit({cueId:voice.cue,position:{x:l.x+dx/d*58,y:l.y+26,z:l.z+dz/d*58},volume:voice.volume});}

  play(kind:'step'|'wood'|'stone'|'pickup'|'build'|'ui'|'door'|'eat'|'error'|'alarm',position?:Vec3Like){
    if(kind==='step'){this.footstep('grass',4.4,position);return;}
    this.emit({cueId:LEGACY_PLAY_CUES[kind],position});
  }

  /** QA diagnostics: graph state, voice/loop lifecycle counters and the master meter. */
  diagnostics(){
    let rms=0,peak=0;
    if(this.meter){const data=new Float32Array(this.meter.fftSize);this.meter.getFloatTimeDomainData(data);let sum=0;for(const v of data){sum+=v*v;peak=Math.max(peak,Math.abs(v));}rms=Math.sqrt(sum/data.length);}
    const db=(v:number)=>v>0?+(20*Math.log10(v)).toFixed(1):-Infinity;
    return {
      state:this.ctx?(this.ctx.state==='running'?'running':this.ctx.state):this.state,
      sampleRate:this.ctx?.sampleRate??0,baseLatency:this.ctx?.baseLatency??0,
      activeVoices:this.voices.length,activeLoops:this.loops.size,loops:[...this.loops.values()].map(v=>({id:v.id,kind:v.kind,gain:+v.gain.gain.value.toFixed(3),cutoff:Math.round(v.filter.frequency.value),dying:v.dyingUntil!==null})),
      pools:this.pools.size,loopBuffers:this.loopBuffers.size,
      beds:{wind:+(this.wind?.gain.gain.value??0).toFixed(3),windCutoff:Math.round(this.wind?.filter.frequency.value??0),foliage:+(this.foliage?.gain.value??0).toFixed(3),rain:+(this.rain?.gain.gain.value??0).toFixed(3),roof:+(this.roof?.gain.gain.value??0).toFixed(3),roofHz:Math.round(this.roof?.filter.frequency.value??0),oceanBed:+(this.oceanBed?.gain.gain.value??0).toFixed(3)},
      buses:{master:+(this.master?.gain.value??0).toFixed(3),sfx:+(this.sfx?.gain.value??0).toFixed(3),ui:+(this.ui?.gain.value??0).toFixed(3),ambience:+(this.ambience?.gain.value??0).toFixed(3),nature:+(this.nature?.gain.value??0).toFixed(3),animals:+(this.animals?.gain.value??0).toFixed(3),music:+(this.music?.gain.value??0).toFixed(3)},
      score:{gain:+(this.score?.gain.value??0).toFixed(3),duck:+(this.duck?.gain.value??1).toFixed(3),mood:this.director.playing,silence:+this.director.silence.toFixed(1),notes:this.notes,parts:this.parts.size},outsideHz:Math.round(this.outside?.frequency.value??0),
      shore:{...this.shore},weather:{rain:this.lastRain,wind:this.wind01,storm:this.storm},biome:this.biome,worldActive:this.worldActive,
      meter:{rmsDb:db(rms),peakDb:db(peak),limiterReductionDb:+(this.limiter?.reduction??0).toFixed(2)},
      stats:{...this.stats,updateMsAverage:this.stats.updates?this.stats.updateMs/this.stats.updates:0},
    };
  }

  /** QA only: a MediaStream of the post-limiter master mix, for recording review clips. */
  captureStreamForTest():MediaStream|null{if(!this.ctx||!this.limiter||typeof this.ctx.createMediaStreamDestination!=='function')return null;const d=this.ctx.createMediaStreamDestination();this.limiter.connect(d);return d.stream;}

  private ears:{l:AnalyserNode;r:AnalyserNode}|null=null;
  /** QA only: level at each ear right now, for checks of direction and distance. */
  earLevelsForTest():{l:number;r:number}{
    if(!this.ctx||!this.limiter)return{l:0,r:0};
    if(!this.ears){const split=this.ctx.createChannelSplitter(2),make=(i:number)=>{const a=this.ctx!.createAnalyser();a.fftSize=2048;split.connect(a,i);return a;};this.limiter.connect(split);this.ears={l:make(0),r:make(1)};}
    const level=(a:AnalyserNode)=>{const data=new Float32Array(a.fftSize);a.getFloatTimeDomainData(data);let sum=0;for(const v of data)sum+=v*v;return Math.sqrt(sum/data.length);};return{l:level(this.ears.l),r:level(this.ears.r)};
  }

  /** Stops everything and closes the context (tests, teardown). */
  async dispose(){
    for(const voice of [...this.voices])this.releaseVoice(voice);
    for(const voice of [...this.loops.values()])this.releaseLoop(voice);
    const ctx=this.ctx;this.parts.clear();this.outside=null;this.cabin=0;this.hall=null;this.echo=0;this.ctx=null;this.state='idle';this.ears=null;this.worker?.terminate();this.worker=null;this.jobs.clear();this.loopWaiters=[];this.pendingLoops.clear();this.pendingCues.clear();for(const source of this.bedSources){try{source.stop();}catch{/* never started */}source.disconnect();}this.bedSources=[];this.pools.clear();this.renderedVariations.clear();this.loopBuffers.clear();
    if(ctx&&ctx.state!=='closed')await ctx.close();
  }
}

/** The synthesis worker, or null where workers are unavailable (tests, very old browsers). */
function createSynthWorker():Worker|null{
  if(typeof Worker==='undefined')return null;
  try{const worker=new Worker(new URL('./synthWorker.ts',import.meta.url),{type:'module'});return worker;}catch{return null;}
}
