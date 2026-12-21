// CP04 — original procedural sound rendering into PCM (no Web Audio needed, unit-testable).
// Every sample the game plays is generated here from a recipe and a seed, so there is no
// third-party audio and no licence to track. Rendered buffers form the multi-variation pools.

import {seededRandom} from './spatial';

export type Wave='sine'|'triangle'|'saw'|'square';
export type FilterKind='lowpass'|'highpass'|'bandpass';
export type NoiseColor='brown'|'white'|'pink';

interface EnvelopeTimes {
  /** Start offset in seconds. */
  delay?:number;
  /** Linear attack in seconds. */
  attack?:number;
  /** Full-level hold after the attack. */
  hold?:number;
  /** Time to fall by 60 dB after the hold. */
  decay:number;
}
export interface NoiseLayer extends EnvelopeTimes {kind:'noise';color?:NoiseColor;filter:FilterKind;freq:number;freqEnd?:number;q?:number;gain:number}
export interface ToneLayer extends EnvelopeTimes {kind:'tone';wave:Wave;freq:number;freqEnd?:number;sweep?:number;gain:number}
export type Layer=NoiseLayer|ToneLayer;
export interface OneShotRecipe {duration:number;layers:Layer[];/** Relative jitter applied per variation. */jitter?:number}

/** Leaky integrated noise, the same generator the pre-CP04 mixer used for its single buffer. */
function noiseSource(color:NoiseColor,random:()=>number){
  let prev=0,b0=0,b1=0,b2=0;
  if(color==='white')return ()=>random()*2-1;
  if(color==='pink')return ()=>{const w=random()*2-1;b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;return (b0+b1+b2+w*.1848)*.11;};
  return ()=>{prev=(prev+random()*.08-.04)/1.025;return prev;};
}

/** RBJ biquad with per-block coefficient updates (time-varying cutoff). */
class Biquad {
  private b0=1;private b1=0;private b2=0;private a1=0;private a2=0;private x1=0;private x2=0;private y1=0;private y2=0;
  constructor(private kind:FilterKind,private sampleRate:number){}
  set(freq:number,q:number){
    const f=Math.min(this.sampleRate*.45,Math.max(10,freq)),w=2*Math.PI*f/this.sampleRate,cos=Math.cos(w),alpha=Math.sin(w)/(2*Math.max(.05,q));
    let b0:number,b1:number,b2:number;
    if(this.kind==='lowpass'){b0=(1-cos)/2;b1=1-cos;b2=(1-cos)/2;}
    else if(this.kind==='highpass'){b0=(1+cos)/2;b1=-(1+cos);b2=(1+cos)/2;}
    else {b0=alpha;b1=0;b2=-alpha;}
    const a0=1+alpha;this.b0=b0/a0;this.b1=b1/a0;this.b2=b2/a0;this.a1=-2*cos/a0;this.a2=(1-alpha)/a0;
  }
  process(x:number){const y=this.b0*x+this.b1*this.x1+this.b2*this.x2-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}
}

function envelope(t:number,e:EnvelopeTimes){
  const start=e.delay??0,attack=e.attack??0,hold=e.hold??0;
  if(t<start)return 0;const local=t-start;
  if(local<attack)return attack>0?local/attack:1;
  const after=local-attack-hold;if(after<=0)return 1;
  return Math.exp(-after*6.9/Math.max(.005,e.decay));
}

function oscillator(wave:Wave,phase:number){
  const p=phase-Math.floor(phase);
  if(wave==='sine')return Math.sin(2*Math.PI*p);
  if(wave==='square')return p<.5?1:-1;
  if(wave==='saw')return 2*p-1;
  return 1-4*Math.abs(p-.5);
}

/** Frequency along an exponential sweep from freq to freqEnd over `sweep` seconds after the delay. */
function sweptFrequency(t:number,layer:{freq:number;freqEnd?:number;sweep?:number;delay?:number;decay:number}){
  if(layer.freqEnd===undefined)return layer.freq;
  const span=layer.sweep??layer.decay,local=Math.max(0,t-(layer.delay??0)),k=Math.min(1,local/Math.max(.001,span));
  return layer.freq*Math.pow(layer.freqEnd/layer.freq,k);
}

function jitterLayer(layer:Layer,random:()=>number,amount:number):Layer{
  const j=(scale:number)=>1+(random()*2-1)*amount*scale;
  const freqScale=j(1);
  return {...layer,freq:layer.freq*freqScale,freqEnd:layer.freqEnd===undefined?undefined:layer.freqEnd*freqScale,gain:layer.gain*j(.6),decay:layer.decay*j(.5)};
}

const BLOCK=32;

/** Renders one variation of a one-shot recipe. Variation 0 with jitter 0 is the recipe itself. */
export function renderOneShot(recipe:OneShotRecipe,sampleRate:number,seed:number):Float32Array<ArrayBuffer>{
  const random=seededRandom(seed),amount=recipe.jitter??.06;
  const layers=recipe.layers.map(l=>jitterLayer(l,random,amount));
  const length=Math.max(1,Math.ceil(recipe.duration*sampleRate)),out=new Float32Array(length);
  for(const layer of layers){
    if(layer.kind==='noise'){
      const noise=noiseSource(layer.color??'brown',random),filter=new Biquad(layer.filter,sampleRate),q=layer.q??.7;
      for(let i=0;i<length;i++){
        const t=i/sampleRate;if(i%BLOCK===0)filter.set(sweptFrequency(t,layer),q);
        const e=envelope(t,layer),y=filter.process(noise());if(e>0)out[i]+=y*e*layer.gain;
      }
    } else {
      let phase=random();
      for(let i=0;i<length;i++){
        const t=i/sampleRate,f=sweptFrequency(t,layer);
        const e=envelope(t,layer);if(t>=(layer.delay??0)){phase+=f/sampleRate;if(e>0)out[i]+=oscillator(layer.wave,phase)*e*layer.gain;}
      }
    }
  }
  fadeEdges(out,sampleRate,.002,.006);
  return limitPeak(out);
}

/** Short fades on both ends so a buffer never starts or stops on a non-zero sample (no clicks). */
export function fadeEdges(data:Float32Array,sampleRate:number,fadeIn:number,fadeOut:number){
  const a=Math.min(data.length,Math.floor(fadeIn*sampleRate)),b=Math.min(data.length,Math.floor(fadeOut*sampleRate));
  for(let i=0;i<a;i++)data[i]*=i/a;
  for(let i=0;i<b;i++)data[data.length-1-i]*=i/b;
}

/** Scales a buffer down so its peak stays below 0.9 (headroom before the master limiter). */
export function limitPeak<T extends Float32Array>(data:T,ceiling=.9):T{
  let peak=0;for(let i=0;i<data.length;i++){const v=Math.abs(data[i]);if(v>peak)peak=v;}
  if(peak>ceiling){const s=ceiling/peak;for(let i=0;i<data.length;i++)data[i]*=s;}
  return data;
}

export type LoopKind='wind'|'surf'|'rain'|'foliage'|'fire'|'furnace'|'machine'|'recycler'|'torch';

export const LOOP_SECONDS:Record<LoopKind,number>={wind:8,surf:9,rain:6,foliage:7,fire:5,furnace:5,machine:2,recycler:4,torch:3};

/** Renders a seamless loop: the tail is cross-faded into the head over 0.25 s. */
export function renderLoop(kind:LoopKind,sampleRate:number,seed:number):Float32Array<ArrayBuffer>{
  const seconds=LOOP_SECONDS[kind],length=Math.round(seconds*sampleRate),fade=Math.round(.25*sampleRate);
  const raw=new Float32Array(length+fade),random=seededRandom(seed),total=raw.length;
  const add=(color:NoiseColor,kindF:FilterKind,freq:number,q:number,gain:number,mod?:(t:number)=>number)=>{
    const noise=noiseSource(color,random),f=new Biquad(kindF,sampleRate);f.set(freq,q);
    for(let i=0;i<total;i++){const t=i/sampleRate;raw[i]+=f.process(noise())*gain*(mod?mod(t):1);}
  };
  const crackle=(rate:number,freq:number,gain:number)=>{
    const f=new Biquad('bandpass',sampleRate);f.set(freq,1.4);let next=0;
    for(let i=0;i<total;i++){
      let impulse=0;if(i>=next){impulse=(random()*.8+.2)*(random()<.12?2.2:1);next=i+Math.max(1,Math.floor(-Math.log(1-random()*.999)/rate*sampleRate));}
      raw[i]+=f.process(impulse)*gain;
    }
  };
  const hum=(freq:number,wave:Wave,gain:number,mod?:(t:number)=>number)=>{
    // Integer cycles per loop keep the hum seamless at the loop point.
    const cycles=Math.max(1,Math.round(freq*seconds)),f=cycles/seconds;
    for(let i=0;i<total;i++){const t=i/sampleRate;raw[i]+=oscillator(wave,f*t)*gain*(mod?mod(t):1);}
  };
  const period=(n:number)=>seconds/n;
  switch(kind){
    case 'wind':add('brown','lowpass',820,.5,1,t=>(.58+.28*Math.sin(2*Math.PI*t/period(2))**2)+.14*Math.sin(2*Math.PI*t/period(3)+.9)**2);break;
    case 'surf':{
      const swell=(t:number)=>{const s=Math.sin(Math.PI*t/period(2))**2;return .25+.75*s**1.6;};
      add('brown','lowpass',180,.55,.35,swell);add('pink','lowpass',620,.6,.85,swell);add('white','highpass',2200,.5,.09,t=>Math.max(0,swell(t)-.5)*2);break;
    }
    case 'rain':add('pink','bandpass',950,.55,.11);add('white','highpass',1700,.6,.16);add('pink','bandpass',4200,.9,.08);crackle(42,3400,.06);break;
    case 'foliage':add('pink','bandpass',2100,.45,.32,t=>.55+.45*Math.sin(2*Math.PI*t/period(3)+1)**2);break;
    case 'fire':add('brown','lowpass',420,.6,1.4);crackle(11,2600,.35);crackle(3,900,.25);break;
    case 'furnace':add('brown','lowpass',260,.7,2.6);add('pink','bandpass',700,.6,.12);crackle(7,2300,.22);break;
    case 'torch':add('brown','lowpass',900,.5,.8);crackle(6,3200,.18);break;
    case 'machine':hum(55,'saw',.05);hum(110,'sine',.08);add('pink','bandpass',1200,.8,.05);break;
    case 'recycler':hum(80,'triangle',.06,t=>.7+.3*Math.sin(2*Math.PI*t/period(8)));add('brown','bandpass',1500,1.2,1.1,t=>.5+.5*Math.sin(2*Math.PI*t/period(12))**4);break;
  }
  const out=new Float32Array(length);
  for(let i=0;i<length;i++)out[i]=raw[i];
  for(let i=0;i<fade;i++){const w=i/fade;out[i]=raw[i]*w+raw[length+i]*(1-w);}
  return limitPeak(out,.8);
}
