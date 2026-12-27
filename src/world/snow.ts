import {smoothstep} from './noise';

/** How much snow lies is kept by the temperature of a place, from the coldest band to the warmest: the weather is the same everywhere, only the cold differs. */
export const SNOW_BANDS=16,BAND_TOP=.9;
/** Below this it freezes; the white mountains of the island lie here. */
export const FREEZING=.36;
/** How far a cold spell lowers the temperature: the hardest one freezes the lowland too, a usual one only the mountains and the north, and the south gets rain. */
export const SPELL=.34;
/** Seconds of heavy snowfall until everything that can carry snow is white, and of mild weather until it is gone. */
export const SNOW_TIME={cover:210,melt:260,cloudsIn:55,flakesIn:26,flakesOut:45,spellIn:50,spellOut:420} as const;
const clamp=(v:number)=>v<0?0:v>1?1:v;

/** Temperature of a place, 0 cold to 1 hot. The same sum stands in the shader of the snow, so ground, flakes and player agree. */
export function placeTemperature(x:number,y:number,z:number,size:number):number{return .62+z/size*.42-Math.max(0,y)*.006+.035*Math.sin(x*.011+z*.007)+.025*Math.sin(z*.017-x*.006+1.3);}
/** Share of what falls that comes down as snow. */
export function frozenShare(temperature:number,spell:number):number{return 1-smoothstep(FREEZING-.02,FREEZING+.07,temperature-spell*SPELL);}
export const bandTemperature=(band:number)=>band/(SNOW_BANDS-1)*BAND_TOP;
/** Snow that never quite goes: only high in the white mountains. Crowns stand some 12 m above the ground and so in a colder place; from .25 up they would be white over green meadows. */
export function lastingSnow(temperature:number):number{return .8*(1-smoothstep(.16,.25,temperature));}
export function freshCover():number[]{return Array.from({length:SNOW_BANDS},(_,i)=>lastingSnow(bandTemperature(i)));}
export function coverAt(cover:readonly number[],temperature:number):number{const at=clamp(temperature/BAND_TOP)*(SNOW_BANDS-1),i=Math.min(SNOW_BANDS-2,Math.floor(at)),f=at-i;return (cover[i]??0)*(1-f)+(cover[i+1]??0)*f;}

/** Stages a tester can jump to; the weather goes on from there by its own rules. */
export const SNOW_STAGES=['begin','light','heavy','covered','frozen','melting','normal'] as const;
export interface SnowWeather{kind:string;blend:number;remaining:number;flakes?:number;force?:number;spell?:number;chill?:number;cover?:number[];ice?:number[]}
export function snowStage(weather:SnowWeather,stage:string):void{
  const fill=(v:number)=>freshCover().map(low=>Math.max(low,v)),set=(kind:string,blend:number,flakes:number,force:number,spell:number,cover:number[],remaining=900,ice=0)=>Object.assign(weather,{kind,blend,flakes,force,spell,chill:1,cover,remaining,ice:cover.map(()=>ice)});
  if(stage==='begin')set('snow',0,0,.8,0,freshCover());else if(stage==='light')set('snow',1,.3,.35,1,fill(.12));else if(stage==='heavy')set('snow',1,1,1,1,fill(.45));
  else if(stage==='covered')set('clear',.25,0,0,1,fill(1),900,.5);else if(stage==='frozen')set('clear',.25,0,0,1,fill(.8),900,1);else if(stage==='melting')set('clear',0,0,0,0,fill(.55),900,.7);else set('clear',weather.blend,0,0,0,freshCover());
}

/** Water that lying snow gives to the ground at a place, 0 to 1. */
export function thawing(cover:readonly number[],temperature:number,spell:number,daylight:number):number{return Math.min(1,coverAt(cover,temperature)*3)*smoothstep(FREEZING-.05,FREEZING+.2,temperature-spell*SPELL)*(.55+.45*daylight);}
export interface SnowSky{/** What falls, 0 to 1. */falling:number;spell:number;daylight:number}
/** Lets snow gather and melt in every band. */
export function stepCover(cover:number[],dt:number,sky:SnowSky):void{
  for(let i=0;i<SNOW_BANDS;i++){const t=bandTemperature(i),share=frozenShare(t,sky.spell),now=t-sky.spell*SPELL;let s=cover[i]??0;
    s+=dt*sky.falling*share/SNOW_TIME.cover;
    // Sun and mild air take it slowly, warm rain faster. On hills below the mountains it stays longest, but not for good.
    const mild=smoothstep(FREEZING-.14,FREEZING+.22,now+.05*sky.daylight*(1-sky.falling));s-=dt*(mild*(.55+.45*sky.daylight)+sky.falling*(1-share)*.9)/SNOW_TIME.melt;
    const floor=lastingSnow(t);if(s<floor)s=Math.min(floor,Math.max(s,0)+dt/600);cover[i]=clamp(s);}
}

export interface Snowfall{/** Clouds, 0 to 1. */blend:number;/** Flakes now. */flakes:number;/** Cold spell. */spell:number}
const toward=(v:number,to:number,step:number)=>v<to?Math.min(to,v+step):Math.max(to,v-step);
/**
 * One snowfall from the first cloud to the last flake: clouds come with the wind, then a few flakes, then more; the strength breathes a little.
 * At the end the flakes thin out first and only then the sky opens.
 */
export function stepSnowfall(s:Snowfall,dt:number,snowing:boolean,force:number,wind:number,time:number,chill=1):void{
  const breath=1+.16*Math.sin(time*.043)+.09*Math.sin(time*.117+2);
  s.spell=toward(s.spell,snowing?chill:0,dt/(snowing?SNOW_TIME.spellIn:SNOW_TIME.spellOut));
  if(snowing){s.blend=toward(s.blend,1,dt*wind/SNOW_TIME.cloudsIn);const ready=smoothstep(.45,.9,s.blend);s.flakes=toward(s.flakes,clamp(force*breath)*ready,dt/SNOW_TIME.flakesIn);}
  else s.flakes=toward(s.flakes,0,dt/SNOW_TIME.flakesOut);
}
