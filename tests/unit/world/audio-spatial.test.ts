import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {distanceGain,edgeFade,occlusionFilter,pickVariation,probeShore,seededRandom,terrainOcclusion} from '../../../src/audio/spatial';
import {LOOP_SECONDS,renderLoop,renderOneShot,type SynthLoop} from '../../../src/audio/synth';
import {CUES,LEGACY_PLAY_CUES} from '../../../src/audio/cues';
import {AudioMixer,MAX_LOOPS,MAX_VOICES} from '../../../src/audio/AudioMixer';
import {stationEmitters,wildlifeVocal,WorldAudio} from '../../../src/audio/worldAudio';
import {createStation} from '../../../src/survival/stations';
import {runSynthRequest,type SynthRequest} from '../../../src/audio/synthJobs';
import type {Settings} from '../../../src/core/types';

const settings={masterVolume:.8,effectsVolume:.7,musicVolume:.5,ambientVolume:.6} as Settings;

describe('spatial helpers',()=>{
  it('falls off with distance and reaches silence exactly at the cull distance',()=>{
    expect(distanceGain(0,3,40)).toBe(1);
    expect(distanceGain(3,3,40)).toBe(1);
    const samples=[5,10,20,29,35,39.9].map(d=>distanceGain(d,3,40));
    for(let i=1;i<samples.length;i++)expect(samples[i]).toBeLessThan(samples[i-1]);
    expect(distanceGain(40,3,40)).toBe(0);
    expect(edgeFade(29,40)).toBe(1);
    expect(edgeFade(39.99,40)).toBeLessThan(.001);
  });

  it('occludes only when terrain rises above the line of sight, and never fully mutes',()=>{
    const flat=()=>0,ridge=(x:number)=>Math.abs(x-10)<2?6:0;
    expect(terrainOcclusion(flat,{x:0,y:1.6,z:0},{x:20,y:1,z:0})).toBe(0);
    expect(terrainOcclusion(ridge,{x:0,y:1.6,z:0},{x:20,y:1,z:0})).toBeGreaterThan(0);
    const open=occlusionFilter(0),closed=occlusionFilter(1);
    expect(open.cutoff).toBe(16000);expect(closed.cutoff).toBe(1100);expect(closed.gain).toBeGreaterThan(.5);
  });

  it('finds the direction and distance of nearby sea water',()=>{
    const eastSea=(x:number)=>x>20?-3:4;
    const probe=probeShore(eastSea,0,0);
    expect(probe.distance).toBe(26);
    expect(probe.dirX).toBeGreaterThan(.9);
    expect(probe.proximity).toBeGreaterThan(0);
    expect(probeShore(()=>5,0,0).proximity).toBe(0);
    expect(probeShore(()=>-2,0,0).proximity).toBe(1);
  });

  it('never repeats the previous variation and still covers the whole pool',()=>{
    const random=seededRandom(7),seen=new Set<number>();let previous=-1;
    for(let i=0;i<400;i++){const next=pickVariation(5,previous,random);expect(next).not.toBe(previous);expect(next).toBeGreaterThanOrEqual(0);expect(next).toBeLessThan(5);seen.add(next);previous=next;}
    expect(seen.size).toBe(5);
    expect(pickVariation(1,0,random)).toBe(0);
  });
});

describe('procedural synthesis',()=>{
  // A slow runner needs seconds for all of them at once, so every part has its own time limit.
  const all=Object.entries(CUES),PARTS=8;
  it.each(Array.from({length:PARTS},(_,i)=>i))('renders deterministic, finite, click-free variations below the headroom ceiling, part %i',part=>{
    for(const [id,cue] of all.filter((_,i)=>i%PARTS===part)){
      const a=renderOneShot(cue.recipe,8000,11),b=renderOneShot(cue.recipe,8000,11),c=renderOneShot(cue.recipe,8000,12);
      expect(a,id).toEqual(b);
      expect(a.every(Number.isFinite),id).toBe(true);
      let peak=0;for(const v of a)peak=Math.max(peak,Math.abs(v));
      expect(peak,id).toBeLessThanOrEqual(.9001);expect(peak,id).toBeGreaterThan(.0005);
      expect(Math.abs(a[0]),id).toBeLessThan(1e-6);expect(Math.abs(a[a.length-1]),id).toBeLessThan(1e-6);
      expect(a,id).not.toEqual(c);
      // Only a kept background voice such as thunder may ring for longer.
      expect(cue.recipe.duration,id).toBeLessThanOrEqual(cue.keep?8:1.4);
    }
  });

  it('renders seamless loops of the documented length',()=>{
    for(const kind of Object.keys(LOOP_SECONDS) as SynthLoop[]){
      const data=renderLoop(kind,8000,3);
      expect(data.length,kind).toBe(Math.round(LOOP_SECONDS[kind]*8000));
      let peak=0,rms=0;for(const v of data){peak=Math.max(peak,Math.abs(v));rms+=v*v;}rms=Math.sqrt(rms/data.length);
      expect(peak,kind).toBeLessThanOrEqual(.8001);expect(rms,kind).toBeGreaterThan(1e-4);
      // The wrap-around step must look like any other step (no discontinuity at the loop point).
      let maxStep=0;for(let i=1;i<data.length;i++)maxStep=Math.max(maxStep,Math.abs(data[i]-data[i-1]));
      expect(Math.abs(data[0]-data[data.length-1]),kind).toBeLessThanOrEqual(maxStep*1.05+1e-6);
    }
  });

  it('keeps every legacy play() name mapped to an existing cue',()=>{
    for(const cue of Object.values(LEGACY_PLAY_CUES))expect(CUES[cue]).toBeDefined();
    for(const surface of ['sand','grass','forest','rock','wood'])expect(CUES[`foley.step.${surface}`]).toBeDefined();
    for(const material of ['wood','stone','metal'])for(const grip of ['hand','axe','pick'])expect(CUES[`impact.${material}.${grip}`]).toBeDefined();
  });
});

// ---- Minimal Web Audio fake: tracks node creation, connections and disconnections. ----
class FakeParam {value:number;constructor(v=0){this.value=v;}setValueAtTime(v:number){this.value=v;return this;}setTargetAtTime(v:number){this.value=v;return this;}}
let created=0,disconnected=0;
class FakeNode {connected:FakeNode[]=[];constructor(){created++;}connect(n:FakeNode){this.connected.push(n);return n;}disconnect(){disconnected++;this.connected=[];}}
class FakeGain extends FakeNode {gain=new FakeParam(1);}
class FakeFilter extends FakeNode {type='lowpass';frequency=new FakeParam(350);Q=new FakeParam(1);}
class FakePanner extends FakeNode {panningModel='equalpower';distanceModel='inverse';refDistance=1;maxDistance=10000;rolloffFactor=1;positionX=new FakeParam();positionY=new FakeParam();positionZ=new FakeParam();}
class FakeSource extends FakeNode {buffer:{duration:number}|null=null;loop=false;playbackRate=new FakeParam(1);onended:(()=>void)|null=null;started=false;stopped=false;start(){this.started=true;}stop(){this.stopped=true;}}
class FakeOsc extends FakeNode {type='sine';frequency=new FakeParam(440);start(){}}
class FakeCompressor extends FakeNode {threshold=new FakeParam();knee=new FakeParam();ratio=new FakeParam();attack=new FakeParam();release=new FakeParam();reduction=0;}
class FakeAnalyser extends FakeNode {fftSize=2048;getFloatTimeDomainData(a:Float32Array){a.fill(0);}}
const sources:FakeSource[]=[];
class FakeContext {
  sampleRate=8000;currentTime=0;state:'running'|'suspended'|'closed'='suspended';baseLatency=.01;destination=new FakeNode();
  listener={positionX:new FakeParam(),positionY:new FakeParam(),positionZ:new FakeParam(),forwardX:new FakeParam(),forwardY:new FakeParam(),forwardZ:new FakeParam(),upX:new FakeParam(),upY:new FakeParam(),upZ:new FakeParam()};
  createGain(){return new FakeGain();}createBiquadFilter(){return new FakeFilter();}createPanner(){return new FakePanner();}createOscillator(){return new FakeOsc();}
  createDynamicsCompressor(){return new FakeCompressor();}createAnalyser(){return new FakeAnalyser();}
  createBufferSource(){const s=new FakeSource();sources.push(s);return s;}
  createBuffer(_c:number,length:number,rate:number){return {duration:length/rate,copyToChannel(){}};}
  async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
}

describe('AudioMixer lifecycle (fake Web Audio)',()=>{
  const g=globalThis as unknown as {AudioContext?:unknown};
  beforeEach(()=>{g.AudioContext=FakeContext;created=0;disconnected=0;sources.length=0;});
  afterEach(()=>{delete g.AudioContext;});

  it('stays silent and reports unavailable without an AudioContext',async()=>{
    delete g.AudioContext;const mixer=new AudioMixer(settings);await mixer.start();
    expect(mixer.diagnostics().state).toBe('unavailable');
    expect(mixer.emit({cueId:'foley.pickup'})).toBe(false);
    mixer.footstep('grass',4);mixer.gather('hatchet','tree');mixer.update(.016);
  });

  it('applies the existing volume settings to the buses',async()=>{
    const mixer=new AudioMixer(settings);await mixer.start();
    const buses=mixer.diagnostics().buses;
    expect(buses.master).toBe(.8);expect(buses.sfx).toBe(.7);expect(buses.ambience).toBe(.6);expect(buses.music).toBeCloseTo(.5*.045);
    mixer.setSettings({...settings,masterVolume:0});expect(mixer.diagnostics().buses.master).toBe(0);
  });

  it('caps concurrent voices, steals the oldest and disconnects every finished voice',async()=>{
    const mixer=new AudioMixer(settings);await mixer.start();mixer.setListener({x:0,y:1.6,z:0},{x:0,y:0,z:-1});
    const cues=['impact.wood.axe','impact.stone.pick','combat.flesh','foley.build','foley.door','weapon.revolver','combat.wood','combat.stone','wildlife.boar.grunt'];
    for(let i=0;i<60;i++)mixer.emit({cueId:cues[i%cues.length],position:{x:i%7,y:1,z:-3}});
    const d=mixer.diagnostics();
    expect(d.activeVoices).toBeLessThanOrEqual(MAX_VOICES);
    expect(d.stats.voicesStolen).toBeGreaterThan(0);
    // Every started source ends eventually; each must release its nodes exactly once.
    const oneShots=sources.filter(s=>!s.loop);for(const s of oneShots){s.onended?.();s.onended?.();}
    const after=mixer.diagnostics();
    expect(after.activeVoices).toBe(0);
    expect(after.stats.voicesReleased).toBe(after.stats.voicesStarted);
  });

  it('culls cues beyond their range and renders each pool only once',async()=>{
    const mixer=new AudioMixer(settings);await mixer.start();mixer.setListener({x:0,y:1.6,z:0},{x:0,y:0,z:-1});
    expect(mixer.emit({cueId:'foley.step.grass',position:{x:500,y:0,z:0}})).toBe(false);
    expect(mixer.emit({cueId:'unknown.cue'})).toBe(false);
    for(let i=0;i<5;i++)mixer.footstep('rock',5);
    const d=mixer.diagnostics();expect(d.stats.voicesCulled).toBe(1);expect(d.pools).toBe(1);
  });

  it('fades out-of-range and removed emitters and releases their nodes',async()=>{
    const mixer=new AudioMixer(settings);await mixer.start();mixer.setWorldActive(true);mixer.setListener({x:0,y:1.6,z:0},{x:0,y:0,z:-1});
    const fires=Array.from({length:12},(_,i)=>({id:`fire-${i}`,kind:'fire' as const,position:{x:i*2,y:0,z:-2},gain:.5,max:30}));
    mixer.setEmitters(fires);mixer.update(.2);
    expect(mixer.diagnostics().activeLoops).toBe(MAX_LOOPS);
    mixer.setEmitters([]);mixer.update(.2);
    expect(mixer.diagnostics().loops.every(l=>l.dying)).toBe(true);
    const ctx=(mixer as unknown as {ctx:FakeContext}).ctx;ctx.currentTime=1;mixer.update(.2);
    const d=mixer.diagnostics();expect(d.activeLoops).toBe(0);expect(d.stats.loopsReleased).toBe(d.stats.loopsStarted);
  });

  it('places a directional surf emitter only inside a world near the sea',async()=>{
    const mixer=new AudioMixer(settings);await mixer.start();mixer.setListener({x:0,y:1.6,z:0},{x:0,y:0,z:-1});
    mixer.setShore({proximity:.7,distance:12,dirX:1,dirZ:0});mixer.update(.2);
    expect(mixer.diagnostics().activeLoops).toBe(0);
    mixer.setWorldActive(true);mixer.setShore({proximity:.7,distance:12,dirX:1,dirZ:0});mixer.update(.2);
    expect(mixer.diagnostics().loops.map(l=>l.id)).toContain('__surf');
  });
});

describe('synthesis worker path',()=>{
  const g=globalThis as unknown as {AudioContext?:unknown;Worker?:unknown};
  const posted:SynthRequest[]=[];let deliver:(()=>void)|null=null;
  class FakeWorker {onmessage:((e:{data:unknown})=>void)|null=null;queue:SynthRequest[]=[];terminated=false;
    constructor(){deliver=()=>{const q=this.queue.splice(0);for(const r of q)this.onmessage?.({data:runSynthRequest(r)});};}
    postMessage(r:SynthRequest){posted.push(r);this.queue.push(r);}terminate(){this.terminated=true;}}
  beforeEach(()=>{g.AudioContext=FakeContext;g.Worker=FakeWorker;posted.length=0;sources.length=0;});
  afterEach(()=>{delete g.AudioContext;delete g.Worker;deliver=null;});

  it('renders off the main thread, defers loops until their buffer arrives and completes the warm-up',async()=>{
    const mixer=new AudioMixer(settings);await mixer.start();mixer.setWorldActive(true);mixer.setListener({x:0,y:1.6,z:0},{x:0,y:0,z:-1});
    let d=mixer.diagnostics();
    expect(d.stats.synthesis).toBe('worker');expect(d.stats.warmComplete).toBe(false);
    const expected=Object.values(CUES).reduce((n,c)=>n+c.variations,0)+4+5;
    expect(posted.length).toBe(expected);
    expect(new Set(posted.filter(r=>r.type==='loop').map(r=>r.type==='loop'&&r.kind)).size).toBe(posted.filter(r=>r.type==='loop').length);
    expect(sources.filter(s=>s.loop).length).toBe(0);
    mixer.setEmitters([{id:'fire-a',kind:'fire',position:{x:2,y:0,z:-2},gain:.5,max:30}]);mixer.update(.2);
    expect(mixer.diagnostics().activeLoops).toBe(0);
    deliver!();
    d=mixer.diagnostics();
    expect(d.stats.warmComplete).toBe(true);expect(d.stats.renderedBuffers).toBe(expected);expect(d.stats.syncRenders).toBe(0);
    expect(sources.filter(s=>s.loop&&s.started).length).toBe(4);
    mixer.update(.2);expect(mixer.diagnostics().activeLoops).toBe(1);
    expect(mixer.emit({cueId:'foley.door',position:{x:1,y:1,z:-1}})).toBe(true);
    expect(mixer.diagnostics().stats.syncRenders).toBe(0);
    await mixer.dispose();
  });

  it('renders the same PCM in the worker and on the fallback path',()=>{
    const worker=runSynthRequest({id:1,type:'cue',cueId:'impact.wood.axe',index:2,sampleRate:8000});
    const again=runSynthRequest({id:2,type:'cue',cueId:'impact.wood.axe',index:2,sampleRate:8000});
    expect(worker.data).toEqual(again.data);
    expect(runSynthRequest({id:3,type:'cue',cueId:'missing',index:0,sampleRate:8000}).data).toBeNull();
    expect(runSynthRequest({id:4,type:'cue',cueId:'foley.door',index:99,sampleRate:8000}).data).toBeNull();
  });
});

describe('world audio bridge',()=>{
  it('emits loops only for running stations with a loop sound',()=>{
    const fire=createStation('c1','campfire',{x:1,y:0,z:2}),cold=createStation('c2','campfire',{x:5,y:0,z:5}),box=createStation('s1','storage',{x:0,y:0,z:0});
    fire.active=true;fire.inventory[0]={itemId:'wood',count:5} as never;cold.active=true;box.active=true;
    const emitters=stationEmitters([fire,cold,box]);
    expect(emitters.map(e=>e.id)).toEqual(['station:c1']);
    expect(emitters[0].kind).toBe('fire');
  });

  it('voices wildlife only when an animal turns alert, never on load or death',()=>{
    expect(wildlifeVocal('islandWolf',undefined,'chase')).toBeNull();
    expect(wildlifeVocal('islandWolf','wander','chase')).toBe('wildlife.wolf.growl');
    expect(wildlifeVocal('islandWolf','chase','attack')).toBeNull();
    expect(wildlifeVocal('islandDeer','wander','flee')).toBe('wildlife.deer.snort');
    expect(wildlifeVocal('coastalBoar','attack','dead')).toBeNull();
  });

  it('feeds the mixer without touching station or actor state',async()=>{
    const g=globalThis as unknown as {AudioContext?:unknown};g.AudioContext=FakeContext;
    try{
      const mixer=new AudioMixer(settings);await mixer.start();mixer.setWorldActive(true);const bridge=new WorldAudio(mixer);
      const fire=createStation('c1','campfire',{x:1,y:0,z:2});fire.active=true;fire.inventory[0]={itemId:'wood',count:5} as never;
      const before=JSON.stringify(fire);
      bridge.update({dt:.5,listener:{x:0,y:1.6,z:0},stations:[fire],actors:[],heightAt:()=>2,torchLit:true,torchPosition:{x:.3,y:1.3,z:-.4}});
      mixer.update(.2);
      expect(JSON.stringify(fire)).toBe(before);
      expect(mixer.diagnostics().loops.map(l=>l.id).sort()).toEqual(['held:torch','station:c1']);
    }finally{delete g.AudioContext;}
  });
});
