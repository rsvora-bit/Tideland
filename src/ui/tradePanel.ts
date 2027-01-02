import type {GameState,Language} from '../core/types';
import {ITEMS} from '../items/definitions';
import {itemName} from '../items/localization';
import {lotsLeft,postMemory,priceOf,SHOPS,type Offer,type Shop} from '../survival/outpostTrade';
import {patchMarkup} from './patchMarkup';
import {MISSION_SHOPS,type MissionShop} from '../survival/missions';

/** Window of a vending machine or a trader: what it sells, what it takes, the price, the stock and one button a line. */
export class TradePanel{
  readonly root=document.createElement('section');private shop:Shop|null=null;private timer=0;
  constructor(parent:HTMLElement,private readonly host:{state():GameState;count(item:Offer['item']):number;language():Language;trade(offer:Offer):void;close():void;/** The errand of a trader and what its button does. */errand(shop:MissionShop):{title:string;detail:string;reward:number;state:'offer'|'open'|'ready'|'none'};errandDo(shop:MissionShop,what:'take'|'finish'|'drop'):void}){
    this.root.className='survival-panel station-ui trade-panel';this.root.hidden=true;parent.append(this.root);
    this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('button');if(!b)return;if(b.dataset.action==='close'){this.host.close();return;}const what=b.dataset.errand as 'take'|'finish'|'drop'|undefined;if(what&&this.shop){this.host.errandDo(this.shop.id as MissionShop,what);this.update();return;}const offer=this.shop?.offers.find(o=>o.id===b.dataset.offer);if(offer){this.host.trade(offer);this.update();}});
  }
  get isOpen():boolean{return !this.root.hidden;}
  open(id:Shop['id']):void{this.shop=SHOPS.find(s=>s.id===id)??null;if(!this.shop)return;this.root.hidden=false;this.update();window.clearInterval(this.timer);this.timer=window.setInterval(()=>this.update(),1000);}
  close():void{this.root.hidden=true;this.shop=null;window.clearInterval(this.timer);}
  update():void{
    const shop=this.shop;if(!shop)return;const cs=this.host.language()==='cs',lang=cs?'cs':'en',t=(a:string,b:string)=>cs?a:b,state=this.host.state(),memory=postMemory(state),scrap=this.host.count('scrap'),minutes=Math.max(1,Math.ceil((memory.next-state.elapsed)/60)),icon=(item:Offer['item'])=>`<img draggable="false" src="${ITEMS[item].icon}" alt="">`;
    const line=(o:Offer)=>{const left=lotsLeft(memory,o),price=priceOf(memory,o),mine=this.host.count(o.item),sells=o.way==='sell',able=left>0&&(sells?scrap>=price:mine>=o.count),name=itemName(o.item,lang),why=!left?(sells?t('Vyprodáno','Sold out'):t('Už nebere','Takes no more')):able?'':sells?t('Málo šrotu','Too little scrap'):t('Nemáš dost','You have too few');
      return `<li class="${able?'able':''}">${icon(o.item)}<div><b>${name}${o.count>1?` ×${o.count}`:''}</b><small>${sells?t('Zbývá','Left'):t('Ještě vezme','Will take')} ${left} · ${t('máš','you have')} ${mine}</small></div><span class="trade-price">${sells?'':'+'}${price}${icon('scrap')}</span><button data-offer="${o.id}" ${able?'':'disabled'} aria-label="${sells?t('Koupit','Buy'):t('Prodat','Sell')}: ${name}">${able?(sells?t('KOUPIT','BUY'):t('PRODAT','SELL')):why}</button></li>`;};
    const part=(way:Offer['way'],title:string)=>{const list=shop.offers.filter(o=>o.way===way);return list.length?`<section><header><h2>${title}</h2></header><ul class="trade-lines">${list.map(line).join('')}</ul></section>`:'';};
    const task=(MISSION_SHOPS as readonly string[]).includes(shop.id)?this.host.errand(shop.id as MissionShop):null,errand=task?`<section class="trade-errand ${task.state}"><header><h2>${t('ÚKOL','ERRAND')}</h2></header><div><p><b>${task.title}</b><small>${task.detail}</small></p>${task.state==='none'?'':`<span class="trade-price">+${task.reward}${icon('scrap')}</span>${task.state==='offer'?`<button data-errand="take">${t('PŘIJMOUT','ACCEPT')}</button>`:`<button data-errand="finish" ${task.state==='ready'?'':'disabled'}>${t('ODEVZDAT','HAND IN')}</button><button data-errand="drop">${t('VZDÁT','GIVE UP')}</button>`}`}</div></section>`:'';
    patchMarkup(this.root,`<header class="station-header"><div class="station-header-label"><span>OUTPOST <i>/</i> ${shop.word?t('OBCHODNÍK','TRADER'):t('AUTOMAT','VENDING MACHINE')}</span></div><button data-action="close">${t('ZAVŘÍT · ESC','CLOSE · ESC')}</button></header><div class="station-title-block"><h1>${shop.name[cs?1:0]}</h1><p>${shop.word?.[cs?1:0]??t('Platí se šrotem. Bez vracení.','Scrap only. No returns.')}</p></div><div class="station-controls"><p data-status class="on">${t('TVŮJ ŠROT','YOUR SCRAP')} · ${scrap}</p><span class="trade-next">${t('Další zásoby za','Next delivery in')} ${minutes} min</span></div>${errand}<div class="station-columns">${part('sell',t('PRODÁVÁ','SELLS'))}${part('buy',t('VYKUPUJE','BUYS'))}</div>`);
  }
}
