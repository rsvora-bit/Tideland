import {describe,expect,it} from 'vitest';
import {createStation,type StationKind} from '../../../src/survival/stations';
import {POWER_RANGE,isElectric,powerNetworks,wiredTo} from '../../../src/survival/power';
const at=(id:string,kind:StationKind,x:number)=>createStation(id,kind,{x,y:0,z:0});
describe('power links shown while placing',()=>{
  it('joins a switch with everything electric in reach and nothing else',()=>{
    const all=[at('s','powerSwitch',0),at('g','generator',POWER_RANGE),at('far','lamp',POWER_RANGE+.01),at('l','wallLamp',-3),at('b','batteryBank',4),at('box','storage',1),at('s2','powerSwitch',5)];
    expect(wiredTo('powerSwitch',all[0]!.position,all).map(s=>s.id)).toEqual(['g','l','b']);expect(wiredTo('lamp',{x:1,y:0,z:0},all).map(s=>s.id)).toEqual(['s','s2']);expect(wiredTo('storage',{x:0,y:0,z:0},all)).toEqual([]);expect(isElectric('campfire')).toBe(false);
  });
  it('promises exactly what the network then joins',()=>{
    const all=[at('s','powerSwitch',0),...Array.from({length:30},(_,i)=>at(`l${i}`,i%3?'lamp':'solarPanel',i-15))];all[0]!.active=true;
    expect(wiredTo('powerSwitch',all[0]!.position,all).map(s=>s.id).sort()).toEqual(powerNetworks(all)[0]!.members.map(s=>s.id).sort());
  });
});
