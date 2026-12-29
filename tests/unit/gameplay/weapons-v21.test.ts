import {describe,expect,it,vi} from 'vitest';
import {ACCEPTS,acceptsAttachment,aimOf,attachmentsFit,ATTACHMENT_IDS,shotNoise,shotWear} from '../../../src/combat/attachments';
import {FIREARMS,isFirearm,type FirearmId} from '../../../src/combat/firearms';
import {maxDurability} from '../../../src/combat/durability';
import {EQUIPMENT,equipmentMitigation,outfitFits,slotsOf,wornItems} from '../../../src/combat/equipment';
import {validateGameState} from '../../../src/save/storage';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {createStation,takeAll,validateStations} from '../../../src/survival/stations';
import {swapOutfit} from '../../../src/survival/gearLocker';
import {RECIPES} from '../../../src/crafting/recipes';
import {ITEMS} from '../../../src/items/definitions';
import {slotActions} from '../../../src/ui/InventoryDesk';
import {hotbarPresentation} from '../../../src/ui/inventoryPresentation';
import type {ItemId,ItemStack} from '../../../src/core/types';

const world=()=>{const sim=new GameSimulation(9,{x:0,y:1,z:0});sim.state.inventory.fill(null);return sim;};
const gun=(itemId:ItemId,extra:Partial<ItemStack>={}):ItemStack=>({itemId,count:1,...extra});
const copy=<T>(value:T):T=>JSON.parse(JSON.stringify(value)) as T;
const NEW:FirearmId[]=['crossbow','pipeShotgun','pumpShotgun','semiAutoPistol','fieldSmg','semiAutoRifle','huntingRifle','assaultRifle'];

describe('weapons of v0.21',()=>{
  it.each(NEW)('%s can be made, worn out and loaded with a cartridge that exists',id=>{
    const weapon=FIREARMS[id];expect(isFirearm(id)).toBe(true);expect(ITEMS[weapon.ammoItemId]).toBeDefined();expect(maxDurability(id)).toBeGreaterThan(50);expect(ITEMS[id].maxStack).toBe(1);
    expect(Object.values(RECIPES).some(recipe=>recipe.resultItemId===id)).toBe(true);expect(Object.keys(weapon.repair).length).toBeGreaterThan(0);
  });
  it('differ in the way they were meant to',()=>{
    expect(FIREARMS.crossbow.noise).toBeLessThan(FIREARMS.semiAutoPistol.noise/3);expect(FIREARMS.pumpShotgun.single).toBe(true);expect(NEW.filter(id=>FIREARMS[id].auto)).toEqual(['fieldSmg','assaultRifle']);
    expect(FIREARMS.huntingRifle.damage).toBeGreaterThan(FIREARMS.assaultRifle.damage*2);expect(FIREARMS.huntingRifle.range).toBeGreaterThan(FIREARMS.semiAutoRifle.range);
  });
});
describe('parts on weapons',()=>{
  it('fit only where there is a place, each once',()=>{
    for(const [id,parts] of Object.entries(ACCEPTS))for(const part of ATTACHMENT_IDS)expect(acceptsAttachment(gun(id as ItemId),part),`${id} ${part}`).toBe(parts!.includes(part));
    expect(acceptsAttachment(gun('semiAutoRifle',{attachments:['silencer']}),'silencer')).toBe(false);expect(acceptsAttachment(gun('salvageRevolver'),'silencer')).toBe(false);expect(acceptsAttachment(gun('huntingRifle'),'holosight')).toBe(false);
    expect(attachmentsFit(gun('hatchet',{attachments:['silencer']}))).toBe(false);expect(attachmentsFit(gun('fieldSmg',{attachments:[]}))).toBe(false);expect(attachmentsFit(gun('fieldSmg',{attachments:['silencer','silencer']}))).toBe(false);
  });
  it('a silencer takes three quarters of the noise and costs a little wear; a sight steadies the aim',()=>{
    const loud=gun('semiAutoRifle'),quiet=gun('semiAutoRifle',{attachments:['silencer']});expect(shotNoise(quiet)).toBeCloseTo(shotNoise(loud)*.25);expect(shotWear(quiet)).toBeGreaterThan(shotWear(loud));
    expect(aimOf(gun('semiAutoRifle',{attachments:['holosight']}))!.zoom).toBeGreaterThan(aimOf(loud)!.zoom);expect(aimOf(gun('semiAutoRifle',{attachments:['holosight']}))!.spread).toBeLessThan(aimOf(loud)!.spread);expect(aimOf(gun('huntingRifle'))!.scope).toBe(true);expect(aimOf(gun('hatchet'))).toBeNull();
  });
  it('go on by dragging or from the menu and come off into the pack',()=>{
    const sim=world(),inv=sim.state.inventory;inv[0]=gun('fieldSmg',{loadedAmmo:7,condition:50});inv[8]=gun('silencer');inv[9]=gun('holosight');
    sim.moveItem(8,0);expect(sim.state.inventory[8]).toBeNull();expect(sim.state.inventory[0]).toEqual({itemId:'fieldSmg',count:1,loadedAmmo:7,condition:50,attachments:['silencer']});
    expect(slotActions(sim.state,9)[0]![0]).toBe('fitPart');expect(sim.fitPart(9)).toBe(true);expect(sim.state.inventory[0]!.attachments).toEqual(['silencer','holosight']);
    expect(slotActions(sim.state,0).some(a=>a[0]==='stripParts')).toBe(true);expect(sim.stripParts(0)).toBe(true);expect(sim.state.inventory[0]!.attachments).toBeUndefined();expect(sim.count('silencer')).toBe(1);expect(sim.count('holosight')).toBe(1);
  });
  it('never get lost: a full pack keeps them on, and no weapon leaves the part in the pack',()=>{
    const sim=world();sim.state.inventory[3]=gun('silencer');const said=vi.fn();sim.onNotify=said;expect(sim.fitPart(3)).toBe(false);expect(sim.count('silencer')).toBe(1);expect(said).toHaveBeenCalled();
    sim.state.inventory=sim.state.inventory.map(()=>({itemId:'wood',count:1000}));sim.state.inventory[0]=gun('assaultRifle',{attachments:['silencer']});expect(sim.stripParts(0)).toBe(false);expect(sim.state.inventory[0]!.attachments).toEqual(['silencer']);
  });
  it('travel with the weapon through a chest, the pack and a save',()=>{
    const sim=world(),chest=createStation('s','storage',{x:0,y:0,z:0});chest.inventory[0]=gun('assaultRifle',{attachments:['holosight','weaponFlashlight'],loadedAmmo:12,condition:77.4});expect(validateStations([copy(chest)])).toBe(true);
    const bad=copy(chest);bad.inventory[0]!.attachments=['wood'];expect(validateStations([bad])).toBe(false);
    takeAll(sim.state.inventory,chest,()=>true);const carried=sim.state.inventory.find(s=>s?.itemId==='assaultRifle')!;expect(carried).toEqual(gun('assaultRifle',{attachments:['holosight','weaponFlashlight'],loadedAmmo:12,condition:77.4}));
    const saved=copy(sim.state);expect(validateGameState(saved)).toBe(true);const at=saved.inventory.findIndex(s=>s?.itemId==='assaultRifle');saved.inventory[at]!.attachments=['holosight','holosight'];expect(validateGameState(saved)).toBe(false);
    saved.inventory[at]!.attachments=['silencer'];saved.inventory[at]!.loadedAmmo=31;expect(validateGameState(saved)).toBe(false);
  });
  it('wear in parts of a point still makes a world that can be saved',()=>{
    const sim=world();sim.state.inventory[0]=gun('fieldSmg',{loadedAmmo:20});let broken=false;for(let i=0;i<1000&&!broken;i++){broken=sim.wearItem(0,.75);expect(validateGameState(copy(sim.state)),`shot ${i}`).toBe(true);}expect(broken).toBe(true);expect(sim.state.inventory[0]).toBeNull();
  });
  it('the belt shows the rounds of every weapon',()=>{expect(hotbarPresentation([gun('assaultRifle',{loadedAmmo:9}),{itemId:'rifleAmmo',count:40}],0,'en').label).toContain('9/30 · 40');});
});
describe('armour of v0.21',()=>{
  const wear=(...ids:ItemId[])=>{const sim=world();for(const id of ids){const at=sim.state.inventory.findIndex(s=>!s);sim.state.inventory[at]=gun(id);expect(sim.equip(at),id).toBe(true);}return sim;};
  it('a suit takes four places, counts once and keeps out nearly all the poison',()=>{
    const sim=wear('hazmatSuit'),worn=sim.state.player.equipment!;expect(worn).toEqual({body:'hazmatSuit',head:'hazmatSuit',legs:'hazmatSuit',feet:'hazmatSuit'});expect(wornItems(worn)).toEqual([['body','hazmatSuit']]);
    const toxic=equipmentMitigation(worn,'toxic',sim.state.player.equipmentCondition);expect(toxic).toBeGreaterThanOrEqual(.8);expect(toxic).toBeLessThanOrEqual(.9);expect(validateGameState(copy(sim.state))).toBe(true);
  });
  it('putting a suit on hands back everything it replaces, with its wear',()=>{
    const sim=wear('leatherCap','warmJacket','pants','boots');sim.state.player.equipmentCondition!.legs=20;sim.state.inventory[4]=gun('hazmatSuit');expect(sim.equip(4)).toBe(true);
    for(const id of ['leatherCap','warmJacket','pants','boots'] as ItemId[])expect(sim.count(id),id).toBe(1);expect(sim.state.inventory.find(s=>s?.itemId==='pants')!.condition).toBe(20);expect(sim.count('hazmatSuit')).toBe(0);expect(validateGameState(copy(sim.state))).toBe(true);
  });
  it('any place of it takes the whole suit off, and one suit comes back',()=>{
    const sim=wear('hazmatSuit');expect(sim.takeOff('feet')).toBe(true);expect(Object.keys(sim.state.player.equipment!)).toEqual([]);expect(sim.count('hazmatSuit')).toBe(1);
    const other=wear('hazmatSuit','boots');expect(other.state.player.equipment).toEqual({feet:'boots'});expect(other.count('hazmatSuit')).toBe(1);expect(validateGameState(copy(other.state))).toBe(true);
  });
  it('without room for what it replaces nothing changes',()=>{
    const sim=wear('leatherCap','warmJacket');sim.state.inventory=sim.state.inventory.map(()=>({itemId:'wood',count:1000}));sim.state.inventory[5]=gun('hazmatSuit');const before=copy(sim.state);expect(sim.equip(5)).toBe(false);expect(copy(sim.state)).toEqual(before);
  });
  it('wears through once and leaves no sleeve behind',()=>{
    const sim=wear('hazmatSuit');sim.state.player.equipmentCondition!.body=1;sim.takeDamage({amount:20,type:'projectile'} as never);expect(sim.state.player.equipment).toEqual({});expect(validateGameState(copy(sim.state))).toBe(true);
  });
  it('half a suit, a hat on the feet or two of a kind are not a saved outfit',()=>{
    expect(outfitFits({body:'hazmatSuit',head:'hazmatSuit'})).toBe(false);expect(outfitFits({feet:'leatherCap'})).toBe(false);expect(outfitFits({head:'hazmatSuit'})).toBe(false);expect(outfitFits({head:'leatherCap',body:'warmJacket'})).toBe(true);expect(outfitFits({body:'toString'})).toBe(false);
    const sim=wear('hazmatSuit');delete sim.state.player.equipment!.legs;expect(validateGameState(copy(sim.state))).toBe(false);
  });
  it('the locker takes a suit as one thing and never mixes it with a helmet',()=>{
    const sim=wear('hazmatSuit'),slots:(ItemStack|null)[]=Array(20).fill(null);slots[0]=gun('metalFacemask');expect(swapOutfit(sim.state,slots,0)).toBe('ok');expect(sim.state.player.equipment).toEqual({head:'metalFacemask'});expect(slots.filter(s=>s?.itemId==='hazmatSuit')).toHaveLength(1);
    expect(swapOutfit(sim.state,slots,0)).toBe('ok');expect(slotsOf('hazmatSuit').every(place=>sim.state.player.equipment![place]==='hazmatSuit')).toBe(true);
    slots.fill(null);slots[0]=gun('metalFacemask');slots[1]=gun('hazmatSuit');expect(swapOutfit(sim.state,slots,0)).toBe('clash');
  });
  it('a mask stops more than a tin, and full plate does not stop everything',()=>{
    expect(EQUIPMENT.metalFacemask!.mitigation.projectile).toBeGreaterThan(EQUIPMENT.coffeeCanHelmet!.mitigation.projectile!);
    expect(equipmentMitigation({head:'metalFacemask',body:'yardPlate',legs:'roadsignKilt'},'projectile')).toBeCloseTo(.7);
  });
});
