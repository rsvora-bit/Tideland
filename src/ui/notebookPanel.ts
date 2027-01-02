import type {GameState,Language} from '../core/types';
import {SPECIES,type WildlifeSpecies} from '../combat/fauna/species';
import {targetText} from './v19/messages';
import {CATCH,type FishName} from '../survival/fishing';
import {ROSE,roseTo,type OreName} from '../survival/fieldwork';
import {patchMarkup} from './patchMarkup';

export const ORE_WORDS:Readonly<Record<OreName,readonly [string,string]>>={stone:['Stone','Kámen'],metal:['Metal ore','Kovová ruda'],sulfur:['Sulfur','Síra'],hqmetal:['High quality metal','Ušlechtilý kov']};
export interface NotebookTask{title:string;detail:string;ready:boolean}
/** The field notebook: animals and fish that were met, deposits that were found and the errands of the Outpost. */
export class NotebookPanel{
  readonly root=document.createElement('section');
  constructor(parent:HTMLElement,private readonly host:{state():GameState;language():Language;left(id:string):number;mark(x:number,z:number,name:string):void;tasks():NotebookTask[];close():void}){
    this.root.className='survival-panel station-ui notebook-panel';this.root.hidden=true;parent.append(this.root);
    this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('button');if(!b)return;if(b.dataset.action==='close'){this.host.close();return;}const o=this.host.state().progression?.notebook?.ores?.find(o=>o.id===b.dataset.ore);if(o){this.host.mark(o.x,o.z,ORE_WORDS[o.kind][this.host.language()==='cs'?1:0]);this.update();}});
  }
  get isOpen():boolean{return !this.root.hidden;}
  open():void{this.root.hidden=false;this.update();}
  close():void{this.root.hidden=true;}
  update():void{
    const cs=this.host.language()==='cs',t=(a:string,b:string)=>cs?a:b,state=this.host.state(),n=state.progression?.notebook??{},me=state.player.position,w=state.progression?.waypoint,kinds=[...(Object.keys(SPECIES) as WildlifeSpecies[]).filter(s=>s!=='islandScavenger'),'horse' as const];
    const animals=kinds.map(s=>{const seen=n.animals?.[s]??0,name=s==='horse'?t('Kůň','Horse'):targetText(SPECIES[s].name,cs);return `<li class="${seen?'known':''}"><b>${seen?name:'· · ·'}</b><small>${seen?`${t('pozorování','sightings')} ${seen}`:t('zatím neviděno','not seen yet')}</small></li>`;}),fish=(Object.keys(CATCH) as FishName[]).map(f=>{const c=CATCH[f],caught=n.fish?.[f]??0;return `<li class="${caught?'known':''}"><b>${caught?(cs?c.cs:c.en):'· · ·'}</b><small>${caught?`${t('úlovky','caught')} ${caught} · ${Math.round(c.size*100)} cm`:t('zatím neulovena','not caught yet')}</small></li>`;});
    const ores=(n.ores??[]).map(o=>{const d=Math.round(Math.hypot(o.x-me.x,o.z-me.z)),empty=this.host.left(o.id)<=0,on=w&&Math.hypot(w.x-o.x,w.z-o.z)<1;return `<li class="known"><i data-ore-kind="${o.kind}"></i><div><b>${ORE_WORDS[o.kind][cs?1:0]}</b><small>${empty?t('vytěženo','mined out'):`${d} m · ${ROSE[cs?'cs':'en'][roseTo(me,o)]}`}</small></div><button data-ore="${o.id}" ${empty||on?'disabled':''}>${on?t('NA MAPĚ','ON THE MAP'):t('OZNAČIT','MARK')}</button></li>`;});
    const tasks=this.host.tasks().map(k=>`<li class="known ${k.ready?'ready':''}"><b>${k.title}</b><small>${k.detail}</small></li>`),count=(o:Record<string,number>|undefined)=>Object.keys(o??{}).length,none=(text:string)=>`<p class="notebook-none">${text}</p>`;
    patchMarkup(this.root,`<header class="station-header"><div class="station-header-label"><span>${t('TERÉNNÍ ZÁPISNÍK','FIELD NOTEBOOK')}</span></div><button data-action="close">${t('ZAVŘÍT · ESC','CLOSE · ESC')}</button></header><div class="station-title-block"><h1>${t('Zápisky z ostrova','Notes from the island')}</h1><p>${t('Zvířata zapíšeš, když si je zblízka nebo dalekohledem prohlédneš. Ložiska najde průzkumná sada.','Look at an animal closely or through binoculars to write it down. The prospecting kit finds deposits.')}</p></div><div class="station-columns"><section><header><h2>${t('Zvířata','Animals')} · ${count(n.animals)} / ${kinds.length}</h2></header><ul class="notebook-grid">${animals.join('')}</ul><header><h2>${t('Ryby','Fish')} · ${count(n.fish)} / ${fish.length}</h2></header><ul class="notebook-grid">${fish.join('')}</ul></section><section><header><h2>${t('Úkoly z Outpostu','Errands of the Outpost')}</h2></header>${tasks.length?`<ul class="notebook-lines">${tasks.join('')}</ul>`:none(t('Žádný úkol. Zeptej se obchodníků.','No errand. Ask the traders.'))}<header><h2>${t('Ložiska','Deposits')} · ${ores.length}</h2></header>${ores.length?`<ul class="notebook-lines">${ores.join('')}</ul>`:none(t('Zatím nic. Změř půdu průzkumnou sadou.','Nothing yet. Take a reading with the prospecting kit.'))}</section></div>`);
  }
}
