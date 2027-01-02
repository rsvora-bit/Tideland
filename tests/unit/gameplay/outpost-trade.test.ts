import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import {RECIPES} from '../../../src/crafting/recipes';
import {RECYCLE_RECIPES} from '../../../src/survival/economy';
import {ITEMS} from '../../../src/items/definitions';
import {breakPeace,isHostile,lotsLeft,OFFERS,POST_RULES,postMemory,priceOf,SHOPS,trade,type Purse} from '../../../src/survival/outpostTrade';
import {OutpostService,type OutpostHost} from '../../../src/app/OutpostService';
import {InteractionSystem} from '../../../src/entities/InteractionSystem';
import {createStation,validateStations} from '../../../src/survival/stations';
import * as THREE from 'three';
import type {ItemId} from '../../../src/core/types';

const start=()=>new GameSimulation(7,{x:0,y:4,z:0});
const purse=(sim:GameSimulation):Purse=>({count:i=>sim.count(i),take:(i,n)=>sim.removeItem(i,n),give:(i,n)=>sim.addItem(i,n)===0});
describe('trade of the Outpost',()=>{
  it('has every item, whole lots and no weapon, red card or vault loot',()=>{
    const all=SHOPS.flatMap(s=>s.offers);expect(new Set(all.map(o=>o.id)).size).toBe(all.length);expect(OFFERS.size).toBe(all.length);expect(new Set(SHOPS.map(s=>s.place)).size).toBe(SHOPS.length);
    for(const o of all){expect(Object.hasOwn(ITEMS,o.item),o.id).toBe(true);expect(o.count).toBeLessThanOrEqual(ITEMS[o.item].maxStack);expect(o.price*o.lots*o.count).toBeGreaterThan(0);}
    for(const banned of ['redAccessCard','rifleBody','smgBody','semiAutoBody','assaultRifle','semiAutoRifle','huntingRifle','rifleAmmo'] as const)expect(all.some(o=>o.way==='sell'&&o.item===banned),banned).toBe(false);
  });
  it('leaves no way to make scrap out of scrap by buying, crafting, recycling and selling',()=>{
    // The least scrap an item can be had for, when everything in it comes from the shops; what must be gathered by hand has no such price.
    const cost=new Map<ItemId,number>();const offer=(id:ItemId,v:number)=>{if(v<(cost.get(id)??Infinity)-1e-9){cost.set(id,v);return true;}return false;};for(const o of OFFERS.values())if(o.way==='sell')offer(o.item,o.price/o.count);
    // The most scrap an item brings, sold or taken apart.
    const worth=new Map<ItemId,number>([['scrap',1]]);const raise=(id:ItemId,v:number)=>{if(v>(worth.get(id)??0)+1e-9){worth.set(id,v);return true;}return false;};for(const o of OFFERS.values())if(o.way==='buy')raise(o.item,o.price/o.count);
    for(let go=true,k=0;go&&k<30;k++){go=false;for(const r of Object.values(RECYCLE_RECIPES))go=raise(r.input,r.scrap+r.metal*(worth.get('metal')??0))||go;
      for(const r of Object.values(RECIPES)){const parts=Object.entries(r.ingredients) as [ItemId,number][],each=(id:ItemId)=>id==='scrap'?1:cost.get(id)??Infinity;go=offer(r.resultItemId as ItemId,parts.reduce((n,[id,c])=>n+each(id)*c,0)/r.resultCount)||go;}}
    expect(cost.size).toBeGreaterThan(20);for(const [id,least] of cost)expect((worth.get(id)??0)*1.3,id).toBeLessThan(least);
    // The same lots cannot be bought from one shop and sold to another.
    for(const o of OFFERS.values())if(o.way==='sell')expect([...OFFERS.values()].some(q=>q.way==='buy'&&q.item===o.item),o.item).toBe(false);
  });
  it('takes payment, hands over goods, runs out and gets a delivery after forty minutes of play',()=>{
    const sim=start(),offer=OFFERS.get('sell-bandage')!,p=purse(sim);expect(trade(sim.state,offer,p)).toBe('poor');sim.addItem('scrap',500);const had=sim.count('bandage');
    for(let i=0;i<offer.lots;i++)expect(trade(sim.state,offer,p)).toBe('done');expect(trade(sim.state,offer,p)).toBe('sold-out');expect(sim.count('scrap')).toBe(500-offer.lots*offer.price);expect(sim.count('bandage')).toBe(had+offer.lots);
    expect(validateGameState(JSON.parse(JSON.stringify(sim.state)))).toBe(true);sim.state.elapsed+=POST_RULES.DELIVERY;expect(lotsLeft(postMemory(sim.state),offer)).toBe(offer.lots);
  });
  it('pays half once it has half of what it wants, and gives everything back when the pack is full',()=>{
    const sim=start(),fish=OFFERS.get('buy-rawFish')!,p=purse(sim);expect(trade(sim.state,fish,p)).toBe('nothing');sim.addItem('rawFish',20);for(let i=0;i<fish.lots/2;i++)trade(sim.state,fish,p);expect(priceOf(postMemory(sim.state),fish)).toBe(1);expect(sim.count('scrap')).toBe(fish.lots/2*fish.price);
    const scrap=sim.count('scrap'),cloth=OFFERS.get('sell-cloth')!;expect(trade(sim.state,cloth,{...p,give:(i,n)=>i==='cloth'?false:p.give(i,n)})).toBe('full');expect(sim.count('scrap')).toBe(scrap);expect(lotsLeft(postMemory(sim.state),cloth)).toBe(cloth.lots);
  });
  it('warns once, then breaks the peace for five minutes; the save keeps it and refuses nonsense',()=>{
    const {state}=start();expect(breakPeace(state)).toBe('warned');expect(isHostile(state)).toBe(false);state.elapsed+=20;expect(breakPeace(state)).toBe('hostile');expect(isHostile(state)).toBe(true);expect(validateGameState(state)).toBe(true);
    state.elapsed+=POST_RULES.HOSTILE+1;expect(isHostile(state)).toBe(false);expect(breakPeace(state)).toBe('warned');state.elapsed+=POST_RULES.WARNED+1;expect(breakPeace(state)).toBe('warned');
    for(const bad of [{next:-1},{next:NaN},{next:1e9},{next:1,used:{x:-2}},{next:1,hostile:1e8},[]])expect(validateGameState({...state,progression:{...state.progression!,outpost:bad as never}})).toBe(false);
  });
  it('keeps public machines out of the count of the player and in the save',()=>{const s=createStation('outpost-repairBench','repairBench',{x:0,y:1,z:0});s.public=true;expect(validateStations([s])).toBe(true);expect(validateStations([{...s,public:1 as never}])).toBe(false);});
});
describe('peace inside the walls',()=>{
  const setup=()=>{const {state}=start(),notes:string[]=[],shots:boolean[]=[],site={id:'outpost-22',kind:22,x:100,y:5,z:50,yaw:.7},host:OutpostHost={scene:new THREE.Scene(),interactions:new InteractionSystem(),wildlife:{figure:()=>null} as never,state:()=>state,cs:()=>false,key:()=>'E',notify:(_,en)=>{notes.push(en);},sound:()=>{},open:()=>{},save:()=>{},clear:()=>true,eye:()=>state.player.position,talk:()=>({ready:false,busy:false,offers:false,hurt:false,night:false,storm:false,rain:false,ship:false}),say:()=>{},shoot:(_,hit)=>{shots.push(hit);}};return{state,notes,shots,site,service:new OutpostService(site,host)};};
  it('holds the weapon of the player inside, not outside, and opens fire only after the second try',()=>{
    const {state,service,site,notes}=setup();state.player.position={x:site.x,y:5,z:site.z};expect(service.shelters(state.player.position)).toBe(true);expect(service.holdsFire({x:site.x+60,y:5,z:site.z})).toBe(false);
    expect(service.holdsFire(state.player.position)).toBe(true);state.elapsed+=5;expect(service.holdsFire(state.player.position)).toBe(true);expect(isHostile(state)).toBe(true);expect(service.shelters(state.player.position)).toBe(false);expect(service.holdsFire(state.player.position)).toBe(false);expect(notes).toHaveLength(2);service.dispose();
  });
  it('forbids building within forty metres and puts animals out through the nearest wall',()=>{
    const {service,site}=setup();expect(service.forbidsBuilding({x:site.x+50,z:site.z})).toBe(true);expect(service.forbidsBuilding({x:site.x+90,z:site.z})).toBe(false);
    for(let i=0;i<40;i++){const p={x:site.x+Math.cos(i)*i*.4,y:5,z:site.z+Math.sin(i)*i*.4};expect(service.keepOut(p)).toBe(true);expect(service.inside(p,1)).toBe(false);expect(service.keepOut(p)).toBe(false);}service.dispose();
  });
});
