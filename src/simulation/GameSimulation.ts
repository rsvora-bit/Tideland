import {RIG_EDITION} from '../world/rigPlan';
import {noteHit} from '../combat/combatLog';
import type {EquipmentSlot,ItemStack} from '../core/types';
import {TEAS,boostLoot,drinkTea,gatherBoost,tickBoost} from '../survival/boosts';
import {movePack,packHolds,packStation,sendPack,PACK_SLOTS} from '../survival/fieldPack';
import {swapOutfit} from '../survival/gearLocker';
import {tickAccess} from '../survival/access';
import {knowsRecipe,learnBlueprint} from '../crafting/blueprints';
import {poweredFurnaceIds,type SlotRef} from '../survival/stations';
import {POWER_TOOLS} from '../config/gameplay';
import {TANK,fillTank} from '../survival/diving';
import {layDrop} from './drops';
import {ensureProgression} from '../survival/progression';
import {tickPower} from '../survival/power';
import {sleepHours} from '../survival/comfort';
import {tickGardens,wildSeed,type GardenAir} from '../survival/garden';
import {FILL_SECONDS} from '../survival/rainCollectors';
import {tickUpkeep,type UpkeepDay} from '../survival/upkeep';
import {canPay,nearbyStores,packAfter,payFrom} from '../crafting/stores';
import {tickStation,nearbyWorkbench,migrateStationInventories,WORKBENCH_CRAFT_RANGE,type Station} from '../survival/stations';
import {tickTrap,type FishingSpot} from '../survival/fishing';
import {finishProcess,PROCESS_LAYOUTS} from '../survival/processing';
import {LOOT_EDITION} from '../survival/containers';
import { LATEST_WORLD_REVISION } from '../core/types';
import type { BuildCandidate, CraftJob, DroppedItem, GameState, ItemId, ResourceNode, Structure, Vec3 } from '../core/types';
import { BUILD, PLAYER } from '../config/balance';
import { BUILDING_RULES, CONSUMABLES, GATHERING, gatherTool, gatherYield, INVENTORY, LASTING, SAVE, SURVIVAL } from '../config/gameplay';
import { ITEMS, isItemId } from '../items/definitions';
import { RECIPES } from '../crafting/recipes';
import { copyInventory, deductCosts, hasCosts, insertItem, itemCount, moveStack, quickMove, type InventorySlots } from '../inventory/inventory';
import { PIECES, validateStructurePlacement } from '../building/rules';
import { opens } from '../building/shapes';
import {damageStructure as applyStructureDamage,demolishStructure,demolitionReturn,migrateStructure,repairStructure,rotateStructure,structureCurrentHealth,structureMaxHealth,upgradeStructure} from '../building/grades';
import {createStarterInventory} from '../inventory/starter';
import {sortStacks} from '../inventory/sorting';
import {ensureTech,researchTech,type ResearchResult,TECH_NODES,type TechNodeId} from '../crafting/techTree';
import {damageTypeForCause,resolveDamage,type Damageable,type DamagePacket,type DamageResult} from '../combat/damage';
import {canEquip,EQUIPMENT,equipmentMitigation,equipmentWear,slotsOf,wornItems} from '../combat/equipment';
import {acceptsAttachment,weaponFor} from '../combat/attachments';
import {FIREARMS,isFirearm} from '../combat/firearms';
import {itemCondition,maxDurability} from '../combat/durability';

const clamp = (value: number): number => Math.max(0, Math.min(100, value));
const validSlot = (slot: number): boolean => Number.isInteger(slot) && slot >= 0 && slot < INVENTORY.SLOTS;

/** Spent, not worn: a bench cannot put the use back. */
const NOT_REPAIRED:ReadonlySet<ItemId>=new Set<ItemId>(['electricFuse','blueAccessCard','redAccessCard','wateringCan']);

export class GameSimulation implements Damageable {
  state: GameState;
  onNotify: (message: string) => void = () => {};
  /** Session-only developer mode. Never serialized into GameState. */
  testingMode = false;
  testingFreeBuild = false;
  testingNoCostUpgrades = false;
  testingInstantRepair = false;
  testingInstantCraft = false;
  /** Test mode with the real rules of research, workbench and materials. */
  testingRealCosts = false;
  private get freeCraft():boolean{return this.testingMode&&!this.testingRealCosts;}
  private queueBlocked = false;
  private benchTimer=0;workbenchLevel=0;

  constructor(seed: number, spawn: Vec3, saved?: GameState) {
    this.state = saved ? structuredClone(saved) : {
      version: 1, worldGeneration: 5, worldRevision: LATEST_WORLD_REVISION, seed, elapsed: 0, timeOfDay: SURVIVAL.START_HOUR,
      player: { position: { ...spawn }, yaw: 0, pitch: 0, stats: { ...SURVIVAL.STARTING_STATS } },
      inventory: createStarterInventory(),
      activeSlot: 0, structures: [], nodeChanges: {}, drops: [], craftQueue: [], nextId: 1,
    };
    for(const structure of this.state.structures)migrateStructure(structure);
    this.state.player.equipment??={};
    const progress=ensureProgression(this.state);if(!saved){progress.lootEdition=LOOT_EDITION;progress.rigEdition=RIG_EDITION;}migrateStationInventories(this.state.progression!.stations);ensureTech(this.state);
  }

  /** The water at a place; the island says so. */
  /** Share of full power a river gives a water wheel here. */
  flowAt:(p:Vec3)=>number=()=>0;
  waterSpot:(p:Vec3)=>FishingSpot|null=()=>null;
  private tickTrap(s:Station,dt:number):void{const layout=PROCESS_LAYOUTS.fishTrap!,recipe=layout.recipes[0]!;tickTrap(s,dt,this.waterSpot(s.position),ensureProgression(this.state).fishing??={},this.state.elapsed,slots=>finishProcess(layout,copyInventory(slots),recipe),slots=>finishProcess(layout,slots,recipe));}
  /** Optional care for buildings; the setting of the player decides. */
  /** Crafting may also use the player's own chests nearby. */
  useChests=false;
  upkeep=false;onUpkeep?:(day:UpkeepDay)=>void;
  /** `staminaRate` replaces the rules of dry land while the player swims. */
  tick(dt: number, sprinting: boolean, staminaRate?: number): void {
    if (!Number.isFinite(dt) || dt <= 0 || this.state.player.stats.health <= 0) return;
    const progress=ensureProgression(this.state);for(const station of progress.stations)if(station.kind==='fishTrap')this.tickTrap(station,dt);else if(station.kind!=='electricFurnace'||this.poweredFurnaces.has(station.id))tickStation(station,station.kind==='dryingRack'?dt*(progress.weather.kind==='rain'||progress.weather.kind==='storm'?.4:1):dt);this.tickRemedies(dt);this.tickAir(dt);
    this.benchTimer-=dt;if(this.benchTimer<=0){this.benchTimer=.25;this.workbenchLevel=nearbyWorkbench(progress.stations,this.state.player.position);}
    const stats = this.state.player.stats;
    this.state.elapsed += dt;
    const day=tickUpkeep(this.state,this.upkeep);if(day)this.onUpkeep?.(day);
    this.state.timeOfDay = (this.state.timeOfDay + dt * 24 / SURVIVAL.DAY_LENGTH_SECONDS) % 24;
    stats.hunger = clamp(stats.hunger - PLAYER.HUNGER_DRAIN * dt * (sprinting ? 1.5 : 1));
    stats.thirst = clamp(stats.thirst - PLAYER.THIRST_DRAIN * dt * (sprinting ? 1.7 : 1));
    stats.stamina = clamp(stats.stamina + (staminaRate ?? (sprinting ? -PLAYER.STAMINA_DRAIN : PLAYER.STAMINA_REGEN)) * dt);
    if (stats.hunger === 0) stats.health = clamp(stats.health - SURVIVAL.STARVATION_DAMAGE * dt);
    if (stats.thirst === 0) stats.health = clamp(stats.health - SURVIVAL.DEHYDRATION_DAMAGE * dt);
    if (stats.hunger > SURVIVAL.HEAL_HUNGER_THRESHOLD && stats.thirst > SURVIVAL.HEAL_THIRST_THRESHOLD) stats.health = clamp(stats.health + SURVIVAL.PASSIVE_HEAL_RATE * dt);

    let time = dt;
    while (this.state.craftQueue.length && time >= 0) {
      const job = this.state.craftQueue[0];
      const used = Math.min(time, job.remaining);
      job.remaining -= used;
      time -= used;
      if (job.remaining > 0) break;
      const recipe = RECIPES[job.recipeId];
      const inventory = copyInventory(this.state.inventory);
      if (insertItem(inventory, recipe.resultItemId, recipe.resultCount) !== 0) {
        if (!this.queueBlocked) this.onNotify('Craft ready · make room in your inventory');
        this.queueBlocked = true;
        break;
      }
      this.state.inventory = inventory;
      this.state.craftQueue.shift();if(this.state.progression?.goal===recipe.id)delete this.state.progression.goal;
      this.queueBlocked = false;
      this.onNotify(`Crafted ${ITEMS[recipe.resultItemId].displayName}`);
      if (time === 0) break;
    }
  }

  fitsQueue(inventory: InventorySlots, jobs: CraftJob[] = this.state.craftQueue): boolean {
    const preview = copyInventory(inventory);
    return jobs.every(job => {
      const recipe = RECIPES[job.recipeId];
      return !!recipe && insertItem(preview, recipe.resultItemId, recipe.resultCount) === 0;
    });
  }

  gather(node: ResourceNode, weakSpot = false): { amount: number; depleted: boolean } {
    const rule = GATHERING[node.kind];
    if (!rule) return { amount: 0, depleted: false };
    const remaining = this.state.nodeChanges[node.id] ?? node.remaining;
    if (remaining <= 0) return { amount: 0, depleted: true };
    const active = this.state.inventory[this.state.activeSlot]?.itemId;
    if (['tree', 'stone', 'metal', 'sulfur', 'hqmetal'].includes(node.kind) && !gatherTool(active)) {
      this.onNotify('Equip a rock, hatchet or pickaxe');
      return { amount: 0, depleted: false };
    }
    const power=active?POWER_TOOLS[active]:undefined;
    if(power?.tank&&!(this.state.inventory[this.state.activeSlot]!.loadedAmmo))return { amount: 0, depleted: false };
    if(power)weakSpot=false;
    const toolYield=rule.toolYield?.[gatherTool(active) ?? 'rock'];
    const slot=this.state.inventory[this.state.activeSlot],conditionFactor=slot&&maxDurability(slot.itemId)? .55+.45*itemCondition(slot)/maxDurability(slot.itemId):1;
    const base=(toolYield ?? rule.amount * (gatherTool(active) === rule.preferredTool ? rule.toolMultiplier : 1))*(toolYield?gatherYield(active):1)*conditionFactor*gatherBoost(this.state,node.kind);
    const bonus=weakSpot ? (rule.weakSpotMultiplier ?? 1) : 1;
    // Rounding must not swallow the bonus: a precise strike always brings at least one piece more than a plain one.
    const plain=Math.max(1,Math.round(base)),requested = Math.min(remaining, bonus>1?Math.max(plain+1,Math.round(base*bonus)):plain);
    const amount = requested - this.addItem(rule.itemId, requested);
    if (amount === 0) {
      this.onNotify('Inventory full');
      return { amount: 0, depleted: false };
    }
    if(['tree','stone','metal','sulfur','hqmetal'].includes(node.kind)&&active&&maxDurability(active))this.wearItem(this.state.activeSlot,active==='rock'?1:2);
    if(power?.tank){const saw=this.state.inventory[this.state.activeSlot];if(saw&&saw.itemId===active)saw.loadedAmmo=Math.max(0,(saw.loadedAmmo??0)-1);}
    node.remaining = remaining - amount;
    this.state.nodeChanges[node.id] = node.remaining;
    if (node.remaining === 0) node.depletedAt = this.state.elapsed;
    this.onNotify(`+ ${amount} ${ITEMS[rule.itemId].displayName}`);
    const seed = node.remaining === 0 ? wildSeed(node, this.state.elapsed) : null;
    if (seed) { this.giveOrDrop(seed); this.onNotify(`+ 1 ${ITEMS[seed].displayName}`); }
    return { amount, depleted: node.remaining === 0 };
  }

  /** Pours one can of fuel into the tool in the hand. */
  fillTool(slot=this.state.activeSlot):'ok'|'full'|'fuel'|'none'{
    const tool=validSlot(slot)?this.state.inventory[slot]:null,tank=tool&&POWER_TOOLS[tool.itemId]?.tank;if(!tool||!tank)return 'none';
    // A nearly full tank would waste the can.
    if((tool.loadedAmmo??0)>tank*.6)return 'full';if(!this.testingMode&&!this.removeItem('fuel',1))return 'fuel';tool.loadedAmmo=tank;return 'ok';
  }
  movePack(from:SlotRef,to:SlotRef,split=false):boolean{return movePack(this.state,from,to,split,p=>this.fitsQueue(p));}
  sendPack(from:SlotRef,half=false):boolean{return sendPack(this.state,from,half,p=>this.fitsQueue(p));}
  swapOutfit(station:Station,outfit:number):boolean{const result=swapOutfit(this.state,station.inventory,outfit);if(result==='pack')this.onNotify('Empty the field pack first');else if(result==='clash')this.onNotify('This outfit has two things for one place');return result==='ok';}
  /** Loot as the tea of the player changes it. */
  loot(stacks:readonly ItemStack[]):ItemStack[]{return boostLoot(this.state,stacks);}
  onAccess?:(change:{shut:string[];dark:string[];ready?:string[]})=>void;

  /** Outputs in the craft queue reserve capacity, so gathering cannot lose a crafted item. */
  addItem(itemId: ItemId, count: number,condition?:number,loadedAmmo?:number,attachments?:ItemStack['attachments']): number {
    if (!isItemId(itemId) || !Number.isSafeInteger(count) || count <= 0) return Math.max(0, count);
    const preview = copyInventory(this.state.inventory);
    for (const job of this.state.craftQueue) {
      const recipe = RECIPES[job.recipeId];
      if (insertItem(preview, recipe.resultItemId, recipe.resultCount) !== 0) return count;
    }
    const leftover = insertItem(preview, itemId, count);
    insertItem(this.state.inventory, itemId, count - leftover,condition,loadedAmmo,attachments);
    return leftover;
  }

  count(itemId: ItemId): number { return itemCount(this.state.inventory, itemId); }
  removeItem(itemId:ItemId,count:number):boolean{return Number.isInteger(count)&&count>0&&deductCosts(this.state.inventory,{[itemId]:count});}
  wearItem(slot:number,amount:number):boolean{
    if(!validSlot(slot)||!Number.isFinite(amount)||amount<=0)return false;const stack=this.state.inventory[slot];if(!stack)return false;const max=maxDurability(stack.itemId);if(!max)return false;
    stack.condition=itemCondition(stack)-amount;
    // The starting rock only gets blunt: it cannot be made, and without any tool the player could not get a new one.
    if(stack.itemId==='rock'&&stack.condition<1){stack.condition=1;return false;}
    /* less than 1 cannot be saved */if(stack.condition<1){this.state.inventory[slot]=null;this.onNotify(`${ITEMS[stack.itemId].displayName} broke`);return true;}return false;
  }
  repairTool(slot:number):{ok:boolean;reason:'ok'|'invalid'|'full'|'workbench'|'resources'}{
    if(!validSlot(slot))return {ok:false,reason:'invalid'};const stack=this.state.inventory[slot];if(!stack||maxDurability(stack.itemId)===0||NOT_REPAIRED.has(stack.itemId))return {ok:false,reason:'invalid'};
    if(stack.itemId===TANK.ITEM)return this.fillTank('bench',slot);
    const max=maxDurability(stack.itemId),current=itemCondition(stack);if(current>=max)return {ok:false,reason:'full'};
    const p=this.state.player.position,bench=ensureProgression(this.state).stations.some(s=>s.kind==='repairBench'&&Math.hypot(p.x-s.position.x,p.y-s.position.y,p.z-s.position.z)<=WORKBENCH_CRAFT_RANGE);
    if(!bench&&nearbyWorkbench(ensureProgression(this.state).stations,p)<1)return {ok:false,reason:'workbench'};
    const clothing=canEquip(stack.itemId),cost:Partial<Record<ItemId,number>>=stack.itemId==='warmJacket'?{fiber:12,hide:8}:stack.itemId==='protectiveHood'?{fiber:6,hide:3,metal:2}:stack.itemId==='salvageVest'?{metal:14,machineParts:1,fiber:8,hide:4}:stack.itemId==='yardPlate'?{metal:24,machineParts:2,techParts:1}:['shirt','pants','boots'].includes(stack.itemId)?{fiber:8,hide:4}:stack.itemId==='bow'?{wood:12,fiber:8}:isFirearm(stack.itemId)?{...FIREARMS[stack.itemId].repair}:stack.itemId==='coffeeCanHelmet'?{metal:12,leather:1}:stack.itemId==='roadsignKilt'?{sheetMetal:1,leather:1}:stack.itemId==='metalFacemask'?{hqMetal:3,leather:1}:stack.itemId==='hazmatSuit'?{tarp:1,cloth:3}:stack.itemId==='docksideCleaver'?{metal:14,machineParts:1}:stack.itemId==='quarryMaul'?{metal:24,machineParts:2,hqMetalOre:3}:POWER_TOOLS[stack.itemId]?{...POWER_TOOLS[stack.itemId]!.repair}:stack.itemId==='salvagedAxe'||stack.itemId==='salvagedIcepick'?{sheetMetal:1,hqMetal:3}:stack.itemId==='fieldPack'?{cloth:2,leather:1}:stack.itemId==='hammer'?{metal:10,wood:8}:stack.itemId==='rock'?{stone:8}:{stone:12,wood:6};
    // The proper bench wastes nothing: a full repair for half of the parts.
    if(bench)for(const id of Object.keys(cost) as ItemId[])cost[id]=Math.ceil(cost[id]!/2);
    if(!deductCosts(this.state.inventory,cost))return {ok:false,reason:'resources'};stack.condition=bench?max:Math.min(max,current+(POWER_TOOLS[stack.itemId]?max*.5:45));this.onNotify(`${ITEMS[stack.itemId].displayName} ${clothing?'patched':'repaired'}`);return {ok:true,reason:'ok'};
  }

  moveItem(from: number, to: number, split = false): void {
    if (from !== to && acceptsAttachment(this.state.inventory[to], this.state.inventory[from]?.itemId)) { this.fitPart(from, to); return; }
    const preview = copyInventory(this.state.inventory);
    if (!moveStack(preview, from, to, split)) return;
    if (!this.fitsQueue(preview)) { this.onNotify('Space reserved for crafting'); return; }
    this.state.inventory = preview;
  }

  /** Puts a part on a weapon: on the given one, else on the first that has a place for it. */
  fitPart(from:number,to=weaponFor(this.state.inventory,this.state.inventory[from]?.itemId,this.state.activeSlot)):boolean{
    const part=this.state.inventory[from],weapon=this.state.inventory[to];if(!part||!weapon||!acceptsAttachment(weapon,part.itemId)){this.onNotify('No weapon you carry has a place for it');return false;}
    weapon.attachments=[...weapon.attachments??[],part.itemId];if(--part.count<=0)this.state.inventory[from]=null;this.onNotify(`${ITEMS[part.itemId].displayName} fitted`);return true;
  }
  /** Takes every part off a weapon and puts it into the pack, or nothing when there is no room. */
  stripParts(slot:number):boolean{
    const weapon=this.state.inventory[slot],parts=weapon?.attachments;if(!weapon||!parts?.length)return false;const preview=copyInventory(this.state.inventory);
    if(parts.some(part=>insertItem(preview,part,1)!==0)||!this.fitsQueue(preview)){this.onNotify('No free place in the pack');return false;}
    delete preview[slot]!.attachments;this.state.inventory=preview;return true;
  }

  /** Between the pack and the belt, wherever there is room. */
  quickMove(slot: number): boolean {
    const preview = copyInventory(this.state.inventory);
    if (!quickMove(preview, slot, INVENTORY.HOTBAR_SLOTS)) return false;
    if (!this.fitsQueue(preview)) { this.onNotify('Space reserved for crafting'); return false; }
    this.state.inventory = preview; return true;
  }
  /** Puts the pack in order; the belt stays as the player set it. */
  sortPack(): void {
    const belt = INVENTORY.HOTBAR_SLOTS, sorted = [...this.state.inventory.slice(0, belt), ...sortStacks(this.state.inventory.slice(belt))];
    if (this.fitsQueue(sorted)) this.state.inventory = sorted;
  }
  /** Takes a job out of the queue and returns its materials; what does not fit lies at the player's feet. */
  cancelCraft(index: number): boolean {
    const job = this.state.craftQueue[index]; if (!job || job.remaining <= 0) return false;
    this.state.craftQueue.splice(index, 1); this.queueBlocked = false;
    if (!job.free) for (const [id, count] of Object.entries(RECIPES[job.recipeId]!.ingredients)) this.giveOrDrop(id as ItemId, count);
    return true;
  }

  dropItem(slot: number, position: Vec3): DroppedItem | null {
    if (!validSlot(slot) || !this.state.inventory[slot] || ![position.x, position.y, position.z].every(Number.isFinite)) return null;
    if (this.state.drops.length >= SAVE.MAX_DROPS) { this.onNotify('Too many items on the ground'); return null; }
    const stack = this.state.inventory[slot]!;
    const drop: DroppedItem = { id: `drop-${this.state.nextId++}`, stack: { ...stack }, position: { ...position } };
    this.state.inventory[slot] = null;
    this.state.drops.push(drop);
    this.onNotify(`Dropped ${stack.count} ${ITEMS[stack.itemId].displayName}`);
    return drop;
  }

  /** Takes one item from a stack and puts it into the world, ready to fly. The rest of the stack stays in the hand. */
  throwItem(slot:number,position:Vec3):DroppedItem|null{
    const stack=validSlot(slot)?this.state.inventory[slot]:null;if(!stack||![position.x,position.y,position.z].every(Number.isFinite))return null;
    if(this.state.drops.length>=SAVE.MAX_DROPS){this.onNotify('Too many items on the ground');return null;}
    const drop:DroppedItem={id:`drop-${this.state.nextId++}`,stack:{...stack,count:1},position:{...position}};
    if(stack.count>1)stack.count--;else this.state.inventory[slot]=null;
    this.state.drops.push(drop);return drop;
  }

  pickup(dropId: string): boolean {
    const drop = this.state.drops.find(item => item.id === dropId);
    if (!drop) return false;
    const leftover = this.addItem(drop.stack.itemId, drop.stack.count,drop.stack.condition,drop.stack.loadedAmmo,drop.stack.attachments);
    const pickedUp = drop.stack.count - leftover;
    if (!pickedUp) { this.onNotify('Inventory full'); return false; }
    this.onNotify(`+ ${pickedUp} ${ITEMS[drop.stack.itemId].displayName}`);
    if (leftover) drop.stack.count = leftover;
    else this.state.drops = this.state.drops.filter(item => item.id !== dropId);
    return true;
  }

  consume(slot: number): boolean {
    if (!validSlot(slot)) return false;
    const stack = this.state.inventory[slot];
    if (!stack) return false;
    if (stack.itemId === 'sewingKit' || stack.itemId === 'medicalSyringe' || stack.itemId === 'blueprint') return this.applyKit(slot, stack.itemId);
    if (stack.itemId === 'herbalSalve' || stack.itemId === 'airFilter') return this.applyRemedy(slot, stack.itemId);
    const jug = stack.itemId === 'waterJug'; if (jug && itemCondition(stack) <= 1) { this.onNotify('The jug is empty · fill it at a rain collector'); return false; }
    const effects = CONSUMABLES[stack.itemId];
    if (!effects) return false;
    const stats = this.state.player.stats;
    if (!Object.entries(effects).some(([key]) => stats[key as keyof typeof stats] < 100) && !TEAS[stack.itemId] && stack.itemId !== 'detoxPills') { this.onNotify('You do not need that right now'); return false; }
    for (const [key, amount] of Object.entries(effects)) stats[key as keyof typeof stats] = clamp(stats[key as keyof typeof stats] + (amount ?? 0));
    this.onNotify(`Used ${ITEMS[stack.itemId].displayName}`);
    drinkTea(this.state, stack.itemId); if (stack.itemId === 'detoxPills') { this.state.player.detox = LASTING.DETOX_SECONDS; delete this.state.player.venom; }
    if (stack.itemId === 'herbTea') this.state.player.warmth = LASTING.TEA_SECONDS;
    // Condition 1 is an empty jug, so it never breaks.
    if (jug) { stack.condition = itemCondition(stack) - 1; return true; }
    if (--stack.count === 0) this.state.inventory[slot] = null;
    // Drinking empties the pouch; it stays with the player and can be filled at a rain collector.
    if (stack.itemId === 'canteen') { if (!this.state.inventory[slot]) this.state.inventory[slot] = { itemId: 'emptyCanteen', count: 1 }; else this.giveOrDrop('emptyCanteen'); }
    return true;
  }

  private applyKit(slot: number, item: 'sewingKit' | 'medicalSyringe' | 'blueprint'): boolean {
    const player = this.state.player, stack = this.state.inventory[slot]!; let told = `Used ${ITEMS[item].displayName}`;
    if (item === 'medicalSyringe') { if (player.stats.health >= 100 || (player.rush ?? 0) > 0) { this.onNotify('You do not need that right now'); return false; } player.stats.health = clamp(player.stats.health + LASTING.SYRINGE_NOW); player.rush = LASTING.SYRINGE_SECONDS; }
    else if (item === 'sewingKit') {
      const worn = wornItems(player.equipment), conditions = player.equipmentCondition ??= {}, sewn = worn.filter(([, id]) => id !== TANK.ITEM && maxDurability(id)), torn = sewn.filter(([part, id]) => (conditions[part] ?? maxDurability(id)) < maxDurability(id));
      if (!torn.length) { this.onNotify('Nothing you wear needs mending'); return false; }
      for (const [part, id] of torn) conditions[part] = Math.min(maxDurability(id), conditions[part]! + maxDurability(id) * LASTING.SEWING);
    } else { const recipe = learnBlueprint(this.state); if (!recipe) { this.onNotify('You already know everything this drawing could teach'); return false; } told = `Learned: ${ITEMS[RECIPES[recipe]!.resultItemId].displayName}`; }
    if (--stack.count === 0) this.state.inventory[slot] = null; this.onNotify(told); return true;
  }
  private applyRemedy(slot: number, item: 'herbalSalve' | 'airFilter'): boolean {
    const player = this.state.player, stack = this.state.inventory[slot]!;
    if (item === 'herbalSalve') { if (player.stats.health >= 100 || (player.salve ?? 0) > 0) { this.onNotify('You do not need that right now'); return false; } player.salve = LASTING.SALVE_SECONDS; }
    else {
      const max = maxDurability('protectiveHood'); if (player.equipment?.head !== 'protectiveHood') { this.onNotify('Put on the filter hood first'); return false; }
      if ((player.equipmentCondition?.head ?? max) >= max) { this.onNotify('The filter hood is in good condition'); return false; } (player.equipmentCondition ??= {}).head = max;
    }
    if (--stack.count === 0) this.state.inventory[slot] = null; this.onNotify(`Used ${ITEMS[item].displayName}`); return true;
  }
  /** Electric furnaces with power, counted twice a second. */
  private poweredFurnaces=new Set<string>();private powerWait=0;
  /** Roof and frost over a planter; the game knows them, a bare simulation has open mild air. */
  gardenAir:(s:{id:string;position:Vec3})=>GardenAir=()=>({roof:false,frost:false});private gardenWait=0;
  /** Rain in the collectors; plants once a second; sun, wind and batteries twice a second. */
  private tickAir(dt:number):void{
    const progress=ensureProgression(this.state),weather=progress.weather.kind,wet=weather==='storm'?1.5:weather==='rain'?1:0;
    if(wet)for(const station of progress.stations)if(station.kind==='rainCollector')station.level=Math.min(1,(station.level??0)+dt*wet/FILL_SECONDS);
    this.gardenWait+=dt;if(this.gardenWait>=1){tickGardens(progress.stations,this.gardenWait,wet,this.gardenAir);this.gardenWait=0;}
    this.powerWait+=dt;if(this.powerWait<.5)return;tickPower(progress.stations,this.powerWait,{hour:this.state.timeOfDay,weather,elapsed:this.state.elapsed,flow:this.flowAt});this.poweredFurnaces=poweredFurnaceIds(progress.stations);this.powerWait=0;
  }
  /** Night passes in bed: the world goes on, the sleeper gets hungry at half the rate and wakes up healthier. */
  sleep():number{
    const hours=sleepHours(this.state.timeOfDay);if(!hours||this.state.player.stats.health<=0)return 0;
    const seconds=hours*SURVIVAL.DAY_LENGTH_SECONDS/24,stats=this.state.player.stats,before={...stats};
    // Hunger must not end a night: the sleeper is kept fed while the hours run and pays for them afterwards.
    let hunger=0,thirst=0;for(let left=seconds;left>0;left-=1){stats.hunger=stats.thirst=100;this.tick(Math.min(1,left),false);hunger+=100-stats.hunger;thirst+=100-stats.thirst;}
    stats.hunger=Math.max(Math.min(before.hunger,8),before.hunger-hunger/2);stats.thirst=Math.max(Math.min(before.thirst,8),before.thirst-thirst/2);stats.health=Math.min(100,Math.max(before.health,Math.min(stats.health,before.health+30)));stats.stamina=100;
    const weather=ensureProgression(this.state).weather;weather.remaining=Math.max(5,weather.remaining-seconds);return hours;
  }
  /** Salve heals and the warmth of tea fades as time passes. */
  private tickRemedies(dt: number): void {
    const player = this.state.player; if (player.salve) { const used = Math.min(dt, player.salve); player.stats.health = clamp(player.stats.health + used * LASTING.SALVE_HEALTH / LASTING.SALVE_SECONDS); if ((player.salve -= used) <= 0 || player.stats.health >= 100) delete player.salve; }
    if (player.rush) { const used = Math.min(dt, player.rush); player.stats.health = clamp(player.stats.health + used * LASTING.SYRINGE_HEALTH / LASTING.SYRINGE_SECONDS); if ((player.rush -= used) <= 0) delete player.rush; }
    if (player.detox && (player.detox -= Math.min(dt, player.detox)) <= 0) delete player.detox;
    // Venom weakens but never kills by itself.
    if (player.venom) { const used = Math.min(dt, player.venom); if (player.stats.health > LASTING.VENOM_FLOOR) player.stats.health = Math.max(LASTING.VENOM_FLOOR, player.stats.health - used * LASTING.VENOM_HEALTH); if ((player.venom -= used) <= 0) delete player.venom; }
    const ended = tickBoost(this.state, dt); if (ended) this.onNotify('The tea has worn off');
    const doors = tickAccess(this.state, dt); if (doors.shut.length || doors.dark.length || doors.ready) this.onAccess?.(doors);
    if (player.warmth && (player.warmth -= Math.min(dt, player.warmth)) <= 0) delete player.warmth;
  }
  /** Fills a jug that is not full. Every drink costs the collector as much as one from the hand. */
  fillJug(slot: number, take: () => boolean): number {
    const stack = validSlot(slot) ? this.state.inventory[slot] : null; if (stack?.itemId !== 'waterJug' && stack?.itemId !== 'wateringCan') return 0; const full = maxDurability(stack.itemId); let filled = 0;
    // One step of the condition stays for the empty jug.
    while (itemCondition(stack) < full && take()) { stack.condition = itemCondition(stack) + 1; filled++; } if (itemCondition(stack) >= full) delete stack.condition; return filled;
  }

  /** Puts one item into the pack, or at the player's feet when the pack is full. Nothing is ever lost. */
  giveOrDrop(itemId: ItemId, count = 1): void {
    const left = this.addItem(itemId, count); if (left > 0) layDrop(this.state, { itemId, count: left }, this.state.player.position);
  }
  /** Turns one empty pouch of a stack into a full one. */
  fillPouch(slot: number, water: 'canteen' | 'seaWater' = 'canteen'): boolean {
    // Sea water is poured out where there is better water.
    const stack = validSlot(slot) ? this.state.inventory[slot] : null; if (stack?.itemId !== 'emptyCanteen' && !(stack?.itemId === 'seaWater' && water === 'canteen')) return false;
    if (--stack.count === 0) this.state.inventory[slot] = { itemId: water, count: 1 }; else this.giveOrDrop(water);
    return true;
  }

  selectSlot(slot: number): void {
    if (Number.isInteger(slot) && slot >= 0 && slot < INVENTORY.HOTBAR_SLOTS) this.state.activeSlot = slot;
  }

  /** Fills one tank with air: the given place of the pack, else the one on the back. */
  fillTank(source:'bench'|'lab',slot?:number):{ok:boolean;reason:'ok'|'full'|'workbench'|'resources'}{const reason=fillTank(this.state,source,slot,this.testingMode);if(reason==='ok')this.onNotify('Diving tank filled');return{ok:reason==='ok',reason};}
  /** Puts a worn thing back into the pack; without a free place it stays on. */
  takeOff(slot:EquipmentSlot):boolean{
    const itemId=this.state.player.equipment?.[slot];if(!itemId)return false;if(itemId==='fieldPack'&&packHolds(this.state)){this.onNotify('Empty the field pack first');return false;}
    const inventory=copyInventory(this.state.inventory);if(!this.putBack(inventory,[itemId]))return false;
    this.state.inventory=inventory;this.undress([itemId]);if(itemId==='fieldPack')delete this.state.player.pack;return true;
  }
  /** Worn things as they lie in the pack, with the wear they have. */
  private wornStack(itemId:ItemId):ItemStack{const max=maxDurability(itemId),condition=this.state.player.equipmentCondition?.[EQUIPMENT[itemId]!.slot]??max;return {itemId,count:1,...(condition<max?{condition:Math.max(1,condition)}:{})};}
  private putBack(inventory:(ItemStack|null)[],items:readonly ItemId[]):boolean{
    for(const itemId of items){const at=inventory.findIndex((stack,i)=>!stack&&i>=INVENTORY.HOTBAR_SLOTS),free=at>=0?at:inventory.findIndex(stack=>!stack);if(free<0){this.onNotify('No free place in the pack');return false;}inventory[free]=this.wornStack(itemId);}
    if(items.length&&!this.fitsQueue(inventory)){this.onNotify('No free place in the pack');return false;}return true;
  }
  private undress(items:readonly ItemId[]):void{const {equipment,equipmentCondition}=this.state.player;for(const itemId of items)for(const place of slotsOf(itemId)){delete equipment?.[place];delete equipmentCondition?.[place];}}

  equip(slot:number):boolean {
    if(!validSlot(slot))return false;
    const stack=this.state.inventory[slot];if(!stack||stack.count!==1||!canEquip(stack.itemId))return false;
    const equipment=this.state.player.equipment??(this.state.player.equipment={}),definition=EQUIPMENT[stack.itemId]!,places=slotsOf(stack.itemId);
    // A suit takes several places, and a boot can push a whole suit off.
    const off=[...new Set(places.flatMap(place=>equipment[place]?[equipment[place]!]:[]))];
    if(off.includes('fieldPack')&&packHolds(this.state)){this.onNotify('Empty the field pack first');return false;}
    // Whatever was worn first takes the place of the new thing, the rest needs room of its own.
    const inventory=copyInventory(this.state.inventory),[first,...rest]=off;inventory[slot]=first?this.wornStack(first):null;if(!this.putBack(inventory,rest))return false;
    this.state.inventory=inventory;this.undress(off);
    if(definition.slot==='back'){if(stack.itemId==='fieldPack')this.state.player.pack=Array(PACK_SLOTS).fill(null);else delete this.state.player.pack;}
    for(const place of places)equipment[place]=stack.itemId;(this.state.player.equipmentCondition??={})[definition.slot]=itemCondition(stack);
    this.onNotify(`Equipped ${ITEMS[stack.itemId].displayName}`);return true;
  }

  craftStatus(recipeId: string):{craftable:boolean;reason:'ok'|'unknown'|'locked'|'workbench'|'resources'|'inventory-space'|'queue-full';requiredTech?:TechNodeId;requiredWorkbench?:number}{
    const recipe=Object.hasOwn(RECIPES,recipeId)?RECIPES[recipeId]:undefined;if(!recipe)return {craftable:false,reason:'unknown'};
    if(!this.freeCraft&&recipe.requiredTech&&!knowsRecipe(this.state,recipeId))return {craftable:false,reason:'locked',requiredTech:recipe.requiredTech,requiredWorkbench:recipe.requiredWorkbenchLevel};
    const level=nearbyWorkbench(ensureProgression(this.state).stations,this.state.player.position);if(!this.freeCraft&&(recipe.requiredWorkbenchLevel??0)>level)return {craftable:false,reason:'workbench',requiredTech:recipe.requiredTech,requiredWorkbench:recipe.requiredWorkbenchLevel};
    if(this.state.craftQueue.length>=INVENTORY.MAX_CRAFT_QUEUE)return {craftable:false,reason:'queue-full',requiredTech:recipe.requiredTech,requiredWorkbench:recipe.requiredWorkbenchLevel};
    if(!this.freeCraft&&!canPay(this.state.inventory,this.stores(),recipe.ingredients))return {craftable:false,reason:'resources',requiredTech:recipe.requiredTech,requiredWorkbench:recipe.requiredWorkbenchLevel};
    const inventory=this.freeCraft?copyInventory(this.state.inventory):packAfter(this.state.inventory,recipe.ingredients);if(!this.fitsQueue(inventory,[...this.state.craftQueue,{recipeId,remaining:recipe.craftTime,total:recipe.craftTime}]))return {craftable:false,reason:'inventory-space',requiredTech:recipe.requiredTech,requiredWorkbench:recipe.requiredWorkbenchLevel};
    return {craftable:true,reason:'ok',requiredTech:recipe.requiredTech,requiredWorkbench:recipe.requiredWorkbenchLevel};
  }
  /** The bag on the back always counts, chests nearby only when the player wants it. */
  private stores(){const bag=packStation(this.state);return [...bag?[bag]:[],...this.useChests?nearbyStores(ensureProgression(this.state).stations,this.state.player.position):[]];}
  testCraftingEnabled():boolean{return this.freeCraft;}
  canCraft(recipeId: string): boolean { return this.craftStatus(recipeId).craftable; }

  craft(recipeId: string): boolean {
    const recipe = Object.hasOwn(RECIPES, recipeId) ? RECIPES[recipeId] : undefined;
    if (!recipe) return false;
    const status=this.craftStatus(recipeId);if (!status.craftable) {
      this.onNotify(status.reason==='locked'?`Research ${TECH_NODES[recipe.requiredTech!].displayName} first`:status.reason==='workbench'?`Requires workbench level ${recipe.requiredWorkbenchLevel}`:status.reason==='resources'?'Not enough resources':status.reason==='queue-full'?'Crafting queue is full':'Make room for the crafted item');
      return false;
    }
    if(!this.freeCraft&&!payFrom(this.state.inventory,this.stores(),recipe.ingredients))return false;
    const time=this.freeCraft&&this.testingInstantCraft?Math.min(.4,recipe.craftTime):recipe.craftTime;this.state.craftQueue.push({ recipeId, remaining: time, total: time, ...(this.freeCraft ? { free: true } : {}) });
    this.onNotify(`Crafting ${ITEMS[recipe.resultItemId].displayName}`);
    return true;
  }

  place(candidate: BuildCandidate): Structure | null {
    if (!candidate.valid) { this.onNotify(candidate.reason || 'Cannot build here'); return null; }
    const problem = validateStructurePlacement(candidate, this.state.structures, this.state.player.position);
    if (problem) { this.onNotify(problem); return null; }
    const pos = this.state.player.position;
    if (Math.hypot(candidate.position.x - pos.x, candidate.position.z - pos.z) > BUILD.MAX_DISTANCE || Math.abs(candidate.position.y - pos.y) > BUILD.MAX_DISTANCE) { this.onNotify('Move closer to build'); return null; }
    if (!(this.testingMode&&this.testingFreeBuild)&&!deductCosts(this.state.inventory, PIECES[candidate.pieceType].cost)) { this.onNotify('Not enough resources'); return null; }
    const structure: Structure = {
      id: `structure-${this.state.nextId++}`, pieceType: candidate.pieceType, position: { ...candidate.position }, rotation: candidate.rotation,
      health: BUILDING_RULES.HEALTH, currentHealth:BUILDING_RULES.HEALTH, maxHealth:BUILDING_RULES.HEALTH, grade:'wood', createdAt: this.state.elapsed,
      ...(candidate.parentId ? { parentId: candidate.parentId, socketId: candidate.socketId } : {}),
      ...(opens(candidate.pieceType) ? { open: false } : {}),
    };
    this.state.structures.push(structure);
    this.onNotify(`${PIECES[structure.pieceType].name} placed`);
    return structure;
  }

  toggleDoor(id: string): boolean {
    const structure = this.state.structures.find(item => item.id === id && opens(item.pieceType));
    if (!structure||structure.locked) return false;
    structure.open = !structure.open;
    return true;
  }

  toggleDoorLock(id:string):'locked'|'unlocked'|null{
    const door=this.state.structures.find(item=>item.id===id&&item.pieceType==='door');if(!door||door.open)return null;
    door.locked=!door.locked;return door.locked?'locked':'unlocked';
  }

  researchTech(nodeId:TechNodeId):ResearchResult{return researchTech(this.state,nodeId,this.state.player.position);}

  upgradeStructure(id:string){const structure=this.state.structures.find(entry=>entry.id===id);if(!structure)return {ok:false,reason:'not-found' as const};if(!this.testingMode||!this.testingNoCostUpgrades)return upgradeStructure(this.state,structure);const inventory=this.state.inventory;this.state.inventory=Array.from({length:INVENTORY.SLOTS},()=>null);this.addItem('stone',10000);this.addItem('metal',10000);const result=upgradeStructure(this.state,structure);this.state.inventory=inventory;return result;}
  repairStructure(id:string){const structure=this.state.structures.find(entry=>entry.id===id);if(!structure)return {ok:false,reason:'not-found' as const};if(!this.testingMode||!this.testingInstantRepair)return repairStructure(this.state,structure);if(structureCurrentHealth(structure)>=structureMaxHealth(structure))return {ok:false,reason:'full-health' as const};structure.currentHealth=structureMaxHealth(structure);structure.health=structure.currentHealth;return {ok:true,reason:'ok' as const};}
  /** Soon after placing, a piece taken down gives back part of its cost. What the pack does not hold lies at the player's feet. */
  demolishStructure(id:string){
    const piece=this.state.structures.find(entry=>entry.id===id),back=piece?demolitionReturn(piece,this.state.elapsed):{},result=demolishStructure(this.state,id);
    if(result.ok&&piece&&!(this.testingMode&&this.testingFreeBuild))for(const [item,amount] of Object.entries(back))this.giveOrDrop(item as ItemId,amount);
    return result;
  }
  rotateStructure(id:string){const structure=this.state.structures.find(entry=>entry.id===id);return structure?rotateStructure(structure):{ok:false,reason:'not-found' as const};}
  damageStructure(id:string,amount:number){return applyStructureDamage(this.state,id,amount);}

  private wearEquipment(packet:DamagePacket){
    for(const [slot,itemId] of wornItems(this.state.player.equipment)){if(!(EQUIPMENT[itemId]?.mitigation[packet.type]??0))continue;const maximum=maxDurability(itemId);if(!maximum)continue;
      const conditions=this.state.player.equipmentCondition??(this.state.player.equipmentCondition={}),before=Math.max(0,Math.min(maximum,conditions[slot]??maximum));if(before<=0)continue;
      const after=Math.max(0,before-equipmentWear(packet.amount,packet.type));if(after===0){this.undress([itemId]);this.onNotify(`${ITEMS[itemId].displayName} wore through`);}else conditions[slot]=after;
    }
  }

  takeDamage(packet:DamagePacket,mitigation=0):DamageResult{
    const result=resolveDamage(this.state.player.stats.health,SURVIVAL.STARTING_STATS.health,packet,Math.min(.85,mitigation+equipmentMitigation(this.state.player.equipment,packet.type,this.state.player.equipmentCondition)));
    noteHit('you',result);
    if(result.ok){this.state.player.stats.health=result.healthAfter;if(result.applied>0)this.wearEquipment(packet);}
    return result;
  }

  /** Legacy call shape remains stable for survival, fall-damage and QA callers. */
  damagePlayer(amount:number,cause='environment'):{ok:boolean;health:number;killed:boolean;cause:string}{
    const safeCause=typeof cause==='string'?cause.slice(0,80):'environment';
    const result=this.takeDamage({amount,type:damageTypeForCause(safeCause),sourceId:safeCause});
    return {ok:result.ok,health:this.state.player.stats.health,killed:result.killed||this.state.player.stats.health<=0,cause:safeCause};
  }

  resetStats(): void { this.state.player.stats = { ...SURVIVAL.STARTING_STATS }; }
}
