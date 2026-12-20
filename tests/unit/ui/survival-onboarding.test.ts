import {describe,expect,it} from 'vitest';
import {RECIPES} from '../../../src/crafting/recipes';
import {starterShoreHint} from '../../../src/ui/survivalOnboarding';
import {survivalStatusDescription,urgentSurvivalHint} from '../../../src/ui/survivalStatusGuidance';

describe('starter shore onboarding hint',()=>{
  it('uses the live building-plan costs as the first resource goal',()=>{
    expect(starterShoreHint('en',0,0)).toBe(`Wood 0/${RECIPES.plan.ingredients.wood} · driftwood / trees · fiber 0/${RECIPES.plan.ingredients.fiber} · wild flax · TAB: craft plan`);
  });

  it('updates both progress values without persisting an onboarding state',()=>{
    expect(starterShoreHint('en',18,4)).toBe('Wood 18/25 · driftwood / trees · fiber 4/10 · wild flax · TAB: craft plan');
    expect(starterShoreHint('cs',18,4)).toBe('Dřevo 18/25 · naplavené dřevo / stromy · vlákno 4/10 · divoký len · TAB: plán');
  });

  it('caps excess resources and treats invalid counts as empty progress',()=>{
    expect(starterShoreHint('en',80,NaN)).toBe('Wood 25/25 · driftwood / trees · fiber 0/10 · wild flax · TAB: craft plan');
    expect(starterShoreHint('cs',-3,Infinity)).toBe('Dřevo 0/25 · naplavené dřevo / stromy · vlákno 0/10 · divoký len · TAB: plán');
  });

  it('prioritizes only one urgent need and falls back to early progression',()=>{
    expect(urgentSurvivalHint('en',{cold:.2,water:10,food:10})).toContain('Severe cold');
    expect(urgentSurvivalHint('cs',{cold:0,water:12,food:4})).toContain('Dochází voda');
    expect(urgentSurvivalHint('en',{cold:0,water:45,food:18})).toContain('Food is running low');
    expect(urgentSurvivalHint('cs',{cold:0,water:50,food:45})).toBeNull();
  });

  it('explains survival readings accurately in both languages',()=>{
    expect(survivalStatusDescription('en','wet')).toContain('not personal hydration');
    expect(survivalStatusDescription('cs','wet')).toContain('ne zásobu vody');
    expect(survivalStatusDescription('en','cold')).toContain('drains health');
    expect(survivalStatusDescription('cs','food')).toContain('Při nule ubývá zdraví');
  });
});
