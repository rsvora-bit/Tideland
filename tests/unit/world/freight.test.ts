import {describe,expect,it} from 'vitest';
import {cargoLayout,cargoSolids,canLoad,isFreight,loadCargo,STORE_ROOM,storeOf,transfer,unloadCargo} from '../../../src/world/freight';
import {ITEMS} from '../../../src/items/definitions';
import {STOCK,VEHICLES,type VehicleKind} from '../../../src/world/rollingStock';
import {loadOf,massOf,putIn,validTrain,type Car,type RailState} from '../../../src/world/train';
import {itemCount,type InventorySlots} from '../../../src/inventory/inventory';

const car=(kind:VehicleKind,cargo:Car['cargo']={}):Car=>({id:1,kind,flip:false,aside:-1,cargo}),pack=(...s:InventorySlots):InventorySlots=>[...s,...Array(6-s.length).fill(null)];
describe('freight',()=>{
  it('moves goods without making or losing any',()=>{
    const p=pack({itemId:'wood',count:120},{itemId:'stone',count:50}),c=car('flat');
    for(const [item,n,load] of [['wood',100,true],['stone',1e6,true],['wood',30,false],['wood',1e6,true],['stone',7,false]] as const){if(load)loadCargo(p,c,item,n);else unloadCargo(p,c,item,n);expect(itemCount(p,'wood')+(c.cargo!.wood??0)).toBe(120);expect(itemCount(p,'stone')+(c.cargo!.stone??0)).toBe(50);}
    expect(c.cargo).toEqual({wood:120,stone:43});
  });
  it('stops at the room of the wagon and of the pack',()=>{
    const p=pack({itemId:'fuel',count:ITEMS.fuel.maxStack}),tank=car('fuelTank',{fuel:59});expect(loadCargo(p,tank,'fuel',10)).toBe(1);expect(loadOf(tank)).toBe(60);
    const full=Array.from({length:6},()=>({itemId:'stone' as const,count:ITEMS.stone.maxStack})),w=car('flat',{wood:80});expect(unloadCargo(full,w,'wood',80)).toBe(0);expect(w.cargo).toEqual({wood:80});
    const kept=pack();expect(unloadCargo(kept,w,'wood',80,()=>false)).toBe(0);expect(kept.every(x=>x===null)).toBe(true);
  });
  it('takes only what belongs into the wagon, and nothing that wears',()=>{
    expect(canLoad(car('metalOre'),'wood')).toBe(0);expect(canLoad(car('metalOre'),'ore')).toBe(900);expect(isFreight('hatchet')).toBe(false);
    const p=pack({itemId:'hatchet',count:1,condition:.2}),c=car('loot');expect(loadCargo(p,c,'hatchet',1)).toBe(0);expect(p[0]).toEqual({itemId:'hatchet',count:1,condition:.2});
    for(const k of VEHICLES)for(const i of STOCK[k].cargo?.items??[])expect(isFreight(i),`${k} ${i}`).toBe(true);
  });
  it('shows a load that grows with it and keeps the ways aboard free',()=>{
    for(const kind of ['flat','loot','covered'] as const){const room=STOCK[kind].cargo!.room;let last=0;expect(cargoLayout(car(kind))).toEqual([]);for(const share of [.01,.3,.6,1]){const c=car(kind,{wood:Math.ceil(room*share)}),n=cargoLayout(c).length;expect(n).toBeGreaterThanOrEqual(Math.max(1,last));last=n;
      for(const s of cargoSolids(c))for(const d of STOCK[kind].doors)if(kind!=='covered'||d.to<1)expect(s.p[2]-s.half[2]>=d.to-.05||s.p[2]+s.half[2]<=d.from+.05,`${kind} door ${d.from} crate ${s.p[2]}`).toBe(true);}}
    expect(cargoLayout(car('flat',{wood:300,stone:300})).map(p=>p.prop)).toEqual(['logs','logs','rubble','rubble']);expect(massOf(car('flat',{wood:600}))).toBeGreaterThan(massOf(car('flat'))+10);
  });
});
describe('freight terminal',()=>{
  it('moves a whole wagon to the racks and back, as much as belongs and fits',()=>{
    const state:RailState={version:2,next:3,rakes:[],points:[]},store=storeOf(state),w=car('flat',{wood:300,stone:200});expect(transfer(w,store)).toBe(500);expect(w.cargo).toEqual({});expect(state.store).toEqual({wood:300,stone:200});
    putIn(storeOf(state),'ore',800);putIn(storeOf(state),'wood',500);const tub=car('metalOre');expect(transfer(storeOf(state),tub)).toBe(900);expect(tub.cargo).toEqual({stone:200,ore:700});expect(state.store).toEqual({wood:800,ore:100});
    expect(putIn(storeOf(state),'stone',1e4)).toBe(STORE_ROOM-900);expect(transfer(car('flat',{wood:5}),storeOf(state))).toBe(0);expect(validTrain({...state,points:[],rakes:[]})).toBe(true);expect(validTrain({...state,store:{wood:-1}})).toBe(false);
  });
});
