import {describe,expect,it} from 'vitest';
import {CONSUMABLES} from '../../../src/config/gameplay';
import {ITEMS} from '../../../src/items/definitions';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {cookRecipe,WATER_SOURCES} from '../../../src/survival/cooking';
import {PROCESSING,stationStatus,tickStation,validateStations,type Station} from '../../../src/survival/stations';

const fire=(wood:number,pouches:number):Station=>({id:'f',kind:'campfire',position:{x:0,y:0,z:0},rotation:0,active:true,job:null,inventory:[wood?{itemId:'wood',count:wood}:null,pouches?{itemId:'seaWater',count:pouches}:null,null]});
describe('sea water',()=>{
  it('is not drinkable and is no ingredient of a meal',()=>{expect((CONSUMABLES as Record<string,unknown>).seaWater).toBeUndefined();expect(ITEMS.seaWater.consumable).toBeFalsy();expect((WATER_SOURCES as readonly string[]).includes('seaWater')).toBe(false);});
  it('fills an empty pouch and is poured out for better water',()=>{const s=new GameSimulation(1,{x:0,y:0,z:0});s.state.inventory[0]={itemId:'emptyCanteen',count:1};expect(s.fillPouch(0,'seaWater')).toBe(true);expect(s.state.inventory[0]).toEqual({itemId:'seaWater',count:1});expect(s.fillPouch(0,'seaWater')).toBe(false);expect(s.fillPouch(0)).toBe(true);expect(s.state.inventory[0]).toEqual({itemId:'canteen',count:1});});
  it('boils on a fire for two wood and 24 seconds',()=>{const s=fire(5,2);tickStation(s,23.9);expect(s.inventory[2]).toBeNull();expect(validateStations([JSON.parse(JSON.stringify(s))])).toBe(true);tickStation(s,.2);expect(s.inventory[2]).toEqual({itemId:'canteen',count:1});tickStation(s,PROCESSING.boil.seconds);expect(s.inventory[2]).toEqual({itemId:'canteen',count:2});expect(s.inventory[1]).toBeNull();expect(validateStations([s])).toBe(true);});
  it('does not boil with one piece of wood',()=>{const s=fire(1,1);expect(stationStatus(s)).toBe('BLOCKED_NO_FUEL');tickStation(s,60);expect(s.inventory[1]).toEqual({itemId:'seaWater',count:1});expect(s.inventory[0]).toEqual({itemId:'wood',count:1});});
  it('two pouches boil on a field kitchen',()=>{expect(cookRecipe('boiledSea')).toMatchObject({inputs:[['seaWater',2]],output:'canteen',amount:2});});
});
