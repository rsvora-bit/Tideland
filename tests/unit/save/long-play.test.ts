import {afterEach,describe,expect,it,vi} from 'vitest';
import {SAVE} from '../../../src/config/gameplay';
import type {ResourceNode} from '../../../src/core/types';
import {listSaveSlots,saveGame,validateGameState} from '../../../src/save/storage';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {layDrop} from '../../../src/simulation/drops';
import {playLong} from '../../fixtures/longPlay';

const fresh=()=>new GameSimulation(731942,{x:0,y:4,z:0}).state;
const storage=()=>{const kept=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>void kept.set(k,v),removeItem:(k:string)=>void kept.delete(k)});return kept;};
afterEach(()=>vi.unstubAllGlobals());
describe('a long game',()=>{
  it('keeps the save valid although the game lays more on the ground than a save may hold',()=>{
    const state=fresh();for(let i=0;i<SAVE.MAX_DROPS*3;i++)layDrop(state,{itemId:'arrow',count:1},{x:i,y:1,z:0});
    expect(state.drops.length).toBe(SAVE.MAX_DROPS);expect(validateGameState(state)).toBe(true);
    expect(state.drops.reduce((n,d)=>n+d.stack.count,0),'no arrow is lost').toBe(SAVE.MAX_DROPS*3);
  });
  it('never merges worn things and gives up the oldest only when nothing fits together',()=>{
    const state=fresh();for(let i=0;i<SAVE.MAX_DROPS;i++)layDrop(state,{itemId:'hatchet',count:1,condition:5},{x:i,y:1,z:0});const second=state.drops[1]!.id;layDrop(state,{itemId:'arrow',count:1},{x:0,y:1,z:0});
    expect(state.drops.length).toBe(SAVE.MAX_DROPS);expect(state.drops[0]!.id).toBe(second);expect(state.drops.at(-1)!.stack.itemId).toBe('arrow');expect(state.drops.filter(d=>d.stack.itemId==='hatchet').every(d=>d.stack.count===1)).toBe(true);
  });
  it('stops growing with what grows back',()=>{
    const nodes=Array.from({length:900},(_,i):ResourceNode=>({id:`node-${i}`,kind:(['tree','stone','fiber','berries'] as const)[i%4]!,position:{x:(i%30)*45-650,y:4,z:Math.floor(i/30)*45-650},scale:1,rotation:0,capacity:100,remaining:100}));
    const {rows}=playLong(fresh(),nodes,[],[],[10,20,40],1000);expect(rows.every(r=>r.valid)).toBe(true);expect(rows[2]!.counts.taken).toBeLessThan(rows[0]!.counts.taken!*1.5);expect(rows[2]!.parts.all).toBeLessThan(rows[0]!.parts.all!*1.35);
  },60000);
  it('lists the slots from what is really stored, also when another tab changed them',()=>{
    const kept=storage(),state=fresh();state.elapsed=100;expect(saveGame(state,2)).toBe(true);expect(listSaveSlots()[1]).toMatchObject({exists:true,elapsed:100});
    const key=[...kept.keys()].find(k=>k.endsWith(':2'))!,other=JSON.parse(kept.get(key)!);other.state.elapsed=777;kept.set(key,JSON.stringify(other));expect(listSaveSlots()[1]).toMatchObject({exists:true,elapsed:777});
    kept.set(key,'{broken');expect(listSaveSlots()[1]).toEqual({slot:2,exists:false});kept.delete(key);expect(listSaveSlots()[1]).toEqual({slot:2,exists:false});
  });
});
