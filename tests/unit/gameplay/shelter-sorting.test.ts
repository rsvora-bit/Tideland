import {describe,expect,it} from 'vitest';
import {seededRandom} from '../../../src/audio/spatial';
import type {ItemId,ItemStack,PieceType,ResourceNode,Structure} from '../../../src/core/types';
import {quickStack,sortStacks} from '../../../src/inventory/sorting';
import {ITEMS} from '../../../src/items/definitions';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {coldLeft} from '../../../src/survival/comfort';
import {RENEWAL,treeGrowth,updateRenewal} from '../../../src/survival/renewal';
import {OPEN_AIR,shelterAt} from '../../../src/survival/shelter';
import {createStation} from '../../../src/survival/stations';

const at=(id:string,pieceType:PieceType,y=0,grade:'wood'|'stone'|'metal'='wood'):Structure=>({id,pieceType,position:{x:0,y,z:0},rotation:0,health:250,createdAt:0,grade});
const me={x:0,y:.5,z:0};
/** Free way with walls on the given sides: 0 = +z, 1 = +x, 2 = -z, 3 = -x. */
const walls=(...sides:number[])=>(_from:unknown,dx:number,dz:number,max:number)=>{const side=Math.round(Math.atan2(dx,dz)/(Math.PI/2)+4)%4;return sides.includes(side)?1.5:max;};
describe('shelter',()=>{
  it('tells open, roofed and closed places apart and counts one missing wall',()=>{
    const roof=[at('r','roof',3.28,'metal')],no=()=>false;
    expect(shelterAt(me,[],no,walls(0,1,2,3))).toBe(OPEN_AIR);
    const shed=shelterAt(me,roof,no,walls()),three=shelterAt(me,roof,no,walls(0,1,2)),room=shelterAt(me,roof,no,walls(0,1,2,3));
    expect([shed.roof,shed.closed,shed.cover]).toEqual([true,0,'metal']);expect(room.closed).toBe(1);expect(three.closed).toBeGreaterThan(.5);expect(three.closed).toBeLessThan(1);
  });
  it('hears the lowest roof and looks up through a hatch opening',()=>{
    expect(shelterAt(me,[at('a','floor',3,'stone'),at('b','roof',6,'metal')],()=>false,walls()).cover).toBe('stone');
    expect(shelterAt(me,[at('h','hatchFloor',3)],()=>false,walls()).roof).toBe(false);
  });
  it('makes a closed hut with a burning stove safe in the hardest cold and leaves the open air deadly',()=>{
    const stove=createStation('s','campStove',{x:1,y:0,z:0});stove.inventory[0]={itemId:'wood',count:5};stove.inventory[1]={itemId:'rawMeat',count:3};stove.active=true;
    const open=coldLeft([],me,false),shed=coldLeft([],me,true,0),hut=coldLeft([],me,true,1),warm=coldLeft([stove],me,true,1);
    expect(open).toBe(1);expect(shed).toBeLessThan(open);expect(hut).toBeLessThan(shed);expect(warm).toBeLessThan(.18);
  });
});
describe('chests',()=>{
  const kinds=(Object.keys(ITEMS) as ItemId[]).filter((_,i)=>i%4===0),random=seededRandom(20);
  const sum=(...lists:(ItemStack|null)[][])=>{const out:Record<string,number>={};for(const list of lists)for(const s of list)if(s){expect(s.count).toBeGreaterThan(0);expect(s.count).toBeLessThanOrEqual(ITEMS[s.itemId].maxStack);out[s.itemId]=(out[s.itemId]??0)+s.count;}return Object.fromEntries(Object.entries(out).sort());};
  const fill=(n:number)=>Array.from({length:n},()=>{if(random()<.4)return null;const itemId=kinds[Math.floor(random()*kinds.length)]!,max=ITEMS[itemId].maxStack;return {itemId,count:1+Math.floor(random()*max),...(max===1&&random()<.5?{condition:Math.floor(random()*50)}:{})} as ItemStack;});
  it('neither loses nor doubles anything in 10,000 rounds of stacking and sorting',()=>{
    for(let round=0;round<200;round++){const pack=fill(24);let box=fill(36);const before=sum(pack,box),hand=Math.floor(random()*6),held=JSON.stringify(pack[hand]);for(let i=0;i<50;i++){if(random()<.5)quickStack(pack,box,hand);else box=sortStacks(box);}expect(sum(pack,box)).toEqual(before);expect(JSON.stringify(pack[hand])).toBe(held);expect(box).toHaveLength(36);}
  });
  it('keeps the wear of every tool and puts the same content into the same order',()=>{
    const list:(ItemStack|null)[]=[{itemId:'wood',count:10},null,{itemId:'hatchet',count:1,condition:12},{itemId:'wood',count:995},{itemId:'hatchet',count:1,condition:90}],sorted=sortStacks(list);
    expect(sorted.filter(s=>s?.itemId==='hatchet').map(s=>s!.condition)).toEqual([90,12]);expect(sorted.filter(s=>s?.itemId==='wood').map(s=>s!.count)).toEqual([1000,5]);expect(sortStacks([...list].reverse())).toEqual(sorted);
  });
});
describe('trees and ores',()=>{
  const node=(id:string,kind:ResourceNode['kind'],x=0):ResourceNode=>({id,kind,position:{x,y:0,z:0},scale:1,rotation:0,capacity:400,remaining:0});
  it('come back whole after their time, out of sight and never beside a base',()=>{
    const {state}=new GameSimulation(3,{x:0,y:0,z:0}),nodes=[node('t','tree'),node('o','metal',40),node('home','tree',80)],far={x:0,y:0,z:300};for(const n of nodes)state.nodeChanges[n.id]=0;
    state.structures.push({...at('w','wall'),position:{x:84,y:0,z:0}});expect(updateRenewal(state,nodes,[],far).solids).toEqual([]);
    state.elapsed+=RENEWAL.TREE_SECONDS;expect(updateRenewal(state,nodes,[],{x:5,y:0,z:0}).solids).toEqual([]);
    expect(updateRenewal(state,nodes,[],far).solids.map(n=>n.id)).toEqual(['t','o']);expect(nodes.map(n=>n.remaining)).toEqual([400,400,0]);expect(state.nodeChanges).toEqual({home:0});
    state.structures.length=0;expect(updateRenewal(state,nodes,[],far).solids.map(n=>n.id)).toEqual(['home']);
  });
  it('grow in stages worked out from the time of felling, the same after every load, and never inside a claim',()=>{
    const {state}=new GameSimulation(3,{x:0,y:0,z:0}),nodes=[node('t','tree'),node('claimed','tree',200)],far={x:0,y:0,z:400};for(const n of nodes)state.nodeChanges[n.id]=0;state.elapsed=100;
    state.progression={version:1,stations:[createStation('core','homesteadCore',{x:230,y:0,z:0})],weather:state.progression?.weather} as typeof state.progression;updateRenewal(state,nodes,[],far);
    const sizes:number[]=[];for(let i=0;i<6;i++){state.elapsed+=RENEWAL.TREE_SECONDS/6-1;const loaded=JSON.parse(JSON.stringify(state)) as typeof state,now=updateRenewal(state,nodes,[],far).growing,again=updateRenewal(loaded,nodes,[],far).growing;expect(again).toEqual(now);sizes.push(now.find(g=>g.id==='t')?.size??0);expect(now.find(g=>g.id==='claimed')?.size??0).toBe(0);}
    expect(sizes).toEqual([0,0,.3,.3,.62,.62]);state.elapsed+=20*3600;expect(updateRenewal(state,nodes,[],far).solids.map(n=>n.id)).toEqual(['t']);expect(state.nodeChanges).toEqual({claimed:0});expect(treeGrowth(0)).toBe(0);
  });
  it('need only a time per felled tree in the save',()=>{
    const {state}=new GameSimulation(3,{x:0,y:0,z:0}),before=JSON.stringify(state).length,nodes=Array.from({length:1000},(_,i)=>node(`tree-${i}`,'tree',i));for(const n of nodes)state.nodeChanges[n.id]=0;updateRenewal(state,nodes,[],{x:0,y:0,z:900});expect(JSON.stringify(state).length-before).toBeLessThan(100_000);
  });
});
