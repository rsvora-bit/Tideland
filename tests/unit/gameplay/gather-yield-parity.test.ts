import {describe,expect,it} from 'vitest';
import {GATHERING} from '../../../src/config/gameplay';
import type {ItemId,ResourceNode} from '../../../src/core/types';
import {GameSimulation} from '../../../src/simulation/GameSimulation';

const expectedRockYield:Record<ResourceNode['kind'],number>={tree:18,wood:35,stone:14,metal:8,sulfur:6,hqmetal:2,fiber:25,berries:4,herbs:3,mushroom:2,pebbles:8,sticks:10,orebits:3,mint:2};
const expectedItem:Record<ResourceNode['kind'],ItemId>={tree:'wood',wood:'wood',stone:'stone',metal:'ore',sulfur:'sulfurOre',hqmetal:'hqMetalOre',fiber:'fiber',berries:'berries',herbs:'herbs',mushroom:'mushroom',pebbles:'stone',sticks:'wood',orebits:'ore',mint:'herbs'};

describe('gather yield parity',()=>{
  it('keeps the normal rock-tool yield and inventory delta for every resource kind',()=>{
    for(const kind of Object.keys(GATHERING) as ResourceNode['kind'][]){
      const simulation=new GameSimulation(731942,{x:0,y:2,z:4});
      const node:ResourceNode={id:`yield-${kind}`,kind,position:{x:0,y:1,z:0},capacity:1000,remaining:1000,rotation:0,scale:1};
      const before=simulation.count(expectedItem[kind]),result=simulation.gather(node);
      expect(result,`${kind} gather result`).toEqual({amount:expectedRockYield[kind],depleted:false});
      expect(simulation.count(expectedItem[kind])-before,`${kind} inventory delta`).toBe(expectedRockYield[kind]);
      expect(simulation.state.nodeChanges[node.id],kind).toBe(1000-expectedRockYield[kind]);
    }
  });
  it.each([
    ['tree',18,27],['stone',14,21],['metal',8,12],['sulfur',6,9],['hqmetal',2,3],
  ] as const)('preserves the 50 percent weak-spot bonus for %s', (kind,base,weak)=>{
    const simulation=new GameSimulation(731942,{x:0,y:2,z:4});
    const node:ResourceNode={id:`weak-${kind}`,kind,position:{x:0,y:1,z:0},capacity:1000,remaining:1000,rotation:0,scale:1};
    expect(simulation.gather(node).amount).toBe(base);
    expect(simulation.gather(node,true).amount).toBe(weak);
  });
});
