import {describe,expect,it} from 'vitest';
import type {ItemStack} from '../../../src/core/types';
import {hotbarPresentation,conditionPercent} from '../../../src/ui/inventoryPresentation';

describe('inventory presentation',()=>{
  it('updates reserve ammo outside the belt without invalidating slot DOM',()=>{
    const inventory:(ItemStack|null)[]=Array(30).fill(null);
    inventory[0]={itemId:'salvageRevolver',count:1,loadedAmmo:2};
    inventory[12]={itemId:'pistolAmmo',count:15};
    const before=hotbarPresentation(inventory,0,'en');
    inventory[12]={itemId:'pistolAmmo',count:25};
    const after=hotbarPresentation(inventory,0,'en');
    expect(before.slotsKey).toBe(after.slotsKey);
    expect(before.label).toContain('2/6 · 15 RESERVE');
    expect(after.label).toContain('2/6 · 25 RESERVE');
  });
  it('tracks slot selection and language separately from reserve changes',()=>{
    const inventory:(ItemStack|null)[]=Array(30).fill(null);
    inventory[0]={itemId:'fieldShotgun',count:1,loadedAmmo:3};
    inventory[8]={itemId:'shotgunShells',count:7};
    const en=hotbarPresentation(inventory,0,'en');
    const cs=hotbarPresentation(inventory,0,'cs');
    expect(en.label).toContain('3/4 · 7 SHELLS');
    expect(cs.label).toContain('3/4 · 7 NÁBOJE');
    expect(cs.slotsKey).not.toBe(en.slotsKey);
    expect(hotbarPresentation(inventory,1,'en').label).toBe('EMPTY HANDS');
    expect(hotbarPresentation(inventory,1,'en').slotsKey).not.toBe(en.slotsKey);
  });
  it('bounds displayed durability without altering inventory state',()=>{
    expect(conditionPercent(25,100)).toBe(25);
    expect(conditionPercent(-2,100)).toBe(0);
    expect(conditionPercent(120,100)).toBe(100);
    expect(conditionPercent(10,0)).toBe(0);
    expect(conditionPercent(NaN,100)).toBe(0);
  });
});
