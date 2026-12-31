import type {Language} from '../core/types';
import type {WildlifeActor,WildlifeSpecies} from '../combat/wildlife';

const KILLER:Partial<Record<WildlifeSpecies,readonly [string,string]>>={
  islandWolf:['Killed by a wolf','Zabil tě vlk'],coastalBoar:['Killed by a boar','Zabil tě kanec'],brownBear:['Killed by a bear','Zabil tě medvěd'],mountainGoat:['Killed by a mountain goat','Zabila tě horská koza'],
  polarBear:['Killed by a polar bear','Zabil tě lední medvěd'],snake:['Killed by a viper','Zabila tě zmije'],crocodile:['Killed by a crocodile','Zabil tě krokodýl'],shark:['Killed by a shark','Zabil tě žralok'],
  islandScavenger:['Killed by a scavenger','Zabil tě nájezdník'],
};
const REASON:Readonly<Record<string,readonly [string,string]>>={
  hunger:['You starved','Smrt hladem'],thirst:['You died of thirst','Smrt žízní'],drowning:['You drowned','Smrt utonutím'],fall:['You fell too far','Pád z příliš velké výšky'],
  'cold exposure':['You froze','Smrt zimou'],fire:['You burned to death','Smrt v plamenech'],train:['Hit by a train','Srazil tě vlak'],'toxic relay contamination':['Poisoned by the toxic relay','Otrava u zamořené vysílačky'],
};
/** One short line for the death screen. Unknown causes, such as those of older saves, say nothing. */
export function deathCauseText(cause:string|undefined,actors:readonly Pick<WildlifeActor,'id'|'species'>[],language:Language):string{
  if(!cause)return '';const actor=actors.find(entry=>entry.id===cause),text=actor?KILLER[actor.species]:Object.hasOwn(REASON,cause)?REASON[cause]:undefined;return text?.[language==='cs'?1:0]??'';
}
