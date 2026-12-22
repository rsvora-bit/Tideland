import {describe,expect,it} from 'vitest';
import {GATHERING} from '../../../src/config/gameplay';
import {ITEMS} from '../../../src/items/definitions';
import {STATIONS} from '../../../src/survival/stations';
import {wildlifeDefinition} from '../../../src/combat/wildlife';
import {targetText} from '../../../src/ui/v19/messages';

describe('texts under the crosshair',()=>{
  it('names every resource in Czech, including what is left',()=>{
    for(const rule of Object.values(GATHERING)){expect(targetText(rule.label,true),rule.label).not.toBe(rule.label);const detail=`${ITEMS[rule.itemId].displayName.toUpperCase()} · 30 REMAINING`;expect(targetText(detail,true)).toMatch(/^\D+ · zbývá 30$/);expect(targetText(detail,true)).not.toContain(ITEMS[rule.itemId].displayName.toUpperCase());}
  });
  it('names every station and species',()=>{
    for(const [kind,station] of Object.entries(STATIONS))if(!['loot','secureCache','deathbag'].includes(kind))expect(targetText(station.name,true),kind).not.toBe(station.name); // those three are written per language by the game
    for(const species of ['islandWolf','coastalBoar','islandDeer','islandScavenger'] as const){const {name}=wildlifeDefinition(species);expect(targetText(name,true)).not.toBe(name);}
  });
  it('translates structures and opponents and leaves English and unknown texts alone',()=>{
    expect(targetText('DOORWAY',true)).toBe('DVEŘNÍ RÁM');expect(targetText('BOW · 40 / 80 HEALTH',true)).toBe('LUK · zdraví 40 / 80');expect(targetText('12 / 30 HEALTH',true)).toBe('zdraví 12 / 30');
    expect(targetText('Tree',false)).toBe('Tree');expect(targetText('300 / 300 HP',true)).toBe('300 / 300 HP');
  });
});
