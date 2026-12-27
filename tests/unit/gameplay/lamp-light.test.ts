import {describe,expect,it} from 'vitest';
import {LAMP_REACH,LampLights} from '../../../src/survival/lampLight';
const row=(at:number)=>Array.from({length:30},(_,i)=>({id:`${i}`,item:i,distance:Math.abs(i*3-at)}));
const lit=(l:LampLights<number>,lamps:ReturnType<typeof row>,seconds:number)=>new Map(l.update(lamps,seconds).filter(x=>x!==null).map(x=>[x.item,x.strength]));
describe('light of lamps in a large base',()=>{
  it('gives the lights to the nearest lamps and never more than there are',()=>{
    const l=new LampLights<number>(2);let now=new Map<number,number>();for(let i=0;i<60;i++)now=lit(l,row(60.4),1/60);expect([...now.keys()].sort()).toEqual([20,21]);expect([...now.values()]).toEqual([1,1]);
    for(let i=0;i<120;i++)now=lit(l,row(10),1/60);expect([...now.keys()].sort()).toEqual([3,4]);expect(lit(l,row(200),1).size).toBeLessThanOrEqual(2);expect(LAMP_REACH).toBe(18);
  });
  it('keeps lamps at the same distance lit',()=>{
    const l=new LampLights<number>(2),ring=row(0).map(x=>({...x,distance:4}));let now=lit(l,ring,1);now=lit(l,ring,1);expect([...now.values()]).toEqual([1,1]);
  });
  it('never switches a burning lamp at once while the player walks past',()=>{
    const l=new LampLights<number>(2);let before=new Map<number,number>();for(let at=0;at<80;at+=7.1/60){const now=lit(l,row(at),1/60);for(const id of new Set([...now.keys(),...before.keys()]))expect(Math.abs((now.get(id)??0)-(before.get(id)??0))).toBeLessThan(.06);before=now;}
  });
  it('goes dark at once when the lamp itself is switched off',()=>{const l=new LampLights<number>(2);lit(l,row(0),1);expect(lit(l,[],1/60).size).toBe(0);});
});
