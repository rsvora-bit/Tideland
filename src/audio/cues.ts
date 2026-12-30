// CP04 — cue catalog. Each cue is an original procedural recipe rendered into a small
// variation pool. Levels and timbres follow the pre-CP04 AudioMixer voices so the overall mix
// stays familiar; spatial ranges are new.

import type {Layer,OneShotRecipe} from './synth';

/** `weather` follows the ambience volume, `nature` and `animals` have their own. `music` holds the instruments of the score. */
export type CueBus='sfx'|'ui'|'weather'|'nature'|'animals'|'music';

export interface CueSpec {
  recipe:OneShotRecipe;
  /** Different tunes for the variations; `recipe` is the first of them. */
  takes?:readonly OneShotRecipe[];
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
const step=(duration:number,layers:Layer[]):CueSpec=>spec({duration:duration+.05,jitter:.09,layers},{ref:2,max:24,maxVoices:3,pitchJitter:.07,variations:7});
const STEPS={
  // Dry grains give way under the heel, then slide.
  sand:step(.2,[noise('lowpass',520,.2,.12),noise('bandpass',2500,.07,.09,{delay:.018,attack:.02,color:'pink',q:.7}),noise('highpass',4200,.012,.07,{delay:.05,color:'white'})]),
  grass:step(.17,[noise('lowpass',840,.19,.1),noise('bandpass',3300,.05,.07,{delay:.012,attack:.012,color:'pink',q:.8}),tone('sine',82,58,.018,.07,{sweep:.05})]),
  // Litter: a soft thud and a few dry leaves.
  forest:step(.22,[noise('lowpass',620,.22,.11),noise('bandpass',2600,.08,.045,{delay:.02,color:'pink',q:1}),noise('bandpass',4100,.05,.03,{delay:.075,color:'white',q:1.6}),noise('bandpass',3300,.035,.03,{delay:.12,color:'white',q:1.8})]),
  rock:step(.13,[noise('bandpass',1700,.24,.05,{q:.9}),tone('triangle',165,112,.03,.05,{sweep:.04}),noise('highpass',3600,.022,.02,{color:'white'}),noise('bandpass',2900,.03,.025,{delay:.05,color:'white',q:1.4})]),
  wood:step(.17,[noise('lowpass',1200,.18,.07),tone('sine',128,96,.06,.11,{sweep:.07}),tone('triangle',252,214,.018,.07,{sweep:.05})]),
  // Wet earth: the foot sinks in and is pulled out again.
  mud:step(.3,[noise('lowpass',360,.4,.12),noise('bandpass',760,.16,.09,{delay:.05,freqEnd:1350,q:1.8}),tone('sine',240,430,.03,.05,{delay:.13,sweep:.045}),noise('bandpass',1600,.05,.06,{delay:.14,color:'pink',q:1.3})]),
  water:step(.42,[noise('bandpass',820,.2,.16,{color:'pink',freqEnd:480,q:.7}),noise('highpass',2300,.045,.2,{delay:.03,color:'white'}),tone('sine',520,930,.028,.045,{delay:.12,sweep:.04}),tone('sine',690,1180,.02,.04,{delay:.2,sweep:.035})]),
  // Packed snow squeaks.
  snow:step(.24,[noise('lowpass',700,.2,.13),noise('bandpass',1500,.12,.12,{delay:.015,attack:.03,color:'pink',freqEnd:2300,q:2.6}),noise('bandpass',3400,.03,.08,{delay:.05,color:'white',q:1.4})]),
  stone:step(.13,[noise('bandpass',1250,.24,.05,{q:.8}),tone('triangle',142,104,.035,.05,{sweep:.04}),noise('highpass',3000,.016,.03,{delay:.03,color:'white'})]),
  metal:step(.32,[noise('bandpass',1600,.16,.05,{q:1}),tone('triangle',318,306,.03,.22,{sweep:.1}),tone('sine',731,718,.018,.16,{sweep:.1})]),
};

// --- Gather impacts: the material answers first, then pieces of it fall away.
const gather=(resource:'wood'|'stone'|'metal',tool:'hand'|'axe'|'pick'):CueSpec=>{
  const pick=tool==='pick',axe=tool==='axe';
  if(resource==='wood')return spec({duration:.42,jitter:.09,layers:[
    noise('lowpass',axe?1500:760,axe?.42:.36,.09),tone('sine',axe?168:122,axe?104:82,.12,.12,{sweep:.08}),tone('triangle',axe?392:262,axe?330:228,.035,.08,{sweep:.06}),
    ...(axe||pick?[noise('bandpass',2700,.13,.035,{color:'white',q:1.2}),noise('bandpass',1900,.06,.05,{delay:.045,color:'white',q:2})]:[]),
    noise('bandpass',3300,.028,.05,{delay:.13,color:'white',q:1.6}),noise('bandpass',2400,.022,.05,{delay:.22,color:'white',q:1.8})]},{ref:3,max:52,maxVoices:3,variations:6});
  const ore=resource==='metal',base=ore?(pick?560:330):(pick?300:186);
  return spec({duration:ore?.62:.5,jitter:.09,layers:[
    noise('bandpass',pick?2900:1500,pick?.34:.38,.035,{color:pick?'white':'pink',q:.9}),noise('lowpass',420,.42,.09),
    tone(pick?'triangle':'sine',base,base*.82,.06,.09,{sweep:.05}),
    ...(ore?[tone('sine',pick?1870:1240,pick?1845:1225,.05,.36,{sweep:.2}),tone('sine',pick?2790:1910,pick?2765:1890,.026,.24,{sweep:.2})]:[tone('triangle',pick?1160:640,pick?1090:600,.022,.06,{sweep:.04})]),
    // Chips skitter down the face.
    noise('bandpass',3300,.05,.025,{delay:.12,color:'white',q:2}),noise('bandpass',2600,.04,.03,{delay:.2,color:'white',q:2}),noise('bandpass',3700,.03,.02,{delay:.29,color:'white',q:2.2})]},{ref:3,max:54,maxVoices:3,variations:6});
};

const voice=(contour:Extract<Layer,{kind:'voice'}>['contour'],gain:number,decay:number,extra:Partial<Extract<Layer,{kind:'voice'}>>={}):Layer=>({kind:'voice',wave:'sine',contour,gain,decay,attack:.012,...extra});
/** Vocal cues keep ringing under a burst of short sounds. Birds use the nature volume, animals their own. */
const bird=(takes:OneShotRecipe[],overrides:Partial<CueSpec>={}):CueSpec=>spec(takes[0]!,{takes,variations:Math.max(4,takes.length),bus:'nature',ref:7,max:70,maxVoices:3,pitchJitter:.04,keep:true,...overrides});
const animal=(recipe:OneShotRecipe,overrides:Partial<CueSpec>={}):CueSpec=>spec(recipe,{bus:'animals',ref:5,max:70,maxVoices:2,variations:5,pitchJitter:.07,keep:true,...overrides});

// Every song is written out as notes: start, length, from hertz, to hertz.
type Note=readonly [number,number,number,number,number?];
const song=(notes:readonly Note[],gain:number,extra:Partial<Extract<Layer,{kind:'voice'}>>={}):OneShotRecipe=>({duration:Math.max(...notes.map(([at,length])=>at+length))+.12,jitter:.035,layers:notes.map(([delay,length,from,to,level=1])=>voice([[0,from],[length,to]],gain*level,length*.5,{delay,attack:Math.min(.02,length*.25),hold:length*.45,...extra}))});
const repeat=(count:number,every:number,note:(i:number)=>Note[]):Note[]=>Array.from({length:count},(_,i)=>note(i).map(([at,...rest]) => [at+i*every,...rest] as unknown as Note)).flat();
const TIT=[song(repeat(5,.26,()=>[[0,.1,4300,4150],[.12,.12,3250,3150]]),.09),song(repeat(4,.3,()=>[[0,.09,3300,3400],[.11,.13,4500,4300]]),.09),song([[0,.06,5200,4700],[.09,.06,5000,4600],...repeat(6,.055,i=>[[.2,.04,3700-i*40,3500-i*40]])],.08)];
const ROBIN=[
  song([[0,.12,3400,4600],[.16,.05,5600,5200],[.24,.2,4200,2600],[.5,.06,6100,5500],[.58,.06,5900,5300],[.68,.26,2900,3500],[1.02,.09,4800,6200],[1.14,.3,3900,2500]],.075),
  song([[0,.22,2700,3900],[.27,.05,5800,5400],[.34,.05,5800,5400],[.41,.05,5800,5400],[.52,.18,4700,3100],[.78,.32,2500,2850],[1.16,.07,5200,6300],[1.26,.16,4400,3000],[1.48,.24,3500,4300]],.075),
  song([[0,.07,6200,5000],[.1,.17,3600,4300],[.32,.24,3000,2400],[.64,.05,5300,5000],[.71,.05,5300,5000],[.8,.22,4100,5200],[1.08,.34,3300,2300]],.075),
];
const FINCH=[song([...repeat(6,.13,i=>[[0,.09,4600-i*90,3500-i*70]]),...repeat(7,.075,i=>[[.8,.055,3700-i*110,2900-i*90]]),[1.36,.09,2700,4700],[1.47,.18,4400,2500]],.085),song([...repeat(9,.095,i=>[[0,.07,4300-i*120,3300-i*90]]),[.9,.1,2600,4400],[1.03,.2,4200,2400]],.085)];
const KYOW:Partial<Extract<Layer,{kind:'voice'}>>={wave:'saw',formants:[[1350,3.2,1],[2500,4,.6],[3900,4,.22]],vibrato:[26,.012],breath:.07};
const gull=(notes:readonly [number,number,number][]):OneShotRecipe=>({duration:notes.at(-1)![0]+notes.at(-1)![1]+.15,jitter:.04,layers:notes.map(([delay,length,high])=>voice([[0,high*.68],[length*.22,high],[length*.6,high*.86],[length,high*.6]],.34,length*.4,{...KYOW,delay,attack:.03,hold:length*.6}))});
const RAVEN:Partial<Extract<Layer,{kind:'voice'}>>={wave:'saw',rough:.75,breath:.14,formants:[[850,2.4,1],[1500,3,.75],[2700,3,.25]]};
const caw=(notes:readonly [number,number,number][]):OneShotRecipe=>({duration:notes.at(-1)![0]+notes.at(-1)![1]+.15,jitter:.05,layers:notes.map(([delay,length,hz])=>voice([[0,hz*.9],[length*.3,hz],[length,hz*.8]],.55,length*.35,{...RAVEN,delay,attack:.02,hold:length*.6}))});
const hoot=(notes:readonly [number,number,number][]):OneShotRecipe=>({duration:notes.at(-1)![0]+notes.at(-1)![1]+.35,jitter:.03,layers:notes.flatMap(([delay,length,hz])=>[voice([[0,hz*.9],[length*.25,hz],[length,hz*.93]],.17,length*.6,{delay,attack:.05,hold:length*.55,vibrato:[7,.008],breath:.05}),voice([[0,hz*1.8],[length*.25,hz*2],[length,hz*1.86]],.022,length*.5,{delay,attack:.06,hold:length*.45})])});
const flaps=(count:number,every:number,gain:number):Layer[]=>Array.from({length:count},(_,i)=>noise('bandpass',880-i*20,gain*(1-i/(count*1.35)),.05,{delay:i*every,attack:.012,color:'pink',q:.9}));

export const CUES:Record<string,CueSpec>={
  'foley.step.sand':STEPS.sand,'foley.step.grass':STEPS.grass,'foley.step.forest':STEPS.forest,'foley.step.rock':STEPS.rock,'foley.step.wood':STEPS.wood,
  'foley.step.mud':STEPS.mud,'foley.step.water':STEPS.water,'foley.step.snow':STEPS.snow,'foley.step.stone':STEPS.stone,'foley.step.metal':STEPS.metal,
  'foley.jump':spec({duration:.22,layers:[noise('lowpass',560,.24,.09),noise('bandpass',1500,.06,.12,{delay:.03,attack:.03,color:'pink',q:.8})]},{ref:2,max:18,maxVoices:1,variations:5,pitchJitter:.08}),
  'foley.swim':spec({duration:.85,jitter:.1,layers:[noise('bandpass',520,.36,.4,{freqEnd:900,attack:.12,color:'pink',q:.7}),noise('highpass',2100,.045,.4,{delay:.12,attack:.1,color:'white'}),tone('sine',300,560,.03,.07,{delay:.34,sweep:.06}),tone('sine',420,760,.02,.06,{delay:.47,sweep:.05})]},{ref:2,max:24,maxVoices:2,variations:6,pitchJitter:.1}),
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
  // A drum gives way: the blow, the ringing shell, then lid and pieces settling.
  'foley.barrel.break':spec({duration:.95,jitter:.06,layers:[noise('lowpass',520,.6,.16),noise('bandpass',1700,.42,.12,{color:'white',q:.9}),tone('triangle',310,240,.12,.42,{sweep:.3}),tone('triangle',742,690,.07,.34,{sweep:.25}),noise('bandpass',2900,.16,.07,{delay:.24,color:'white',q:1.6}),tone('sine',1320,1240,.035,.16,{delay:.26,sweep:.1}),noise('bandpass',2300,.1,.08,{delay:.48,color:'white',q:1.4})]},{variations:5,maxVoices:3,max:60,pitchJitter:.09}),
  'foley.water.enter':spec({duration:1.05,jitter:.08,layers:[noise('lowpass',420,.52,.34,{freqEnd:170,color:'pink'}),noise('bandpass',950,.3,.5,{freqEnd:480,q:.6,delay:.03,color:'pink'}),noise('highpass',2300,.09,.6,{delay:.09,attack:.05,color:'white'}),tone('sine',240,620,.045,.1,{delay:.3,sweep:.09}),tone('sine',330,810,.03,.09,{delay:.46,sweep:.07})]},{variations:4,maxVoices:2,max:46,pitchJitter:.08}),
  'foley.water.dive':spec({duration:1.1,jitter:.08,layers:[noise('lowpass',300,.5,.6,{freqEnd:110,attack:.03,color:'pink'}),...[.12,.24,.33,.47,.62,.7].map((delay,i):Layer=>tone('sine',240+i*46,520+i*60,.05,.08,{delay,sweep:.07}))]},{ref:2,max:20,variations:4,maxVoices:1,pitchJitter:.08}),
  'foley.water.surface':spec({duration:1.15,jitter:.06,layers:[noise('bandpass',1100,.26,.3,{freqEnd:600,q:.6,color:'pink'}),noise('highpass',2500,.05,.45,{delay:.05,color:'white'}),noise('bandpass',1250,.17,.34,{delay:.3,attack:.16,freqEnd:1900,q:1.1,color:'pink'}),noise('bandpass',760,.12,.3,{delay:.76,attack:.08,freqEnd:480,q:.9,color:'pink'})]},{ref:2,max:20,variations:4,maxVoices:1,pitchJitter:.06}),
  'foley.water.stroke':spec({duration:.9,jitter:.1,layers:[noise('lowpass',340,.4,.5,{attack:.16,freqEnd:190,color:'pink'}),tone('sine',210,430,.04,.09,{delay:.3,sweep:.08}),tone('sine',290,560,.03,.07,{delay:.43,sweep:.06})]},{ref:2,max:18,variations:5,maxVoices:2,pitchJitter:.1}),
  'foley.body.stir':spec({duration:.95,jitter:.1,layers:[noise('bandpass',900,.16,.3,{attack:.1,freqEnd:620,q:.6,color:'pink'}),noise('lowpass',340,.2,.4,{delay:.26,attack:.12,color:'pink'}),noise('highpass',2600,.03,.3,{delay:.36,attack:.09,color:'white'})]},{ref:2,max:14,variations:4,maxVoices:1,pitchJitter:.08}),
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
  'defence.lock':spec({duration:.34,layers:[tone('square',1180,1180,.05,.05,{delay:0}),tone('square',1480,1480,.05,.06,{delay:.09}),noise('bandpass',2100,.05,.16,{delay:.13,q:5})]},{ref:3,max:45,maxVoices:2}),
  'weapon.shotgun':spec({duration:.24,layers:[noise('bandpass',880,.42,.19,{freqEnd:183,q:.72}),tone('triangle',83,34,.2,.15,{sweep:.11})]},{ref:5,max:160,maxVoices:3,variations:3}),
  'weapon.pistol':spec({duration:.2,layers:[noise('bandpass',1500,.33,.12,{freqEnd:340,q:.7}),tone('triangle',138,56,.14,.10,{sweep:.09}),noise('highpass',3200,.07,.03,{color:'white'})]},{ref:5,max:140,maxVoices:3,variations:3}),
  'weapon.smg':spec({duration:.17,layers:[noise('bandpass',1350,.32,.095,{freqEnd:320,q:.7}),tone('triangle',126,54,.14,.08,{sweep:.07}),noise('bandpass',2900,.05,.025,{delay:.045,color:'white',q:2})]},{ref:5,max:140,maxVoices:5,variations:5}),
  'weapon.rifle':spec({duration:.42,layers:[noise('bandpass',1050,.40,.17,{freqEnd:210,q:.65}),tone('triangle',102,38,.20,.15,{sweep:.11}),noise('highpass',3600,.09,.028,{color:'white'}),noise('lowpass',620,.16,.3,{delay:.07,attack:.03})]},{ref:5,max:170,maxVoices:5,variations:5}),
  'weapon.hunting':spec({duration:.75,layers:[noise('bandpass',860,.45,.24,{freqEnd:150,q:.62}),tone('triangle',84,30,.24,.22,{sweep:.15}),noise('highpass',3300,.10,.03,{color:'white'}),noise('lowpass',480,.22,.55,{delay:.1,attack:.05})]},{ref:5,max:190,maxVoices:2,variations:3}),
  'weapon.silenced':spec({duration:.18,layers:[noise('bandpass',720,.24,.09,{freqEnd:300,q:.8}),tone('sine',96,52,.08,.07,{sweep:.06}),noise('bandpass',2500,.05,.03,{delay:.04,color:'white',q:2.2})]},{ref:4,max:45,maxVoices:5,variations:4}),
  'weapon.crossbow':spec({duration:.32,layers:[noise('bandpass',1500,.20,.05,{q:1.1,color:'white'}),tone('triangle',182,96,.16,.16,{sweep:.05}),tone('sine',364,300,.05,.2,{delay:.01,sweep:.1}),noise('bandpass',900,.10,.12,{delay:.03,q:.7})]},{ref:4,max:45,maxVoices:2,variations:3}),
  'combat.magazine':spec({duration:1.38,layers:[noise('bandpass',2300,.12,.03,{color:'white',q:1.8}),noise('bandpass',900,.16,.07,{delay:.12,q:.8}),noise('bandpass',1300,.18,.05,{delay:1.14,q:1}),tone('triangle',310,240,.07,.05,{delay:1.15,sweep:.03}),noise('bandpass',2700,.09,.025,{delay:1.23,color:'white',q:2})]},{maxVoices:1,max:16,variations:3}),
  // A bullet that went by: a tearing hiss that falls as it leaves.
  'combat.whiz':spec({duration:.26,jitter:.12,layers:[noise('bandpass',5200,.30,.10,{attack:.012,color:'white',freqEnd:1500,q:2.6}),noise('highpass',3800,.10,.05,{color:'white'}),tone('sine',2300,900,.035,.09,{sweep:.08})]},{ref:2,max:14,maxVoices:3,variations:5}),
  'combat.ricochet':spec({duration:.5,jitter:.14,layers:[noise('highpass',3000,.22,.02,{color:'white'}),tone('triangle',2900,1250,.075,.30,{sweep:.26}),tone('sine',4100,2050,.035,.20,{sweep:.2}),noise('bandpass',2600,.06,.09,{delay:.02,q:4})]},{ref:4,max:60,maxVoices:3,variations:6}),
  'combat.pock':spec({duration:.2,jitter:.12,layers:[noise('lowpass',900,.34,.05),noise('bandpass',2300,.18,.03,{color:'white',q:1.1}),noise('bandpass',3000,.05,.07,{delay:.05,color:'white',q:1.4})]},{ref:4,max:48,maxVoices:4,variations:5}),
  'combat.casing':spec({duration:.34,jitter:.12,layers:[tone('triangle',3300,3180,.05,.09),tone('sine',5100,5020,.03,.06),tone('triangle',3450,3340,.03,.06,{delay:.11}),tone('sine',5200,5120,.014,.05,{delay:.19})]},{ref:1.5,max:12,maxVoices:4,variations:6}),
  // Somebody shoulders his weapon; somebody tears a bandage.
  'combat.aim':spec({duration:.5,jitter:.06,layers:[noise('bandpass',620,.14,.07,{q:.8}),noise('bandpass',2300,.16,.028,{delay:.13,color:'white',q:2}),tone('triangle',520,380,.07,.05,{delay:.13,sweep:.03}),noise('bandpass',1500,.10,.05,{delay:.27,q:1.2})]},{ref:4,max:46,maxVoices:3,variations:4}),
  'combat.bandage':spec({duration:1.1,jitter:.08,layers:[noise('bandpass',2100,.17,.26,{color:'white',q:.9,freqEnd:3300}),noise('bandpass',1300,.10,.2,{delay:.45,q:.9}),noise('bandpass',2500,.12,.22,{delay:.72,color:'white',q:1})]},{ref:4,max:38,maxVoices:2,variations:3}),
  'combat.hurt':spec({duration:.26,layers:[noise('lowpass',420,.5,.09),tone('sine',96,54,.22,.14,{sweep:.1}),noise('bandpass',1300,.07,.05,{q:.9})]},{maxVoices:2,variations:4}),
  'combat.heart':spec({duration:.5,layers:[tone('sine',58,44,.34,.10,{sweep:.08}),tone('sine',52,40,.22,.11,{delay:.21,sweep:.08})]},{maxVoices:1,variations:2,pitchJitter:.02}),
  'combat.shell':spec({duration:.42,jitter:.09,layers:[noise('bandpass',1500,.12,.05,{delay:.12,q:1}),tone('triangle',420,300,.05,.05,{delay:.26,sweep:.03}),noise('bandpass',2500,.10,.028,{delay:.27,color:'white',q:2})]},{maxVoices:2,max:16,variations:5}),
  'combat.cycle':spec({duration:.4,jitter:.07,layers:[noise('bandpass',1750,.18,.05,{q:1.1}),noise('bandpass',2800,.08,.025,{delay:.02,color:'white',q:2}),noise('bandpass',1350,.2,.06,{delay:.19,q:1}),tone('triangle',260,190,.08,.06,{delay:.2,sweep:.04})]},{maxVoices:2,max:22,variations:4}),
  'combat.crank':spec({duration:1.38,jitter:.05,layers:[...Array.from({length:6},(_,i)=>noise('bandpass',2100+i*60,.10+i*.01,.028,{delay:.1+i*.19,color:'white',q:2})),noise('bandpass',420,.10,.5,{attack:.2,hold:.4,q:.9}),tone('triangle',150,120,.12,.08,{delay:1.22,sweep:.05})]},{maxVoices:1,max:14,variations:2}),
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

  // --- Working by hand: each job has its own sound.
  'foley.repair':spec({duration:.62,jitter:.07,layers:[...[0,.2,.38].flatMap((delay,i):Layer[]=>[noise('bandpass',2100,.2,.03,{delay,color:'white',q:1.1}),tone('sine',300+i*18,240,.09,.08,{delay,sweep:.05})])]},{variations:5,maxVoices:2,max:40}),
  'foley.demolish':spec({duration:.95,jitter:.1,layers:[noise('lowpass',900,.6,.16),noise('bandpass',1500,.3,.08,{delay:.05,color:'pink',q:.9}),tone('sine',118,62,.16,.2,{sweep:.16}),...[.16,.27,.36,.5,.63].map((delay,i)=>noise('bandpass',1100+i*330,.2-i*.026,.06,{delay,color:'pink',q:1.3}))]},{variations:5,maxVoices:2,max:60}),
  'foley.upgrade':spec({duration:.8,jitter:.06,layers:[noise('lowpass',760,.4,.1),tone('sine',170,120,.1,.12,{sweep:.08}),noise('bandpass',2500,.16,.03,{delay:.16,color:'white',q:1.2}),tone('triangle',620,604,.045,.3,{delay:.16,sweep:.2}),noise('bandpass',2700,.14,.03,{delay:.36,color:'white',q:1.2}),tone('triangle',742,726,.04,.32,{delay:.36,sweep:.2})]},{variations:4,maxVoices:2,max:44}),
  'foley.craft':spec({duration:.7,jitter:.1,layers:[noise('bandpass',1700,.12,.12,{attack:.03,color:'pink',freqEnd:2600,q:1}),noise('bandpass',1500,.12,.12,{delay:.18,attack:.03,color:'pink',freqEnd:2500,q:1}),noise('bandpass',900,.3,.05,{delay:.4,q:1}),tone('sine',230,180,.07,.08,{delay:.4,sweep:.05})]},{bus:'ui',variations:5,maxVoices:2,pitchJitter:.07}),
  'foley.item.move':spec({duration:.12,jitter:.12,layers:[noise('bandpass',1250,.14,.05,{attack:.006,color:'pink',q:.8}),noise('lowpass',480,.2,.05)]},{bus:'ui',variations:6,maxVoices:2,pitchJitter:.1}),
  'foley.equip':spec({duration:.24,jitter:.1,layers:[noise('bandpass',950,.16,.1,{attack:.03,color:'pink',freqEnd:1700,q:.8}),noise('lowpass',620,.2,.06,{delay:.1})]},{bus:'ui',variations:5,maxVoices:1,pitchJitter:.08}),
  'foley.bag':spec({duration:.34,jitter:.1,layers:[noise('bandpass',780,.17,.16,{attack:.05,color:'pink',freqEnd:1300,q:.7}),noise('bandpass',2600,.035,.05,{delay:.14,color:'white',q:2})]},{bus:'ui',variations:4,maxVoices:1,pitchJitter:.06}),
  // Railway.
  'foley.reel':spec({duration:.2,jitter:.08,layers:[0,.05,.1,.15].map((delay):Layer=>noise('bandpass',3300,.10,.012,{delay,color:'white',q:2.2}))},{variations:4,maxVoices:2,max:14}),
  'foley.fish.bite':spec({duration:.42,jitter:.06,layers:[tone('sine',300,620,.12,.08,{sweep:.06}),tone('sine',260,520,.09,.08,{delay:.13,sweep:.06}),noise('bandpass',1200,.12,.16,{freqEnd:600,color:'pink',q:.8})]},{variations:4,maxVoices:1,max:40}),
  'foley.line.snap':spec({duration:.3,jitter:.05,layers:[noise('highpass',3200,.3,.02,{color:'white'}),tone('triangle',900,240,.14,.1,{sweep:.05}),noise('bandpass',1500,.08,.2,{delay:.03,freqEnd:500,color:'pink'})]},{variations:3,maxVoices:1}),
  'bike.bell':spec({duration:.95,jitter:.02,layers:[0,.13].flatMap((delay):Layer[]=>[tone('sine',2380,2374,.10,.5,{attack:.001,delay}),tone('sine',3560,3548,.05,.32,{attack:.001,delay}),tone('triangle',5210,5190,.014,.10,{delay}),noise('bandpass',4300,.04,.008,{color:'white',q:1,delay})])},{ref:3,max:55,maxVoices:2,variations:2,pitchJitter:.015}),
  'train.bell':spec({duration:.7,jitter:.01,layers:[tone('sine',1244,1240,.12,.3,{attack:.002}),tone('sine',2090,2084,.06,.2,{attack:.002}),tone('triangle',3320,3310,.018,.12),noise('bandpass',3600,.05,.012,{color:'white',q:1})]},{ref:5,max:90,maxVoices:2,variations:2,pitchJitter:.01}),
  'train.warn':spec({duration:1.15,jitter:.005,layers:[0,.36,.72].flatMap(delay=>[tone('triangle',988,985,.15,.13,{attack:.006,delay}),tone('triangle',740,738,.13,.16,{attack:.006,delay:delay+.15}),tone('sine',1976,1970,.03,.08,{attack:.004,delay})])},{ref:4,max:30,maxVoices:1}),
  'train.lever':spec({duration:.2,layers:[noise('bandpass',1500,.24,.03,{q:1.2}),noise('lowpass',520,.25,.05,{delay:.03}),tone('triangle',420,360,.03,.05,{delay:.03,sweep:.05})]},{ref:2,max:18}),
  // One axle over a joint of the rail, over the gap of a frog, and the same stroke on a bridge.
  'train.joint':spec({duration:.32,jitter:.08,layers:[noise('lowpass',260,.9,.07,{color:'brown'}),noise('bandpass',720,.16,.05,{color:'pink',q:1}),noise('bandpass',2300,.03,.018,{q:1.4}),tone('sine',92,64,.16,.09,{sweep:.05})]},{ref:4,max:60,maxVoices:8,variations:7,pitchJitter:.06}),
  'train.frog':spec({duration:.42,jitter:.08,layers:[noise('lowpass',300,1,.08,{color:'brown'}),noise('bandpass',1150,.26,.06,{q:1.2}),noise('bandpass',2700,.09,.03,{q:1.6}),tone('triangle',430,405,.05,.16,{sweep:.1}),tone('sine',98,66,.18,.1,{sweep:.05})]},{ref:4,max:70,maxVoices:6,variations:6,pitchJitter:.05}),
  'train.joint.bridge':spec({duration:.6,jitter:.08,layers:[noise('lowpass',230,1,.12,{color:'brown'}),noise('bandpass',410,.3,.2,{color:'pink',q:2.6}),tone('sine',118,104,.14,.26,{sweep:.1}),tone('triangle',236,228,.03,.2)]},{ref:5,max:80,maxVoices:8,variations:6,pitchJitter:.05}),
  'train.points':spec({duration:.8,jitter:.06,layers:[noise('bandpass',900,.2,.24,{attack:.08,color:'pink',freqEnd:1500,q:1.4}),noise('lowpass',420,.6,.1,{delay:.34}),noise('bandpass',1900,.3,.05,{delay:.34,q:1}),tone('triangle',540,520,.05,.25,{delay:.34,sweep:.2})]},{ref:4,max:46}),
  'train.stop':spec({duration:1.3,jitter:.05,layers:[noise('lowpass',300,.7,.14),tone('triangle',196,186,.06,.2,{sweep:.2}),noise('highpass',2600,.14,.8,{delay:.18,attack:.05,color:'white'})]},{ref:5,max:60,maxVoices:1}),
  'train.switch':spec({duration:.12,jitter:.08,layers:[noise('bandpass',2600,.2,.012,{color:'white',q:1.4}),noise('bandpass',1500,.16,.02,{delay:.022,q:1.4}),tone('triangle',880,820,.02,.03,{sweep:.02})]},{ref:1.6,max:12,variations:5,maxVoices:2}),
  // Air leaves the brakes in a sharp breath and a long tail; the pipe knocks as it empties.
  'train.air':spec({duration:1.35,jitter:.08,layers:[noise('highpass',2300,.30,.22,{attack:.008,color:'white'}),noise('bandpass',3400,.16,1.0,{delay:.06,attack:.05,color:'white',freqEnd:2100,q:.8}),noise('lowpass',420,.4,.07),tone('sine',240,190,.05,.08,{sweep:.05})]},{ref:4,max:60,maxVoices:3,variations:5}),
  // A diesel that is switched off: the last strokes come slower and the block shakes on its mounts.
  'train.engine.stop':spec({duration:2.4,jitter:.05,layers:[...[0,.09,.19,.30,.43,.58,.76,.98].map((delay,i):Layer=>noise('lowpass',300-i*14,1.1-i*.09,.07+i*.008,{delay,color:'brown'})),tone('triangle',74,30,.16,.9,{hold:.15,sweep:1.1}),noise('bandpass',620,.16,.10,{delay:1.24,q:2}),noise('bandpass',900,.08,.07,{delay:1.42,q:2}),noise('highpass',2600,.05,.6,{delay:1.5,attack:.06,color:'white'})]},{ref:6,max:110,maxVoices:2,variations:3,keep:true,pitchJitter:.03}),
  'train.door':spec({duration:.85,jitter:.07,layers:[noise('bandpass',780,.24,.3,{attack:.05,hold:.16,color:'pink',freqEnd:1250,q:1.6}),noise('bandpass',2300,.05,.3,{attack:.05,color:'white',q:3}),noise('lowpass',460,.6,.08,{delay:.42}),tone('triangle',268,250,.07,.24,{delay:.42,sweep:.15})]},{ref:2.5,max:30,variations:4,maxVoices:2}),
  // Devices of the sites.
  'device.fuse':spec({duration:.7,jitter:.05,layers:[noise('bandpass',2100,.24,.02,{color:'white',q:1.4}),noise('lowpass',620,.4,.05,{delay:.03}),tone('saw',100,100,.035,.3,{delay:.09,attack:.02,hold:.12}),noise('bandpass',4200,.09,.05,{delay:.09,color:'white',q:1})]},{ref:2,max:22,variations:3,maxVoices:1}),
  'device.reader.ok':spec({duration:.42,jitter:.01,layers:[tone('square',1318,1318,.022,.05,{hold:.05,attack:.003}),tone('square',1760,1760,.022,.07,{delay:.13,hold:.07,attack:.003}),noise('bandpass',1500,.16,.03,{delay:.27,q:1.5})]},{ref:2,max:22,variations:2,maxVoices:1,pitchJitter:.005}),
  'device.reader.no':spec({duration:.46,jitter:.01,layers:[tone('square',330,330,.03,.05,{hold:.11,attack:.003}),tone('square',294,294,.03,.06,{delay:.2,hold:.13,attack:.003})]},{ref:2,max:22,variations:2,maxVoices:1,pitchJitter:.005}),
  'device.gate':spec({duration:1.35,jitter:.05,layers:[noise('lowpass',520,.5,.07),noise('bandpass',620,.22,.5,{delay:.05,attack:.08,hold:.42,color:'pink',freqEnd:900,q:1.8}),tone('saw',84,96,.03,.3,{delay:.05,attack:.08,hold:.55}),noise('lowpass',340,1,.13,{delay:.92}),tone('triangle',176,158,.12,.3,{delay:.92,sweep:.2})]},{ref:3.5,max:46,variations:3,maxVoices:2}),
  /* breaker of a light switch: a stiff lever, the snap of the contacts, a short ring of the tin box */'device.breaker':spec({duration:.32,jitter:.05,layers:[noise('bandpass',1250,.16,.022,{q:1.2}),noise('bandpass',2900,.30,.010,{delay:.045,color:'white',q:1.6}),noise('lowpass',540,.42,.05,{delay:.047}),tone('triangle',412,396,.045,.14,{delay:.05}),tone('sine',1180,1150,.018,.10,{delay:.052})]},{ref:2,max:26,variations:4,maxVoices:2}),
  'device.button':spec({duration:.16,jitter:.05,layers:[noise('bandpass',1700,.2,.016,{q:1.3}),noise('lowpass',700,.22,.03,{delay:.03})]},{ref:1.6,max:14,variations:4,maxVoices:1}),
  // Steel of the oil rig working in the swell.
  'rig.groan':spec({duration:3.4,jitter:.12,layers:[voice([[0,58],[1.1,74],[2.4,52]],.42,.7,{wave:'saw',attack:.6,hold:1.5,rough:.7,formants:[[210,6,1],[470,8,.7],[1130,9,.3]]}),tone('sine',392,371,.02,1,{delay:.7,attack:.4,hold:.6,sweep:1.8})]},{bus:'weather',ref:9,max:90,variations:4,maxVoices:1,keep:true,pitchJitter:.14}),
  'rig.slap':spec({duration:1.4,jitter:.1,layers:[noise('lowpass',260,1.3,.16),noise('bandpass',720,.4,.4,{delay:.03,color:'pink',freqEnd:420,q:.6}),noise('highpass',2300,.06,.7,{delay:.12,attack:.08,color:'white'})]},{bus:'weather',ref:7,max:70,variations:5,maxVoices:2,pitchJitter:.12}),
  'rig.chain':spec({duration:1.2,jitter:.1,layers:[0,.13,.21,.38,.6,.71].flatMap((delay,i):Layer[]=>[noise('bandpass',2900,.10-i*.01,.014,{delay,color:'white',q:2}),tone('sine',1730+i*83,1715+i*83,.018,.14,{delay,sweep:.1})])},{bus:'weather',ref:4,max:40,variations:4,maxVoices:1,pitchJitter:.1}),
  // A horn that climbs and falls twice while the vault of the large rig is being opened.
  'rig.alarm':spec({duration:1.35,jitter:.01,layers:[0,.64].flatMap((delay):Layer[]=>[tone('saw',392,587,.13,.1,{delay,attack:.03,hold:.42,sweep:.4}),tone('square',196,294,.05,.1,{delay,attack:.03,hold:.42,sweep:.4}),noise('bandpass',1250,.035,.1,{delay,attack:.03,hold:.4,q:1.6})])},{ref:8,max:110,variations:1,maxVoices:2,pitchJitter:0}),
  // Winter: thin ice breaks like glass, thick ice sings through the whole lake, a load of snow slides off a branch.
  'ice.crack':spec({duration:.75,jitter:.1,layers:[noise('highpass',2600,.4,.018,{color:'white'}),tone('sine',2100,520,.12,.12,{sweep:.05}),noise('bandpass',1500,.22,.05,{delay:.05,color:'white',q:1.4}),noise('bandpass',2700,.12,.03,{delay:.16,color:'white',q:2}),tone('sine',1500,430,.06,.16,{delay:.16,sweep:.06}),noise('lowpass',240,.5,.12)]},{ref:4,max:60,variations:6,maxVoices:3,pitchJitter:.12}),
  // Window glass: one hard tick that rings, or a burst and the pieces that rain down after it.
  'glass.crack':spec({duration:.4,jitter:.1,layers:[noise('highpass',4200,.4,.012,{color:'white'}),tone('sine',3300,2900,.10,.12,{sweep:.05}),tone('sine',5200,4700,.05,.08,{sweep:.04}),noise('bandpass',3000,.14,.03,{delay:.02,color:'white',q:2})]},{ref:4,max:50,variations:5,maxVoices:3}),
  'glass.break':spec({duration:1.35,jitter:.09,layers:[noise('highpass',2600,.8,.05,{color:'white'}),noise('bandpass',1500,.35,.07,{color:'white',q:.8}),...[.03,.07,.12,.18,.26,.34,.45,.58,.74].map((delay,i):Layer=>tone('sine',2500+(i*977)%2600,2300+(i*977)%2600,.13-i*.011,.09,{delay,sweep:.03})),...[.10,.22,.36,.55].map((delay,i):Layer=>noise('highpass',4800,.22-i*.04,.03,{delay,color:'white'}))]},{ref:5,max:75,variations:5,maxVoices:3}),
  'ice.break':spec({duration:1.3,jitter:.08,layers:[noise('lowpass',420,1.1,.16),noise('highpass',2200,.42,.05,{color:'white'}),...[.05,.11,.18,.27,.39,.55].map((delay,i):Layer=>noise('bandpass',1700+i*420,.30-i*.036,.035,{delay,color:'white',q:1.7})),noise('bandpass',800,.36,.5,{delay:.14,attack:.05,color:'pink',freqEnd:430,q:.7}),tone('sine',1700,380,.09,.2,{sweep:.08})]},{ref:5,max:70,variations:4,maxVoices:1}),
  'nature.ice.sing':spec({duration:3,jitter:.14,layers:[tone('sine',1250,165,.16,.5,{attack:.004,sweep:.38}),tone('sine',830,120,.10,.9,{delay:.05,attack:.01,sweep:.6}),tone('sine',610,92,.07,1.2,{delay:.42,attack:.03,sweep:.8}),noise('lowpass',150,.8,.9,{delay:.04,attack:.05})]},{bus:'nature',ref:14,max:130,variations:6,maxVoices:2,keep:true,pitchJitter:.18}),
  'nature.snow.slip':spec({duration:1.1,jitter:.12,layers:[noise('bandpass',1900,.11,.22,{attack:.1,color:'pink',freqEnd:1100,q:.7}),noise('lowpass',420,.7,.13,{delay:.36}),noise('lowpass',330,.4,.12,{delay:.52}),noise('bandpass',2600,.03,.3,{delay:.4,attack:.04,color:'white',q:.8})]},{bus:'nature',ref:3.5,max:34,variations:5,maxVoices:2,pitchJitter:.12}),
  'nature.snow.gust':spec({duration:4.8,jitter:.12,layers:[noise('bandpass',420,1.3,1.6,{attack:1.4,hold:.8,freqEnd:640,q:2.4}),noise('highpass',3000,.028,1.5,{delay:.6,attack:1,hold:.7,color:'white'})]},{bus:'nature',ref:9,max:70,variations:4,maxVoices:1,keep:true,pitchJitter:.12}),

  // --- Instruments of the score (`music.ts`): felt piano, bowed strings, glass, a deep string, a reed and a soft drum.
  'music.felt':spec({duration:4.6,jitter:.012,layers:[tone('sine',330,330,.30,3.6,{attack:.006}),tone('sine',661.4,661.4,.10,2.1,{attack:.006}),tone('sine',994,994,.035,1.2,{attack:.005}),tone('triangle',330.7,330.7,.05,2.4,{attack:.012}),noise('lowpass',700,.16,.04)]},{bus:'music',variations:3,keep:true,pitchJitter:0}),
  'music.bow':spec({duration:7.8,jitter:.01,layers:[voice([[0,219.2],[7,220.2]],.12,2.6,{wave:'triangle',attack:2.1,hold:2.6,vibrato:[4.3,.0022],breath:.02}),voice([[0,220.9],[7,219.8]],.05,2.4,{wave:'saw',attack:2.4,hold:2.2,formants:[[420,1.1,1],[900,1.6,.3]]}),tone('sine',440.6,440.6,.03,2.2,{attack:2.6,hold:1.8})]},{bus:'music',variations:3,keep:true,pitchJitter:0}),
  'music.glass':spec({duration:4.4,jitter:.012,layers:[tone('sine',880,880,.2,3.2,{attack:.02}),tone('sine',882.6,882.6,.09,3.4,{attack:.05}),tone('sine',2429,2429,.022,1.1,{attack:.004}),tone('sine',1760,1760,.02,1.8,{attack:.03})]},{bus:'music',variations:3,keep:true,pitchJitter:0}),
  'music.low':spec({duration:6.2,jitter:.01,layers:[tone('sine',82.41,82.41,.42,3.4,{attack:.5,hold:1}),tone('triangle',82.6,82.6,.16,3,{attack:.4,hold:.8}),tone('sine',164.9,164.9,.10,2.4,{attack:.3,hold:.5}),tone('sine',247.6,247.6,.035,1.7,{attack:.2})]},{bus:'music',variations:2,keep:true,pitchJitter:0}),
  'music.reed':spec({duration:3.6,jitter:.014,layers:[voice([[0,436],[.12,440],[2.6,439]],.17,1.1,{wave:'triangle',attack:.16,hold:1.1,vibrato:[4.9,.005],breath:.10}),tone('sine',880,880,.018,1.1,{attack:.2,hold:.8})]},{bus:'music',variations:3,keep:true,pitchJitter:0}),
  'music.drum':spec({duration:1.3,jitter:.04,layers:[tone('sine',88,58,.5,.55,{attack:.004,sweep:.08}),noise('lowpass',230,.8,.12),noise('bandpass',700,.05,.05,{q:.8})]},{bus:'music',variations:4,keep:true,pitchJitter:0}),
  'foley.pour':spec({duration:1.4,jitter:.07,layers:[noise('bandpass',520,.36,1.1,{freqEnd:1250,q:1.3,attack:.08,color:'pink'}),...[.2,.55,.95].map((delay):Layer=>tone('sine',300,520,.04,.08,{delay,sweep:.07})),noise('bandpass',2100,.12,.04,{color:'white',q:1.6})]},{ref:2,max:18,maxVoices:1}),
  'foley.locker':spec({duration:.5,jitter:.07,layers:[noise('bandpass',1450,.2,.05,{color:'white',q:2.2}),tone('triangle',212,168,.10,.22,{delay:.02,sweep:.2}),noise('lowpass',420,.3,.08,{delay:.26}),tone('sine',690,640,.03,.16,{delay:.27,sweep:.1})]},{variations:4,maxVoices:1,max:24}),
  'foley.crate':spec({duration:.6,jitter:.08,layers:[noise('bandpass',2200,.12,.03,{color:'white',q:1.8}),voice([[0,210],[.18,275],[.34,240]],.05,.16,{wave:'saw',delay:.06,attack:.05,hold:.16,rough:.5,formants:[[620,3,1],[1500,4,.5]]}),noise('lowpass',640,.36,.09,{delay:.4})]},{variations:4,maxVoices:2,max:26}),

  // --- Birds. A call always belongs to a bird that is really there.
  'bird.gull.call':bird([gull([[0,.3,1500],[.34,.26,1440],[.64,.26,1400]]),gull([[0,.62,1560]]),gull([[0,.24,1380],[.27,.22,1420],[.52,.22,1440],[.77,.22,1420],[1.02,.24,1360],[1.3,.26,1300]]),gull([[0,.4,1300],[.5,.55,1620]])],{ref:12,max:150,maxVoices:3,variations:8}),
  'bird.tit.song':bird(TIT,{variations:6}),
  'bird.robin.song':bird(ROBIN,{variations:6}),
  'bird.finch.song':bird(FINCH,{variations:6}),
  'bird.chirp':bird([song([[0,.05,5200,4200]],.08),song([[0,.04,4700,5500],[.09,.05,5300,4300]],.08),song([[0,.035,6100,5600],[.06,.035,6000,5500],[.12,.035,5900,5400]],.07)],{variations:9,max:46,keep:false,pitchJitter:.09}),
  'bird.raven.call':bird([caw([[0,.3,265],[.42,.3,258],[.84,.34,250]]),caw([[0,.42,240]]),caw([[0,.22,280],[.3,.24,272]])],{ref:12,max:140,maxVoices:2,variations:6}),
  'bird.buzzard.call':bird([{duration:1.25,jitter:.05,layers:[voice([[0,1900],[.12,2550],[.95,1500]],.17,.4,{wave:'triangle',attack:.05,hold:.6,breath:.08,vibrato:[17,.01]})]}],{ref:16,max:190,maxVoices:1,variations:4}),
  'bird.owl.call':bird([hoot([[0,.62,372],[1.5,.16,366],[1.76,.16,366],[2.04,.95,376]]),hoot([[0,.5,340],[.9,.5,336]])],{ref:12,max:150,maxVoices:1,variations:4}),
  'bird.flush':spec({duration:.75,jitter:.1,layers:flaps(9,.068,.34)},{bus:'nature',ref:4,max:34,maxVoices:2,variations:5,pitchJitter:.12}),

  // --- Nature without an animal behind it: single events between long silences.
  'nature.crickets':spec({duration:3.6,jitter:.05,layers:Array.from({length:7},(_,i)=>voice([[0,4350],[.3,4420]],.05,.05,{delay:i*.48,attack:.03,hold:.24,tremolo:[31,.96]}))},{bus:'nature',ref:4,max:40,maxVoices:2,variations:5,pitchJitter:.09,keep:true}),
  // Small animals: a scolding squirrel, crab feet on sand and stone, a frog and its jump into the water.
  'critter.squirrel.chatter':animal({duration:1.5,jitter:.1,layers:[0,.13,.25,.36,.52,.7,.93].flatMap((delay,i)=>[voice([[0,1250-i*40],[.035,1750-i*60],[.075,900]],.3-i*.02,.022,{wave:'saw',delay,attack:.004,hold:.03,breath:.3,formants:[[1900,3,1],[3600,4,.7]]}),noise('bandpass',3300,.12,.018,{delay})])},{bus:'nature',ref:4,max:42,maxVoices:1,variations:5}),
  'critter.crab.scuttle':spec({duration:.85,jitter:.3,layers:Array.from({length:15},(_,i)=>noise('bandpass',2600+(i*37%7)*420,.16+(i%3)*.05,.007,{delay:i*.043+(i%2)*.012}))},{bus:'nature',ref:2,max:16,maxVoices:2,variations:6,pitchJitter:.12}),
  'critter.crab.dig':spec({duration:1.1,jitter:.15,layers:Array.from({length:7},(_,i)=>noise('bandpass',1300+(i%3)*380,.2,.05,{delay:i*.12,attack:.02}))},{bus:'nature',ref:2,max:16,maxVoices:1,variations:4,pitchJitter:.1}),
  'critter.frog.croak':spec({duration:.8,jitter:.09,layers:[0,.36].map(delay=>voice([[0,190],[.1,265],[.24,235]],.4,.05,{wave:'saw',delay,attack:.02,hold:.17,tremolo:[34,.85],formants:[[620,4,1],[1500,4,.45]]}))},{bus:'nature',ref:3.5,max:42,maxVoices:3,variations:6,pitchJitter:.16,keep:true}),
  'critter.frog.plop':spec({duration:.45,jitter:.1,layers:[tone('sine',340,780,.3,.05,{sweep:.07}),noise('bandpass',900,.4,.05),noise('highpass',2600,.08,.09,{delay:.03})]},{bus:'nature',ref:3,max:24,maxVoices:2,variations:5,pitchJitter:.12}),
  'nature.frog':spec({duration:1.3,jitter:.09,layers:[0,.46,.86].map(delay=>voice([[0,240],[.12,360],[.25,330]],.4,.07,{wave:'saw',delay,attack:.03,hold:.16,tremolo:[42,.8],formants:[[720,4,1],[1700,4,.5]]}))},{bus:'nature',ref:4,max:46,maxVoices:2,variations:5,pitchJitter:.14,keep:true}),
  'nature.creak':spec({duration:1.35,jitter:.1,layers:[voice([[0,92],[.5,128],[1.1,84]],.34,.24,{wave:'saw',attack:.25,hold:.6,rough:.86,formants:[[420,5,1],[980,6,.6],[1900,6,.25]]})]},{bus:'nature',ref:4,max:44,maxVoices:1,variations:5,pitchJitter:.16}),
  'nature.rustle':spec({duration:1.4,jitter:.12,layers:[noise('bandpass',2300,.13,.6,{attack:.35,color:'pink',freqEnd:3300,q:.6}),noise('bandpass',4300,.03,.4,{delay:.3,attack:.2,color:'white',q:.8})]},{bus:'nature',ref:4,max:40,maxVoices:2,variations:5,pitchJitter:.1}),
  'nature.gust':spec({duration:4.4,jitter:.12,layers:[noise('bandpass',310,1.9,1.7,{attack:1.3,hold:.6,freqEnd:470,q:1.6}),noise('bandpass',900,.16,1.4,{delay:.4,attack:1.1,hold:.4,color:'pink',freqEnd:1240,q:5})]},{bus:'nature',ref:9,max:70,maxVoices:1,variations:4,pitchJitter:.12,keep:true}),
  'nature.wave':spec({duration:4.2,jitter:.1,layers:[noise('lowpass',300,1.2,1.3,{attack:1.1,color:'brown'}),noise('bandpass',900,.42,1.3,{delay:.7,attack:.5,color:'pink',freqEnd:520,q:.5}),noise('highpass',2600,.06,1.6,{delay:1.1,attack:.5,color:'white'})]},{bus:'nature',ref:8,max:60,maxVoices:2,variations:5,pitchJitter:.12,keep:true}),

  // --- Animals. Own synthesis; every voice is played at the animal that makes it.
  'wildlife.wolf.growl':animal({duration:1.15,jitter:.08,layers:[voice([[0,88],[.4,104],[1,80]],.62,.3,{wave:'saw',attack:.12,hold:.6,rough:.8,breath:.12,formants:[[330,2.5,1],[760,3,.8],[1900,3,.25]]})]},{max:60,variations:5}),
  'wildlife.wolf.howl':animal({duration:4.6,jitter:.05,layers:[voice([[0,300],[.55,480],[1.1,520],[2.7,505],[3.8,350]],.2,.9,{attack:.35,hold:2.8,vibrato:[4.6,.009],breath:.06}),voice([[0,600],[.55,960],[1.1,1040],[2.7,1010],[3.8,700]],.05,.8,{attack:.5,hold:2.6,vibrato:[4.6,.009]}),voice([[0,900],[.55,1440],[1.1,1560],[2.7,1515],[3.8,1050]],.016,.7,{attack:.6,hold:2.4})]},{ref:18,max:240,maxVoices:2,variations:5}),
  'wildlife.boar.grunt':animal({duration:.75,jitter:.12,layers:[0,.27,.46].map((delay,i)=>voice([[0,104],[.06,86],[.17,70]],.75-i*.14,.07,{wave:'saw',delay,attack:.012,hold:.07,rough:.7,breath:.3,formants:[[300,2.2,1],[720,3,.6],[1400,3,.2]]}))},{max:52,variations:6}),
  'wildlife.boar.squeal':animal({duration:.85,jitter:.08,layers:[voice([[0,620],[.12,1150],[.5,980],[.7,640]],.26,.16,{wave:'saw',attack:.03,hold:.46,rough:.55,formants:[[1100,3,1],[2400,4,.6]]})]},{max:70}),
  'wildlife.deer.snort':animal({duration:.4,jitter:.09,layers:[noise('bandpass',1500,.3,.12,{color:'pink',attack:.012,q:.8}),noise('highpass',2400,.045,.16,{color:'white',attack:.01}),noise('bandpass',900,.16,.09,{delay:.18,color:'pink',q:1})]},{max:50,variations:5}),
  'wildlife.deer.bark':animal({duration:.62,jitter:.07,layers:[voice([[0,430],[.05,620],[.24,370]],.7,.12,{wave:'saw',attack:.012,hold:.14,rough:.5,breath:.16,formants:[[640,3,1],[1350,3,.7],[2600,4,.2]]})]},{ref:9,max:130,maxVoices:1}),
  'wildlife.goat.bleat':animal({duration:1.2,jitter:.07,layers:[voice([[0,300],[.12,390],[.8,350],[1,290]],.62,.16,{wave:'saw',attack:.05,hold:.75,tremolo:[11,.62],vibrato:[11,.02],formants:[[720,3.4,1],[1650,4,.75],[2800,4,.3]]})]},{ref:7,max:95}),
  'wildlife.fox.bark':animal({duration:.95,jitter:.08,layers:[0,.27,.53].map(delay=>voice([[0,640],[.05,930],[.14,600]],.52,.06,{wave:'saw',delay,attack:.012,hold:.07,rough:.35,breath:.1,formants:[[1000,3,1],[2100,4,.6]]}))},{ref:8,max:115,maxVoices:1}),
  'wildlife.fox.scream':animal({duration:1.35,jitter:.06,layers:[voice([[0,700],[.18,1080],[.8,980],[1.1,720]],.34,.2,{wave:'saw',attack:.06,hold:.75,rough:.6,breath:.14,formants:[[1150,3,1],[2350,4,.7]]})]},{ref:11,max:150,maxVoices:1,variations:4}),
  'wildlife.hare.thump':animal({duration:.4,jitter:.08,layers:[noise('lowpass',170,1.5,.07),tone('sine',74,52,.16,.09,{sweep:.05}),noise('lowpass',160,1.2,.07,{delay:.19}),tone('sine',72,50,.13,.09,{delay:.19,sweep:.05})]},{ref:3,max:26,maxVoices:1,keep:false}),
  'wildlife.bear.growl':animal({duration:1.7,jitter:.08,layers:[voice([[0,58],[.4,78],[1.1,66],[1.5,48]],1.05,.35,{wave:'saw',attack:.16,hold:1,rough:.88,breath:.18,formants:[[240,2,1],[560,2.6,.9],[1250,3,.4]]})]},{ref:7,max:95,variations:5}),
  'wildlife.bear.huff':animal({duration:.95,jitter:.1,layers:[noise('bandpass',520,.62,.16,{attack:.04,color:'pink',q:.9}),noise('bandpass',430,.5,.2,{delay:.42,attack:.05,color:'pink',q:.9}),voice([[0,64],[.2,56]],.35,.12,{wave:'saw',delay:.42,attack:.05,hold:.12,rough:.8,formants:[[260,2,1],[600,3,.5]]})]},{ref:6,max:62,variations:5}),
  'wildlife.polarbear.roar':animal({duration:2.1,jitter:.08,layers:[voice([[0,74],[.3,118],[1.2,96],[1.9,58]],1.05,.4,{wave:'saw',attack:.1,hold:1.3,rough:.82,breath:.24,formants:[[310,2,1],[720,2.6,.9],[1500,3,.45]]})]},{ref:9,max:120,variations:5}),
  'wildlife.snake.hiss':animal({duration:1.7,jitter:.07,layers:[noise('highpass',3600,.22,.5,{attack:.18,hold:.9,color:'white'}),noise('bandpass',5400,.18,.5,{attack:.1,hold:.8,q:.8,color:'white'}),...Array.from({length:9},(_,i)=>noise('bandpass',2300+(i%3)*260,.05,.03,{delay:.2+i*.13,attack:.006}))]},{ref:2.4,max:26,variations:5}),
  'wildlife.snake.strike':animal({duration:.35,jitter:.08,layers:[noise('highpass',2600,.34,.08,{attack:.008,color:'white'}),noise('lowpass',420,.5,.05,{delay:.07})]},{ref:2.4,max:24,variations:4}),
  'wildlife.crocodile.hiss':animal({duration:1.9,jitter:.08,layers:[noise('bandpass',900,.5,.6,{attack:.25,hold:.9,color:'pink',q:.7,freqEnd:620}),voice([[0,44],[.8,52],[1.6,38]],.5,.4,{wave:'saw',attack:.3,hold:.9,rough:.9,breath:.2,formants:[[190,2,1],[430,3,.5]]})]},{ref:5,max:60,variations:5}),
  'wildlife.crocodile.bellow':animal({duration:2.8,jitter:.06,layers:[voice([[0,36],[.7,47],[2,42],[2.6,32]],1.1,.5,{wave:'saw',attack:.5,hold:1.5,rough:.7,tremolo:[17,.6],formants:[[150,2,1],[340,3,.7]]}),noise('lowpass',210,.6,.8,{attack:.5,hold:1.2,color:'brown'})]},{ref:8,max:110,maxVoices:1,variations:4}),
  'wildlife.crocodile.snap':animal({duration:.4,jitter:.08,layers:[noise('bandpass',1500,1.1,.035,{attack:.003}),noise('lowpass',300,1.5,.09,{attack:.004}),tone('sine',150,74,.35,.08,{sweep:.05})]},{ref:4,max:46,variations:4}),
  'wildlife.chicken.cluck':animal({duration:1.2,jitter:.11,layers:[0,.24,.42,.72].map((delay,i)=>voice([[0,430],[.03,610+(i%2)*90],[.09,390]],.3,.04,{wave:'saw',delay,attack:.006,hold:.03,rough:.25,formants:[[900,4,1],[1900,4,.6]]}))},{ref:4,max:42,variations:7}),
  'wildlife.chicken.alarm':animal({duration:1.25,jitter:.1,layers:[0,.15,.3,.47].map((delay,i)=>voice([[0,520],[.04,i===3?1080:820],[i===3?.5:.09,i===3?760:560]],.42,.06,{wave:'saw',delay,attack:.006,hold:i===3?.36:.04,rough:.4,formants:[[1100,3,1],[2400,4,.7]]}))},{ref:5,max:60,variations:5}),
  'wildlife.chicken.crow':animal({duration:2,jitter:.05,layers:[[0,.12,620],[.22,.12,760],[.42,1,900]].map(([delay,hold,pitch])=>voice([[0,pitch!*.8],[.06,pitch!],[hold!,pitch!*.94],[hold!+.15,pitch!*.62]],.4,.12,{wave:'saw',delay,attack:.02,hold,rough:.3,formants:[[1200,3,1],[2500,4,.6]]}))},{ref:9,max:130,maxVoices:1,variations:4}),
  'wildlife.horse.snort':animal({duration:.9,jitter:.09,layers:[noise('bandpass',620,.6,.2,{attack:.02,hold:.16,color:'pink',q:.7}),voice([[0,38],[.3,30],[.6,26]],.4,.2,{wave:'saw',attack:.02,hold:.3,rough:.95,breath:.3,tremolo:[23,.8],formants:[[280,2,1],[900,3,.5]]})]},{ref:4,max:45,variations:5}),
  'wildlife.horse.neigh':animal({duration:2,jitter:.06,layers:[voice([[0,620],[.14,1010],[.5,880],[1,640],[1.6,380]],.42,.25,{wave:'saw',attack:.04,hold:1.2,vibrato:[9.5,.075],tremolo:[9.5,.45],rough:.35,breath:.12,formants:[[800,3,1],[1700,3,.8],[3000,4,.35]]})]},{ref:9,max:140,maxVoices:1,variations:4}),
  'foley.hoof.soft':animal({duration:.22,jitter:.1,layers:[noise('lowpass',210,1.4,.07,{attack:.004}),tone('sine',82,50,.3,.07,{sweep:.05}),noise('bandpass',1500,.10,.05,{delay:.012,color:'pink'})]},{ref:3,max:38,maxVoices:6,variations:6}),
  'foley.hoof.hard':animal({duration:.2,jitter:.1,layers:[noise('bandpass',1250,.9,.022,{attack:.002,q:1.6}),noise('bandpass',620,.8,.04,{attack:.002,q:1.4}),tone('sine',150,84,.22,.06,{sweep:.04})]},{ref:3.5,max:52,maxVoices:6,variations:6}),
  'wildlife.shark.pass':animal({duration:1.8,jitter:.08,layers:[noise('lowpass',240,1.1,.7,{attack:.5,hold:.4,color:'brown'}),tone('sine',46,34,.5,.7,{attack:.3,sweep:1.1})]},{ref:7,max:50,maxVoices:1,variations:4}),
  'wildlife.shark.bite':animal({duration:.6,jitter:.08,layers:[noise('lowpass',520,1.4,.12,{attack:.01}),noise('bandpass',1700,.35,.05,{delay:.03}),noise('lowpass',260,.9,.25,{delay:.08,color:'brown'})]},{ref:4,max:40,variations:4}),
  'wildlife.scavenger.whistle':animal({duration:.62,jitter:.04,layers:[voice([[0,1400],[.13,1500]],.075,.06,{attack:.02,hold:.09,breath:.12}),voice([[0,1130],[.2,1080]],.075,.08,{delay:.22,attack:.02,hold:.15,breath:.12})]},{ref:4,max:60,maxVoices:1,variations:4}),
};

/** How loud each sound is meant to be: the loudest tenth of a second in decibels, heard at the cue's `ref` distance. Longest matching name wins. */
const LEVELS:Readonly<Record<string,number>>={
  'foley.step':-43,'foley.step.rock':-41,'foley.step.stone':-41,'foley.step.wood':-40,'foley.step.metal':-39,'foley.step.mud':-39,'foley.step.water':-36,'foley.step.snow':-41,'foley.jump':-42,'foley.land':-34,'foley.swim':-35,
  'impact.wood':-29,'impact.wood.hand':-32,'impact.stone':-29,'impact.stone.hand':-32,'impact.metal':-28,'impact.metal.hand':-31,'impact.weakspot':-35,'impact.weakspot.move':-37,'impact.tree.fall':-23,
  'foley.throw':-37,'foley.drop.stone':-34,'foley.drop.wood':-35,'foley.drop.metal':-34,'foley.drop.soft':-38,'foley.barrel.break':-27,'foley.splash':-31,'foley.water.enter':-29,'foley.water.dive':-33,'foley.water.surface':-32,'foley.water.stroke':-38,'foley.body.stir':-38,
  'weapon.revolver':-21,'weapon.shotgun':-18,'weapon.pistol':-21,'weapon.smg':-22,'weapon.rifle':-19,'weapon.hunting':-17,'weapon.silenced':-34,'weapon.crossbow':-33,'combat.magazine':-37,'combat.aim':-31,'combat.bandage':-33,'combat.shell':-38,'combat.cycle':-35,'combat.crank':-38,'combat.swing':-42,'combat.flesh':-34,'combat.wood':-33,'combat.stone':-33,'combat.reload':-37,'combat.bow':-34,'combat.whiz':-29,'combat.ricochet':-30,'combat.pock':-31,'combat.casing':-42,'combat.hurt':-31,'combat.heart':-39,
  'glass.crack':-34,'glass.break':-27,'foley.pickup':-35,'foley.build':-31,'foley.door':-34,'foley.torch.light':-34,'foley.torch.out':-38,'foley.eat':-38,'foley.drink':-35,'foley.fill':-35,'foley.wood':-38,'foley.stone':-38,
  'foley.repair':-31,'foley.demolish':-27,'foley.upgrade':-31,'foley.craft':-37,'foley.item.move':-43,'foley.equip':-41,'foley.bag':-40,'foley.crate':-35,'foley.locker':-34,'foley.pour':-35,'foley.reel':-42,'foley.fish.bite':-34,'foley.line.snap':-34,'train.bell':-30,'train.warn':-29,'bike.bell':-31,'train.lever':-36,'train.joint':-34,'train.frog':-31,'train.joint.bridge':-32,'train.points':-30,'train.stop':-29,'train.switch':-40,'train.air':-32,'train.engine.stop':-27,'train.door':-33,'device.breaker':-32,'device.fuse':-34,'device.reader':-37,'device.gate':-29,'device.button':-39,'rig.alarm':-27,'rig.groan':-31,'rig.slap':-30,'rig.chain':-36,'ice.crack':-29,'ice.break':-24,'nature.ice.sing':-31,'nature.snow.slip':-36,'nature.snow.gust':-32,
  'music':-33,'music.bow':-36,'music.low':-35,'music.glass':-35,'music.drum':-31,'ui.click':-37,'ui.error':-37,'ui.alarm':-29,'defence.lock':-35,
  'weather.thunder.near':-18,'weather.thunder.mid':-22,'weather.thunder.far':-27,'weather.drip':-41,
  'bird.gull':-27,'bird.tit':-32,'bird.robin':-31,'bird.finch':-32,'bird.chirp':-36,'bird.raven':-27,'bird.buzzard':-28,'bird.owl':-28,'bird.flush':-36,
  'critter.squirrel':-35,'critter.crab.scuttle':-42,'critter.crab.dig':-41,'critter.frog.croak':-35,'critter.frog.plop':-38,
  'nature.crickets':-39,'nature.frog':-34,'nature.creak':-35,'nature.rustle':-39,'nature.gust':-31,'nature.wave':-32,
  'wildlife.wolf.growl':-25,'wildlife.wolf.howl':-23,'wildlife.boar.grunt':-28,'wildlife.boar.squeal':-24,'wildlife.deer.snort':-33,'wildlife.deer.bark':-25,'wildlife.goat':-28,'wildlife.fox.bark':-27,'wildlife.fox.scream':-26,'wildlife.hare':-37,'wildlife.bear.growl':-22,'wildlife.bear.huff':-29,'wildlife.polarbear':-22,'wildlife.snake':-30,'wildlife.snake.strike':-29,'wildlife.crocodile.hiss':-27,'wildlife.crocodile.bellow':-25,'wildlife.crocodile.snap':-24,'wildlife.chicken.cluck':-34,'wildlife.chicken.alarm':-29,'wildlife.chicken.crow':-27,'wildlife.horse.snort':-31,'wildlife.horse.neigh':-25,'foley.hoof':-36,'wildlife.shark':-29,'wildlife.shark.bite':-25,'wildlife.scavenger':-31,
};
export function cueLevel(cueId:string):number|undefined{for(let id=cueId;id;id=id.slice(0,Math.max(0,id.lastIndexOf('.'))))if(LEVELS[id]!==undefined)return LEVELS[id];return undefined;}

export type CueId=keyof typeof CUES;

/** Pre-CP04 `play(kind)` names mapped to cues (backward-compatible API). */
export const LEGACY_PLAY_CUES={step:'foley.step.grass',wood:'foley.wood',stone:'foley.stone',pickup:'foley.pickup',build:'foley.build',ui:'ui.click',door:'foley.door',eat:'foley.eat',error:'ui.error',alarm:'ui.alarm'} as const;
