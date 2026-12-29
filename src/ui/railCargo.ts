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
    /** Every kind of goods is one place of a grid, as in the inventory: a click moves a stack, the strip under it everything. */
    const place=(way:'load'|'unload',item:ItemId,held:number,can:number)=>{const step=Math.max(1,Math.min(100,ITEMS[item].maxStack)),name=itemName(item,lang),off=can>0?'':'disabled',does=way==='load'?t('Naložit','Load'):t('Vyložit','Unload');
      return `<div class="freight-slot"><button class="station-slot" data-item="${item}" data-way="${way}" data-count="${step}" title="${name} · ${does} ${Math.min(step,held)}" ${off}><small>${name}</small><img draggable="false" src="${ITEMS[item].icon}" alt=""><b>${held}</b></button><button class="freight-all" data-item="${item}" data-way="${way}" data-count="1000000" aria-label="${does}: ${name}" ${off}>${t('VŠE','ALL')}</button></div>`;};
    const grid=(cells:string[])=>`<div class="station-grid freight-grid">${cells.join('')}${'<span class="station-slot freight-empty"></span>'.repeat(Math.max(12,Math.ceil(cells.length/6)*6)-cells.length)}</div>`;
    const mine=items.filter(item=>itemCount(pack,item)>0),there=items.filter(item=>(car.cargo?.[item]??0)>0);
    const only=STOCK[car.kind].cargo!.items,store=this.host.store(car),kept=store?loadOf(store):0,dock=store?`<div class="station-controls"><span data-status>${t('Nákladový terminál','Freight terminal')} · ${kept} / ${STORE_ROOM}</span><button data-shift="out" ${load?'':'disabled'}>${t('Vše do skladu','All to the store')}</button><button data-shift="in" ${kept?'':'disabled'}>${t('Naložit ze skladu','Load from the store')}</button></div>`:'';
    patchMarkup(this.root,`<header class="station-header"><div class="station-header-label"><span>${this.label?.[1]??t('ŽELEZNICE','RAILWAY')} <i>/</i> ${t('NÁKLAD','FREIGHT')}</span></div><button data-action="close">${t('ZAVŘÍT · ESC','CLOSE · ESC')}</button></header><div class="station-title-block"><h1>${this.label?this.label[0]:racks?t('Sklad terminálu','Store of the terminal'):VEHICLE_NAME[car.kind][cs?0:1]}</h1><p>${t('Naloženo','Loaded')} ${load} / ${room} (${share} %)${racks?`. ${t('Vagon, který u terminálu stojí, naložíš a vyložíš najednou.','A wagon that stands at the terminal is loaded and unloaded in one go.')}`:this.label?'':` · ${massOf(car).toFixed(1).replace('.',cs?',':'.')} t. ${t('Těžší souprava se hůř rozjíždí a déle brzdí.','A heavier train starts slower and needs longer to stop.')}`}</p><p>${only?`${t('Veze jen','Carries only')}: ${only.map(i=>itemName(i,lang)).join(', ')}.`:t('Veze všechno, co se skládá na hromádky. Nástroje, zbraně a oblečení nech v bedně.','Carries everything that comes in stacks. Leave tools, weapons and clothing in a chest.')}</p></div><div class="station-columns"><section><header><h2>${t('TVŮJ INVENTÁŘ','YOUR INVENTORY')}</h2></header>${grid(mine.map(item=>place('load',item,itemCount(pack,item),Math.min(itemCount(pack,item),canLoad(car,item)))))}<p class="freight-note">${mine.length?t('Klik naloží hromádku, VŠE naloží všechno.','A click loads a stack, ALL loads everything.'):t('Nemáš u sebe nic, co by sem patřilo.','You carry nothing that belongs here.')}</p></section><section><header><h2>${racks?t('SKLAD','STORE'):this.label?t('NA PALUBĚ','ABOARD'):t('VE VOZE','IN THE WAGON')}</h2></header><div class="freight-fill" role="img" aria-label="${load} / ${room}"><i style="width:${Math.min(100,share)}%"></i></div>${dock}${grid(there.map(item=>place('unload',item,car.cargo?.[item]??0,car.cargo?.[item]??0)))}${there.length?'':`<p class="freight-note">${racks?t('Prázdný sklad','Empty store'):t('Prázdno','Nothing here yet')}</p>`}</section></div>`);
  }
}
