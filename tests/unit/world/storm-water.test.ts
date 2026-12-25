import {describe,expect,it} from 'vitest';
import {flashLevel,StormClock,strikesInBucket,STRIKE_BUCKET,thunderDelay,thunderVoice} from '../../../src/survival/storm';
import {dryingRate,stepGroundWater} from '../../../src/survival/groundWater';
import {DRINK,FILL_SECONDS,levelOf,refill,startLevel,take} from '../../../src/survival/rainCollectors';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {boltPath} from '../../../src/rendering/LightningBolt';
import {leafRate} from '../../../src/rendering/FallingLeaves';
import {CUES} from '../../../src/audio/cues';

const run=(seed:number,seconds:number,storm=1,reduced=false)=>{const clock=new StormClock(),out:{strikes:number[];thunder:{at:number;distance:number}[];levels:number[]}={strikes:[],thunder:[],levels:[]};clock.reduced=reduced;for(let i=0;i<seconds*60;i++){const t=i/60,r=clock.advance(1/60,seed,t,storm,0,0);if(r.started)out.strikes.push(t);for(const wave of r.thunder)out.thunder.push({at:t,distance:wave.distance});out.levels.push(r.level);}return out;};

describe('storm',()=>{
  it('strikes at a natural pace, never in a row',()=>{
    for(const seed of [731942,12,99887]){const {strikes}=run(seed,600);expect(strikes.length).toBeGreaterThan(20);expect(strikes.length).toBeLessThan(60);for(let i=1;i<strikes.length;i++)expect(strikes[i]!-strikes[i-1]!).toBeGreaterThan(1);}
    for(let bucket=0;bucket<400;bucket++)for(const strike of strikesInBucket(5,bucket)){expect(strike.at).toBeLessThan(STRIKE_BUCKET);expect(strike.distance).toBeGreaterThanOrEqual(240);expect(strike.distance).toBeLessThan(1741);}
  });
  it('repeats exactly for the same seed and clock',()=>{expect(run(4242,120)).toEqual(run(4242,120));expect(run(4242,120).strikes).not.toEqual(run(4243,120).strikes);});
  it('needs a real storm',()=>{const calm=run(731942,300,.2);expect(calm.strikes).toEqual([]);expect(Math.max(...calm.levels)).toBe(0);});
  it('lets thunder follow at the speed of sound and fade with distance',()=>{
    const {strikes,thunder}=run(731942,300);expect(thunder.length).toBeGreaterThan(8);for(const wave of thunder)expect(strikes.some(at=>Math.abs(wave.at-at-thunderDelay(wave.distance))<.05)).toBe(true);
    expect(thunderDelay(1029)).toBeCloseTo(3);expect(thunderVoice(300).volume).toBeGreaterThan(thunderVoice(1400).volume);expect(thunderVoice(300).cue).not.toBe(thunderVoice(1400).cue);for(const d of [200,600,1500])expect(CUES[thunderVoice(d).cue]).toBeDefined();
  });
  it('flashes at most three times in any second and only glows once when flashes are reduced',()=>{
    const peaks=(levels:number[])=>{let n=0;for(let i=1;i<levels.length-1;i++)if(levels[i]!>.03&&levels[i]!>levels[i-1]!&&levels[i]!>=levels[i+1]!)n++;return n;},at=(reduced:boolean)=>Array.from({length:120},(_,i)=>flashLevel(i/120*1.1,300,reduced));
    expect(peaks(at(false))).toBeLessThanOrEqual(3);expect(peaks(at(true))).toBe(1);expect(Math.max(...at(true))).toBeLessThan(Math.max(...at(false))*.35);
  });
  it('builds a bolt from the cloud to the ground with branches',()=>{const path=boltPath(77);expect(path.length).toBeGreaterThan(30);expect(path.length).toBeLessThanOrEqual(110);expect(path[0]!.a.y).toBeGreaterThan(300);expect(Math.min(...path.filter(s=>s.width===1).map(s=>s.b.y))).toBeLessThan(0);expect(path.some(s=>s.width<1)).toBe(true);});
});

describe('rain, wet ground, sun, dry ground',()=>{
  const noon={daylight:1,cloud:0,heat:.7,wind:0},night={daylight:0,cloud:0,heat:.4,wind:0};
  const settle=(water:{soak:number;pool:number},seconds:number,rain:number,air=noon)=>{for(let i=0;i<seconds;i++)stepGroundWater(water,1,rain,air);return water;};
  it('soaks first, then puddles collect, then both dry away',()=>{
    const water={soak:0,pool:0};settle(water,8,1);expect(water.soak).toBeGreaterThan(.3);expect(water.pool).toBeLessThan(.05);settle(water,150,1);expect(water.soak).toBeGreaterThan(.95);expect(water.pool).toBeGreaterThan(.9);
    const full=water.pool;settle(water,60,0);expect(water.pool).toBeLessThan(full);expect(water.pool).toBeGreaterThan(.4);expect(water.soak).toBeGreaterThan(.5);settle(water,420,0);expect(water).toEqual({soak:0,pool:0});
  });
  it('dries faster in the sun and in the heat than at night or under cloud',()=>{expect(dryingRate(noon)).toBeGreaterThan(dryingRate(night)*3);expect(dryingRate({...noon,cloud:1})).toBeLessThan(dryingRate(noon));expect(dryingRate({...noon,heat:.1})).toBeLessThan(dryingRate(noon));});
  it('is stable in one long step and never leaves 0 to 1',()=>{const water={soak:.9,pool:.9};stepGroundWater(water,5000,0,night);expect(water).toEqual({soak:0,pool:0});stepGroundWater(water,5000,1,noon);expect(water.soak).toBeLessThanOrEqual(1);expect(water.pool).toBeLessThanOrEqual(1);});
});

describe('rain collectors',()=>{
  it('start partly full, the same for a seed',()=>{for(let i=0;i<14;i++){expect(startLevel(731942,i)).toBe(startLevel(731942,i));expect(startLevel(731942,i)).toBeGreaterThanOrEqual(.5);expect(startLevel(731942,i)).toBeLessThan(.93);}});
  it('give water until they are empty and fill again only in rain',()=>{
    const levels:Record<string,number>={a:.2};expect(take(levels,'a',1,0,DRINK)).toBe(true);expect(take(levels,'a',1,0,DRINK)).toBe(true);expect(take(levels,'a',1,0,DRINK)).toBe(false);expect(levels.a).toBeGreaterThanOrEqual(0);
    const left=levels.a!;expect(refill(levels,['a'],1,60,0,0)).toBe(false);expect(levels.a).toBe(left);refill(levels,['a'],1,60,1,0);expect(levels.a).toBeCloseTo(left+60/FILL_SECONDS);const calm=levels.a!;refill(levels,['a'],1,60,1,1);expect(levels.a!-calm).toBeCloseTo(90/FILL_SECONDS);refill(levels,['a'],1,9999,1,1);expect(levels.a).toBe(1);
  });
  it('keep an untouched barrel at its own start level',()=>{expect(levelOf({},'b',9,3)).toBe(startLevel(9,3));});
});

describe('water pouch',()=>{
  const open=(items:({itemId:'canteen'|'emptyCanteen'|'wood';count:number}|null)[])=>{const sim=new GameSimulation(1,{x:0,y:2,z:0});sim.state.inventory.fill(null);items.forEach((item,i)=>{sim.state.inventory[i]=item;});sim.state.player.stats.thirst=20;return sim;};
  it('is empty after drinking and full after filling',()=>{const sim=open([{itemId:'canteen',count:1}]);expect(sim.consume(0)).toBe(true);expect(sim.state.player.stats.thirst).toBe(62);expect(sim.state.inventory[0]).toEqual({itemId:'emptyCanteen',count:1});expect(sim.consume(0)).toBe(false);expect(sim.fillPouch(0)).toBe(true);expect(sim.state.inventory[0]).toEqual({itemId:'canteen',count:1});expect(sim.fillPouch(0)).toBe(false);});
  it('never loses a pouch, not even with a full pack',()=>{
    const count=(sim:GameSimulation)=>[...sim.state.inventory,...sim.state.drops.map(d=>d.stack)].reduce((n,s)=>n+(s&&/anteen/.test(s.itemId)?s.count:0),0),sim=open(Array.from({length:60},(_,i)=>i?{itemId:'wood' as const,count:1000}:{itemId:'canteen' as const,count:3}));sim.state.inventory.length=Math.min(60,sim.state.inventory.length);
    expect(sim.consume(0)).toBe(true);expect(count(sim)).toBe(3);expect(sim.state.drops.some(d=>d.stack.itemId==='emptyCanteen')).toBe(true);
  });
});

describe('leaves in the wind',()=>{it('fall more in stronger wind and only near trees',()=>{expect(leafRate(1,0)).toBe(0);expect(leafRate(0,20)).toBeGreaterThan(0);expect(leafRate(0,20)).toBeLessThan(.5);expect(leafRate(1.5,20)).toBeGreaterThan(leafRate(.3,20)*3);expect(leafRate(1,2)).toBeLessThan(leafRate(1,20));});});
