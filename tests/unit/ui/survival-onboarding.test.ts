import {describe,expect,it} from 'vitest';
import {RECIPES} from '../../../src/crafting/recipes';
import {starterShoreHint} from '../../../src/ui/survivalOnboarding';

describe('starter shore onboarding hint',()=>{
  it('uses the live building-plan costs as the first resource goal',()=>{
    expect(starterShoreHint('en',0,0)).toBe(`Gather wood 0/${RECIPES.plan.ingredients.wood} · wild flax 0/${RECIPES.plan.ingredients.fiber} · TAB: craft plan`);
  });

  it('updates both progress values without persisting an onboarding state',()=>{
    expect(starterShoreHint('en',18,4)).toBe('Gather wood 18/25 · wild flax 4/10 · TAB: craft plan');
    expect(starterShoreHint('cs',18,4)).toBe('Nasbírej dřevo 18/25 · divoký len 4/10 · TAB: plán');
  });

  it('caps excess resources and treats invalid counts as empty progress',()=>{
    expect(starterShoreHint('en',80,NaN)).toBe('Gather wood 25/25 · wild flax 0/10 · TAB: craft plan');
    expect(starterShoreHint('cs',-3,Infinity)).toBe('Nasbírej dřevo 0/25 · divoký len 0/10 · TAB: plán');
  });
});
