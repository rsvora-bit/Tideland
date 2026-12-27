import type {GameState,ItemId,Language} from '../core/types';
import {ITEMS} from '../items/definitions';
import {itemDescription,itemName} from '../items/localization';
import {itemCondition,maxDurability} from '../combat/durability';
import {canEquip,EQUIPMENT} from '../combat/equipment';
import {isAttachment} from '../combat/attachments';
import {INVENTORY,POWER_TOOLS} from '../config/gameplay';
import {recipeFor} from '../crafting/chains';
import {RECIPES} from '../crafting/recipes';
import './inventory-desk.css';

/** What the desk needs from the interface; it owns no state of the game. */
export interface DeskHost {
  root:HTMLElement;open:()=>boolean;state:()=>GameState|null;language:()=>Language;
  /** Runs an action of the item panel for the given place of the pack. */
  act:(action:string,slot:number)=>void;move:(from:number,to:number)=>void;quickMove:(slot:number)=>void;
  favourite:(recipe:string)=>void;isFavourite:(recipe:string)=>boolean;search:()=>void;
}
const esc=(value:unknown)=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
type Entry=[action:string,en:string,cs:string,key?:string];

/** Actions of one place of the pack, the usual one first. */
export function slotActions(state:Pick<GameState,'inventory'>&{player?:GameState['player']},slot:number):Entry[]{
  const stack=state.inventory[slot];if(!stack)return [];const item=ITEMS[stack.itemId],max=maxDurability(stack.itemId),list:Entry[]=[];
  if(item.consumable)list.push(['consume','Use','Použít']);
  if(isAttachment(stack.itemId))list.push(['fitPart','Put on a weapon','Nasadit na zbraň']);
  if(canEquip(stack.itemId))list.push(['wear','Wear','Obléct']);else if(slot<INVENTORY.HOTBAR_SLOTS)list.push(['equip','Take in hand','Vzít do ruky']);
  list.push(slot<INVENTORY.HOTBAR_SLOTS?['quickMove','To the pack','Do batohu','Shift']:['quickMove','To the belt','Na opasek','Shift']);
  if(state.player?.equipment?.back==='fieldPack')list.push(['stow','To the field pack','Do polního batohu']);
  if(stack.attachments?.length)list.push(['stripParts','Take the parts off','Sundat doplňky']);
  if(stack.count>1)list.push(['split','Split in half','Rozdělit napůl']);
  if(max&&itemCondition(stack)<max)list.push(['repairTool',stack.itemId==='divingTank'?'Fill with air':'Repair',stack.itemId==='divingTank'?'Naplnit vzduchem':'Opravit']);
  if(recipeFor(stack.itemId))list.push(['showRecipe','How it is made','Jak se vyrábí']);
  list.push(['drop','Drop','Zahodit','X']);return list;
}

/** Menu of an item, descriptions under the pointer and keys of the inventory. */
export class InventoryDesk {
  private readonly tip=document.createElement('div');private readonly menu=document.createElement('div');private hover:HTMLElement|null=null;private menuSlot=-1;private opener:HTMLElement|null=null;
  constructor(private readonly host:DeskHost){
    const {root}=host;this.tip.className='desk-tip';this.tip.hidden=true;this.tip.setAttribute('role','tooltip');this.menu.className='desk-menu';this.menu.hidden=true;this.menu.setAttribute('role','menu');root.append(this.tip,this.menu);
    root.addEventListener('pointerover',event=>this.point(event));root.addEventListener('pointermove',event=>{if(!this.tip.hidden)this.place(this.tip,event.clientX+18,event.clientY+18);});
    root.addEventListener('pointerleave',()=>this.leave());root.addEventListener('dragstart',()=>{this.leave();this.close();});
    root.addEventListener('contextmenu',event=>{if(!host.open())return;const target=event.target as HTMLElement,recipe=target.closest<HTMLElement>('.recipe-item')?.dataset.recipe,slot=target.closest<HTMLElement>('.inventory-grid [data-slot]');if(recipe){event.preventDefault();host.favourite(recipe);return;}if(slot){event.preventDefault();this.openMenu(slot,event.clientX,event.clientY);}});
    // Before the ordinary click, which only selects.
    root.addEventListener('click',event=>{if(!host.open())return;const target=event.target as HTMLElement;if(!this.menu.hidden&&!this.menu.contains(target))this.close();const slot=target.closest<HTMLElement>('.inventory-grid [data-slot]');if(slot&&event.shiftKey){event.preventDefault();event.stopImmediatePropagation();host.quickMove(Number(slot.dataset.slot));}},{capture:true});
// The pack is drawn anew after the first click, so the browser never sees a double click on one element.
    let last=-1,when=0;root.addEventListener('click',event=>{const slot=(event.target as HTMLElement).closest<HTMLElement>('.inventory-grid [data-slot]');if(!slot||!host.open()||event.shiftKey||event.detail===0){last=-1;return;}const at=Number(slot.dataset.slot),twice=at===last&&event.timeStamp-when<420;last=twice?-1:at;when=event.timeStamp;if(!twice)return;const first=host.state()&&slotActions(host.state()!,at)[0];if(first){event.preventDefault();event.stopImmediatePropagation();host.act(first[0],at);}},{capture:true});
    this.menu.addEventListener('click',event=>{event.stopPropagation();const entry=(event.target as HTMLElement).closest<HTMLElement>('[data-desk]');if(entry)this.run(entry.dataset.desk!);});
    this.menu.addEventListener('keydown',event=>{const items=[...this.menu.querySelectorAll<HTMLElement>('[data-desk]')],at=items.indexOf(document.activeElement as HTMLElement),step=event.code==='ArrowDown'?1:event.code==='ArrowUp'?-1:0;if(step)items[(at+step+items.length)%items.length]?.focus();else if(event.code==='Escape'||event.code==='Tab'){this.close();this.opener?.isConnected&&this.opener.focus();}else return;event.preventDefault();event.stopPropagation();});
    window.addEventListener('keydown',event=>this.key(event),{capture:true});window.addEventListener('blur',()=>{this.leave();this.close();});
  }
  /** The screen changed or the pack was drawn again. */
  refresh():void{if(!this.host.open()){this.leave();this.close();return;}if(this.hover&&!this.hover.isConnected){const same=this.hover.dataset.slot!==undefined?this.host.root.querySelector<HTMLElement>(`.inventory-grid [data-slot="${this.hover.dataset.slot}"]`):null;this.hover=same;if(!same?.matches(':hover'))this.leave();else this.describe(same);}}
  close():void{this.menu.hidden=true;this.menuSlot=-1;}
  private leave():void{this.hover=null;this.tip.hidden=true;}
  private t(en:string,cs:string){return this.host.language()==='cs'?cs:en;}
  private run(action:string):void{const slot=this.menuSlot;this.close();if(action==='quickMove')this.host.quickMove(slot);else this.host.act(action,slot);}
  private openMenu(slot:HTMLElement,x:number,y:number):void{
    const state=this.host.state(),at=Number(slot.dataset.slot),entries=state?slotActions(state,at):[];if(!entries.length){this.close();return;}
    this.leave();this.menuSlot=at;this.opener=slot;const stack=state!.inventory[at]!;
    this.menu.innerHTML=`<b>${esc(itemName(stack.itemId,this.host.language()))}</b>${entries.map(([action,en,cs,key])=>`<button role="menuitem" data-desk="${action}" class="${action==='drop'?'bad':''}">${this.t(en,cs)}${key?`<kbd>${key}</kbd>`:''}</button>`).join('')}`;
    this.menu.hidden=false;this.place(this.menu,x,y);this.menu.querySelector<HTMLElement>('[data-desk]')?.focus({preventScroll:true});
  }
  private point(event:PointerEvent):void{
    if(!this.host.open()||event.pointerType==='touch'||!this.menu.hidden)return;const target=(event.target as HTMLElement).closest<HTMLElement>('.inventory-grid [data-slot], .recipe-item, .ingredient[data-item], .equipment-slot[data-item], .craft-rail [data-category]');
    if(!target||event.buttons){this.leave();return;}if(target===this.hover)return;this.hover=target;this.describe(target);this.place(this.tip,event.clientX+18,event.clientY+18);
  }
  private describe(target:HTMLElement):void{
    // The browser's own label would cover ours.
    if(target.title)target.removeAttribute('title');const html=this.text(target);this.tip.hidden=!html;if(html)this.tip.innerHTML=html;
  }
  private text(target:HTMLElement):string{
    const state=this.host.state();if(!state)return '';if(target.dataset.category)return `<h4>${esc(target.getAttribute('aria-label')??'')}</h4>`;
    const slot=target.dataset.slot,stack=slot!==undefined&&!Number.isNaN(Number(slot))?state.inventory[Number(slot)]:null,recipe=target.dataset.recipe?RECIPES[target.dataset.recipe]:undefined,id=(stack?.itemId??recipe?.resultItemId??target.dataset.item) as ItemId|undefined;if(!id||!ITEMS[id])return '';
    const language=this.host.language(),max=stack?maxDurability(id):0,rows:string[]=[],row=(name:string,value:string)=>rows.push(`<dt>${name}</dt><dd>${value}</dd>`);
    if(stack){if(ITEMS[id].maxStack>1)row(this.t('Amount','Množství'),`${stack.count} / ${ITEMS[id].maxStack}`);if(max)row(this.t('Condition','Stav'),`${Math.ceil(itemCondition(stack))} / ${max}`);if(stack.loadedAmmo)row(...(POWER_TOOLS[id]?[this.t('Fuel','Palivo'),`${Math.round(stack.loadedAmmo/(POWER_TOOLS[id]!.tank??1)*100)} %`] as const:[this.t('Loaded','Nabito'),String(stack.loadedAmmo)] as const));}
    if(stack?.attachments?.length)row(this.t('Parts','Doplňky'),esc(stack.attachments.map(part=>itemName(part,language)).join(', ')));
    const wear=EQUIPMENT[id]?.mitigation;if(wear)for(const [kind,value] of Object.entries(wear))if(typeof value==='number'&&value>0)row(DAMAGE[kind]?.[language==='cs'?1:0]??kind,`−${Math.round(value*100)} %`);
    if(recipe){row(this.t('Time','Doba'),`${recipe.craftTime} s`);for(const [need,count] of Object.entries(recipe.ingredients))row(esc(itemName(need as ItemId,language)),String(count));}
    const keys=stack?this.t('Shift + click moves · 1–6 to the belt · right click for more','Shift + klik přesune · 1–6 na opasek · pravé tlačítko další možnosti'):recipe?this.host.isFavourite(recipe.id)?this.t('Right click removes it from favourites','Pravé tlačítko odebere z oblíbených'):this.t('Right click adds it to favourites','Pravé tlačítko přidá do oblíbených'):'';
    return `<h4>${esc(itemName(id,language))}</h4><p>${esc(itemDescription(id,language,ITEMS[id].description))}</p>${rows.length?`<dl>${rows.join('')}</dl>`:''}${keys?`<small>${keys}</small>`:''}`;
  }
  /** Keeps a box in the window. */
  private place(box:HTMLElement,x:number,y:number):void{const w=box.offsetWidth,h=box.offsetHeight;box.style.left=`${Math.max(8,x+w>innerWidth-8?Math.min(innerWidth-w-8,x-w-24):x)}px`;box.style.top=`${Math.max(8,Math.min(innerHeight-h-8,y))}px`;}
  private key(event:KeyboardEvent):void{
    if(!this.host.open()||event.ctrlKey||event.metaKey||event.altKey||event.repeat||(event.target as HTMLElement|null)?.matches?.('input,select,textarea'))return;
    if(!this.menu.hidden)return;
    if(event.code==='Slash'||event.key==='/'){event.preventDefault();event.stopPropagation();this.host.search();return;}
    const on=this.hover?.isConnected?this.hover:(document.activeElement as HTMLElement|null)?.closest<HTMLElement>('.inventory-screen [data-slot], .inventory-screen [data-recipe]');if(!on)return;
    if(on.dataset.recipe){if(event.code!=='KeyF')return;this.host.favourite(on.dataset.recipe);}
    else{
      const slot=Number(on.dataset.slot),belt=/^Digit([1-6])$/.exec(event.code);if(!Number.isInteger(slot)||!this.host.state()?.inventory[slot])return;
      if(belt)this.host.move(slot,Number(belt[1])-1);else if(event.code==='KeyX')this.host.act('drop',slot);else return;
    }
    event.preventDefault();event.stopPropagation();
  }
}
const DAMAGE:Record<string,[string,string]>={projectile:['Shots','Střely'],melee:['Blows','Údery'],bite:['Bites','Kousnutí'],cold:['Cold','Chlad'],toxic:['Poison','Jedy'],fall:['Falls','Pády'],explosion:['Blasts','Výbuchy'],wet:['Rain','Déšť'],environmental:['Surroundings','Okolí']};
