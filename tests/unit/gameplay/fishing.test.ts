import {describe,expect,it} from 'vitest';
import {baited,biteDelay,CATCH,FISHING,kindOf,fishingSpot,FishingLine,fishLeft,stockSize,takeFish,validFishing,whichFish,type FishingMemory,type FishingSpot,type FishName,type LineEvent} from '../../../src/survival/fishing';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {accepts,createStation,stationStatus,tickStation,validateStations} from '../../../src/survival/stations';
import {fishFigure} from '../../../src/rendering/fishModels';
import {freshSchools} from '../../../src/world/fishLife';
import {carveFreshWater,DEVELOPMENT_FRESH_WATER as PLAN} from '../../../src/world/freshWater';
import {copyInventory} from '../../../src/inventory/inventory';

const lake:FishingSpot={key:'f0:0',fresh:true,level:3,depth:1.5,flow:0,high:false},ground=(x:number,z:number)=>carveFreshWater(PLAN,x,z,5);
/** Plays a whole fight with one way of using the reel. */
function fight(fish:FishName,hand:(line:FishingLine)=>boolean,seconds=120):LineEvent|null{
  const line=new FishingLine();line.cast(14);line.expect(0,fish);expect(line.update(.05,false)).toBe('bite');expect(line.strike()).toBe(true);
  for(let t=0;t<seconds;t+=1/60){const e=line.update(1/60,hand(line));if(e)return e;}return null;
}
describe('places to fish',()=>{
  it('need water that is deep enough',()=>{
    expect(fishingSpot(PLAN,35,-62,ground)?.fresh).toBe(true);expect(fishingSpot(PLAN,0,60,ground)).toBeNull();expect(fishingSpot(null,0,0,()=>-.2)).toBeNull();
    const sea=fishingSpot(null,0,0,()=>-3)!;expect(sea.fresh).toBe(false);expect(sea.depth).toBe(3);
  });
  it('have their own fish',()=>{
    expect(whichFish({...lake,flow:.4},.9)).toBe('trout');expect(whichFish({...lake,high:true},.9)).toBe('trout');expect(whichFish(lake,.9)).toBe('pike');expect(whichFish(lake,.2)).toBe('perch');
    expect(whichFish({...lake,fresh:false,depth:.8},.2)).toBe('flounder');expect(whichFish({...lake,fresh:false,depth:6},.9)).toBe('cod');
  });
  it('bite sooner at dusk and later where few are left',()=>{expect(biteDelay(lake,5,19.5,0,.5)).toBeLessThan(biteDelay(lake,5,13,0,.5));expect(biteDelay(lake,1,13,0,.5)).toBeGreaterThan(biteDelay(lake,5,13,0,.5));});
});
describe('stock',()=>{
  it('runs out and comes back with the time of play',()=>{
    const memory:FishingMemory={};for(let i=0;i<FISHING.FRESH;i++)expect(takeFish(memory,lake,100+i)).toBe(true);expect(takeFish(memory,lake,110)).toBe(false);expect(fishLeft(memory,lake,110)).toBe(0);
    expect(fishLeft(memory,lake,100+FISHING.RENEW_SECONDS)).toBe(1);expect(fishLeft(memory,lake,100+FISHING.RENEW_SECONDS*20)).toBe(stockSize(lake));expect(validFishing(memory,110)).toBe(true);
  });
  it('gives no more in a long game than the water renews',()=>{
    const memory:FishingMemory={};let caught=0;for(let t=0;t<36000;t+=5)if(takeFish(memory,lake,t))caught++;expect(caught).toBeLessThanOrEqual(FISHING.FRESH+Math.ceil(36000/FISHING.RENEW_SECONDS));expect(caught).toBeGreaterThan(60);
  });
  it('forgets places that are full again and refuses broken saves',()=>{
    const memory:FishingMemory={};takeFish(memory,lake,0);takeFish(memory,{...lake,key:'f9:9'},5000);expect(Object.keys(memory)).toEqual(['f9:9']);
    expect(validFishing({x:{caught:1,at:0}},9)).toBe(false);expect(validFishing({'f1:1':{caught:99,at:0}},9)).toBe(false);expect(validFishing({'f1:1':{caught:1,at:10}},9)).toBe(false);
  });
});
describe('the line',()=>{
  const careful=(line:FishingLine)=>line.tension<.66;
  it('lands every fish for a careful hand',()=>{for(const fish of Object.keys(CATCH) as FishName[])expect(fight(fish,careful),fish).toBe('caught');});
  it('breaks when a strong fish is only pulled',()=>{for(const fish of ['pike','cod'] as const)expect(fight(fish,()=>true),fish).toBe('snapped');});
  it('is lost when nobody reels',()=>{for(const fish of Object.keys(CATCH) as FishName[])expect(['slipped','snapped']).toContain(fight(fish,()=>false));});
  it('gives a short time to strike',()=>{const line=new FishingLine();line.cast(9);line.expect(2,'perch');expect(line.strike()).toBe(false);line.update(2.1,false);expect(line.phase).toBe('bite');expect(line.update(2,false)).toBe('missed');expect(line.phase).toBe('idle');});
});
describe('trap and cooking',()=>{
  const world=()=>{const sim=new GameSimulation(42,{x:0,y:0,z:0});const trap=createStation('trap-1','fishTrap',{x:35,y:1,z:-62});sim.state.progression!.stations.push(trap);sim.waterSpot=()=>lake;return{sim,trap};};
  it('turns bait into fish until the water is empty',()=>{
    const {sim,trap}=world();trap.inventory[0]={itemId:'bait',count:20};for(let t=0;t<1200;t+=10)sim.tick(10,false);
    const fish=trap.inventory.slice(1).reduce((n,s)=>n+(s?.count??0),0);expect(fish).toBeGreaterThanOrEqual(4);expect(fish).toBeLessThanOrEqual(5);expect(trap.inventory[0]!.count).toBeGreaterThanOrEqual(20-fish-1);
    expect(validateStations(sim.state.progression!.stations)).toBe(true);
  });
  it('waits without bait and out of the water',()=>{const {sim,trap}=world();sim.tick(600,false);expect(trap.inventory.every(s=>!s)).toBe(true);trap.inventory[0]={itemId:'bait',count:2};sim.waterSpot=()=>null;sim.tick(600,false);expect(trap.inventory[0]!.count).toBe(2);});
  it('takes only bait and gives fish back',()=>{const trap=createStation('t','fishTrap',{x:0,y:0,z:0});expect(accepts(trap,0,{itemId:'bait',count:1})).toBe(true);expect(accepts(trap,0,{itemId:'rawFish',count:1})).toBe(false);expect(accepts(trap,1,{itemId:'rawFish',count:1})).toBe(false);tickStation(trap,999);expect(trap.job).toBeNull();});
  it('roasts fish on a fire and does not mix dishes',()=>{
    const fire=createStation('f','campfire',{x:0,y:0,z:0});fire.active=true;fire.inventory=[{itemId:'wood',count:5},{itemId:'rawFish',count:2},null];tickStation(fire,11);expect(fire.inventory[2]).toEqual({itemId:'cookedFish',count:1});expect(validateStations([fire])).toBe(true);
    fire.inventory[1]={itemId:'rawMeat',count:1};fire.job=null;expect(stationStatus(fire)).toBe('BLOCKED_OUTPUT_FULL');
  });
  it('keeps old inventories untouched',()=>{expect(copyInventory([{itemId:'rawFish',count:3}])).toEqual([{itemId:'rawFish',count:3}]);});
});
describe('fish of lakes and rivers',()=>{
  it('swim between the bed and the surface',()=>{const list=freshSchools(42,PLAN,ground);expect(list.length).toBeGreaterThan(0);for(const s of list){expect(s.high).toBeGreaterThan(s.low);expect(s.low).toBeGreaterThan(ground(s.x,s.z));}expect(list).toEqual(freshSchools(42,PLAN,ground));});
});
describe('kinds and baits of v0.22',()=>{
  const spots:FishingSpot[]=[lake,{...lake,depth:.8},{...lake,flow:.4},{...lake,fresh:false,depth:.8},{...lake,fresh:false,depth:3},{...lake,fresh:false,depth:14}],N=400;
  it('a kind always feeds as much as the one it stands for, in any weather and at any hour',()=>{
    for(const spot of spots)for(const warmth of [.1,.5,.9])for(const marsh of [true,false])for(const hour of [2,7,13,22])for(const rain of [0,1])for(let i=0;i<20;i++)for(let k=0;k<20;k++){const base=whichFish(spot,i/20),kind=kindOf(base,spot,{warmth,marsh,hour,rain,storm:rain},k/20);expect(CATCH[kind].portions,`${base} ${kind}`).toBe(CATCH[base].portions);}
  });
  it('every kind can be caught somewhere',()=>{
    const seen=new Set<FishName>();for(const spot of spots)for(const warmth of [.1,.9])for(const hour of [2,13])for(const rain of [0,1])for(let i=0;i<20;i++)for(let k=0;k<20;k++)seen.add(kindOf(whichFish(spot,i/20),spot,{warmth,marsh:warmth>.5,hour,rain,storm:rain},k/20));
    expect([...seen].sort()).toEqual(Object.keys(CATCH).sort());
  });
  it('no bait makes food out of nothing',()=>{
    const mean=(spot:FishingSpot,bait:'bait'|'berries'|'rawMeat')=>{let n=0;for(let i=0;i<N;i++)n+=CATCH[whichFish(spot,baited((i+.5)/N,bait))].portions;return n/N;};
    for(const spot of spots){expect(mean(spot,'rawMeat')).toBeGreaterThanOrEqual(mean(spot,'bait'));/* the meal on the hook is worth more than what it adds */expect(mean(spot,'rawMeat')-mean(spot,'bait')).toBeLessThan(1);expect(mean(spot,'berries')).toBeLessThanOrEqual(mean(spot,'bait'));}
  });
});
describe('models',()=>{it('every kind has a sound figure of its own length',()=>{for(const name of Object.keys(CATCH) as FishName[]){const g=fishFigure(name),p=g.getAttribute('position').array;expect([...p].every(Number.isFinite),name).toBe(true);g.computeBoundingBox();const b=g.boundingBox!;expect(b.max.z-b.min.z,name).toBeGreaterThan(CATCH[name].size*.95);expect(b.max.z-b.min.z,name).toBeLessThan(CATCH[name].size*1.3);expect(g.index!.count/3).toBeLessThan(5000);}});});
