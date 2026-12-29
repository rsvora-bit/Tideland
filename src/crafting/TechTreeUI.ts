import {nearbyStores,stockOf} from './stores';
import {packStation} from '../survival/fieldPack';
import type {GameState,ItemId,Language} from '../core/types';
import {ITEMS} from '../items/definitions';
import {itemDescription,itemName} from '../items/localization';
import {patchMarkup} from '../ui/patchMarkup';
import {RECIPES} from './recipes';
import {ensureTech,TECH_NODE_IDS,techPath,TECH_NODES,type TechNodeId,type ResearchResult} from './techTree';
import {recipeCategoryName,techNodeName} from './craftingGuidance';
import {layoutTechTree,boxTowards,treeBoxes} from './techTreeLayout';
import type {Station} from '../survival/stations';
import './tech-tree.css';

export interface CraftStatus{craftable:boolean;reason:string}
export interface TechTreeActions{research:(id:TechNodeId)=>ResearchResult;craftStatus:(recipe:string)=>CraftStatus;craft:(recipe:string)=>boolean;close:()=>void}
type Choice={kind:'research';id:TechNodeId}|{kind:'recipe';id:string};
const esc=(value:unknown)=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const nodeCs:Record<TechNodeId,{name:string;description:string}>={
  efficiencyTooling:{name:'Zdokonalené nástroje',description:'Vylepšené výrobní postupy pro účinnější těžební nástroje.'},
  fieldEngineering:{name:'Polní inženýrství',description:'Praktické ostrovní zbraně: delší oštěp, tichá kuše a brokovnice z trubky.'},
  fieldWorkshop:{name:'Polní dílna',description:'Čepele, lovecký nůž, olejová lucerna, mast, palivo z tuku, pláštěnka, kamínka, postel a opravárenský stůl.'},
  materialRefining:{name:'Zpracování materiálů',description:'Trubky, plech, střelný prach, kované nástroje a velká pec.'},
  renewablePower:{name:'Obnovitelná energie',description:'Vítr, slunce a baterie: světlo na celou noc bez paliva.'},
  fieldKitchen:{name:'Polní kuchyně',description:'Pořádný kuchyňský stůl na polévky a guláš a míchací stůl na čaje a pilulky.'},
  workbench2Research:{name:'Výzkum pracovního stolu II',description:'Odemkne další úroveň výzkumu a výroby.'},
  fieldMedicine:{name:'Polní medicína',description:'Obvazy, oděv do chladného počasí a filtrační kukla prodlouží výpravy do nehostinných míst.'},
  advancedFabrication:{name:'Pokročilá výroba',description:'Průmyslové postupy ze šrotu umožní pevné vybavení, elektřinu, zbraně i munici.'},
  workbench3Research:{name:'Výzkum pracovního stolu III',description:'Otevře závěrečnou úroveň dílenského výzkumu.'},
  workshopLighting:{name:'Osvětlení dílny',description:'Kompaktní a odolná pracovní světla zpřehlední pokročilé úkryty po setmění.'},
  armoryEngineering:{name:'Zbrojní inženýrství',description:'Odemkne brokovnice na krátkou vzdálenost, těžké kladivo a jejich munici.'},
  industrialArmor:{name:'Průmyslová zbroj',description:'Lomový plátový komplet chrání před projektily a nárazy, ale nehřeje.'},
  powerTools:{name:'Motorové nářadí',description:'Motorová pila a sbíjecí kladivo pracují, dokud je držíš.'},
  gunsmithing:{name:'Puškařství',description:'Pušky, samopal, náboje do nich a doplňky, které na ně patří. Těla zbraní musíš najít.'},
  advancedMedicine:{name:'Pokročilá polní medicína',description:'Zapečetěné postupy pro traumatickou péči a ochranný oblek proti jedům.'}
};
/** The picture of a group; without an entry it is the first thing it unlocks. */
const FACE:Partial<Record<TechNodeId,ItemId>>={advancedFabrication:'generator',renewablePower:'windGenerator'};
const ROMAN=['','I','II','III'] as const,LAYOUT=layoutTechTree();
const plain=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ZOOM_MIN=.35,ZOOM_MAX=1.7;

/** The workbench: a tree of everything that can be researched, and the things that can be made here. */
export class TechTreeUI{
  readonly root=document.createElement('section');
  private state:GameState|null=null;private station:Station|null=null;private hash='';private choice:Choice={kind:'research',id:TECH_NODE_IDS[0]!};private view:'tree'|'craft'='tree';private shown:'known'|'ready'|'locked'='known';private query='';
  private readonly at={x:0,y:0,zoom:1};private drag:{id:number;x:number;y:number;moved:boolean}|null=null;private swallowClick=false;private noticeTimer=0;

  constructor(container:HTMLElement,private readonly actions:TechTreeActions){
    const root=this.root;root.className='tech-tree-overlay';root.hidden=true;root.tabIndex=-1;root.style.outline='none';container.append(root);
    root.addEventListener('click',event=>this.click(event.target as HTMLElement));
    root.addEventListener('input',event=>{const field=event.target as HTMLInputElement;if(!field.matches('.tt-search input'))return;this.query=plain(field.value.trim());this.hash='';this.render();this.showFirstMatch();});
    // Keys typed into the search belong to the search, not to the game.
    root.addEventListener('keydown',event=>{if((event.target as HTMLElement).matches('.tt-search input')){if(event.code==='Escape'&&this.query){this.clearSearch();event.preventDefault();event.stopPropagation();}else if(event.code!=='Escape'&&event.code!=='Tab')event.stopPropagation();return;}this.key(event);});
    root.addEventListener('wheel',event=>{const pane=this.pane;if(!pane||!pane.contains(event.target as Node))return;event.preventDefault();const box=pane.getBoundingClientRect();this.zoomBy(Math.exp(-Math.max(-120,Math.min(120,event.deltaY))*.0016),event.clientX-box.left,event.clientY-box.top);},{passive:false});
    root.addEventListener('pointerdown',event=>{this.swallowClick=false;if(event.button>1||!this.pane?.contains(event.target as Node)||(event.target as HTMLElement).closest('.tt-zoom'))return;this.drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};});
    window.addEventListener('pointermove',event=>{const drag=this.drag;if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;drag.moved=true;drag.x=event.clientX;drag.y=event.clientY;this.at.x+=dx;this.at.y+=dy;this.pane?.classList.add('dragging');this.place();});
    for(const name of ['pointerup','pointercancel'] as const)window.addEventListener(name,()=>{if(this.drag?.moved)this.swallowClick=true;this.drag=null;this.pane?.classList.remove('dragging');});
    root.addEventListener('focusin',event=>{const node=(event.target as HTMLElement);if(node.matches('.tt-node:focus-visible'))this.reveal(node);});
    window.addEventListener('resize',()=>{if(this.isOpen)this.fit();});
  }
  get isOpen(){return !this.root.hidden;}
  private get pane(){return this.root.querySelector<HTMLElement>('.tt-pane');}
  private get language():Language{return document.documentElement.lang==='cs'?'cs':'en';}
  private t(en:string,cs:string){return this.language==='cs'?cs:en;}
  private get level(){return Math.max(1,Number(this.station?.kind.slice(-1))||1) as 1|2|3;}
  open(station:Station,state:GameState){
    this.station=station;this.state=state;this.hash='';this.query='';this.view='tree';const unlocked=ensureTech(state).unlocked;
    // Start on something useful: what can be researched next at this table.
    const next=TECH_NODE_IDS.find(id=>!unlocked.includes(id)&&TECH_NODES[id].requiredWorkbenchLevel<=this.level&&TECH_NODES[id].prerequisites.every(p=>unlocked.includes(p)));this.choice={kind:'research',id:next??TECH_NODE_IDS.find(id=>!unlocked.includes(id))??TECH_NODE_IDS[0]!};
    this.shell();this.root.hidden=false;this.render();this.fit();this.root.focus({preventScroll:true});
  }
  close(){this.root.hidden=true;this.station=null;this.state=null;this.hash='';this.drag=null;}
  update(state:GameState){if(this.isOpen){this.state=state;this.render();}}

  private name(id:TechNodeId){return this.language==='cs'?nodeCs[id].name:TECH_NODES[id].displayName;}
  private about(id:TechNodeId){return this.language==='cs'?nodeCs[id].description:TECH_NODES[id].description;}
  /** Crafting may use the player's own chests nearby; research may not. */
  useChests=false;
  private stores(){const bag=packStation(this.state!);return [...bag?[bag]:[],...this.useChests?nearbyStores(this.state!.progression?.stations??[],this.state!.player.position):[]];}
  private count(id:string){return this.state!.inventory.reduce((n,stack)=>n+(stack?.itemId===id?stack.count:0),0);}
  private status(id:TechNodeId):'unlocked'|'available'|'resources'|'prerequisite'|'workbench'{const node=TECH_NODES[id],have=ensureTech(this.state!).unlocked;return have.includes(id)?'unlocked':this.level<node.requiredWorkbenchLevel?'workbench':!node.prerequisites.every(p=>have.includes(p))?'prerequisite':this.count('scrap')<node.scrapCost?'resources':'available';}
  /** A recipe is known once its research is done; the table it needs may still be missing. */
  private known(recipe:string){return !RECIPES[recipe]!.requiredTech||this.actions.craftStatus(recipe).reason!=='locked';}
  private statusText(id:TechNodeId,status=this.status(id)):string{const node=TECH_NODES[id];return status==='unlocked'?this.t('RESEARCHED','VYZKOUMÁNO'):status==='workbench'?this.t(`NEEDS WORKBENCH ${ROMAN[node.requiredWorkbenchLevel]}`,`JE POTŘEBA PRACOVNÍ STŮL ${ROMAN[node.requiredWorkbenchLevel]}`):status==='prerequisite'?this.t('EARLIER RESEARCH MISSING','CHYBÍ PŘEDCHOZÍ VÝZKUM'):status==='resources'?this.t('NOT ENOUGH SCRAP','NEDOSTATEK ŠROTU'):this.t('CAN BE RESEARCHED','LZE VYZKOUMAT');}
  private matches(...texts:string[]){return !this.query||texts.some(text=>plain(text).includes(this.query));}
  private hits(){const found:string[]=[];if(!this.query)return found;for(const item of LAYOUT.start)if(this.matches(itemName(RECIPES[item.recipe]!.resultItemId,this.language)))found.push(item.recipe);for(const node of LAYOUT.research){if(this.matches(this.name(node.id)))found.push(node.id);for(const item of node.items)if(this.matches(itemName(RECIPES[item.recipe]!.resultItemId,this.language)))found.push(item.recipe);}return found;}

  private click(target:HTMLElement){
    if(this.swallowClick){this.swallowClick=false;return;}
    const jump=target.closest<HTMLElement>('[data-tech-tier-jump]');if(jump){this.goTier(Number(jump.dataset.techTierJump) as 1|2|3);return;}
    const view=target.closest<HTMLElement>('[data-tech-view]')?.dataset.techView;if(view==='tree'||view==='craft'){this.view=view;if(view==='craft'&&(this.choice.kind==='research'||!this.known(this.choice.id)))this.shown='known';if(view==='craft'&&(this.choice.kind==='research'||!this.known(this.choice.id)))this.choice={kind:'recipe',id:this.madeHere()[0]!.id};this.hash='';this.render();if(view==='tree')this.fit();return;}
    const shown=target.closest<HTMLElement>('[data-tech-shown]')?.dataset.techShown as typeof this.shown|undefined;if(shown){this.shown=shown;const first=this.listed()[0];if(first&&!(this.choice.kind==='recipe'&&this.listed().some(r=>r.id===this.choice.id)))this.choice={kind:'recipe',id:first.id};this.hash='';this.render();this.root.querySelector<HTMLElement>('.tt-craft')?.scrollTo(0,0);return;}
    const pick=target.closest<HTMLElement>('[data-tech-node],[data-tech-recipe]');if(pick){this.choice=pick.dataset.techNode?{kind:'research',id:pick.dataset.techNode as TechNodeId}:{kind:'recipe',id:pick.dataset.techRecipe!};this.hash='';this.render();if(pick.dataset.techNode&&this.view==='craft'){this.view='tree';this.hash='';this.render();this.fit();}if(!pick.classList.contains('tt-node')&&this.view==='tree')this.showChoice();return;}
    const action=target.closest<HTMLElement>('[data-tech-action]'),what=action?.dataset.techAction;if(!action)return;
    if(what==='close')this.actions.close();
    if(what==='zoomIn')this.zoomBy(1.25);if(what==='zoomOut')this.zoomBy(.8);if(what==='reset')this.fit(true);if(what==='clearSearch')this.clearSearch();
    if(what==='research'){const result=this.actions.research(action.dataset.techId as TechNodeId);this.hash='';if(result.ok)this.render();else this.flash(this.reason(result));}
    if(what==='craft'){const ok=this.actions.craft(action.dataset.techId!);this.hash='';this.render();if(ok)this.flash(this.t('Added to the crafting queue','Přidáno do výroby'),true);}
  }
  private nodeOf(choice:Choice){return this.root.querySelector<HTMLElement>(choice.kind==='research'?`.tt-world [data-tech-node="${choice.id}"]`:`.tt-world [data-tech-recipe="${choice.id}"]`);}
  /** Arrows walk from box to box, Enter chooses one, a second Enter goes to its button and the left arrow leads back. Without a focused box the arrows move the whole tree. */
  private walk(event:KeyboardEvent):boolean{
    const on=document.activeElement as HTMLElement|null,enter=event.code==='Enter'||event.code==='NumpadEnter',way=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]} as Record<string,[-1|0|1,-1|0|1]>)[event.code],inDetail=!!on?.closest('.tt-detail');if(event.shiftKey)return false;
    if(enter&&on===this.root){this.nodeOf(this.choice)?.focus();return true;}
    if(event.code==='ArrowLeft'&&inDetail){this.nodeOf(this.choice)?.focus();return true;}if(!on?.matches('.tt-world .tt-node'))return false;
    const here:Choice=on.dataset.techNode?{kind:'research',id:on.dataset.techNode as TechNodeId}:{kind:'recipe',id:on.dataset.techRecipe!};
    if(enter){if(!this.chosen(here.kind,here.id))return false;const button=this.root.querySelector<HTMLElement>('.tt-detail .tt-primary:enabled');button?.focus();return !!button;}
    const box=way&&this.boxOf(here);if(!box)return false;const next=boxTowards(box,treeBoxes(LAYOUT),way[0],way[1]);if(next)this.nodeOf('id' in next?{kind:'research',id:next.id}:{kind:'recipe',id:next.recipe})?.focus();return true;
  }
  private key(event:KeyboardEvent){
    if(this.view!=='tree'||event.ctrlKey||event.metaKey||event.altKey)return;if(this.walk(event)){event.preventDefault();event.stopPropagation();return;}const step=70,by:Record<string,[number,number]>={ArrowLeft:[step,0],ArrowRight:[-step,0],ArrowUp:[0,step],ArrowDown:[0,-step]},move=by[event.code];
    if(move){this.at.x+=move[0];this.at.y+=move[1];this.place();}else if(event.key==='+'||event.key==='=')this.zoomBy(1.25);else if(event.key==='-')this.zoomBy(.8);else if(event.key==='0')this.fit(true);else return;event.preventDefault();event.stopPropagation();
  }
  private clearSearch(){this.query='';const field=this.root.querySelector<HTMLInputElement>('.tt-search input');if(field){field.value='';field.focus();}this.hash='';this.render();}
  private reason(result:ResearchResult){
    if(result.reason==='resources')return this.t(`Not enough scrap: ${result.node?.scrapCost} needed, ${result.remainingScrap??0} carried`,`Málo šrotu: potřebuješ ${result.node?.scrapCost}, máš ${result.remainingScrap??0}`);
    if(result.reason==='workbench')return this.t(`Workbench ${ROMAN[result.node?.requiredWorkbenchLevel??1]} is needed close by`,`Poblíž musí stát pracovní stůl ${ROMAN[result.node?.requiredWorkbenchLevel??1]}`);
    if(result.reason==='prerequisite')return this.t('Earlier research is missing','Chybí předchozí výzkum');if(result.reason==='already-unlocked')return this.t('Already researched','Už je vyzkoumáno');return this.t('Research unavailable','Výzkum není dostupný');
  }
  private flash(message:string,good=false){const note=this.root.querySelector<HTMLElement>('.tech-tree-notice');if(!note)return;note.textContent=message;note.classList.toggle('good',good);note.hidden=false;window.clearTimeout(this.noticeTimer);this.noticeTimer=window.setTimeout(()=>{note.hidden=true;},2600);}

  // ---- moving about ----
  private rem(){return parseFloat(getComputedStyle(document.documentElement).fontSize)||16;}
  private place(){
    const pane=this.pane,world=this.root.querySelector<HTMLElement>('.tt-world');if(!pane||!world)return;const rem=this.rem(),w=LAYOUT.width*rem*this.at.zoom,h=LAYOUT.height*rem*this.at.zoom,keep=90;
    // A corner of the tree always stays in the picture.
    this.at.x=Math.max(keep-w,Math.min(pane.clientWidth-keep,this.at.x));this.at.y=Math.max(keep-h,Math.min(pane.clientHeight-keep,this.at.y));
    world.style.transform=`translate(${this.at.x}px,${this.at.y}px) scale(${this.at.zoom})`;const shown=this.root.querySelector('.tt-zoom output');if(shown)shown.textContent=`${Math.round(this.at.zoom*100)} %`;this.markTier(this.tierInView());
  }
  private zoomBy(factor:number,x?:number,y?:number){const pane=this.pane;if(!pane)return;const cx=x??pane.clientWidth/2,cy=y??pane.clientHeight/2,zoom=Math.max(ZOOM_MIN,Math.min(ZOOM_MAX,this.at.zoom*factor)),k=zoom/this.at.zoom;this.at.x=cx-(cx-this.at.x)*k;this.at.y=cy-(cy-this.at.y)*k;this.at.zoom=zoom;this.place();}
  /** The tree fills the width and starts at the player's table. `whole` shows everything. */
  private fit(whole=false){
    const pane=this.pane;if(!pane||this.view!=='tree')return;const rem=this.rem(),wide=pane.clientWidth/(LAYOUT.width*rem),all=Math.min(wide,pane.clientHeight/(LAYOUT.height*rem));this.at.zoom=Math.max(ZOOM_MIN,Math.min(1.25,whole?all:Math.max(.7,wide)));
    this.at.x=(pane.clientWidth-LAYOUT.width*rem*this.at.zoom)/2;this.at.y=0;if(whole)this.place();else{this.goTier(this.level);if(wide<.7)this.showChoice();}
  }
  private centre(x:number,y:number){const pane=this.pane;if(!pane)return;const rem=this.rem();this.at.x=pane.clientWidth/2-x*rem*this.at.zoom;this.at.y=pane.clientHeight/2-y*rem*this.at.zoom;
    // Do not leave empty space on one side while the other side is cut off.
    const w=LAYOUT.width*rem*this.at.zoom,h=LAYOUT.height*rem*this.at.zoom;this.at.x=w>pane.clientWidth?Math.max(pane.clientWidth-w,Math.min(0,this.at.x)):(pane.clientWidth-w)/2;this.at.y=h>pane.clientHeight?Math.max(pane.clientHeight-h,Math.min(0,this.at.y)):(pane.clientHeight-h)/2;this.place();}
  private goTier(tier:1|2|3){if(this.view!=='tree'){this.view='tree';this.hash='';this.render();}const pane=this.pane,band=LAYOUT.bands.find(b=>b.tier===tier)!;if(!pane)return;const rem=this.rem();if(this.at.zoom<.7)this.at.zoom=Math.max(.7,Math.min(1.25,pane.clientWidth/(LAYOUT.width*rem)));this.centre(LAYOUT.width/2,band.y+band.h/2);const top=-band.y*rem*this.at.zoom;
    // A level taller than the window starts with its heading.
    if(band.h*rem*this.at.zoom>pane.clientHeight){this.at.y=top;this.place();}this.markTier(tier);}
  private markTier(tier:number){this.root.querySelectorAll<HTMLElement>('[data-tech-tier-jump]').forEach(button=>{if(Number(button.dataset.techTierJump)===tier)button.setAttribute('aria-current','location');else button.removeAttribute('aria-current');});}
  /** The level in the middle of the window, for the tabs. */
  private tierInView(){const pane=this.pane;if(!pane)return 1;const y=(pane.clientHeight/2-this.at.y)/(this.rem()*this.at.zoom);return Math.max(1,LAYOUT.bands.filter(b=>b.y<=y).pop()?.tier??1);}
  private boxOf(choice:Choice){if(choice.kind==='research')return LAYOUT.research.find(n=>n.id===choice.id);return LAYOUT.start.find(i=>i.recipe===choice.id)??LAYOUT.research.flatMap(n=>n.items).find(i=>i.recipe===choice.id);}
  private showChoice(){const box=this.boxOf(this.choice);if(box)this.centre(box.x+box.w/2,box.y+box.h/2);}
  private showFirstMatch(){const first=this.hits()[0];if(!first||this.view!=='tree')return;this.choice=first in TECH_NODES?{kind:'research',id:first as TechNodeId}:{kind:'recipe',id:first};this.hash='';this.render();this.showChoice();}
  private reveal(node:HTMLElement){const pane=this.pane!.getBoundingClientRect(),box=node.getBoundingClientRect(),out=Math.max(pane.left+30-box.left,0)||Math.min(pane.right-30-box.right,0),down=Math.max(pane.top+30-box.top,0)||Math.min(pane.bottom-30-box.bottom,0);if(out||down){this.at.x+=out;this.at.y+=down;this.pane!.scrollTo(0,0);this.place();}}

  // ---- markup ----
  private shell(){
    const level=this.level,t=(en:string,cs:string)=>this.t(en,cs);
    this.root.setAttribute('aria-label',t(`Workbench ${ROMAN[level]}`,`Pracovní stůl ${ROMAN[level]}`));
    this.root.innerHTML=`<div class="tech-tree-shell"><header class="tech-tree-header"><h2>${t('WORKBENCH','PRACOVNÍ STŮL')} ${ROMAN[level]}</h2><nav class="tt-views" role="tablist"><button role="tab" data-tech-view="tree">${t('RESEARCH TREE','STROM VÝZKUMU')}</button><button role="tab" data-tech-view="craft">${t('CRAFTING','VÝROBA')}</button></nav><div class="tt-purse"></div><button class="tt-close" data-tech-action="close">${t('CLOSE','ZAVŘÍT')} <kbd>ESC</kbd></button></header>
<div class="tt-tools"><nav class="tech-tier-nav" aria-label="${t('Workbench levels','Úrovně pracovního stolu')}">${([1,2,3] as const).map(tier=>`<button data-tech-tier-jump="${tier}" class="${tier<=level?'open':'closed'}" aria-controls="tech-tier-${tier}"><b>${t('BENCH','STŮL')} ${ROMAN[tier]}</b><span>${tier===level?t('you are here','jsi tady'):tier<level?t('accessible','přístupný'):t('locked','zamčený')}</span><em data-tier-progress="${tier}"></em></button>`).join('')}</nav><div class="tt-search" role="search"><input type="text" autocomplete="off" spellcheck="false" maxlength="40" placeholder="${t('Search items and research','Hledat předměty a výzkum')}" aria-label="${t('Search items and research','Hledat předměty a výzkum')}"><output aria-live="polite"></output><button data-tech-action="clearSearch" aria-label="${t('Clear search','Smazat hledání')}" hidden>×</button></div><ul class="tech-legend"><li class="tech-legend-item unlocked"><i></i>${t('done','hotovo')}</li><li class="tech-legend-item available"><i></i>${t('available','dostupné')}</li><li class="tech-legend-item locked"><i></i>${t('locked','zamčené')}</li></ul></div>
<div class="tt-body"><div class="tt-main"><div class="tt-pane"><div class="tt-world" style="width:${LAYOUT.width}rem;height:${LAYOUT.height}rem"></div></div><div class="tt-zoom"><button data-tech-action="zoomOut" aria-label="${t('Zoom out','Oddálit')}">−</button><output></output><button data-tech-action="zoomIn" aria-label="${t('Zoom in','Přiblížit')}">+</button><button data-tech-action="reset">${t('SHOW ALL','UKÁZAT VŠE')}</button></div><p class="tt-help">${t('Drag to move · wheel to zoom','Tažením posuneš · kolečkem přiblížíš')}</p><div class="tt-craft"></div></div><aside class="tt-detail" aria-live="polite"></aside></div><p class="tech-tree-notice" role="status" hidden></p></div>`;
  }
  private render(){
    if(!this.state||!this.station)return;const state=this.state,tech=ensureTech(state),queue=state.craftQueue;
    const hash=JSON.stringify([this.view,this.shown,this.choice,this.query,this.language,tech.unlocked,state.inventory.map(stack=>stack&&[stack.itemId,stack.count]),queue.length,queue[0]&&Math.ceil(queue[0].remaining),this.stores().map(s=>[s.id,s.inventory.map(stack=>stack&&[stack.itemId,stack.count])])]);if(hash===this.hash)return;this.hash=hash;
    const find=(selector:string)=>this.root.querySelector<HTMLElement>(selector)!,t=(en:string,cs:string)=>this.t(en,cs),hits=this.hits();
    this.root.dataset.view=this.view;this.root.querySelectorAll<HTMLElement>('[data-tech-view]').forEach(tab=>tab.setAttribute('aria-selected',String(tab.dataset.techView===this.view)));
    patchMarkup(find('.tt-purse'),`${queue.length?`<span class="tt-queue">${t('Crafting','Vyrábí se')}: ${esc(itemName(RECIPES[queue[0]!.recipeId]?.resultItemId??'wood',this.language))} · ${Math.ceil(queue[0]!.remaining)} s${queue.length>1?` · +${queue.length-1}`:''}</span>`:''}<img src="${ITEMS.scrap.icon}" alt=""><b>${this.count('scrap')}</b><span>${t('scrap','šrotu')}</span>`);
    find('.tt-search output').textContent=this.query?hits.length?t(`${hits.length} found`,`nalezeno ${hits.length}`):t('nothing found','nic nenalezeno'):'';find('.tt-search button').hidden=!this.query;
    this.root.querySelectorAll<HTMLElement>('[data-tier-progress]').forEach(at=>{const ids=TECH_NODE_IDS.filter(id=>TECH_NODES[id].tier===Number(at.dataset.tierProgress));at.textContent=`${ids.filter(id=>tech.unlocked.includes(id)).length} / ${ids.length}`;});
    patchMarkup(find('.tt-world'),this.tree());patchMarkup(find('.tt-craft'),this.craftList());patchMarkup(find('.tt-detail'),this.choice.kind==='research'?this.researchDetail(this.choice.id):this.recipeDetail(this.choice.id));
  }
  private chosen(kind:Choice['kind'],id:string){return this.choice.kind===kind&&this.choice.id===id;}
  private tile(item:{recipe:string;x:number;y:number;w:number;h:number},group:TechNodeId|null){
    const recipe=RECIPES[item.recipe]!,name=itemName(recipe.resultItemId,this.language),status=group?this.status(group):'unlocked',state=status==='unlocked'?'unlocked':status==='available'?'available':'locked';
    return `<button class="tt-node tt-item ${state} ${this.chosen('recipe',item.recipe)?'chosen':''} ${this.matches(name)?'':'dim'}" data-tech-recipe="${item.recipe}" style="left:${item.x}rem;top:${item.y}rem;width:${item.w}rem;height:${item.h}rem" title="${esc(name)}" aria-label="${esc(name)}"><img src="${ITEMS[recipe.resultItemId].icon}" alt="" draggable="false">${recipe.resultCount>1?`<small>×${recipe.resultCount}</small>`:''}</button>`;
  }
  private tree(){
    const t=(en:string,cs:string)=>this.t(en,cs),unlocked=ensureTech(this.state!).unlocked,level=this.level;
    const bands=LAYOUT.bands.map(c=>{const next=c.tier>level?`workbench${c.tier}`:'';return `<section class="tt-column ${c.tier?'tech-tier':'tt-start'} ${c.tier<=level?'open':'closed'}" ${c.tier?`id="tech-tier-${c.tier}" data-tech-tier="${c.tier}"`:''} style="left:${c.x}rem;top:${c.y}rem;width:${c.w}rem;height:${c.h}rem"><h3>${c.tier?`${t('WORKBENCH','PRACOVNÍ STŮL')} ${ROMAN[c.tier]}`:t('KNOWN FROM THE START','UMÍŠ OD ZAČÁTKU')}</h3><span>${!c.tier?t('no research needed','bez výzkumu'):c.tier<=level?t('research open','výzkum otevřený'):RECIPES[next]?`<button data-tech-recipe="${next}">${t('build it to open','otevře se po postavení')}</button>`:t('build it to open','otevře se po postavení')}</span></section>`;}).join('');
    const frames=LAYOUT.research.map(({id,group:g})=>`<i class="tt-group ${unlocked.includes(id)?'unlocked':''}" style="left:${g.x}rem;top:${g.y}rem;width:${g.w}rem;height:${g.h}rem"></i>`).join('');
    const lines=`<svg viewBox="0 0 ${LAYOUT.width} ${LAYOUT.height}" aria-hidden="true">${[...LAYOUT.edges].sort((a,b)=>Number(unlocked.includes(a.from))-Number(unlocked.includes(b.from))).map(edge=>`<path data-from="${edge.from}" data-to="${edge.to}" class="${unlocked.includes(edge.from)?'lit':''} ${this.chosen('research',edge.to)||this.chosen('research',edge.from)?'near':''}" d="${edge.path}"/>`).join('')}</svg>`;
    const groups=LAYOUT.research.map(box=>{const node=TECH_NODES[box.id],status=this.status(box.id),state=status==='unlocked'?'unlocked':status==='available'?'available':'locked',name=this.name(box.id),face=FACE[box.id]??RECIPES[node.unlocksRecipes[0]!]!.resultItemId;
      return `<button class="tt-node tech-node ${status} ${state}-state ${this.chosen('research',box.id)?'chosen':''} ${this.matches(name)?'':'dim'}" data-tech-node="${box.id}" data-tech-state="${state}" style="left:${box.x}rem;top:${box.y}rem;width:${box.w}rem;height:${box.h}rem" aria-label="${esc(name)}, ${esc(this.statusText(box.id,status))}"><img src="${ITEMS[face].icon}" alt="" draggable="false"><span><b>${esc(name)}</b><small>${status==='unlocked'?`✓ ${t('researched','vyzkoumáno')}`:`${node.scrapCost} ${t('scrap','šrotu')}`}</small></span>${state==='locked'&&status!=='resources'?'<i class="tt-lock" aria-hidden="true"></i>':''}</button>${box.items.map(item=>this.tile(item,box.id)).join('')}`;}).join('');
    return bands+lines+frames+LAYOUT.start.map(item=>this.tile(item,null)).join('')+groups;
  }
  /** Known recipes this table is good enough for. */
  private madeHere(){return Object.values(RECIPES).filter(recipe=>this.known(recipe.id)&&(recipe.requiredWorkbenchLevel??0)<=this.level);}
  private lockedRecipes(){return Object.values(RECIPES).filter(recipe=>!this.known(recipe.id)||(recipe.requiredWorkbenchLevel??0)>this.level).sort((a,b)=>this.order(a.id)-this.order(b.id));}
  /** Locked recipes follow the tree: what can be opened first stands first. */
  private order(recipe:string){const at=LAYOUT.research.findIndex(node=>node.id===RECIPES[recipe]!.requiredTech);return this.known(recipe)?-1:at;}
  private listed(){return this.shown==='locked'?this.lockedRecipes():this.shown==='ready'?this.madeHere().filter(recipe=>this.actions.craftStatus(recipe.id).craftable):this.madeHere();}
  /** What stands in the way of a locked recipe: research, or only a better table. */
  private lockOf(recipe:string):string{const {requiredTech:tech,requiredWorkbenchLevel:level}=RECIPES[recipe]!;return tech&&!this.known(recipe)?techNodeName(this.language,tech as TechNodeId):`${this.t('Needs workbench','Chce pracovní stůl')} ${ROMAN[level as 1|2|3]}`;}
  private craftList(){
    if(this.view!=='craft')return '';const t=(en:string,cs:string)=>this.t(en,cs),locked=this.shown==='locked',list=this.listed(),groups=new Map<string,string[]>();
    for(const recipe of list){const key=locked?this.lockOf(recipe.id):recipeCategoryName(this.language,recipe.category),ids=groups.get(key)??[];ids.push(recipe.id);groups.set(key,ids);}
    const tabs=([['known',t('Made here','Tady vyrobíš'),this.madeHere().length],['ready',t('Ready now','Máš na to'),this.madeHere().filter(recipe=>this.actions.craftStatus(recipe.id).craftable).length],['locked',t('Locked','Zamčené'),this.lockedRecipes().length]] as const).map(([id,name,count])=>`<button data-tech-shown="${id}" aria-pressed="${this.shown===id}">${name} <b>${count}</b></button>`).join('');
    const body=[...groups].map(([title,ids])=>{const tech=locked&&!this.known(ids[0]!)?RECIPES[ids[0]!]!.requiredTech:undefined;return `<section><h3>${esc(title)}${tech?` <button data-tech-node="${tech}">${t('show research','ukázat výzkum')}</button>`:''}</h3><div>${ids.map(id=>{const recipe=RECIPES[id]!,name=itemName(recipe.resultItemId,this.language);return `<button class="tt-made ${locked?'locked':this.actions.craftStatus(id).craftable?'ready':''} ${this.chosen('recipe',id)?'chosen':''} ${this.matches(name)?'':'dim'}" data-tech-recipe="${id}"><img src="${ITEMS[recipe.resultItemId].icon}" alt="" draggable="false"><b>${esc(name)}${recipe.resultCount>1?` ×${recipe.resultCount}`:''}</b></button>`;}).join('')}</div></section>`;}).join('');
    return `<nav class="tt-shown">${tabs}</nav>${body||`<p class="tt-empty">${t('Nothing here yet.','Zatím tu nic není.')}</p>`}`;
  }
  private need(ok:boolean,text:string,icon?:string){return `<li class="${ok?'met':'missing'}">${icon?`<img src="${icon}" alt="">`:'<i aria-hidden="true"></i>'}<span>${text}</span></li>`;}
  private researchDetail(id:TechNodeId){
    const t=(en:string,cs:string)=>this.t(en,cs),node=TECH_NODES[id],status=this.status(id),unlocked=ensureTech(this.state!).unlocked,scrap=this.count('scrap'),face=FACE[id]??RECIPES[node.unlocksRecipes[0]!]!.resultItemId,done=status==='unlocked',path=techPath(id,unlocked);
    return `<div class="tt-face"><img src="${ITEMS[face].icon}" alt=""></div><p class="tt-kind">${t('Research','Výzkum')} · ${t('workbench','pracovní stůl')} ${ROMAN[node.requiredWorkbenchLevel]}</p><h2>${esc(this.name(id))}</h2><p>${esc(this.about(id))}</p>
<h4>${t('UNLOCKS','ODEMKNE')}</h4><ul class="tt-gives">${node.unlocksRecipes.map(r=>{const item=RECIPES[r]!.resultItemId;return `<li><button data-tech-recipe="${r}"><img src="${ITEMS[item].icon}" alt=""><span>${esc(itemName(item,this.language))}</span></button></li>`;}).join('')}</ul>
${done?'':`<h4>${t('CONDITIONS','PODMÍNKY')}</h4><ul class="tt-needs">${this.need(scrap>=node.scrapCost,`${node.scrapCost} ${t('scrap','šrotu')} <small>${t('you have','máš')} ${scrap}</small>`,ITEMS.scrap.icon)}${this.need(this.level>=node.requiredWorkbenchLevel,`${t('Workbench','Pracovní stůl')} ${ROMAN[node.requiredWorkbenchLevel]}`)}${node.prerequisites.map(p=>this.need(unlocked.includes(p),`<button class="tech-node-prereq" data-tech-node="${p}">${esc(techNodeName(this.language,p))}</button>`)).join('')}</ul>${path.steps.length>1?`<p class="tt-path">${t('Whole way','Celá cesta')}: ${path.steps.map(step=>esc(techNodeName(this.language,step))).join(' → ')} · <b>${path.cost} ${t('scrap','šrotu')}</b></p>`:''}`}
<div class="tt-act"><strong class="tech-node-state ${status}">${done?'✓ ':''}${this.statusText(id,status)}</strong>${status==='available'?`<button class="tt-primary" data-tech-action="research" data-tech-id="${id}">${t('RESEARCH','VYZKOUMAT')} · ${node.scrapCost} ${t('SCRAP','ŠROTU')}</button>`:''}</div>`;
  }
  private recipeDetail(id:string){
    const t=(en:string,cs:string)=>this.t(en,cs),recipe=RECIPES[id]!,item=recipe.resultItemId,level=(recipe.requiredWorkbenchLevel??0) as 0|1|2|3,known=this.known(id),status=this.actions.craftStatus(id),tech=recipe.requiredTech;
    const reason=status.reason==='workbench'?t(`WORKBENCH ${ROMAN[level]} IS NEEDED`,`JE POTŘEBA PRACOVNÍ STŮL ${ROMAN[level]}`):status.reason==='resources'?t('MATERIALS MISSING','CHYBÍ SUROVINY'):status.reason==='queue-full'?t('CRAFTING QUEUE IS FULL','FRONTA VÝROBY JE PLNÁ'):status.reason==='inventory-space'?t('NO ROOM IN THE PACK','V BATOHU NENÍ MÍSTO'):status.reason==='locked'?t('NOT RESEARCHED YET','ZATÍM NEVYZKOUMÁNO'):t('CAN BE MADE','LZE VYROBIT');
    return `<div class="tt-face"><img src="${ITEMS[item].icon}" alt=""></div><p class="tt-kind">${esc(recipeCategoryName(this.language,recipe.category))} · ${recipe.craftTime} s</p><h2>${esc(itemName(item,this.language))}${recipe.resultCount>1?` ×${recipe.resultCount}`:''}</h2><p>${esc(itemDescription(item,this.language,ITEMS[item].description))}</p>
<h4>${t('MATERIALS','SUROVINY')}</h4><ul class="tt-needs">${Object.entries(recipe.ingredients).map(([need,count])=>{const {carried,stored}=stockOf(this.state!.inventory,this.stores(),need as ItemId),have=carried+stored;return this.need(have>=count!,`${esc(itemName(need as ItemId,this.language))} <small>${have} / ${count}${stored?` · ${t(`${stored} in chests`,`v truhlách ${stored}`)}`:''}</small>`,ITEMS[need as ItemId].icon);}).join('')}</ul>
<h4>${t('CONDITIONS','PODMÍNKY')}</h4><ul class="tt-needs">${level?this.need(this.level>=level,`${t('Workbench','Pracovní stůl')} ${ROMAN[level]}`):this.need(true,t('Can be made anywhere','Vyrobíš kdekoli'))}${tech?this.need(known,`<button data-tech-node="${tech}">${esc(techNodeName(this.language,tech))}</button>`):this.need(true,t('No research needed','Bez výzkumu'))}</ul>
<div class="tt-act"><strong class="tech-node-state ${status.craftable?'available':'resources'}">${reason}</strong>${known?`<button class="tt-primary" data-tech-action="craft" data-tech-id="${id}" ${status.craftable?'':'disabled'}>${t('CRAFT','VYROBIT')}</button>`:`<button class="tt-primary" data-tech-node="${tech}">${t('SHOW THE RESEARCH','UKÁZAT VÝZKUM')}</button>`}</div>`;
  }
}
