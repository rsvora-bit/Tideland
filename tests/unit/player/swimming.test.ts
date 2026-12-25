import {describe,expect,it} from 'vitest';
import {BREATH,WATER,Swimming,breathe,edgeCurrent,swimStamina,wadeFactor,type SwimInput} from '../../../src/player/swimming';
import {seaHeightAt} from '../../../src/world/oceanSurface';
// @ts-expect-error Vite serves the raw source; the test project has no type for it.
import shaderSource from '../../../src/world/atmosphere.ts?raw';
// @ts-expect-error Vite serves the raw source; the test project has no type for it.
import own from '../../../src/world/oceanSurface.ts?raw';
const still:Omit<SwimInput,'depth'>={grounded:false,forward:0,moving:false,pitch:0,up:false,down:false,sprint:false,stamina:100,stuck:false};
/** A column of water: `depth` is measured to the feet, the bed stops them. */
const sim=(depth:number,bed:number,seconds:number,input:Partial<SwimInput>={},s=new Swimming(),v=0,wave=(_t:number)=>0)=>{const seen:string[]=[];let min=depth,max=depth;for(let t=0;t<seconds;t+=1/60){const d=depth+wave(t),grounded=d>=bed-.01,r=s.step(1/60,v,{...still,...input,depth:d,grounded});v=r.swimming?r.vertical:Math.max(-32,v-19/60);if(seen.at(-1)!==r.mode)seen.push(r.mode);depth=Math.min(bed,depth-v/60);if(depth===bed&&v<0)v=0;min=Math.min(min,depth);max=Math.max(max,depth);}return{s,depth,v,seen,min,max};};
describe('water',()=>{
  it('wades in shallow water and gets slower with depth',()=>{expect(sim(.1,.1,1).seen).toEqual(['dry']);expect(sim(.8,.8,1).seen).toEqual(['wade']);expect(wadeFactor(.1)).toBe(1);expect(wadeFactor(.8)).toBeLessThan(.8);expect(wadeFactor(5)).toBe(.5);});
  it('starts to swim by itself in deep water and floats with the eyes over the surface',()=>{const r=sim(1.4,9,4);expect(r.seen).toEqual(['swim']);expect(r.depth).toBeGreaterThan(1.4);expect(r.depth).toBeLessThan(WATER.EYE-.05);expect(Math.abs(r.v)).toBeLessThan(.05);});
  it('does not sink to the bed after a jump from a height',()=>{const r=sim(1.4,12,6,{},new Swimming(),-14);expect(r.max).toBeLessThan(7);expect(r.s.mode).toBe('swim');});
  it('does not flicker at the edge of swimming when waves pass',()=>{const r=sim(1.25,1.25,20,{},new Swimming(),0,t=>Math.sin(t)*.09);expect(r.seen.length).toBeLessThanOrEqual(3);});
  it('dives with the key or by looking down, and comes back up',()=>{
    const down=sim(1.5,12,2,{down:true});expect(down.s.mode).toBe('dive');expect(down.depth).toBeGreaterThan(3.5);
    const look=sim(1.5,12,2,{forward:1,moving:true,pitch:-.9});expect(look.s.mode).toBe('dive');
    const flat=sim(1.5,12,2,{forward:1,moving:true,pitch:-.2});expect(flat.s.mode).toBe('swim');
    const up=sim(down.depth,12,3,{up:true},down.s,down.v);expect(up.s.mode).toBe('swim');expect(up.min).toBeGreaterThan(1.35);
  });
  it('a resting diver slowly rises',()=>{const down=sim(1.5,12,2,{down:true}),r=sim(down.depth,12,3,{},down.s,0);expect(r.depth).toBeLessThan(down.depth-.4);});
  it('pulls the body out at a bank only when asked, blocked and rested',()=>{const s=new Swimming();s.step(1/60,0,{...still,depth:1.5});expect(s.step(1/60,0,{...still,depth:1.5,moving:true,forward:1,up:true,stuck:true}).hoist).toBe(true);expect(s.step(1/60,5,{...still,depth:1.5}).swimming).toBe(false);const t=new Swimming();t.step(1/60,0,{...still,depth:1.5});expect(t.step(1/60,0,{...still,depth:1.5,moving:true,forward:1,up:true,stuck:true,stamina:2}).hoist).toBe(false);expect(t.step(1/60,0,{...still,depth:1.5,up:true}).hoist).toBe(false);});
  it('returns to walking on the shore',()=>{const s=new Swimming();s.step(1/60,0,{...still,depth:1.6});expect(s.step(1/60,0,{...still,depth:1.2,grounded:true}).swimming).toBe(true);expect(s.step(1/60,0,{...still,depth:1.0,grounded:true}).mode).toBe('wade');});
});
describe('breath and stamina',()=>{
  it('lasts, then hurts, and comes back at the surface',()=>{let o=100,hurt=0;for(let i=0;i<BREATH.SECONDS*60-30;i++){const r=breathe(o,1/60,true);o=r.oxygen;hurt+=r.damage;}expect(hurt).toBe(0);expect(o).toBeLessThan(3);for(let i=0;i<300;i++){const r=breathe(o,1/60,true);o=r.oxygen;hurt+=r.damage;}expect(o).toBe(0);expect(hurt).toBeGreaterThan(25);expect(hurt).toBeLessThan(40);for(let i=0;i<BREATH.RECOVER_SECONDS*60+2;i++)o=breathe(o,1/60,false).oxygen;expect(o).toBe(100);});
  it('costs strength to swim and gives it back while resting',()=>{expect(swimStamina('wade',true,false)).toBeUndefined();expect(swimStamina('swim',true,true)!).toBeLessThan(swimStamina('swim',true,false)!);expect(swimStamina('swim',false,false)!).toBeGreaterThan(0);});
  it('the sea turns a swimmer back at the end of the map',()=>{expect(edgeCurrent(0,832)).toBe(0);expect(edgeCurrent(825,832)).toBeLessThan(-WATER.SPRINT_SPEED);expect(edgeCurrent(-825,832)).toBeGreaterThan(WATER.SPRINT_SPEED);});
});
describe('sea surface',()=>{
  it('uses the numbers of the ocean shader',()=>{const shader=shaderSource.replace(/p\.x/g,'x').replace(/p\.z/g,'z').replace(/clock/g,'t');for(const wave of own.match(/sin\([^()]*\)\*\.\d+/g)!)expect(shader).toContain(wave);expect(own.match(/sin\([^()]*\)\*\.\d+/g)!.length).toBe(9);});
  it('moves slowly',()=>{for(let t=0;t<200;t+=5){const a=seaHeightAt(40,-90,{clock:t,weather:1,storm:1,revision6:1}),b=seaHeightAt(40,-90,{clock:t+1/60,weather:1,storm:1,revision6:1});expect(Math.abs(b-a)*60).toBeLessThan(.7);}});
});
