import {describe,expect,it} from 'vitest';
import {WORKBENCH_CRAFT_RANGE,createStation} from '../../../src/survival/stations';
import {poiName,recipeCategoryName,techNodeName,workbenchProximity} from '../../../src/crafting/craftingGuidance';

describe('CP06 crafting and POI guidance',()=>{
  it('uses the existing five metre workbench range exactly',()=>{
    const bench=createStation('bench','workbench1',{x:WORKBENCH_CRAFT_RANGE,y:0,z:0});
    expect(workbenchProximity([bench],{x:0,y:0,z:0},1)).toMatchObject({nearbyLevel:1,nearestLevel:1,nearestDistance:5,satisfied:true});
    expect(workbenchProximity([bench],{x:-.01,y:0,z:0},1)).toMatchObject({nearbyLevel:0,nearestLevel:1,satisfied:false});
  });

  it('chooses the highest qualifying level while reporting the nearest station',()=>{
    const stations=[createStation('far','workbench3',{x:9,y:0,z:0}),createStation('near','workbench2',{x:3,y:0,z:0})];
    expect(workbenchProximity(stations,{x:0,y:0,z:0},2)).toMatchObject({nearbyLevel:2,nearestLevel:2,nearestDistance:3,satisfied:true});
    expect(workbenchProximity(stations,{x:0,y:0,z:0},3)).toMatchObject({nearbyLevel:2,nearestLevel:2,satisfied:false});
  });

  it('localizes POI names and research prerequisites',()=>{
    expect(poiName('en',5)).toBe('Breakwater Cargo Wreck');
    expect(poiName('cs',5)).toBe('Nákladní vrak na vlnolamu');
    expect(techNodeName('en','advancedFabrication')).toBe('Advanced Fabrication');
    expect(techNodeName('cs','advancedFabrication')).toBe('Pokročilá výroba');
    expect(recipeCategoryName('cs','Utilities')).toBe('Užitkové');
    expect(recipeCategoryName('en','Utilities')).toBe('Utilities');
  });
});
