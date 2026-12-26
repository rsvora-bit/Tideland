import type {InventorySlots} from '../inventory/inventory';
import {itemCount} from '../inventory/inventory';
import {ITEMS} from '../items/definitions';
import {itemName} from '../items/localization';
import type {ItemId,Language} from '../core/types';
import {STOCK,VEHICLE_NAME} from '../world/rollingStock';
import {loadOf,massOf,type Car} from '../world/train';
import {canLoad,STORE_ROOM} from '../world/freight';
import {patchMarkup} from './patchMarkup';

/** Window of a wagon: every kind of goods on one line, with what the player carries and what lies in the wagon. */
export class RailCargo{
  readonly root=document.createElement('section');private car:Car|null=null;/** Name and kind of a hold that is not a wagon. */private label:readonly [name:string,where:string]|null=null;
  constructor(parent:HTMLElement,private readonly host:{pack():InventorySlots;language():Language;move(car:Car,item:ItemId,count:number,load:boolean):void;/** Racks of the terminal while the wagon stands at it. */store(car:Car):Car|null;shift(from:Car,to:Car):void;close():void}){
    this.root.className='survival-panel station-ui rail-cargo';this.root.hidden=true;parent.append(this.root);
    this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('button');if(!b)return;if(b.dataset.action==='close'){this.host.close();return;}const store=this.car&&this.host.store(this.car);if(this.car&&store&&b.dataset.shift){if(b.dataset.shift==='in')this.host.shift(store,this.car);else this.host.shift(this.car,store);this.update();return;}if(this.car&&b.dataset.item){this.host.move(this.car,b.dataset.item as ItemId,Number(b.dataset.count),b.dataset.way==='load');this.update();}});
  }
  get isOpen():boolean{return !this.root.hidden;}
  get id():number|null{return this.car?.id??null;}
  open(car:Car,label:readonly [name:string,where:string]|null=null):void{this.car=car;this.label=label;this.root.hidden=false;this.update();}
  close():void{this.root.hidden=true;this.car=null;}
  update():void{
    const car=this.car;if(!car)return;const cs=this.host.language()==='cs',lang=cs?'cs':'en',t=(a:string,b:string)=>cs?a:b,pack=this.host.pack(),racks=car.id===0,room=car.room??STOCK[car.kind].cargo!.room,load=loadOf(car),share=Math.round(load/room*100);
    const items=[...new Set<ItemId>([...Object.keys(car.cargo??{}) as ItemId[],...pack.flatMap(s=>s&&(canLoad(car,s.itemId)>0)?[s.itemId]:[])])];
    const rows=items.map(item=>{const mine=itemCount(pack,item),there=car.cargo?.[item]??0,step=Math.max(1,Math.min(100,ITEMS[item].maxStack)),can=Math.min(mine,canLoad(car,item)),button=(way:'load'|'unload',n:number,label:string,on:boolean)=>`<button data-item="${item}" data-way="${way}" data-count="${n}" ${on?'':'disabled'}>${label}</button>`;
      return `<li><img src="${ITEMS[item].icon}" alt=""><div><b>${itemName(item,lang)}</b><small>${t('u tebe','you carry')} ${mine} · ${racks?t('ve skladu','in the store'):this.label?t('v lodi','aboard'):t('ve voze','in the wagon')} ${there}</small></div><span>${button('load',step,`${t('Naložit','Load')} ${step}`,can>0)}${button('load',1e6,t('Naložit vše','Load all'),can>0)}${button('unload',step,`${t('Vyložit','Unload')} ${step}`,there>0)}${button('unload',1e6,t('Vyložit vše','Unload all'),there>0)}</span></li>`;}).join('');
    const only=STOCK[car.kind].cargo!.items,store=this.host.store(car),kept=store?loadOf(store):0,dock=store?`<li class="rail-dock"><div><b>${t('Nákladový terminál','Freight terminal')}</b><small>${t('ve skladu','in the store')} ${kept} / ${STORE_ROOM}</small></div><span><button data-shift="out" ${load?'':'disabled'}>${t('Vše do skladu','All to the store')}</button><button data-shift="in" ${kept?'':'disabled'}>${t('Naložit ze skladu','Load from the store')}</button></span></li>`:'';
    patchMarkup(this.root,`<header class="station-header"><div class="station-header-label"><span>${this.label?.[1]??t('ŽELEZNICE','RAILWAY')} <i>/</i> ${t('NÁKLAD','FREIGHT')}</span></div><button data-action="close">${t('ZAVŘÍT · ESC','CLOSE · ESC')}</button></header><div class="station-title-block"><h1>${this.label?this.label[0]:racks?t('Sklad terminálu','Store of the terminal'):VEHICLE_NAME[car.kind][cs?0:1]}</h1><p>${t('Naloženo','Loaded')} ${load} / ${room} (${share} %)${racks?`. ${t('Vagon, který u terminálu stojí, naložíš a vyložíš najednou.','A wagon that stands at the terminal is loaded and unloaded in one go.')}`:this.label?'':` · ${massOf(car).toFixed(1).replace('.',cs?',':'.')} t. ${t('Těžší souprava se hůř rozjíždí a déle brzdí.','A heavier train starts slower and needs longer to stop.')}`}</p><p>${only?`${t('Veze jen','Carries only')}: ${only.map(i=>itemName(i,lang)).join(', ')}.`:t('Veze všechno, co se skládá na hromádky. Nástroje, zbraně a oblečení nech v bedně.','Carries everything that comes in stacks. Leave tools, weapons and clothing in a chest.')}</p></div><ul class="station-meals rail-cargo-list">${dock}${rows||`<li><div><b>${racks?t('Prázdný sklad','Empty store'):t('Prázdný vůz','Empty wagon')}</b><small>${t('Nemáš u sebe nic, co by sem patřilo.','You carry nothing that belongs here.')}</small></div></li>`}</ul>`);
  }
}
