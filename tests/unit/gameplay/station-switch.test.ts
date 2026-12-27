import {describe,expect,it} from 'vitest';
import {MAKING_STATIONS,STATION_AT_HAND,STATION_KNOWN,stationChoices} from '../../../src/crafting/stationSwitch';
import {ITEMS} from '../../../src/items/definitions';
import type {StationKind} from '../../../src/survival/stations';

const at=(id:string,kind:StationKind,x:number,y=0)=>({id,kind,position:{x,y,z:0}}),here={x:0,y:0,z:0};
describe('station switch in crafting',()=>{
  it('offers the nearest station of each kind and puts the ones at hand first',()=>{
    const found=stationChoices([at('far','furnace',30),at('near','furnace',2),at('bench','workbench1',1),at('rack','dryingRack',12)],here);
    expect(found.map(x=>x.id)).toEqual(['bench','near','rack']);expect(found.map(x=>x.atHand)).toEqual([true,true,false]);
  });
  it('keeps to what makes something and to this place',()=>{
    expect(stationChoices([at('chest','storage',1),at('box','loot',1),at('old','furnace',STATION_KNOWN+1)],here)).toEqual([]);
  });
  it('does not open a station on another floor or out of reach',()=>{
    expect(stationChoices([at('above','furnace',0,STATION_AT_HAND+.1)],here)[0]!.atHand).toBe(false);
  });
  it('has a name and picture for every station',()=>{for(const kind of MAKING_STATIONS)expect(ITEMS[kind],kind).toBeDefined();});
});
