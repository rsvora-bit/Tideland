import {describe,expect,it} from 'vitest';
import {createStation,type StationKind} from '../../../src/survival/stations';
import {POWER_RANGE,isElectric,networkOf,powerNetworks,wiredTo} from '../../../src/survival/power';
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
  it('tells a switch and everything it joins the same watts, and nothing while it is off',()=>{
    const all=[at('s','powerSwitch',0),at('sun','solarPanel',5),at('l','lamp',-3),at('b','batteryBank',4),at('alone','lamp',60)];all[0]!.active=true;all[1]!.level=1;all[3]!.level=.5;
    const net=networkOf(all[0]!,all)!;expect([net.supply,net.load,net.live]).toEqual([50,5,true]);for(const s of all.slice(1,4))expect(networkOf(s,all)!.supply).toBe(50);
    expect(networkOf(all[4]!,all)).toBeNull();all[0]!.active=false;expect(all.map(s=>networkOf(s,all))).toEqual([null,null,null,null,null]);
  });
});
