import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import {ensureProgression} from '../../../src/survival/progression';
import {createStation,accepts,tickStation,type Station} from '../../../src/survival/stations';
import {powerNetworks} from '../../../src/survival/power';
import {MIXING,PROCESS_LAYOUTS,SMELTING} from '../../../src/survival/processing';
import {drawable,knowsRecipe} from '../../../src/crafting/blueprints';
import {accessMemory,doorOpen,insertFuse,pressExit,removeFuse,swipeCard,tickAccess} from '../../../src/survival/access';
import {emptyContainer,rareLoot} from '../../../src/survival/containers';
import {handlePlayerDeath} from '../../../src/survival/death';
import {RECIPES} from '../../../src/crafting/recipes';
import {POWER_TOOLS} from '../../../src/config/gameplay';
import type {ItemId,ResourceNode} from '../../../src/core/types';

const world=()=>{const said:string[]=[],sim=new GameSimulation(7,{x:0,y:1,z:0});sim.onNotify=text=>said.push(text);sim.state.inventory=sim.state.inventory.map(()=>null);ensureProgression(sim.state);return {sim,said,state:sim.state};};
const hold=(sim:GameSimulation,itemId:ItemId,extra:object={})=>{sim.state.inventory[0]={itemId,count:1,...extra};sim.selectSlot(0);};
const node=(kind:ResourceNode['kind'],remaining=100000)=>({id:`n-${kind}`,kind,position:{x:0,y:0,z:0},scale:1,remaining}) as unknown as ResourceNode;
const saved=(state:unknown)=>validateGameState(JSON.parse(JSON.stringify(state)));
const near=(sim:GameSimulation,kind:Station['kind'],id:string,x=0)=>{const p=sim.state.player.position,s=createStation(id,kind,{x:p.x+x,y:p.y,z:p.z});ensureProgression(sim.state).stations.push(s);return s;};

describe('electric furnace',()=>{
  const plant=()=>{const {sim,state}=world();const furnace=near(sim,'electricFurnace','station-9001'),generator=near(sim,'generator','station-9002',2),sw=near(sim,'powerSwitch','station-9003',1);state.nextId=9100;furnace.active=sw.active=true;furnace.inventory[0]={itemId:'ore',count:10};return {sim,state,furnace,generator,sw};};
  it('does nothing without power and melts with it, leaving no charcoal',()=>{
    const {sim,furnace,generator}=plant();for(let i=0;i<200;i++)sim.tick(.1,false);expect(furnace.inventory[0]?.count).toBe(10);
    generator.active=true;generator.inventory[0]={itemId:'fuel',count:1};for(let i=0;i<200;i++)sim.tick(.1,false);
    expect(furnace.inventory.slice(3)).toEqual([{itemId:'metal',count:10},null]);
  });
  it('takes 30 W only while there is something to melt',()=>{const {state,furnace}=plant(),load=()=>powerNetworks(ensureProgression(state).stations)[0]!.load;expect(load()).toBe(30);furnace.inventory[0]=null;expect(load()).toBe(0);});
  it('works half again as fast as the small one',()=>{const run=(kind:Station['kind'])=>{const s=createStation('x',kind,{x:0,y:0,z:0});s.active=true;s.inventory[0]={itemId:'ore',count:10};if(kind==='furnace')s.inventory[PROCESS_LAYOUTS.furnace!.fuel!]={itemId:'wood',count:50};let t=0;while(!s.inventory.some(x=>x?.itemId==='metal')&&t<60){tickStation(s,.1);t+=.1;}return t;};expect(run('furnace')/run('electricFurnace')).toBeCloseTo(1.5,1);expect(SMELTING.length).toBeGreaterThan(0);});
});

describe('mixing table and teas',()=>{
  it('makes everything it promises',()=>{for(const recipe of MIXING){const s=createStation('m','mixingTable',{x:0,y:0,z:0});recipe.inputs.forEach(([itemId,count],i)=>{s.inventory[i]={itemId,count};});for(let i=0;i<400;i++)tickStation(s,.1);expect(s.inventory.filter(Boolean),recipe.id).toEqual([{itemId:recipe.output,count:recipe.amount}]);}});
  it('never gives back what it is made of',()=>{for(const a of MIXING)for(const [input] of a.inputs)expect(MIXING.some(b=>b.output===input)).toBe(false);});
  it('a tea helps its own work only, and a new one takes its place',()=>{
    const {sim,state}=world();hold(sim,'hatchet');const plain=sim.gather(node('tree')).amount;state.inventory[5]={itemId:'woodTea',count:2};expect(sim.consume(5)).toBe(true);
    expect(sim.gather(node('tree')).amount/plain).toBeCloseTo(1.35,1);state.inventory[6]={itemId:'scrapTea',count:1};sim.consume(6);expect(state.player.boost?.kind).toBe('scrap');hold(sim,'hatchet');expect(sim.gather(node('tree')).amount).toBe(plain);
    expect(sim.loot([{itemId:'scrap',count:10},{itemId:'gears',count:2}])).toEqual([{itemId:'scrap',count:13},{itemId:'gears',count:2}]);
    expect(saved(state)).toBe(true);for(let i=0;i<1300;i++)sim.tick(1,false);expect(state.player.boost).toBeUndefined();
  });
  it('the miner tea gives a third more ore and leaves the trees alone',()=>{
    const {sim,state}=world();hold(sim,'pickaxe');const ore=sim.gather(node('metal')).amount;hold(sim,'hatchet');const wood=sim.gather(node('tree')).amount;state.inventory[5]={itemId:'oreTea',count:1};expect(sim.consume(5)).toBe(true);
    expect(sim.gather(node('tree')).amount).toBe(wood);hold(sim,'pickaxe');expect(sim.gather(node('metal')).amount/ore).toBeCloseTo(1.35,1);
  });
});

describe('medicine',()=>{
  it('a syringe heals 15 at once and 20 in ten seconds, one at a time',()=>{const {sim,state}=world();state.player.stats.health=40;state.inventory[3]={itemId:'medicalSyringe',count:2};expect(sim.consume(3)).toBe(true);expect(state.player.stats.health).toBe(55);expect(sim.consume(3)).toBe(false);expect(saved(state)).toBe(true);for(let i=0;i<110;i++)sim.tick(.1,false);expect(state.player.stats.health).toBeGreaterThan(74.5);expect(state.player.stats.health).toBeLessThan(77);expect(state.player.rush).toBeUndefined();});
  it('pills work for two minutes',()=>{const {sim,state}=world();state.inventory[3]={itemId:'detoxPills',count:1};state.player.stats.health=100;expect(sim.consume(3)).toBe(true);expect(state.player.detox).toBe(120);expect(saved(state)).toBe(true);for(let i=0;i<121;i++)sim.tick(1,false);expect(state.player.detox).toBeUndefined();});
  it('a sewing kit mends what is worn and is kept when nothing is torn',()=>{const {sim,state}=world();state.player.equipment={body:'shirt'};state.player.equipmentCondition={body:10};state.inventory[2]={itemId:'sewingKit',count:2};expect(sim.consume(2)).toBe(true);expect(state.player.equipmentCondition.body).toBe(49);state.player.equipmentCondition.body=65;expect(sim.consume(2)).toBe(false);expect(state.inventory[2]?.count).toBe(1);});
});

describe('tools',()=>{
  it('salvaged tools bring more than steel ones',()=>{const {sim}=world(),yieldOf=(tool:ItemId,kind:ResourceNode['kind'])=>{hold(sim,tool);return sim.gather(node(kind)).amount;};expect(yieldOf('salvagedAxe','tree')).toBeGreaterThan(yieldOf('steelHatchet','tree'));expect(yieldOf('salvagedIcepick','stone')).toBeGreaterThan(yieldOf('steelPickaxe','stone'));});
  it('a chainsaw needs fuel, burns it and never finds a weak spot',()=>{
    const {sim,state}=world();hold(sim,'chainsaw');expect(sim.gather(node('tree')).amount).toBe(0);expect(sim.fillTool()).toBe('fuel');state.inventory[4]={itemId:'fuel',count:2};expect(sim.fillTool()).toBe('ok');expect(state.inventory[4]?.count).toBe(1);expect(sim.fillTool()).toBe('full');
    const plain=sim.gather(node('tree')).amount;expect(sim.gather(node('tree'),true).amount).toBe(plain);expect(state.inventory[0]?.loadedAmmo).toBe(298);expect(saved(state)).toBe(true);state.inventory[0]!.loadedAmmo=301;expect(saved(state)).toBe(false);
  });
  it('machines are quicker than hand tools for as long as they run',()=>{const {sim}=world(),rate=(tool:ItemId,kind:ResourceNode['kind'],every:number)=>{hold(sim,tool,POWER_TOOLS[tool]?.tank?{loadedAmmo:300}:{});return sim.gather(node(kind)).amount/every;};expect(rate('chainsaw','tree',POWER_TOOLS.chainsaw!.every)).toBeGreaterThan(rate('salvagedAxe','tree',.62)*1.1);expect(rate('jackhammer','stone',POWER_TOOLS.jackhammer!.every)).toBeGreaterThan(rate('salvagedIcepick','stone',.62)*1.1);});
  it('cards and fuses cannot be repaired',()=>{const {sim,state}=world();near(sim,'repairBench','station-9001');state.inventory[0]={itemId:'electricFuse',count:1,condition:20};expect(sim.repairTool(0).ok).toBe(false);});
});

describe('field pack and gear locker',()=>{
  const wearing=()=>{const w=world();w.state.inventory[0]={itemId:'fieldPack',count:1};expect(w.sim.equip(0)).toBe(true);return w;};
  it('has twelve places, pays for crafting and must be empty to come off',()=>{
    const {sim,state}=wearing();expect(state.player.pack).toHaveLength(12);state.inventory[3]={itemId:'wood',count:500};expect(sim.movePack({container:'player',slot:3},{container:'station',slot:7})).toBe(true);expect(state.inventory[3]).toBeNull();expect(saved(state)).toBe(true);
    state.inventory[1]={itemId:'stone',count:500};state.inventory[2]={itemId:'fiber',count:200};expect(sim.canCraft('hatchet')).toBe(true);
    expect(sim.takeOff('back')).toBe(false);state.inventory[4]={itemId:'divingTank',count:1};expect(sim.equip(4)).toBe(false);expect(state.player.equipment?.back).toBe('fieldPack');
    expect(sim.sendPack({container:'station',slot:7})).toBe(true);expect(sim.takeOff('back')).toBe(true);expect(state.player.pack).toBeUndefined();expect(sim.count('fieldPack')).toBe(1);
  });
  it('things in a pack nobody wears make a save invalid',()=>{const {state}=wearing();state.player.pack![0]={itemId:'wood',count:5};state.player.equipment={};expect(saved(state)).toBe(false);});
  it('a lost pack takes everything, also from the back, and old ones stay valid',()=>{
    const {state}=wearing();state.inventory=state.inventory.map(()=>({itemId:'wood' as ItemId,count:3}));state.player.pack=state.player.pack!.map(()=>({itemId:'stone' as ItemId,count:4}));
    expect(handlePlayerDeath(state,{x:0,y:0,z:0},'test').processed).toBe(true);const lost=ensureProgression(state).stations.find(s=>s.kind==='deathbag')!;expect(lost.inventory.filter(Boolean)).toHaveLength(42);expect(state.player.pack!.every(x=>x===null)).toBe(true);expect(saved(state)).toBe(true);
    lost.inventory=lost.inventory.slice(0,30);expect(saved(state)).toBe(true);
  });
  it('a locker changes whole outfits without losing a thing',()=>{
    const {sim,state}=world(),locker=near(sim,'gearLocker','station-9001');state.nextId=9100;state.player.equipment={body:'shirt',feet:'boots'};state.player.equipmentCondition={body:20,feet:90};
    expect(accepts(locker,0,{itemId:'boots',count:1})).toBe(false);expect(accepts(locker,3,{itemId:'boots',count:1})).toBe(true);locker.inventory[5]={itemId:'protectiveHood',count:1};
    expect(sim.swapOutfit(locker,1)).toBe(true);expect(state.player.equipment).toEqual({head:'protectiveHood'});expect(locker.inventory.slice(5,10)).toEqual([null,{itemId:'shirt',count:1,condition:20},null,{itemId:'boots',count:1},null]);expect(saved(state)).toBe(true);
    expect(sim.swapOutfit(locker,1)).toBe(true);expect(state.player.equipment).toEqual({body:'shirt',feet:'boots'});expect(state.player.equipmentCondition).toMatchObject({body:20});expect(sim.swapOutfit(locker,5)).toBe(false);
  });
});

describe('workshop drawings',()=>{
  it('teach one unknown recipe, always the same for the same world, and the save keeps it',()=>{
    const learn=()=>{const {sim,state}=world();near(sim,'workbench1','station-9001');state.nextId=9100;state.inventory[0]={itemId:'blueprint',count:2};const before=drawable(state);expect(sim.consume(0)).toBe(true);const id=ensureProgression(state).tech!.recipes![0]!;expect(before).toContain(id);expect(knowsRecipe(state,id)).toBe(true);expect(['workbench2','workbench3']).not.toContain(id);expect(RECIPES[id]!.requiredWorkbenchLevel??0).toBeLessThanOrEqual(2);expect(sim.craftStatus(id).reason).not.toBe('locked');expect(saved(state)).toBe(true);return id;};
    expect(learn()).toBe(learn());
  });
  it('is kept when there is nothing left to learn',()=>{const {sim,state}=world();state.progression!.tech={version:1,unlocked:[],recipes:drawable(state)} as never;state.inventory[0]={itemId:'blueprint',count:1};expect(sim.consume(0)).toBe(false);expect(state.inventory[0]?.count).toBe(1);});
});

describe('sealed rooms',()=>{
  it('needs a fuse and a card, wears the card and shuts when the fuse is gone',()=>{
    const {state}=world(),id='rig-0';expect(swipeCard(state,id,'blueAccessCard')).toBe('power');expect(insertFuse(state,id)).toBe('none');state.inventory[0]={itemId:'electricFuse',count:1};expect(insertFuse(state,id)).toBe('ok');expect(swipeCard(state,id,'blueAccessCard')).toBe('card');
    state.inventory[1]={itemId:'blueAccessCard',count:1};expect(swipeCard(state,id,'blueAccessCard')).toBe('open');expect(state.inventory[1]?.condition).toBe(3);expect(doorOpen(state,id)).toBe(true);expect(saved(state)).toBe(true);
    tickAccess(state,239);expect(doorOpen(state,id)).toBe(true);expect(tickAccess(state,2)).toEqual({shut:[id],dark:[id]});expect(doorOpen(state,id)).toBe(false);pressExit(state,id);expect(doorOpen(state,id)).toBe(true);
  });
  it('gives the rest of a fuse back, but never the first twenty seconds',()=>{const {state}=world();for(const [used,left] of [[0,220],[10,220],[100,140],[235,5],[239.5,0]] as const){state.inventory[0]={itemId:'electricFuse',count:1};insertFuse(state,'a');tickAccess(state,used);expect(removeFuse(state,'a')).toBe(left);expect(accessMemory(state,'a').fuse).toBeUndefined();}});
  it('a card is spent after four doors',()=>{const {state}=world();state.inventory[1]={itemId:'redAccessCard',count:1};for(let i=0;i<4;i++)expect(swipeCard(state,`d${i}`,'redAccessCard',false)).toBe('open');expect(swipeCard(state,'d9','redAccessCard',false)).toBe('card');});
});

describe('new finds',()=>{
  it('come on top of the old contents and are the same after a reload',()=>{
    let rare=0;for(let i=0;i<400;i++){const a=rareLoot(5,`c${i}`,'supplyCrate',0);expect(rareLoot(5,`c${i}`,'supplyCrate',0)).toEqual(a);rare+=a.length;}expect(rare/400).toBeGreaterThan(.3);expect(rare/400).toBeLessThan(.5);
    const {state}=world(),loot=emptyContainer(state,5,{id:'c1',kind:'barrelBlue',x:0,y:0,z:0,yaw:0})!;expect(loot.every(s=>!['blueprint','sewingKit'].includes(s.itemId))).toBe(true);
  });
});
