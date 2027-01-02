import type {ItemId,ItemStack} from '../core/types';
import {ITEMS} from '../items/definitions';
import {itemName} from '../items/localization';
import {CROP_IDS,CROPS,isRipe,PLANTERS,stageOf,type Garden,type PlanterKind} from './garden';

/** What the player can do in a planter from its window. */
export type GardenOrder={do:'sow';plot:number;crop:string}|{do:'pick'|'pull';plot:number}|{do:'water'|'harvest'|'fill';crop?:string};
const STAGE_NAMES=[['SPROUT','KLÍČEK'],['YOUNG','MLADÁ'],['IN FLOWER','V KVĚTU'],['RIPE','ZRALÁ']] as const;
/** The beds of a planter as they lie in the ground, with what may be sown beside them. */
export function gardenPanel(kind:PlanterKind,garden:Garden,pack:readonly (ItemStack|null)[],language:'cs'|'en',chosen:string|null):string{
  const t=(en:string,cs:string)=>language==='cs'?cs:en,have=(id:ItemId)=>pack.reduce((n,x)=>n+(x?.itemId===id?x.count:0),0),ready=garden.plots.filter(isRipe).length,growing=garden.plots.filter(p=>p&&p.growth<1).length;
  const sown=CROP_IDS.find(id=>id===chosen&&have(CROPS[id].seed))??CROP_IDS.find(id=>have(CROPS[id].seed));
  const seeds=CROP_IDS.map(id=>`<button data-action="garden" data-order="choose" data-crop="${id}" class="${sown===id?'chosen':''}" ${have(CROPS[id].seed)?'':'disabled'}><img src="${ITEMS[CROPS[id].seed].icon}" alt=""><b>${itemName(CROPS[id].seed,language)}</b><small>${have(CROPS[id].seed)} · ${Math.round(CROPS[id].seconds/60)} min → ${CROPS[id].amount} ${itemName(CROPS[id].output,language)}</small></button>`).join('');
  const plots=garden.plots.map((plot,i)=>{
    if(!plot)return `<button class="garden-plot empty" data-action="garden" data-order="sow" data-plot="${i}" data-crop="${sown??''}" ${sown?'':'disabled'}><b>${t('EMPTY','PRÁZDNÉ')}</b><small>${sown?t('SOW','ZASÍT'):t('NO SEEDS','BEZ SEMEN')}</small></button>`;
    const crop=CROPS[plot.crop],ripe=plot.growth>=1;
    return `<button class="garden-plot ${ripe?'ripe':''}" data-action="garden" data-order="${ripe?'pick':'pull'}" data-plot="${i}" title="${ripe?t('Harvest','Sklidit'):t('Pull the plant out. The seed is lost.','Vytrhnout rostlinu. Semeno se ztratí.')}"><img src="${ITEMS[crop.output].icon}" alt=""><b>${STAGE_NAMES[stageOf(plot.growth)]![language==='cs'?1:0]}</b><i style="--part:${Math.floor(plot.growth*100)}%"></i><small>${ripe?t('HARVEST','SKLIDIT'):`${Math.floor(plot.growth*100)} %`}${plot.health<.8?` · ${t('WEAK','SLABÁ')}`:''}</small></button>`;}).join('');
  return `<div class="station-controls"><p data-status class="${garden.water>.05||!growing?'on':''}">${t('SOIL','PŮDA')} · ${garden.water<=0?t('DRY','SUCHÁ'):`${Math.round(garden.water*100)} % ${t('MOIST','VLHKÁ')}`}</p><button data-action="garden" data-order="water">${t('WATER','ZALÍT')}</button>${sown?`<button data-action="garden" data-order="fill" data-crop="${sown}">${t('SOW ALL','ZASÍT VŠE')}</button>`:''}${ready?`<button data-action="garden" data-order="harvest">${t('HARVEST ALL','SKLIDIT VŠE')} · ${ready}</button>`:''}</div><div class="garden-seeds">${seeds}</div><div class="garden-plots" style="--columns:${PLANTERS[kind].columns}">${plots}</div>`;
}
