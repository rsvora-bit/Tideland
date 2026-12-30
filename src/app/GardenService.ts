import type {InteractionInfo,ItemId,Settings,Vec3} from '../core/types';
import type {GameSimulation} from '../simulation/GameSimulation';
import type {Station} from '../survival/stations';
import {itemName} from '../items/localization';
import {copyInventory,insertItem} from '../inventory/inventory';
import {itemCondition} from '../combat/durability';
import {ensureProgression} from '../survival/progression';
import {CROPS,cropOfSeed,GARDEN,gardenOf,harvestOf,isPlanter,isRipe,pour,sow,type CropId,type GardenAir} from '../survival/garden';
import type {GardenOrder} from '../survival/gardenPanel';

export interface GardenHost{
  simulation():GameSimulation;settings():Settings;held():ItemId|undefined;notify(text:string):void;key():string;
  sound(cue:string,at:Vec3):void;/** The hand of the player does something. */hand():void;/** Pack, hand and save changed. */changed():void;open(s:Station):void;
  /** Leaves and drops at a planter. */splash(at:Vec3,kind:'water'|'leaf'):void;roofOver(p:Vec3):boolean;freezing(p:Vec3):boolean;
}
/** Sowing, watering and harvest: the short way with a key in the world and the same orders from the window of the planter. */
export class GardenService{
  constructor(private readonly host:GardenHost){}
  private cs(){return this.host.settings().language==='cs';}
  private readonly airs=new Map<string,{at:number;air:GardenAir}>();
  /** Roof and frost over a planter, looked up every ten seconds of the game. */
  readonly airAt=(s:{id:string;position:Vec3}):GardenAir=>{
    const now=this.host.simulation().state.elapsed,known=this.airs.get(s.id);if(known&&Math.abs(now-known.at)<10)return known.air;
    const roof=this.host.roofOver(s.position),air={roof,/* a roof keeps the frost of the night off */frost:!roof&&this.host.freezing(s.position)};this.airs.set(s.id,{at:now,air});return air;
  };
  forget(id:string):void{this.airs.delete(id);}
  /** Water in the hand, in drinks. */
  private drinks():number{const state=this.host.simulation().state,stack=state.inventory[state.activeSlot];return stack?.itemId==='wateringCan'||stack?.itemId==='waterJug'?Math.floor(itemCondition(stack))-1:stack?.itemId==='canteen'?1:0;}
  prompt(s:Station):InteractionInfo{
    const cs=this.cs(),garden=gardenOf(s)!,held=this.host.held(),crop=cropOfSeed(held),ripe=garden.plots.filter(isRipe).length,free=garden.plots.filter(p=>!p).length,air=this.airAt(s),planted=garden.plots.length-free;
    const action=crop&&free?(cs?'ZASÍT':'SOW'):this.drinks()>0&&garden.water<.97?(cs?'ZALÍT':'WATER'):ripe?(cs?'SKLIDIT':'HARVEST'):cs?'OTEVŘÍT':'OPEN';
    const soil=garden.water<=0?(cs?'suchá půda':'dry soil'):`${cs?'vlhkost':'moisture'} ${Math.round(garden.water*100)} %`,next=garden.plots.reduce((n,p)=>p&&p.growth<1?Math.min(n,(1-p.growth)*CROPS[p.crop].seconds):n,Infinity);
    const state=air.frost&&planted?(cs?'mráz, růst stojí':'frost, growth rests'):ripe?`${cs?'zralé':'ripe'} ${ripe}/${planted}`:planted?(garden.water<=0?(cs?'růst stojí':'growth rests'):`${cs?'nejdřív za':'next in'} ${Math.max(1,Math.ceil(next/60))} min`):cs?'prázdný':'empty';
    return{title:cs?(s.kind==='smallPlanter'?'Malý záhon':'Velký záhon'):s.kind==='smallPlanter'?'Small planter':'Large planter',action,key:this.host.key(),detail:`${soil} · ${state}`};
  }
  /** The key in the world. Seeds in the hand are sown, water is poured, ripe plants are harvested, else the window opens. */
  use(s:Station):void{
    const garden=gardenOf(s)!,crop=cropOfSeed(this.host.held()),free=garden.plots.findIndex(p=>!p);
    if(crop&&free>=0)this.sow(s,free,crop);else if(this.drinks()>0&&garden.water<.97)this.water(s);else if(garden.plots.some(isRipe))this.harvest(s);else this.host.open(s);
  }
  order(s:Station,order:GardenOrder):void{
    if(!isPlanter(s.kind))return;const garden=gardenOf(s)!;
    if(order.do==='water')this.water(s,true);
    else if(order.do==='harvest')this.harvest(s);
    else if(order.do==='pick')this.harvest(s,order.plot);
    else if(order.do==='pull'){if(!garden.plots[order.plot])return;garden.plots[order.plot]=null;this.host.sound('foley.pickup',s.position);this.host.splash(s.position,'leaf');this.host.changed();}
    else if(order.do==='sow'||order.do==='fill'){const crop=order.crop as CropId;if(!Object.hasOwn(CROPS,crop))return;if(order.do==='sow')this.sow(s,order.plot,crop);else garden.plots.forEach((plot,i)=>{if(!plot&&this.host.simulation().count(CROPS[crop].seed))this.sow(s,i,crop,true);});}
  }
  private sow(s:Station,plot:number,crop:CropId,quiet=false):void{
    const sim=this.host.simulation(),garden=gardenOf(s)!;if(garden.plots[plot]||!sim.count(CROPS[crop].seed))return;
    if(!sim.testingMode)sim.removeItem(CROPS[crop].seed,1);sow(garden,plot,crop);this.host.hand();this.host.sound('foley.item.move',s.position);this.host.changed();
    if(!quiet&&garden.water<=0)this.host.notify(this.cs()?'Zaseto · půda je suchá, zalij ji':'Sown · the soil is dry, water it');
  }
  private water(s:Station,search=false):void{
    const sim=this.host.simulation(),state=sim.state,garden=gardenOf(s)!,cs=this.cs();if(garden.water>=.97){this.host.notify(cs?'Půda je mokrá dost':'The soil is wet enough');return;}
    // From the window any water of the pack will do; the can first, a pouch last.
    const usable=(i:number)=>{const x=state.inventory[i];return !!x&&(x.itemId==='canteen'||(x.itemId==='wateringCan'||x.itemId==='waterJug')&&itemCondition(x)>=2);},order=(['wateringCan','waterJug','canteen'] as const).flatMap(id=>state.inventory.flatMap((x,i)=>x?.itemId===id&&usable(i)?[i]:[]));
    const slot=usable(state.activeSlot)?state.activeSlot:search?order[0]??-1:-1;if(slot<0){this.host.notify(cs?'Potřebuješ vodu: konev, kanystr nebo plný vak':'You need water: a can, a jug or a full pouch');return;}
    const stack=state.inventory[slot]!;
    if(stack.itemId==='canteen'){pour(garden,1);if(--stack.count===0)state.inventory[slot]={itemId:'emptyCanteen',count:1};else sim.giveOrDrop('emptyCanteen');}
    else{const used=pour(garden,Math.floor(itemCondition(stack))-1);stack.condition=itemCondition(stack)-used;}
    this.host.hand();this.host.sound('foley.fill',s.position);this.host.splash(s.position,'water');this.host.changed();
  }
  private harvest(s:Station,only?:number):void{
    const sim=this.host.simulation(),garden=gardenOf(s)!,cs=this.cs(),got=new Map<ItemId,number>();let full=false;
    garden.plots.forEach((plot,i)=>{
      if(only!==undefined&&i!==only||!isRipe(plot)||full)return;const items=harvestOf(plot),preview=copyInventory(sim.state.inventory);
      // One plant comes whole or stays in the ground.
      if(items.some(x=>insertItem(preview,x.itemId,x.count)>0)||!sim.fitsQueue(preview)){full=true;return;}
      for(const x of items){sim.addItem(x.itemId,x.count);got.set(x.itemId,(got.get(x.itemId)??0)+x.count);}garden.plots[i]=null;
    });
    if(got.size){this.host.hand();this.host.sound('foley.pickup',s.position);this.host.splash(s.position,'leaf');this.host.notify(`${cs?'Sklizeno':'Harvested'} · ${[...got].map(([id,n])=>`${itemName(id,cs?'cs':'en')} ×${n}`).join(' · ')}`);this.host.changed();}
    if(full)this.host.notify(cs?'V batohu není místo na celou sklizeň':'No room in the pack for the whole harvest');
  }
  /** At most 24 planters round one place, so that a base stays readable and quick. */
  mayPlace(p:Vec3):boolean{return ensureProgression(this.host.simulation().state).stations.filter(s=>isPlanter(s.kind)&&Math.hypot(s.position.x-p.x,s.position.z-p.z)<60).length<GARDEN.MAX;}
}
