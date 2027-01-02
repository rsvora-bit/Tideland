import {describe,expect,it} from 'vitest';
import {ahead,FEED,grazing,HORSE,hunger,newHorses,planHorses,REST,riderHurt,stepHorse,still,thinkHorse,tireHorse,validHorses,type Horse,type HorseGround} from '../../../src/world/horse';
import {IslandTerrain} from '../../../src/terrain/island';
import {ITEMS} from '../../../src/items/definitions';

const DT=1/60,make=():Horse=>({id:'mine-1',x:0,y:0,z:0,yaw:0,stamina:1,food:1,saddle:true,fed:0,coat:0});
/** The horse looks to -z, so `up` is the height in front of it. */
const land=(up:(d:number)=>number|null,more:Partial<HorseGround>={}):HorseGround=>({floor:(_x,_y,z)=>up(-z),surface:()=>'grass',water:()=>0,blocked:()=>false,...more});
const go=(h:Horse,g:HorseGround,pace:number,seconds:number,steer=0)=>{const m=still(),seen={bump:0,land:0,refused:new Set<string>(),top:-Infinity};for(let i=0;i<seconds/DT;i++){const s=stepHorse(h,m,{pace,steer,jump:false},g,DT);seen.bump=Math.max(seen.bump,s.bump);seen.land=Math.max(seen.land,s.land);if(s.refused)seen.refused.add(s.refused);seen.top=Math.max(seen.top,m.speed);}return{m,...seen};};
describe('ride of a horse',()=>{
  it('walks up through its gaits, stops, backs up and turns tighter when it is slow',()=>{
    const h=make(),r=go(h,land(()=>0),HORSE.GALLOP,6);expect(r.top).toBeCloseTo(HORSE.GALLOP,1);expect(-h.z).toBeGreaterThan(35);expect(Math.abs(h.x)).toBeLessThan(1e-6);const m=r.m;for(let i=0;i<120;i++)stepHorse(h,m,REST,land(()=>0),DT);expect(m.speed).toBe(0);const z=h.z;go(h,land(()=>0),HORSE.BACK,2);expect(h.z).toBeGreaterThan(z+1);
    const slow=make(),fast=make();go(slow,land(()=>0),HORSE.WALK,1.5,1);go(fast,land(()=>0),HORSE.GALLOP,6,1);expect(slow.yaw).toBeLessThan(-1);const a=still(),b=still();a.speed=HORSE.WALK;b.speed=HORSE.GALLOP;for(let i=0;i<60;i++){stepHorse(slow,a,{pace:HORSE.WALK,steer:1,jump:false},land(()=>0),DT);stepHorse(fast,b,{pace:HORSE.GALLOP,steer:1,jump:false},land(()=>0),DT);}expect(a.turn).toBeGreaterThan(b.turn*1.8);
  });
  it('climbs a hill slower than it runs on level ground and refuses a wall of earth',()=>{
    const hill=make(),r=go(hill,land(d=>Math.max(0,d)*.36),HORSE.GALLOP,6);expect(hill.y).toBeGreaterThan(6);expect(r.top).toBeLessThan(HORSE.GALLOP*.85);const steep=make(),s=go(steep,land(d=>Math.max(0,d-6)*.95),HORSE.GALLOP,5);expect([...s.refused]).toContain('steep');expect(steep.y).toBeLessThan(1.2);
  });
  it('stops before deep water and before a precipice, but steps down a low edge',()=>{
    const sea=make(),r=go(sea,land(d=>-Math.max(0,d-8)*.2,{water:(_x,y)=>Math.max(0,-y)}),HORSE.GALLOP,8);expect(r.refused.has('water')).toBe(true);expect(-sea.y).toBeLessThan(HORSE.DEEP+.2);
    for(const drop of [null,-6]){const h=make(),c=go(h,land(d=>d>10?drop:0),HORSE.GALLOP,5);expect(c.refused.has('drop')).toBe(true);expect(-h.z).toBeLessThan(10);expect(h.y).toBeCloseTo(0,2);}
    const low=make(),l=go(low,land(d=>d>10?-1.2:0),HORSE.TROT,6);expect(low.y).toBeCloseTo(-1.2,1);expect(riderHurt(l.land)).toBe(0);
  });
  it('never enters something solid at any speed and comes free again',()=>{
    for(const pace of [HORSE.WALK,HORSE.TROT,HORSE.GALLOP]){const wall=land(()=>0,{blocked:(_h,_x,_y,z)=>-z+HORSE.LEG+.26>12}),h=make(),r=go(h,wall,pace,14);expect(-h.z+.98).toBeLessThanOrEqual(12.001);expect(r.bump).toBeGreaterThan(.5);go(h,wall,HORSE.BACK,3);expect(-h.z).toBeLessThan(10);}
  });
  it('jumps over a low fence only when it runs, and lands without harm',()=>{
    const fence=land(()=>0,{blocked:(_h,_x,y,z)=>-z>9.4&&-z<10.6&&y<.62}),h=make(),m=still();let jumped=false,land_=0;for(let i=0;i<400;i++){const s=stepHorse(h,m,{pace:HORSE.GALLOP,steer:0,jump:-h.z>6.4&&!jumped},fence,DT);jumped||=s.jumped;land_=Math.max(land_,s.land);}expect(jumped).toBe(true);expect(-h.z).toBeGreaterThan(14);expect(riderHurt(land_)).toBe(0);
    const calm=make(),still_=still();expect(stepHorse(calm,still_,{pace:0,steer:0,jump:true},fence,DT).jumped).toBe(false);
  });
  it('tires in a gallop, rests in a walk and gets hungry within an hour',()=>{
    const h=make();for(let i=0;i<HORSE.GALLOP_TIME*60+5;i++)tireHorse(h,HORSE.GALLOP,DT);expect(h.stamina).toBe(0);for(let i=0;i<HORSE.REST_TIME*60+5;i++)tireHorse(h,0,DT);expect(h.stamina).toBeCloseTo(1,1);hunger(h,HORSE.FOOD/2);expect(h.food).toBeCloseTo(.5,3);const hungry={stamina:0,food:0};for(let i=0;i<600;i++)tireHorse(hungry,0,DT);const full={stamina:0,food:1};for(let i=0;i<600;i++)tireHorse(full,0,DT);expect(hungry.stamina).toBeLessThan(full.stamina*.3);
    for(const id of Object.keys(FEED))expect(Object.hasOwn(ITEMS,id)).toBe(true);
  });
});
describe('horses without a rider',()=>{
  const who=(x:number,z:number,speed=0,gentle=false,loud=false)=>({x,z,speed,gentle,loud});
  it('run from a runner and from a shot, let a calm hand come near, and a tame one stays',()=>{
    const at={x:0,z:0,yaw:0};let g=grazing(0,0,5);expect(thinkHorse(at,g,false,who(10,0,6),DT).pace).toBeGreaterThan(.8);expect(g.state).toBe('flee');expect(g.goal!.x).toBeLessThan(0);
    g=grazing(0,0,5);thinkHorse(at,g,false,who(50,0,0,false,true),DT);expect(g.state).toBe('flee');g=grazing(0,0,5);thinkHorse(at,g,false,who(3,0,1.4,true),DT);expect(g.state).toBe('watch');g=grazing(0,0,5);thinkHorse(at,g,true,who(3,0,6,false,true),DT);expect(g.state).toBe('watch');
  });
  it('stays near its meadow for ten minutes',()=>{const h=make(),m=still(),g=grazing(0,0,11);let far=0,moved=0;for(let i=0;i<600/DT;i++){stepHorse(h,m,thinkHorse(h,g,false,who(400,400),DT),land(()=>0),DT);far=Math.max(far,Math.hypot(h.x,h.z));moved=Math.max(moved,m.speed);}expect(moved).toBeGreaterThan(1);expect(far).toBeLessThan(22);},20000);
  it('stands in herds on open grass of ten islands, far from the landing',()=>{
    for(const seed of [731942,4242,42,1,7,99,2026,31337,555,123456]){const t=new IslandTerrain(seed,5,15),ok=(x:number,z:number)=>t.heightAt(x,z)>2&&t.slopeAt(x,z)<.2&&/GRASSLAND|TEMPERATE FOREST/.test(t.biomeAt(x,z)),spots=planHorses(seed,t.halfSize,t.spawn,ok);
      expect(spots.length,String(seed)).toBeGreaterThanOrEqual(6);expect(new Set(spots.map(s=>s.id)).size).toBe(spots.length);for(const s of spots){expect(ok(s.x,s.z)).toBe(true);expect(Math.hypot(s.x-t.spawn.x,s.z-t.spawn.z)).toBeGreaterThan(105);}expect(planHorses(seed,t.halfSize,t.spawn,ok)).toEqual(spots);}
  },30000);
  it('checks what a save says about them',()=>{
    const m={...newHorses(),list:[make()],next:2,ride:'mine-1'};expect(validHorses(m,10)).toBe(true);expect(validHorses(newHorses(),0)).toBe(true);
    for(const bad of [{...m,ride:'mine-9'},{...m,list:[{...make(),saddle:false}]},{...m,list:[make(),make()]},{...m,list:Array.from({length:5},(_,i)=>({...make(),id:`mine-${i}`})),ride:undefined},{...m,list:[{...make(),x:NaN}]},{...m,list:[{...make(),stamina:3}]},{...m,taken:{a:99}},null])expect(validHorses(bad,10)).toBe(false);
    expect(ahead(0).z).toBe(-1);
  });
});
