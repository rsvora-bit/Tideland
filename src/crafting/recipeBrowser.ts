import type {ItemId,Language,RecipeDefinition} from '../core/types';
import {itemName} from '../items/localization';
import {recipeCategoryName} from './craftingGuidance';

/** Groups of the crafting list, in the order of the rail beside it. `face` is the item whose picture stands for the group. */
export const RECIPE_GROUPS=[
  {id:'all',en:'All',cs:'Vše',face:'plan'},{id:'ready',en:'Can make',cs:'Jde hned',face:'hammer'},{id:'favourite',en:'Favourites',cs:'Oblíbené',face:null},
  {id:'tools',en:'Tools',cs:'Nástroje',face:'hatchet'},{id:'weapons',en:'Weapons',cs:'Zbraně',face:'bow'},{id:'wear',en:'Clothing',cs:'Oblečení',face:'warmJacket'},
  {id:'building',en:'Building',cs:'Stavba',face:'storage'},{id:'materials',en:'Materials',cs:'Materiály',face:'metalPipe'},{id:'survival',en:'Survival',cs:'Přežití',face:'bandage'},{id:'utility',en:'Devices',cs:'Zařízení',face:'generator'},
] as const satisfies readonly {id:string;en:string;cs:string;face:ItemId|null}[];
export type RecipeGroup=typeof RECIPE_GROUPS[number]['id'];
const BY_CATEGORY:Record<string,RecipeGroup>={Tools:'tools',Weapons:'weapons',Ammunition:'weapons',Equipment:'wear',Building:'building',Materials:'materials',Survival:'survival',Utilities:'utility'};
/** Every recipe belongs to one group besides all, ready and favourite. */
export const groupOf=(recipe:Pick<RecipeDefinition,'category'>):RecipeGroup=>BY_CATEGORY[recipe.category]??'utility';
export const isRecipeGroup=(id:unknown):id is RecipeGroup=>RECIPE_GROUPS.some(group=>group.id===id);

/** Lower case without accents, so that "krumpac" finds Krumpáč. */
export const plainText=(text:string):string=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export interface RecipeFilter {group:RecipeGroup;query:string;ready:ReadonlySet<string>;favourites:ReadonlySet<string>}
/** Words may stand in any order and may name the product, its group or something it is made of. The search looks everywhere, whatever group is open. */
export function browseRecipes<T extends RecipeDefinition>(recipes:readonly T[],filter:RecipeFilter,language:Language):T[]{
  const words=plainText(filter.query).split(/\s+/).filter(Boolean);
  if(!words.length)return recipes.filter(r=>filter.group==='all'||(filter.group==='ready'?filter.ready.has(r.id):filter.group==='favourite'?filter.favourites.has(r.id):groupOf(r)===filter.group));
  const found=recipes.flatMap(recipe=>{
    const own=[itemName(recipe.resultItemId,language),itemName(recipe.resultItemId,'en')].map(plainText),name=own.join(' '),rest=plainText(`${recipeCategoryName(language,recipe.category)} ${Object.keys(recipe.ingredients).map(id=>itemName(id as ItemId,language)).join(' ')}`);
    if(!words.every(word=>name.includes(word)||rest.includes(word)))return [];
    return [{recipe,rank:own.some(n=>n.startsWith(words.join(' ')))?-1:words.every(word=>name.split(' ').some(part=>part.startsWith(word)))?0:words.every(word=>name.includes(word))?1:2}];
  });
  return found.sort((a,b)=>a.rank-b.rank).map(entry=>entry.recipe);
}

const FAVOURITES_KEY='tideland-favourite-recipes';
/** The choice belongs to the player, not to one world. */
export function readFavourites(known:(id:string)=>boolean,storage:Pick<Storage,'getItem'>|null=typeof localStorage==='undefined'?null:localStorage):Set<string>{
  try{const saved:unknown=JSON.parse(storage?.getItem(FAVOURITES_KEY)??'[]');return new Set(Array.isArray(saved)?saved.filter((id):id is string=>typeof id==='string'&&known(id)):[]);}catch{return new Set();}
}
export function storeFavourites(ids:ReadonlySet<string>,storage:Pick<Storage,'setItem'>|null=typeof localStorage==='undefined'?null:localStorage):void{try{storage?.setItem(FAVOURITES_KEY,JSON.stringify([...ids]));}catch{/* private window: the choice lasts until the game is closed */}}
