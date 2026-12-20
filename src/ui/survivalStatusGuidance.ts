import type {Language} from '../core/types';

export type SurvivalStatusKind='health'|'water'|'food'|'stamina'|'wet'|'cold'|'toxic';
export interface SurvivalNeeds {water:number;food:number;cold:number}

const descriptions:Record<Language,Record<SurvivalStatusKind,string>>={
  en:{
    health:'Health falls when you take damage. At zero, the survivor dies.',
    water:'Water drains over time and faster while sprinting. Drink at a water source or use a canteen. At zero, health drains.',
    food:'Food drains over time and faster while sprinting. Eat berries or cooked meat. At zero, health drains.',
    stamina:'Sprinting uses stamina. It recovers after you stop sprinting.',
    wet:'Surface wetness tracks rain and storms. It changes world surfaces, not personal hydration.',
    cold:'Cold exposure combines region, time and weather. Severe exposure drains health. Leave the cold area or wear an insulated jacket.',
    toxic:'Toxic exposure comes from contaminated relay sites and drains health. Leave the area or wear a protective hood.',
  },
  cs:{
    health:'Zdraví klesá při zranění. Při nule přeživší zemře.',
    water:'Voda postupně ubývá a při sprintu rychleji. Napij se u vodního zdroje nebo použij čutoru. Při nule ubývá zdraví.',
    food:'Jídlo postupně ubývá a při sprintu rychleji. Sněz bobule nebo pečené maso. Při nule ubývá zdraví.',
    stamina:'Sprint spotřebovává výdrž. Po zastavení sprintu se obnovuje.',
    wet:'Vlhkost povrchu sleduje déšť a bouřky. Ovlivňuje vzhled povrchů, ne zásobu vody hráče.',
    cold:'Chlad závisí na oblasti, denní době a počasí. Silný chlad ubírá zdraví. Odejdi z chladné oblasti nebo si obleč zateplenou bundu.',
    toxic:'Toxická expozice pochází z kontaminovaných rádiových míst a ubírá zdraví. Odejdi z oblasti nebo si nasaď ochrannou kuklu.',
  },
};

/** Short explanations are attached to the existing HUD indicators without adding persistent alerts. */
export function survivalStatusDescription(language:Language,kind:SurvivalStatusKind):string{return descriptions[language][kind];}

/** Return one urgent survival cue so simultaneous needs do not stack or alternate. */
export function urgentSurvivalHint(language:Language,needs:SurvivalNeeds):string|null{
  if(Number.isFinite(needs.cold)&&needs.cold>.18)return language==='cs'
    ? 'Silný chlad ubírá zdraví · opusť chladnou oblast nebo si obleč zateplenou bundu'
    : 'Severe cold is draining health · leave the cold area or wear an insulated jacket';
  if(Number.isFinite(needs.water)&&needs.water<20)return language==='cs'
    ? 'Dochází voda · napij se u vodního zdroje nebo použij čutoru'
    : 'Water is running low · drink at a water source or use a canteen';
  if(Number.isFinite(needs.food)&&needs.food<20)return language==='cs'
    ? 'Dochází jídlo · sněz bobule nebo pečené maso'
    : 'Food is running low · eat berries or cooked meat';
  return null;
}
