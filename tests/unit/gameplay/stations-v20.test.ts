import {describe,expect,it} from 'vitest';
import {createStation,poweredHomesteadIds,poweredLampIds,tickStation,validateStations,type Station,type StationKind} from '../../../src/survival/stations';
import {BATTERY,powerNetworks,solarOutput,tickPower,windOutput,type PowerAir} from '../../../src/survival/power';
import {coldLeft,ladderAt,sleepHours} from '../../../src/survival/comfort';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import type {ItemId} from '../../../src/core/types';

const at=(x:number,z=0,y=2)=>({x,y,z}),stack=(itemId:ItemId,count:number)=>({itemId,count});let n=0;
const make=(kind:StationKind,x:number,z=0,set:Partial<Station>={})=>Object.assign(createStation(`s-${n++}`,kind,at(x,z)),set);
const noon:PowerAir={hour:12,weather:'clear',elapsed:0},night:PowerAir={hour:0,weather:'fog',elapsed:0};
describe('power',()=>{
  it('needs a running source and a switch that is on',()=>{const g=make('generator',0,0,{active:true}),sw=make('powerSwitch',8,0,{active:true}),lamp=make('lamp',16),wall=make('wallLamp',15),core=make('homesteadCore',14),far=make('lamp',40),all=[g,sw,lamp,wall,core,far];
    expect(poweredLampIds(all).size).toBe(0);g.inventory[0]=stack('wood',1);expect(poweredLampIds(all)).toEqual(new Set([lamp.id,wall.id]));expect(poweredHomesteadIds(all)).toEqual(new Set([core.id]));sw.active=false;expect(poweredLampIds(all).size).toBe(0);});
  it('sun follows the day and wind follows the weather',()=>{expect(solarOutput(noon)).toBe(1);expect(solarOutput({...noon,hour:23})).toBe(0);expect(solarOutput({...noon,weather:'storm'})).toBeLessThan(.2);expect(windOutput({...noon,weather:'storm'},2)).toBeGreaterThan(windOutput(noon,2));expect(windOutput(noon,60)).toBeGreaterThan(windOutput(noon,2));for(let e=0;e<900;e+=7)for(const weather of ['clear','fog','rain','storm'] as const){const v=windOutput({hour:3,weather,elapsed:e},80);expect(v).toBeGreaterThanOrEqual(0);expect(v).toBeLessThanOrEqual(1);}});
  it('charges by day, lights lamps through the night and runs empty in the end',()=>{const all=[make('solarPanel',0),make('powerSwitch',3,0,{active:true}),make('batteryBank',5),make('lamp',7),make('wallLamp',8)],battery=all[2]!;
    for(let t=0;t<600;t+=5)tickPower(all,5,noon);expect(battery.level).toBeGreaterThan(.9);expect(poweredLampIds(all).size).toBe(2);let lit=0;for(let t=0;t<900;t+=5){tickPower(all,5,night);if(poweredLampIds(all).size===2)lit+=5;}expect(lit).toBe(900);for(let t=0;t<BATTERY.CAPACITY/9;t+=5)tickPower(all,5,night);expect(battery.level).toBeLessThan(.01);expect(poweredLampIds(all).size).toBe(0);expect(validateStations(all)).toBe(true);});
  it('redistributes charging away from an almost-full bank without losing surplus',()=>{
    const wheel=make('waterWheel',-3),sw=make('powerSwitch',0,0,{active:true}),nearlyFull=make('batteryBank',3,0,{level:.9995}),halfFull=make('batteryBank',4,0,{level:.5}),lamp=make('lamp',5);
    tickPower([wheel,sw,nearlyFull,halfFull,lamp],1,{...noon,flow:()=>1});
    expect(nearlyFull.level).toBe(1);expect(((halfFull.level??0)-.5)*BATTERY.CAPACITY).toBeCloseTo(46,8);
    expect(((nearlyFull.level??0)-.9995+(halfFull.level??0)-.5)*BATTERY.CAPACITY).toBeCloseTo(55,8);
  });
  it('discharges only stored energy and redistributes a depleted bank share',()=>{
    const sw=make('powerSwitch',0,0,{active:true}),low=make('batteryBank',4,0,{level:.0021}),half=make('batteryBank',5,0,{level:.5}),lamps=Array.from({length:10},(_,i)=>make('lamp',-5+i));
    const before=(low.level!+half.level!)*BATTERY.CAPACITY;tickPower([sw,low,half,...lamps],2,night);const after=(low.level!+half.level!)*BATTERY.CAPACITY;
    expect(low.level).toBe(0);expect(before-after).toBeCloseTo(100,8);expect(half.level).toBeCloseTo(.5-62.2/BATTERY.CAPACITY,8);
  });
  it('turns everything off when a weak source is overloaded',()=>{const all=[make('solarPanel',0,0,{level:.1}),make('powerSwitch',1,0,{active:true}),make('lamp',2),make('lamp',3)];expect(powerNetworks(all)[0]).toMatchObject({supply:5,load:10,live:false});expect(poweredLampIds(all).size).toBe(0);});
});
describe('homestead stations',()=>{
  it('a large furnace does the same work in less time',()=>{const small=make('furnace',0,0,{active:true}),large=make('largeFurnace',0,0,{active:true});small.inventory[0]=stack('ore',100);small.inventory[2]=stack('wood',50);large.inventory[0]=stack('ore',100);large.inventory[6]=stack('wood',50);tickStation(small,32);tickStation(large,32);expect(small.inventory[3]!.count).toBe(40);expect(large.inventory[7]!.count).toBe(100);expect(validateStations([large])).toBe(true);});
  it('a stove cooks like a fire and warms a roofed room best',()=>{const stove=make('campStove',1,0,{active:true}),rug=make('furRug',1);stove.inventory[0]=stack('wood',2);stove.inventory[1]=stack('rawMeat',1);tickStation(stove,13);expect(stove.inventory[2]).toEqual(stack('cookedMeat',1));const open=coldLeft([stove],at(0),false),roof=coldLeft([stove],at(0),true),cosy=coldLeft([stove,rug],at(0),true);expect(open).toBeLessThan(1);expect(roof).toBeLessThan(open);expect(cosy).toBeLessThan(roof);expect(coldLeft([stove],at(20),false)).toBe(1);expect(coldLeft([make('campStove',1)],at(0),false)).toBe(1);});
  it('rain fills a collector',()=>{const g=new GameSimulation(3,at(0)),p=g.state.progression!;p.stations.push(make('rainCollector',3));g.tick(1,false);expect(p.stations.at(-1)!.level??0).toBe(0);p.weather.kind='rain';for(let i=0;i<210;i++)g.tick(1,false);expect(p.stations.at(-1)!.level).toBeCloseTo(.5,1);});
  it('sleep brings morning, hunger and a working furnace, never death',()=>{const g=new GameSimulation(3,at(0));expect(sleepHours(12)).toBe(0);g.state.timeOfDay=12;expect(g.sleep()).toBe(0);g.state.timeOfDay=22;g.state.player.stats.hunger=5;g.state.player.stats.health=50;const f=make('furnace',2,0,{active:true});f.inventory[0]=stack('ore',100);f.inventory[2]=stack('wood',50);g.state.progression!.stations.push(f);expect(g.sleep()).toBeCloseTo(8.5);expect(g.state.timeOfDay).toBeCloseTo(6.5,1);expect(f.inventory[3]!.count).toBe(100);expect(g.state.player.stats.hunger).toBe(5);expect(g.state.player.stats.health).toBeGreaterThanOrEqual(50);});
  it('a repair bench restores fully for half the parts',()=>{const g=new GameSimulation(3,at(0));g.state.inventory[2]={itemId:'bow',count:1,condition:5};g.state.inventory[3]=stack('wood',6);g.state.inventory[4]=stack('fiber',4);expect(g.repairTool(2).reason).toBe('workbench');g.state.progression!.stations.push(make('repairBench',2));expect(g.repairTool(2).ok).toBe(true);expect(g.state.inventory[2]!.condition).toBeGreaterThan(50);expect(g.repairTool(2).reason).toBe('full');expect(g.count('wood')).toBe(0);});
  it('ladders are reached only beside them and below the top',()=>{const l=make('woodenLadder',0);expect(ladderAt([l],at(.5),2.8)).toBe(l);expect(ladderAt([l],at(1.2),2.8)).toBeUndefined();expect(ladderAt([l],at(.2,0,5.2),2.8)).toBeUndefined();});
  it('saves keep signs, levels and a field bed as home, and refuse nonsense',()=>{const g=new GameSimulation(3,at(0)),p=g.state.progression!,bed=make('fieldBed',2),sign=make('woodenSign',4,0,{text:'Domov'});p.stations.push(bed,sign,make('batteryBank',6,0,{level:.5}));p.spawnId=bed.id;expect(validateGameState(structuredClone(g.state))).toBe(true);expect(validateStations([{...sign,text:'x'.repeat(60)}])).toBe(false);expect(validateStations([make('batteryBank',1,0,{level:2})])).toBe(false);expect(validateStations([make('storage',1,0,{level:.5})])).toBe(false);});
});
