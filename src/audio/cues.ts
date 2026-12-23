// CP04 — cue catalog. Each cue is an original procedural recipe rendered into a small
// variation pool. Levels and timbres follow the pre-CP04 AudioMixer voices so the overall mix
// stays familiar; spatial ranges are new.

import type {Layer,OneShotRecipe} from './synth';

/** `weather` follows the ambience volume, `nature` and `animals` have their own. */
export type CueBus='sfx'|'ui'|'weather'|'nature'|'animals';

export interface CueSpec {
  recipe:OneShotRecipe;
  bus:CueBus;
  /** Number of pre-rendered variations in the pool. */
  variations:number;
  /** Playback-rate jitter (±) applied per voice on top of the pool. */
  pitchJitter:number;
  /** PannerNode reference / max distance in metres. */
  ref:number;max:number;rolloff:number;
  /** Concurrent voices of this cue before the oldest is stolen. */
  maxVoices:number;
  /** Level multiplier. */
  gain:number;
  /** Long background sounds that a burst of short ones must not cut off. */
  keep?:boolean;
}

const noise=(filter:'lowpass'|'highpass'|'bandpass',freq:number,gain:number,decay:number,extra:Partial<Extract<Layer,{kind:'noise'}>>={}):Layer=>({kind:'noise',filter,freq,gain,decay,...extra});
const tone=(wave:'sine'|'triangle'|'saw'|'square',freq:number,freqEnd:number,gain:number,decay:number,extra:Partial<Extract<Layer,{kind:'tone'}>>={}):Layer=>({kind:'tone',wave,freq,freqEnd,gain,decay,...extra});

const spec=(recipe:OneShotRecipe,overrides:Partial<CueSpec>={}):CueSpec=>({recipe,bus:'sfx',variations:4,pitchJitter:.05,ref:3,max:42,rolloff:1,maxVoices:4,gain:1,...overrides});

// --- Footsteps: one pool per surface, ref 2 m so the player's own feet are never attenuated.
const STEP={
  sand:{cutoff:520,gain:.10,duration:.13,pitch:72},
  grass:{cutoff:840,gain:.105,duration:.11,pitch:82},
  forest:{cutoff:690,gain:.12,duration:.12,pitch:68},
  rock:{cutoff:2200,gain:.095,duration:.075,pitch:155},
  wood:{cutoff:1450,gain:.105,duration:.09,pitch:118},
} as const;
const footstep=(surface:keyof typeof STEP):CueSpec=>{
  const p=STEP[surface],hard=surface==='rock'||surface==='wood';
  return spec({duration:p.duration+.04,jitter:.07,layers:[
    noise('lowpass',p.cutoff,p.gain,p.duration),
    tone(hard?'triangle':'sine',p.pitch,p.pitch*.72,hard?.027:.016,.075,{sweep:.055}),
    // Sand and forest litter get a soft granular tail, rock a short grit click.
    ...(surface==='sand'||surface==='forest'?[noise('bandpass',2600,.03,.05,{delay:.012,color:'white',q:.8})]:[]),
    ...(surface==='rock'?[noise('highpass',3400,.018,.02,{color:'white'})]:[]),
  ]},{ref:2,max:24,maxVoices:3,pitchJitter:.06,variations:6});
};

// --- Gather impacts (mirrors the pre-CP04 gather voice, per resource and tool).
const gather=(resource:'wood'|'stone'|'metal',tool:'hand'|'axe'|'pick'):CueSpec=>{
  const hard=resource!=='wood',pick=tool==='pick',axe=tool==='axe';
  const base=resource==='metal'?(pick?510:260):resource==='stone'?(pick?350:190):(axe?118:76);
  return spec({duration:.2,jitter:.06,layers:[
    noise(hard?'bandpass':'lowpass',hard?(pick?2600:1450):(axe?1350:720),.25,hard?.10:.14,{q:hard?1.1:.35}),
    tone(hard?(pick?'triangle':'sine'):'sine',base,base*(hard?.72:.55),.052,.12,{sweep:.09}),
    ...(resource==='wood'&&axe?[noise('bandpass',3200,.05,.04,{color:'white',q:1.4})]:[]),
  ]},{ref:3,max:48,maxVoices:3});
};

export const CUES:Record<string,CueSpec>={
  'foley.step.sand':footstep('sand'),
  'foley.step.grass':footstep('grass'),
  'foley.step.forest':footstep('forest'),
  'foley.step.rock':footstep('rock'),
  'foley.step.wood':footstep('wood'),
  'foley.land':spec({duration:.3,layers:[noise('lowpass',520,.32,.22),tone('sine',70,40,.12,.2)]},{ref:2,max:24,maxVoices:1}),

  'impact.wood.hand':gather('wood','hand'),
  'impact.wood.axe':gather('wood','axe'),
  'impact.wood.pick':gather('wood','pick'),
  'impact.stone.hand':gather('stone','hand'),
  'impact.stone.axe':gather('stone','axe'),
  'impact.stone.pick':gather('stone','pick'),
  'impact.metal.hand':gather('metal','hand'),
  'impact.metal.axe':gather('metal','axe'),
  'impact.metal.pick':gather('metal','pick'),
  'impact.weakspot.soft':spec({duration:.12,jitter:.03,layers:[tone('sine',620,880,.055,.095,{sweep:.055})]},{variations:2,maxVoices:2,max:48}),
  'impact.weakspot.hard':spec({duration:.12,jitter:.03,layers:[tone('sine',980,1320,.055,.095,{sweep:.055})]},{variations:2,maxVoices:2,max:48}),
  // The mark has jumped: two dry clicks, high enough to be heard over the strike itself.
  'impact.weakspot.move':spec({duration:.2,jitter:.05,layers:[tone('triangle',1560,1240,.05,.035,{delay:.05,sweep:.03}),tone('triangle',2080,1720,.045,.045,{delay:.115,sweep:.04}),noise('bandpass',4200,.05,.02,{delay:.05,color:'white',q:2})]},{variations:4,maxVoices:2,max:24}),
  'foley.throw':spec({duration:.24,layers:[noise('bandpass',620,.2,.16,{freqEnd:1500,q:.8,attack:.05,color:'pink'}),noise('lowpass',420,.22,.07)]},{variations:5,maxVoices:2,max:20,pitchJitter:.08}),
  'foley.drop.stone':spec({duration:.24,layers:[noise('bandpass',1900,.34,.05,{q:1}),tone('triangle',240,150,.09,.07,{sweep:.05}),noise('bandpass',3100,.09,.03,{delay:.07,color:'white',q:1.5}),noise('lowpass',380,.4,.11)]},{variations:6,maxVoices:4,max:40,pitchJitter:.1}),
  'foley.drop.wood':spec({duration:.26,layers:[noise('bandpass',780,.4,.07,{q:1.2}),tone('sine',210,150,.1,.09,{sweep:.06}),tone('sine',330,270,.05,.06,{delay:.08,sweep:.05})]},{variations:6,maxVoices:4,max:36,pitchJitter:.1}),
  'foley.drop.metal':spec({duration:.42,layers:[noise('bandpass',2700,.24,.05,{color:'white',q:1.4}),tone('triangle',1240,1190,.045,.3,{sweep:.2}),tone('sine',1910,1870,.028,.2,{sweep:.2}),noise('lowpass',500,.3,.08)]},{variations:6,maxVoices:4,max:40,pitchJitter:.09}),
  'foley.drop.soft':spec({duration:.2,layers:[noise('lowpass',430,.62,.12),noise('bandpass',1300,.05,.05,{delay:.02,color:'pink'})]},{variations:5,maxVoices:4,max:22,pitchJitter:.1}),
  'foley.splash':spec({duration:.6,layers:[noise('bandpass',900,.34,.28,{freqEnd:420,q:.6,color:'pink'}),noise('highpass',2300,.12,.34,{delay:.04,color:'white'}),tone('sine',320,720,.05,.09,{delay:.16,sweep:.08})]},{variations:5,maxVoices:3,max:46,pitchJitter:.1}),
  // Thunder: close lightning tears and booms at once, distant thunder only rolls. Played at the bolt's direction after sound has had time to arrive.
  'weather.thunder.near':spec({duration:5.6,jitter:.12,layers:[noise('highpass',1700,.55,.16,{color:'white'}),noise('bandpass',900,.75,.34,{color:'pink',q:.5,delay:.03}),noise('lowpass',210,2.6,1.5,{delay:.06,attack:.02}),noise('lowpass',120,3.2,3.4,{delay:.5,attack:.35}),noise('lowpass',170,1.7,1.6,{delay:1.5,attack:.3}),noise('lowpass',95,2.4,2.4,{delay:2.6,attack:.6}),tone('sine',46,30,.3,1.6,{delay:.05,sweep:1.2})]},{bus:'weather',ref:60,max:400,maxVoices:2,variations:3,pitchJitter:.08,keep:true}),
  'weather.thunder.mid':spec({duration:6.4,jitter:.14,layers:[noise('lowpass',340,1.5,.9,{attack:.05,color:'brown'}),noise('lowpass',150,2.8,2.8,{delay:.25,attack:.3}),noise('lowpass',210,1.5,1.4,{delay:1.7,attack:.25}),noise('lowpass',100,2.5,3,{delay:2.5,attack:.7}),tone('sine',42,31,.2,2,{delay:.2,sweep:1.6})]},{bus:'weather',ref:60,max:400,maxVoices:2,variations:3,pitchJitter:.1,keep:true}),
  'weather.thunder.far':spec({duration:7.4,jitter:.16,layers:[noise('lowpass',130,2.3,3,{attack:.9}),noise('lowpass',100,2.4,2.8,{delay:1.7,attack:.8}),noise('lowpass',150,1.1,1.6,{delay:3.1,attack:.5}),noise('lowpass',85,2.2,2.6,{delay:3.9,attack:1})]},{bus:'weather',ref:60,max:400,maxVoices:2,variations:3,pitchJitter:.12,keep:true}),
  'weather.drip':spec({duration:.22,jitter:.2,layers:[tone('sine',780,1420,.09,.05,{sweep:.045}),tone('sine',1180,1900,.045,.04,{delay:.06,sweep:.04}),noise('highpass',3200,.03,.02,{color:'white'})]},{bus:'weather',ref:1.6,max:16,maxVoices:3,variations:7,pitchJitter:.16}),
  'foley.drink':spec({duration:1.05,jitter:.08,layers:[noise('bandpass',1500,.1,.12,{color:'pink',q:.8}),...[.14,.42,.7].flatMap((delay,i):Layer[]=>[tone('sine',170+i*14,330+i*20,.11,.075,{delay,sweep:.07}),noise('bandpass',620,.3,.07,{delay:delay+.015,q:1.5}),tone('sine',420,250,.03,.05,{delay:delay+.09,sweep:.05})])]},{bus:'sfx',variations:4,maxVoices:1,pitchJitter:.05}),
  'foley.fill':spec({duration:1.2,jitter:.07,layers:[noise('bandpass',700,.34,.9,{freqEnd:1500,q:1.1,attack:.06,color:'pink'}),noise('highpass',2400,.05,.8,{attack:.1,color:'white'}),...[.1,.24,.37,.52,.66,.82].map((delay,i)=>tone('sine',260+i*55,420+i*80,.055,.06,{delay,sweep:.05}))]},{bus:'sfx',variations:3,maxVoices:1}),
  'impact.tree.fall':spec({duration:1.35,jitter:.04,layers:[
    tone('saw',92,48,.07,.5,{attack:.52,sweep:.85}),
    noise('lowpass',680,.62,.48,{delay:.82}),
    tone('sine',72,34,.22,.38,{delay:.82,sweep:.32}),
    noise('bandpass',2400,.06,.35,{delay:.84,color:'white',q:.7}),
  ]},{variations:3,ref:6,max:90,maxVoices:2}),

  'weapon.revolver':spec({duration:.2,layers:[noise('bandpass',1250,.34,.16,{freqEnd:260,q:.72}),tone('triangle',118,48,.16,.13,{sweep:.11})]},{ref:5,max:140,maxVoices:3,variations:3}),
  'weapon.shotgun':spec({duration:.24,layers:[noise('bandpass',880,.42,.19,{freqEnd:183,q:.72}),tone('triangle',83,34,.2,.15,{sweep:.11})]},{ref:5,max:160,maxVoices:3,variations:3}),
  'combat.swing':spec({duration:.14,layers:[noise('bandpass',1050,.085,.11,{freqEnd:620,q:.6})]},{maxVoices:2,max:24}),
  'combat.flesh':spec({duration:.16,layers:[noise('bandpass',520,.21,.13,{q:.6}),tone('sine',82,43,.07,.12,{sweep:.1})]},{maxVoices:3,max:40}),
  'combat.wood':spec({duration:.16,layers:[noise('bandpass',760,.21,.13,{q:.6}),tone('sine',115,60,.07,.12,{sweep:.1})]},{maxVoices:3,max:48}),
  'combat.stone':spec({duration:.16,layers:[noise('bandpass',1700,.21,.13,{q:1.2}),tone('triangle',190,99,.07,.12,{sweep:.1})]},{maxVoices:3,max:48}),
  'combat.reload':spec({duration:.2,layers:[noise('bandpass',1250,.14,.17,{q:.6}),noise('bandpass',2600,.05,.04,{delay:.1,color:'white',q:2})]},{maxVoices:1,max:16,variations:2}),
  'combat.bow':spec({duration:.18,layers:[noise('bandpass',980,.20,.15,{q:.6}),tone('sine',240,125,.07,.12,{sweep:.1})]},{maxVoices:2,max:30}),

  'foley.pickup':spec({duration:.17,layers:[noise('lowpass',700,.45,.11),tone('sine',720,1120,.075,.15,{sweep:.12})]},{bus:'ui',variations:3,maxVoices:2}),
  'foley.build':spec({duration:.3,layers:[noise('lowpass',700,.45,.25),tone('sine',180,80,.075,.15,{sweep:.12}),noise('bandpass',1800,.08,.06,{color:'white',q:1.2})]},{maxVoices:2,max:40}),
  'foley.door':spec({duration:.3,layers:[noise('lowpass',700,.45,.11),tone('saw',140,96,.02,.22,{attack:.03})]},{maxVoices:2,max:32,variations:3}),
  'foley.torch.light':spec({duration:.75,layers:[noise('bandpass',2900,.16,.09,{color:'white',q:1.4}),noise('bandpass',420,.5,.42,{delay:.15,freqEnd:900,q:.5}),noise('highpass',3200,.05,.3,{delay:.2,color:'white'})]},{variations:3,maxVoices:1}),
  'foley.torch.out':spec({duration:.34,layers:[noise('bandpass',900,.3,.2,{freqEnd:300,q:.6}),noise('highpass',3600,.06,.22,{color:'white'})]},{variations:3,maxVoices:1}),
  'foley.eat':spec({duration:.17,layers:[noise('lowpass',700,.40,.11),noise('bandpass',1500,.06,.05,{delay:.06,color:'white',q:1})]},{bus:'ui',variations:3,maxVoices:1}),
  'foley.wood':spec({duration:.13,layers:[noise('lowpass',1000,.45,.11)]},{maxVoices:2}),
  'foley.stone':spec({duration:.13,layers:[noise('lowpass',2400,.45,.11)]},{maxVoices:2}),
  'ui.click':spec({duration:.17,layers:[noise('lowpass',700,.45,.11),tone('sine',720,1120,.075,.15,{sweep:.12})]},{bus:'ui',variations:2,maxVoices:2,pitchJitter:.02}),
  'ui.error':spec({duration:.17,layers:[noise('lowpass',700,.45,.11),tone('sine',100,75,.075,.15,{sweep:.12})]},{bus:'ui',variations:1,maxVoices:1,pitchJitter:0}),
  'ui.alarm':spec({duration:.48,jitter:0,layers:[740,554,740].map((f,i)=>tone('square',f,f,.09,.12,{delay:i*.16,attack:.025}))},{bus:'ui',variations:1,maxVoices:1,pitchJitter:0}),

  // Wildlife vocal cues (original synthesis, only when an animal changes state nearby).
  'wildlife.wolf.growl':spec({duration:.75,jitter:.08,layers:[tone('saw',96,78,.05,.55,{attack:.08}),noise('bandpass',420,.35,.6,{attack:.08,q:2.2})]},{ref:4,max:55,maxVoices:2,variations:3}),
  'wildlife.boar.grunt':spec({duration:.35,jitter:.1,layers:[tone('square',118,82,.03,.22,{attack:.02}),noise('bandpass',360,.4,.25,{q:1.6})]},{ref:3,max:40,maxVoices:2,variations:4}),
  'wildlife.deer.snort':spec({duration:.3,jitter:.08,layers:[noise('highpass',1500,.06,.2,{color:'white',attack:.01}),noise('bandpass',900,.18,.18,{q:1})]},{ref:3,max:45,maxVoices:2,variations:3}),
  'wildlife.scavenger.whistle':spec({duration:.5,jitter:.04,layers:[tone('sine',1480,1480,.06,.12,{attack:.02}),tone('sine',1110,1110,.06,.14,{delay:.2,attack:.02})]},{ref:4,max:60,maxVoices:1,variations:2}),
};

export type CueId=keyof typeof CUES;

/** Pre-CP04 `play(kind)` names mapped to cues (backward-compatible API). */
export const LEGACY_PLAY_CUES={step:'foley.step.grass',wood:'foley.wood',stone:'foley.stone',pickup:'foley.pickup',build:'foley.build',ui:'ui.click',door:'foley.door',eat:'foley.eat',error:'ui.error',alarm:'ui.alarm'} as const;
