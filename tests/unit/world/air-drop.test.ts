import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {ensureProgression} from '../../../src/survival/progression';
import {AIR_DROP,airDropId,airView,callAirDrop,landingAt,releaseAt,resolveAirDrop,updateAirDrop,type AirHost} from '../../../src/survival/airDrop';
import {validateGameState} from '../../../src/save/storage';

const at={x:120,y:14,z:-80},host=(more:Partial<AirHost>={}):AirHost=>({spot:()=>at,settle:p=>p,highest:60,calm:true,...more});
function world(seed=93){const s=new GameSimulation(seed,{x:0,y:5,z:0}).state;s.worldGeneration=5;s.timeOfDay=12;return s;}
const drop=(s:ReturnType<typeof world>)=>ensureProgression(s).airDrop!,sound=(s:ReturnType<typeof world>)=>validateGameState(structuredClone(s));
/** Runs to the moment and returns what happened there. */
const until=(s:ReturnType<typeof world>,t:number,h=host())=>{s.elapsed=t;return updateAirDrop(s,h);};

describe('supplies from the air',()=>{
  it('waits for its time, for daylight and for calm weather',()=>{
    const s=world();expect(updateAirDrop(s,host())).toBeNull();const due=drop(s).nextAt!;expect(due).toBe(s.elapsed+AIR_DROP.FIRST);expect(sound(s)).toBe(true);
    expect(until(s,due-1)).toBeNull();expect(until(s,due+1,host({calm:false}))).toBeNull();s.timeOfDay=2;expect(until(s,due+2)).toBeNull();s.timeOfDay=12;
    expect(until(s,due+3,host({spot:()=>null}))).toBeNull();expect(drop(s).stage).toBe('wait');expect(until(s,due+4)).toBeNull();expect(until(s,due+4+AIR_DROP.RETRY)).toBe('coming');expect(sound(s)).toBe(true);
  });
  it('flies over the island, drops one crate and lands it on the chosen place',()=>{
    const s=world();s.elapsed=50;expect(callAirDrop(s,host())).toBe(true);expect(callAirDrop(s,host())).toBe(false);const e=drop(s),far=airView(e,50);
    expect(Math.hypot(far.plane!.x-at.x,far.plane!.z-at.z)).toBeGreaterThan(1400);expect(far.crate).toBeNull();expect(e.top).toBeGreaterThan(100);
    expect(until(s,releaseAt(e)-.1)).toBeNull();expect(until(s,releaseAt(e))).toBe('falling');expect(sound(s)).toBe(true);const near=airView(e,s.elapsed);expect(Math.hypot(near.plane!.x-near.crate!.x,near.plane!.z-near.crate!.z)).toBeLessThan(1);
    let y=Infinity;for(let t=s.elapsed;t<landingAt(e);t+=1){const c=airView(e,t).crate!;expect(c.y).toBeLessThan(y);y=c.y;}const last=airView(e,landingAt(e)-.001).crate!;expect(Math.hypot(last.x-at.x,last.y-at.y,last.z-at.z)).toBeLessThan(.1);
    expect(ensureProgression(s).stations).toHaveLength(0);expect(until(s,landingAt(e))).toBe('landed');const crate=ensureProgression(s).stations.filter(q=>q.id===airDropId(1));expect(crate).toHaveLength(1);expect(crate[0]!.inventory.some(i=>i?.itemId==='scrap')).toBe(true);expect(airView(e,s.elapsed).smoke).toBe(1);expect(sound(s)).toBe(true);
  });
  it('goes on after a save in the middle of the flight and never doubles the crate',()=>{
    const s=world();callAirDrop(s,host());const copy=structuredClone(s),e=drop(s);until(s,releaseAt(e));until(s,landingAt(e));until(s,landingAt(e)+1);
    const f=drop(copy);until(copy,releaseAt(f)+3);const later=structuredClone(copy);until(later,landingAt(drop(later)));until(later,landingAt(drop(later))+5);
    const crates=(q:typeof s)=>ensureProgression(q).stations.filter(x=>x.id.startsWith('event-air-drop'));expect(crates(later)).toHaveLength(1);expect(crates(later)[0]!.inventory).toEqual(crates(s)[0]!.inventory);
  });
  it('ends when the crate is emptied, or when nobody came',()=>{
    const s=world();callAirDrop(s,host());const e=drop(s);until(s,releaseAt(e));until(s,landingAt(e));expect(resolveAirDrop(s,'station-1')).toBe(false);const taken=structuredClone(s);
    ensureProgression(taken).stations=[];expect(resolveAirDrop(taken,airDropId(1))).toBe(true);expect(drop(taken).stage).toBe('wait');expect(drop(taken).nextAt!-taken.elapsed).toBeGreaterThanOrEqual(AIR_DROP.REST);expect(sound(taken)).toBe(true);
    const end=landingAt(e)+AIR_DROP.LIFE;s.player.position={x:at.x+10,y:14,z:at.z};expect(until(s,end+1)).toBeNull();s.player.position={x:0,y:5,z:0};expect(until(s,end+2)).toBe('gone');expect(ensureProgression(s).stations).toHaveLength(0);expect(sound(s)).toBe(true);
  });
  it('refuses a save whose crate and event disagree',()=>{const s=world();callAirDrop(s,host());const e=drop(s);until(s,releaseAt(e));until(s,landingAt(e));ensureProgression(s).stations=[];expect(sound(s)).toBe(false);});
});
