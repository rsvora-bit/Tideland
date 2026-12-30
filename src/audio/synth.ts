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
/** A throat: pitch follows `contour` (seconds from the start of the layer, hertz), formants give it a mouth. */
export interface VoiceLayer extends EnvelopeTimes {
  kind:'voice';wave:Wave;gain:number;contour:readonly (readonly [number,number])[];
  /** Hertz and relative depth. */
  vibrato?:readonly [number,number];tremolo?:readonly [number,number];
  /** 0..1: how torn the voice is, from clear to a growl. */
  rough?:number;
  /** Air mixed into the voice, 0..1. */
  breath?:number;
  /** Frequency, q, level. None means the bare wave. */
  formants?:readonly (readonly [number,number,number])[];
}
export type Layer=NoiseLayer|ToneLayer|VoiceLayer;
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

/** Pitch of a contour at `t`, gliding evenly by ear between its points. */
export function contourAt(contour:VoiceLayer['contour'],t:number):number{
  const first=contour[0]!;if(t<=first[0])return first[1];
  for(let i=1;i<contour.length;i++){const [end,to]=contour[i]!;if(t<=end){const [start,from]=contour[i-1]!;return from*Math.pow(to/from,(t-start)/Math.max(1e-4,end-start));}}
  return contour[contour.length-1]![1];
}

function jitterLayer(layer:Layer,random:()=>number,amount:number):Layer{
  const j=(scale:number)=>1+(random()*2-1)*amount*scale;
  const freqScale=j(1);
  if(layer.kind==='voice'){const time=j(.6);return {...layer,contour:layer.contour.map(([t,f])=>[t*time,f*freqScale] as const),gain:layer.gain*j(.6),decay:layer.decay*j(.5)};}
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
    } else if(layer.kind==='voice'){
      const start=layer.delay??0,air=noiseSource('pink',random),grit=new Biquad('lowpass',sampleRate);grit.set(70,.7);
      const mouth=(layer.formants??[]).map(([freq,q,gain])=>{const f=new Biquad('bandpass',sampleRate);f.set(freq,q);return {f,gain};});
      const [vibRate,vibDepth]=layer.vibrato??[0,0],[tremRate,tremDepth]=layer.tremolo??[0,0],rough=layer.rough??0,breath=layer.breath??0,turn=random();let phase=0;
      for(let i=Math.floor(start*sampleRate);i<length;i++){
        const t=i/sampleRate,local=t-start,e=envelope(t,layer);if(local>.01&&e<1e-5&&local>(layer.attack??0)+(layer.hold??0))break;
        phase+=contourAt(layer.contour,local)*(1+vibDepth*Math.sin(2*Math.PI*(vibRate*local+turn)))/sampleRate;
        let v=oscillator(layer.wave,phase)*(1-breath)+air()*breath*2.4;
        if(rough)v*=1-rough+rough*Math.min(1.8,Math.abs(grit.process(random()*2-1))*22);
        if(tremDepth)v*=1-tremDepth*(.5+.5*Math.sin(2*Math.PI*tremRate*local));
        let y=v;if(mouth.length){y=0;for(const {f,gain} of mouth)y+=f.process(v)*gain;}
        out[i]+=y*e*layer.gain;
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

/** Loudest tenth of a second, after a high-pass that stands for the ear's weakness in the bass. Linear, not decibels. */
export function loudness(data:Float32Array,sampleRate:number):number{
  const n=Math.max(1,Math.round(sampleRate*.1)),k=Math.exp(-2*Math.PI*180/sampleRate),window=new Float32Array(n);let last=0,out=0,sum=0,best=0;
  for(let i=0;i<data.length;i++){const v=data[i]!;out=k*(out+v-last);last=v;const e=out*out,slot=i%n;sum+=e-window[slot]!;window[slot]=e;if(sum>best)best=sum;}
  return Math.sqrt(best/n);
}
/** Brings a sound to its intended loudness; the peak limit still holds, so a sharp hit may stay a little under it. */
export function setLoudness(data:Float32Array<ArrayBuffer>,sampleRate:number,decibels:number):Float32Array<ArrayBuffer>{
  const now=loudness(data,sampleRate);if(now<1e-7)return data;const scale=Math.pow(10,decibels/20)/now;for(let i=0;i<data.length;i++)data[i]*=scale;return limitPeak(data);
}

/** Scales a buffer down so its peak stays below 0.9 (headroom before the master limiter). */
export function limitPeak<T extends Float32Array>(data:T,ceiling=.9):T{
  let peak=0;for(let i=0;i<data.length;i++){const v=Math.abs(data[i]);if(v>peak)peak=v;}
  if(peak>ceiling){const s=ceiling/peak;for(let i=0;i<data.length;i++)data[i]*=s;}
  return data;
}

/** Loops the game makes itself. */
export type SynthLoop='wind'|'burner'|'surf'|'rain'|'foliage'|'fire'|'furnace'|'machine'|'recycler'|'torch'|'stream'|'rolling'|'rollingBridge'|'rollingTunnel'|'tyres'|'squeal'|'buzz'|'deep'|'sawIdle'|'sawCut'|'hammering'|'arc'|'gear'|'turbo'|'compressor'|'vent'|'blades'|'wheel'|'mixing'|'bigGenerator'|'hullSea';

export const LOOP_SECONDS:Record<SynthLoop,number>={wind:8,burner:3,surf:9,rain:6,foliage:7,fire:5,furnace:5,machine:2,recycler:4,torch:3,stream:6,rolling:4,rollingBridge:4,rollingTunnel:4,tyres:4,squeal:3,buzz:2,deep:9,sawIdle:2,sawCut:2,hammering:2,arc:3,gear:2,turbo:3,compressor:2,vent:6,blades:3,wheel:6,mixing:4,bigGenerator:2,hullSea:9};

/** Renders a seamless loop: the tail is cross-faded into the head over 0.25 s. */
export function renderLoop(kind:SynthLoop,sampleRate:number,seed:number):Float32Array<ArrayBuffer>{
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
    // Burner of a balloon: gas under pressure, a roar with a hiss on top that flutters.
    case 'burner':{const flutter=(t:number)=>.82+.12*Math.sin(2*Math.PI*t/period(41))+.06*Math.sin(2*Math.PI*t/period(67));add('brown','lowpass',360,.7,2.9,flutter);add('pink','bandpass',760,.7,.85,flutter);add('white','bandpass',3100,.8,.16);break;}
    case 'fire':add('brown','lowpass',420,.6,1.4);crackle(11,2600,.35);crackle(3,900,.25);break;
    case 'furnace':add('brown','lowpass',260,.7,2.6);add('pink','bandpass',700,.6,.12);crackle(7,2300,.22);break;
    // Running water: a soft body, a bright ripple that comes and goes, and drops.
    case 'stream':add('pink','bandpass',520,.6,.42,t=>.7+.3*Math.sin(2*Math.PI*t/period(3)+.5)**2);add('pink','bandpass',1500,.8,.26,t=>.5+.5*Math.sin(2*Math.PI*t/period(7))**2);add('white','bandpass',3600,.9,.05);crackle(16,1250,.16);crackle(7,780,.2);break;
    // Below the ground: a tired tube, and air that moves through kilometres of tunnel.
    case 'buzz':hum(100,'saw',.05);hum(200,'triangle',.05);hum(300,'sine',.02);add('white','bandpass',4200,3,.012);break;
    case 'deep':add('brown','lowpass',120,.7,1.5,t=>.55+.45*Math.sin(2*Math.PI*t/period(2))**2);add('pink','bandpass',310,2.2,.05,t=>Math.sin(2*Math.PI*t/period(3)+.7)**2);hum(41,'sine',.05,t=>.5+.5*Math.sin(2*Math.PI*t/period(1)));break;
    // Railway: steel wheels on steel; the joints of the rails are strokes of their own (`train.joint`). Engines and horns are recordings (`recordings.ts`).
    case 'rolling':{const sway=(t:number)=>.86+.14*Math.sin(2*Math.PI*t/period(3));add('brown','lowpass',240,.7,1.5,sway);add('pink','bandpass',620,.7,.24,sway);hum(196,'sine',.010);add('white','bandpass',2500,1.2,.016,sway);break;}
    // On a bridge the open steel below answers, in a tunnel the lining gives everything back.
    case 'rollingBridge':{const sway=(t:number)=>.8+.2*Math.sin(2*Math.PI*t/period(5));add('brown','lowpass',190,1.1,2.1,sway);add('pink','bandpass',330,2.6,.55,sway);add('pink','bandpass',870,3,.16);hum(98,'sine',.03,sway);break;}
    case 'rollingTunnel':{const sway=(t:number)=>.85+.15*Math.sin(2*Math.PI*t/period(3)+.6);add('brown','lowpass',330,.6,1.9,sway);add('pink','bandpass',520,.6,.42,sway);add('pink','bandpass',1500,.8,.09,sway);break;}
    // Bicycle: rubber on a hard road and the ticking of the free wheel.
    case 'tyres':{const tick=(t:number)=>Math.exp(-((t*8)%1)*22);add('pink','bandpass',420,.6,.30);add('brown','lowpass',180,.7,.7);add('white','bandpass',3400,2.4,.22,tick);add('white','bandpass',2100,3,.10,t=>Math.exp(-((t*8+.5)%1)*26));break;}
    case 'squeal':hum(1870,'sine',.09,t=>.6+.4*Math.sin(2*Math.PI*t/period(9)));hum(2433,'sine',.05,t=>.6+.4*Math.sin(2*Math.PI*t/period(13)));add('pink','bandpass',2100,2.2,.35);break;
    case 'torch':add('brown','lowpass',900,.5,.8);crackle(6,3200,.18);break;
    case 'machine':hum(55,'saw',.05);hum(110,'sine',.08);add('pink','bandpass',1200,.8,.05);break;
    // Chainsaw: a small two-stroke, first ticking over, then under load with the chain in the wood.
    case 'sawIdle':{const beat=(t:number)=>Math.exp(-((t*31)%1)*4.2);add('brown','lowpass',420,.8,2.3,beat);hum(62,'saw',.10,beat);hum(124,'triangle',.05);add('pink','bandpass',1700,1.1,.10,beat);break;}
    case 'sawCut':{const beat=(t:number)=>.55+.45*Math.exp(-((t*104)%1)*3);hum(104,'saw',.17,beat);hum(208,'saw',.09);hum(311,'triangle',.05);add('pink','bandpass',2600,.8,.42,beat);add('white','bandpass',5200,1.4,.08);add('brown','lowpass',300,.7,1.1);break;}
    // Jackhammer: ten dull blows a second and the ring of the chisel after each.
    case 'hammering':{const blow=(t:number)=>Math.exp(-((t*10)%1)*9),ring=(t:number)=>Math.exp(-((t*10)%1)*5);add('brown','lowpass',240,.9,3.4,blow);add('white','bandpass',1500,1,.34,blow);hum(1180,'sine',.03,ring);hum(1930,'sine',.016,ring);add('pink','bandpass',620,.8,.12);break;}
    // Electric furnace: the hum of the coils and a dry hiss of hot ore.
    case 'arc':hum(50,'triangle',.09);hum(100,'saw',.05);hum(150,'sine',.03);add('pink','bandpass',2300,.7,.05,t=>.7+.3*Math.sin(2*Math.PI*t/period(2)));crackle(3,3800,.05);break;
    // Vehicles of the railway: straight-cut gears (their pitch follows the wheels), the charger of the big engine and the air pump.
    case 'gear':hum(310,'triangle',.07,t=>.8+.2*Math.sin(2*Math.PI*t/period(14)));hum(620,'sine',.035);hum(931,'sine',.016,t=>.6+.4*Math.sin(2*Math.PI*t/period(9)));add('pink','bandpass',760,2.4,.10);break;
    case 'turbo':hum(1480,'sine',.05,t=>.85+.15*Math.sin(2*Math.PI*t/period(5)));hum(2961,'sine',.012);add('white','bandpass',1500,5,.16);add('pink','bandpass',3300,1.6,.10);break;
    case 'compressor':{const beat=(t:number)=>Math.exp(-((t*7)%1)*6);add('brown','lowpass',340,.9,1.9,beat);add('white','bandpass',1900,1.3,.11,beat);add('white','bandpass',3100,1.5,.05,t=>Math.exp(-((t*7+.5)%1)*8));hum(49,'triangle',.05);break;}
    // Air in the shafts of the metro: big slow blades somewhere above and a grille that rattles.
    case 'vent':{const chop=(t:number)=>.72+.28*Math.sin(2*Math.PI*t/period(27));add('pink','bandpass',240,.7,.62,chop);add('brown','lowpass',130,.8,1.1);hum(58.5,'triangle',.05,chop);add('white','bandpass',2700,3.5,.035,t=>Math.max(0,Math.sin(2*Math.PI*t/period(5)))**6);break;}
    case 'blades':{const pass=(t:number)=>.35+.65*Math.sin(Math.PI*t/period(6))**4;add('pink','bandpass',430,.8,.62,pass);add('brown','lowpass',170,.8,.9,pass);hum(147,'triangle',.028);break;}
    // Water wheel: paddles dip one after another and the wooden shaft complains once a turn.
    case 'wheel':{const dip=(t:number)=>Math.exp(-((t/period(9))%1)*3.4);add('pink','bandpass',640,.7,.62,dip);add('white','bandpass',2100,.8,.09,dip);add('brown','lowpass',210,.9,.9,t=>Math.exp(-((t/period(9)+.12)%1)*9));add('pink','bandpass',390,9,.9,t=>Math.max(0,Math.sin(2*Math.PI*t/period(1)))**12);break;}
    case 'mixing':{const stir=(t:number)=>.3+.7*Math.sin(Math.PI*t/period(5))**2;add('pink','bandpass',1250,1.1,.20,stir);add('white','bandpass',3400,2,.05,stir);crackle(5,720,.22);break;}
    case 'bigGenerator':{const beat=(t:number)=>.5+.5*Math.exp(-((t*12.5)%1)*3);add('brown','lowpass',210,.8,2.4,beat);hum(50,'saw',.10,beat);hum(100,'triangle',.07);hum(400,'sine',.012);add('pink','bandpass',980,1,.10,beat);break;}
    // Swell between the legs of a platform.
    case 'hullSea':{const swell=(t:number)=>Math.sin(Math.PI*t/period(3))**2;add('brown','lowpass',150,.8,1.5,t=>.35+.65*swell(t));add('pink','bandpass',520,.7,.6,t=>swell(t)**2);add('white','bandpass',2300,.7,.09,t=>swell(t+.35)**5);break;}
    case 'recycler':hum(80,'triangle',.06,t=>.7+.3*Math.sin(2*Math.PI*t/period(8)));add('brown','bandpass',1500,1.2,1.1,t=>.5+.5*Math.sin(2*Math.PI*t/period(12))**4);break;
  }
  const out=new Float32Array(length);
  for(let i=0;i<length;i++)out[i]=raw[i];
  for(let i=0;i<fade;i++){const w=i/fade;out[i]=raw[i]*w+raw[length+i]*(1-w);}
  return limitPeak(out,.8);
}
