import * as THREE from 'three';
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {BATTERY,tickPower} from '../../../src/survival/power';
import {fillPoiLoot} from '../../../src/survival/economy';
import {createStation,validateStations,type Station} from '../../../src/survival/stations';
import {newRailway,STORE_ROOM,validTrain,type RailState} from '../../../src/world/train';
import {clearCombatLines,combatLines,combatLog,COMBAT_LINES,noteHit} from '../../../src/combat/combatLog';
import {resolveDamage,type DamagePacket} from '../../../src/combat/damage';
import {farSight} from '../../../src/ui/farSight';
import {secondCrouch,SECOND_CROUCH} from '../../../src/input/Input';
import {DEFAULT_KEYBINDS} from '../../../src/config/balance';
import {StationRenderer} from '../../../src/survival/StationRenderer';
import {ITEMS} from '../../../src/items/definitions';

const at=(x:number,z=0)=>({x,y:0,z});
describe('power',()=>{
  it('takes the whole load from the banks that hold something, never from an empty share',()=>{
    const full=createStation('full','batteryBank',at(0)),empty=createStation('empty','batteryBank',at(2)),sw=createStation('switch','powerSwitch',at(1)),lamp=createStation('lamp','lamp',at(3));full.level=.5;empty.level=0;sw.active=true;lamp.active=true;
    const stations=[full,empty,sw,lamp],alone=createStation('alone','batteryBank',at(0));alone.level=.5;const only=[alone,{...sw,id:'s2'},{...lamp,id:'l2'}] as Station[];
    tickPower(stations,10,{wind:0,sun:0,rain:0} as never);tickPower(only,10,{wind:0,sun:0,rain:0} as never);
    expect(full.level).toBeLessThan(.5);expect(full.level).toBeCloseTo(alone.level!,10);expect(empty.level).toBe(0);expect(BATTERY.CAPACITY).toBeGreaterThan(0);});
});
describe('loot',()=>{
  it('counts only what found room: a full box still gets its signature salvage replaced by nothing wrong',()=>{
    const box=createStation('box','loot',at(0));box.inventory=box.inventory.map(()=>null);fillPoiLoot(box,5,'poor' as never,()=>0);const first=box.inventory.filter(Boolean).length;expect(first).toBeGreaterThan(0);
    const full=createStation('full','loot',at(0));full.inventory=full.inventory.map(()=>({itemId:'plan' as const,count:1}));const before=JSON.stringify(full.inventory);fillPoiLoot(full,5,'poor' as never,()=>0);expect(JSON.stringify(full.inventory)).toBe(before);
    for(const slot of box.inventory)if(slot)expect(slot.count).toBeLessThanOrEqual(ITEMS[slot.itemId].maxStack);});
});
describe('saved goods',()=>{
  const line={points:Array.from({length:200},(_,i)=>({x:Math.sin(i/100*Math.PI)*100,y:5,z:Math.cos(i/100*Math.PI)*100})),bed:Array(200).fill('ground'),length:800,stops:[],portals:[],crossings:[],sidings:[{from:100,to:200,stop:0,side:1}]} as never;
  const broken=(change:(s:RailState)=>void)=>{const s=JSON.parse(JSON.stringify(newRailway(line))) as RailState;change(s);return validTrain(s);};
  it('refuses goods that are not items and a store over its room, and keeps every honest train',()=>{
    expect(broken(()=>{})).toBe(true);expect(broken(s=>{s.store={wood:STORE_ROOM};})).toBe(true);expect(broken(s=>{s.store={};})).toBe(true);
    expect(broken(s=>{s.store={wood:STORE_ROOM,stone:1};})).toBe(false);expect(broken(s=>{s.store={gold:1} as never;})).toBe(false);expect(broken(s=>{s.store=[] as never;})).toBe(false);
    const car=(s:RailState)=>s.rakes.flatMap(r=>r.cars).find(c=>c.cargo)!;expect(broken(s=>{car(s).cargo={constructor:1} as never;})).toBe(false);expect(broken(s=>{car(s).cargo={wood:5};})).toBe(true);expect(broken(s=>{car(s).cargo={wood:0};})).toBe(false);});
  it('checks the rounds of guns lying in stations like those in the pack',()=>{
    const box=(loadedAmmo:unknown,itemId='salvageRevolver')=>{const s=createStation('box','storage',at(0));s.inventory[0]={itemId,count:1,loadedAmmo} as never;return validateStations([s]);};
    expect(box(6)).toBe(true);expect(box(0)).toBe(true);expect(box(undefined)).toBe(true);expect(box(7)).toBe(false);expect(box(-1)).toBe(false);expect(box(1.5)).toBe(false);expect(box(1,'wood')).toBe(false);});
  it('keeps lost packs of both sizes',()=>{for(const n of [30,42]){const s=createStation('bag','deathbag',at(0));s.inventory=Array(n).fill(null);s.createdAt=1;expect(validateStations([s])).toBe(true);}const s=createStation('bag','deathbag',at(0));s.inventory=Array(31).fill(null);s.createdAt=1;expect(validateStations([s])).toBe(false);});
});
describe('combat log',()=>{
  beforeEach(clearCombatLines);const hit=(health:number,p:DamagePacket)=>resolveDamage(health,100,p);
  it('lists hits, joins the cold into one line and forgets the oldest',()=>{
    noteHit('you',hit(100,{amount:20,type:'melee',sourceId:'wolf'}),1);noteHit('islandWolf',hit(30,{amount:34,type:'projectile',sourceId:'player-arrow'}),2);
    for(let i=0;i<50;i++)noteHit('you',hit(80,{amount:.1,type:'cold',sourceId:'cold'}),3+i*.1);expect(combatLines()).toHaveLength(3);expect(combatLines()[2]!.n).toBe(50);
    const text=combatLog(20,false,9);expect(text).toContain('wolf → you');expect(text).toContain('player-arrow → islandWolf');expect(text).toContain('killed');expect(combatLog(1,true,9).split('\n')).toHaveLength(1);
    for(let i=0;i<100;i++)noteHit('you',hit(100,{amount:1,type:'melee',sourceId:'x'}),20);expect(combatLines()).toHaveLength(COMBAT_LINES);clearCombatLines();expect(combatLog()).toBe('No hits yet.');});
});
describe('hands and eyes',()=>{
  it('crouches with C unless the player gave C other work',()=>{expect(secondCrouch(DEFAULT_KEYBINDS)).toEqual({of:'ControlLeft',also:SECOND_CROUCH});expect(secondCrouch({...DEFAULT_KEYBINDS,map:'KeyC'})).toBeNull();expect(secondCrouch({...DEFAULT_KEYBINDS,crouch:'KeyZ'})!.of).toBe('KeyZ');});
  it('gives the place of what can be marked and none for an animal',()=>{const see=(mark?:boolean)=>farSight([{name:'A',at:{x:200,y:0,z:5},size:9,look:2,...(mark?{mark}:{})}],{x:0,y:2,z:0},{x:1,y:0,z:0},()=>-5);expect(see(true)!.at).toEqual({x:200,y:0,z:5});expect(see()!.at).toBeUndefined();});
  it('draws the ring as far as it reaches',()=>{vi.stubGlobal('document',{createElement:()=>({getContext:()=>null,style:{}})});const show=StationRenderer.prototype.showLinks,reach=(radius?:number)=>{const links=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial()),self={linkKey:'',links,group:{parent:null}};show.call(self as never,{x:0,y:0,z:0},[],()=>0,radius);links.geometry.computeBoundingBox();return links.geometry.boundingBox!.max.x;};expect(reach()).toBeCloseTo(11,0);expect(reach(42)).toBeCloseTo(42,0);vi.unstubAllGlobals();});
});
