import type {Language} from '../core/types';
import {RECIPES} from '../crafting/recipes';

const STARTER_PLAN=RECIPES.plan.ingredients;

function progressCount(value:number,required:number):number{
  return Math.min(required,Math.max(0,Math.floor(Number.isFinite(value)?value:0)));
}

/** Compact, inventory-derived guidance for the first shore objective. */
export function starterShoreHint(language:Language,wood:number,fiber:number):string{
  const woodRequired=STARTER_PLAN.wood??25,fiberRequired=STARTER_PLAN.fiber??10;
  const woodProgress=progressCount(wood,woodRequired),fiberProgress=progressCount(fiber,fiberRequired);
  return language==='cs'
    ? `Nasbírej dřevo ${woodProgress}/${woodRequired} · divoký len ${fiberProgress}/${fiberRequired} · TAB: plán`
    : `Gather wood ${woodProgress}/${woodRequired} · wild flax ${fiberProgress}/${fiberRequired} · TAB: craft plan`;
}
