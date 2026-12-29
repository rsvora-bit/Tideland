import type {GameState} from '../core/types';
import {RECIPES} from './recipes';
import {ensureTech,highestWorkbench} from './techTree';

/** Recipes learnt from found drawings, without the research they belong to. A bench itself always has to be researched. */
const NEVER=new Set(['workbench2','workbench3']);
export const knowsRecipe=(state:GameState,id:string):boolean=>{const recipe=RECIPES[id],tech=ensureTech(state);return !recipe?.requiredTech||tech.unlocked.includes(recipe.requiredTech)||!!tech.recipes?.includes(id);};
/** What a drawing could still teach: up to one level above the best bench of the player. */
export function drawable(state:GameState):string[]{const level=Math.min(3,highestWorkbench(state.progression?.stations??[])+1);return Object.values(RECIPES).filter(r=>!NEVER.has(r.id)&&(r.requiredWorkbenchLevel??0)<=level&&!knowsRecipe(state,r.id)).map(r=>r.id).sort();}
/** The same drawing always teaches the same thing, so loading a save changes nothing. */
export function learnBlueprint(state:GameState):string|null{
  const list=drawable(state),tech=ensureTech(state);if(!list.length)return null;let h=(state.seed^2166136261)>>>0;h=Math.imul(h^((tech.recipes?.length??0)+17),16777619)>>>0;h=Math.imul(h^(h>>>13),1540483477)>>>0;
  const id=list[h%list.length]!;(tech.recipes??=[]).push(id);return id;
}
export const validLearnt=(value:unknown):boolean=>value===undefined||Array.isArray(value)&&value.length<=200&&new Set(value).size===value.length&&value.every(id=>typeof id==='string'&&Object.hasOwn(RECIPES,id)&&!!RECIPES[id]!.requiredTech);
