import {describe,expect,it} from 'vitest';
import {RECIPES} from '../../../src/crafting/recipes';
import type {ItemId} from '../../../src/core/types';
import {lostPackHint,progressionHint} from '../../../src/ui/progressionOnboarding';

const hint=(items:Partial<Record<ItemId,number>>,stations:string[]=[],language:'en'|'cs'='en')=>progressionHint(language,{count:id=>items[id]??0,stationKinds:new Set(stations)});

describe('progression onboarding after the first shelter',()=>{
  it('never recommends a hammer the player cannot have yet',()=>{
    expect(hint({})).toContain('hatchet');
    expect(hint({})).toContain(String(RECIPES.hatchet!.ingredients.wood));
  });
  it('walks tools, furnace, smelting, hammer and workbench in order',()=>{
    expect(hint({hatchet:1})).toMatch(/furnace/i);
    expect(hint({hatchet:1,furnace:1})).toMatch(/LMB to place/);
    expect(hint({hatchet:1},['furnace'])).toMatch(/metal ore and wood/);
    expect(hint({hatchet:1,metal:12},['furnace'])).toContain(`${RECIPES.hammer!.ingredients.metal}`);
    expect(hint({hatchet:1,hammer:1},['furnace'])).toMatch(/workbench/i);
    expect(hint({hatchet:1,hammer:1,workbench1:1},['furnace'])).toMatch(/LMB to place/);
    expect(hint({hammer:1},['workbench1'])).toMatch(/RMB to improve/);
  });
  it('is localized and reports the lost pack distance',()=>{
    expect(hint({},[],'cs')).toMatch(/Sekera/);
    expect(lostPackHint('cs',41.6,'M')).toBe('Tvůj ztracený batoh leží 42 m daleko · M: mapa');
    expect(lostPackHint('en',Number.EPSILON,'M')).toContain('0 m');
  });
});
