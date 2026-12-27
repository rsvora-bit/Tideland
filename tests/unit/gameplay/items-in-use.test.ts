import {describe,expect,it} from 'vitest';
import {MathUtils,PerspectiveCamera} from 'three';
import {FirstPersonProjection} from '../../../src/camera/FirstPersonProjection';
import {equipmentMitigation} from '../../../src/combat/equipment';
import {MELEE_WEAPONS} from '../../../src/combat/melee';
import {CONSUMABLES} from '../../../src/config/gameplay';
import {chainOf,recipeFor,usedIn} from '../../../src/crafting/chains';
import {RECIPES} from '../../../src/crafting/recipes';
import {TECH_NODES} from '../../../src/crafting/techTree';
import {COOK_RECIPES,nextMeal} from '../../../src/survival/cooking';
import {outputWatts,WATTS,windOutput} from '../../../src/survival/power';
import type {ItemId} from '../../../src/core/types';

const raw=(id:string)=>Object.fromEntries(chainOf(id).filter(line=>!line.made).map(line=>[line.itemId,line.count]));
describe('parts and tools of v0.20 in use',()=>{
  it('every half-finished part is made and is needed for something',()=>{
    for(const part of ['gunpowder','metalPipe','sheetMetal','metalBlade'] as ItemId[]){expect(recipeFor(part),part).toBeTruthy();expect(usedIn(part).length,part).toBeGreaterThan(0);}
  });
  it('gunpowder comes from sulfur and charcoal and ends in cartridges and shells',()=>{
    expect(Object.keys(RECIPES.gunpowder!.ingredients).sort()).toEqual(['charcoal','sulfur']);expect(usedIn('gunpowder').map(id=>RECIPES[id]!.resultItemId).sort()).toEqual(['pistolAmmo','shotgunShells']);
  });
  it('a hunting knife costs one blade, wood and leather, and the blade is metal',()=>{
    const all=raw('hunting_knife');expect(all.metal).toBeGreaterThanOrEqual(RECIPES.metal_blade!.ingredients.metal!);expect(all.metalBlade).toBeUndefined();expect(MELEE_WEAPONS.huntingKnife.cooldown).toBeLessThan(MELEE_WEAPONS.hatchet.cooldown);
  });
  it('what research opens is really behind that research',()=>{
    for(const id of ['oilLantern','rainCape','huntingKnife','binoculars','windGenerator','sheetMetal','metalPipe'] as ItemId[]){const recipe=RECIPES[recipeFor(id)!]!;expect(recipe.requiredTech,id).toBeTruthy();expect(TECH_NODES[recipe.requiredTech!].unlocksRecipes,id).toContain(recipe.id);}
  });
  it('binoculars bring the view closer and give it back',()=>{
const camera=new PerspectiveCamera(90,16/9,.1,1000),eye=new FirstPersonProjection(camera),plain=camera.fov,run=(seconds:number)=>{for(let t=0;t<seconds;t+=1/60)eye.update(1/60,false);};
    eye.zooming=true;run(2);const near=camera.fov;expect(Math.tan(MathUtils.degToRad(plain)/2)/Math.tan(MathUtils.degToRad(near)/2)).toBeCloseTo(FirstPersonProjection.MAGNIFICATION,1);
    eye.zooming=false;run(2);expect(camera.fov).toBeCloseTo(plain,1);
  });
});
describe('clothes and food of v0.20',()=>{
  const worn=(slot:'head'|'body',item:ItemId)=>({head:null,body:null,legs:null,feet:null,[slot]:item}) as never;
  it('the cape is for the cold, the cap for blows, the headwrap the simplest',()=>{
    const cold=(slot:'head'|'body',item:ItemId)=>equipmentMitigation(worn(slot,item),'cold'),melee=(slot:'head'|'body',item:ItemId)=>equipmentMitigation(worn(slot,item),'melee');
    expect(cold('body','rainCape')).toBeGreaterThan(cold('head','leatherCap'));expect(melee('head','leatherCap')).toBeGreaterThan(melee('head','clothHeadwrap'));expect(cold('head','clothHeadwrap')).toBeGreaterThan(0);expect(RECIPES.cloth_headwrap!.requiredTech).toBeUndefined();
  });
  it('mushroom soup is cooked from mushrooms and water and fills more than raw mushrooms',()=>{
    const soup=COOK_RECIPES.find(recipe=>recipe.output==='mushroomSoup')!,slots=[null,{itemId:'mushroom' as ItemId,count:4},{itemId:'waterBottle' as ItemId,count:1},null,null,null,null,null];
    expect(nextMeal(slots)?.id).toBe('mushroomSoup');expect((CONSUMABLES as Record<string,{hunger?:number;thirst?:number}>).mushroomSoup!.hunger!*soup.amount).toBeGreaterThan(((CONSUMABLES as Record<string,{hunger?:number}>).mushroom?.hunger??0)*4);
  });
});
describe('wind generator',()=>{
  it('gives more in a storm than in fog and never more than its label',()=>{
    const at=(weather:'fog'|'storm')=>Array.from({length:200},(_,i)=>windOutput({hour:12,weather,elapsed:i*7},8)),mean=(list:number[])=>list.reduce((a,b)=>a+b)/list.length;
    expect(mean(at('storm'))).toBeGreaterThan(mean(at('fog'))*2);for(const level of [...at('fog'),...at('storm')]){expect(level).toBeGreaterThanOrEqual(0);expect(level).toBeLessThanOrEqual(1);}
    expect(outputWatts({kind:'windGenerator',level:1} as never)).toBe(WATTS.windGenerator);expect(outputWatts({kind:'windGenerator',level:0} as never)).toBe(0);
  });
});
