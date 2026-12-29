import {describe,expect,it} from 'vitest';
import {compose,INSTRUMENT_HZ,MOOD_NAMES,MUSIC,moodOf,MusicDirector,type Mood,type MusicMoment} from '../../../src/audio/music';
import {CUES,cueLevel} from '../../../src/audio/cues';
import {landSounds} from '../../../src/audio/worldAudio';
import {ENGINE_VOICE} from '../../../src/app/RailService';

const here:MusicMoment={daylight:1,biome:'TEMPERATE FOREST',snow:0,below:0,sea:false,threat:false};
const listen=()=>{const notes:{voice:number;hz:number}[]=[],fades:{voice:number;seconds:number}[]=[];return{notes,fades,director:new MusicDirector({note:(voice,n)=>notes.push({voice,hz:n.hz}),fade:(voice,seconds)=>fades.push({voice,seconds})},7)};};
const run=(d:MusicDirector,seconds:number,m:MusicMoment)=>{for(let t=0;t<seconds;t+=.1)d.update(.1,m);};
describe('music of the island',()=>{
  it('writes the same piece from the same seed and another from the next',()=>{
    for(const mood of MOOD_NAMES){const a=compose(mood,3);expect(compose(mood,3)).toEqual(a);expect(compose(mood,4)).not.toEqual(a);expect(a.notes.length,mood).toBeGreaterThan(20);expect(a.seconds).toBeGreaterThan(50);expect(a.seconds).toBeLessThan(110);
      for(const n of a.notes){const rate=n.hz/INSTRUMENT_HZ[n.instrument];expect(rate,`${mood} ${n.instrument}`).toBeGreaterThan(.45);expect(rate).toBeLessThan(2.1);expect(n.at).toBeLessThan(a.seconds);expect(Math.abs(n.pan)).toBeLessThanOrEqual(1);}}
  });
  it('knows the mood of a place',()=>{
    const of=(m:Partial<MusicMoment>):Mood=>moodOf({...here,...m});expect(of({})).toBe('calm');expect(of({biome:'COAST'})).toBe('coast');expect(of({daylight:.05})).toBe('night');expect(of({snow:.8,daylight:.05})).toBe('winter');expect(of({below:12,snow:.8})).toBe('below');expect(of({sea:true})).toBe('below');expect(of({threat:true,below:20})).toBe('danger');
  });
  it('plays one piece and then keeps silent for minutes',()=>{
    const {notes,director}=listen();run(director,MUSIC.first[0]-1,here);expect(notes).toHaveLength(0);run(director,30,here);expect(director.playing).toBe('calm');run(director,90,here);expect(director.playing).toBeNull();const before=notes.length;expect(director.silence).toBeGreaterThan(60);run(director,60,here);expect(notes.length).toBe(before);run(director,200,here);expect(notes.length).toBeGreaterThan(before);
  });
  it('crosses over to another mood only when it lasts, and answers danger at once',()=>{
    const {fades,director}=listen();director.play('calm');run(director,3,here);run(director,3,{...here,below:20});expect(director.playing).toBe('calm');run(director,1,here);run(director,8,{...here,below:20});expect(director.playing).toBe('below');expect(fades.at(-1)).toEqual({voice:1,seconds:MUSIC.fade});
    run(director,1,{...here,threat:true});expect(director.playing).toBe('danger');run(director,12,here);expect(director.playing).toBeNull();
  });
  it('gives every instrument and new sound a level, and every engine a voice of its own',()=>{
    for(const id of Object.keys(INSTRUMENT_HZ))expect(CUES[`music.${id}`]?.bus).toBe('music');for(const id of Object.keys(CUES))expect(cueLevel(id),id).toBeDefined();
    const voices=Object.values(ENGINE_VOICE).map(v=>JSON.stringify(v));expect(new Set(voices).size).toBe(4);
  });
  it('quietens the insects in snow and wakes ice, thaw and falling snow',()=>{
    const m={hour:23,daylight:.05,rain:0,storm:0,wind:.4,biome:'TEMPERATE FOREST'},bare=landSounds(m),winter=landSounds({...m,snow:.9,thaw:.8,ice:1});
    expect(bare['nature.crickets']).toBeGreaterThan(0);expect(winter['nature.crickets']).toBe(0);for(const id of ['nature.snow.slip','nature.snow.gust','nature.ice.sing','weather.drip']){expect(bare[id]).toBe(0);expect(winter[id],id).toBeGreaterThan(0);}
  });
});
