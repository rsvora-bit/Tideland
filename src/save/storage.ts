import {isDoorId} from '../world/siteFittings';
import {OCEAN_HALF} from '../world/seaFloor';
import {validAirDrop} from '../survival/airDrop';
import {validRaids} from '../survival/raids';
import {validPlacePower} from '../survival/placePower';
import {validPost} from '../survival/outpostTrade';
import {validLabs} from '../survival/labs';
import {validAccess} from '../survival/access';
import {validBoost} from '../survival/boosts';
import {PACK_SLOTS} from '../survival/fieldPack';
import {validLearnt} from '../crafting/blueprints';
import {isShaderStyle} from '../rendering/shaderStyle';
import {validTrain} from '../world/train';
import {validCraft} from '../world/craft';
import {validBikes} from '../world/bicycle';
import {validBalloons} from '../world/balloon';
import {validHorses} from '../world/horse';
import {validCargo} from '../survival/cargoShip';
import {validHarbor} from '../survival/harborCrane';
import {validFishing} from '../survival/fishing';
import {validNotebook} from '../survival/fieldwork';
import {validWildfire} from '../survival/wildfire';
import {validMissions} from '../survival/missions';
import {validContainerMemories} from '../survival/containers';
import {VEGETATION_DISTANCES,vegetationDistanceFrom} from '../config/vegetationDistance';
import {cleanMarkers} from '../survival/mapMarkers';
import {validateStations} from '../survival/stations';
import {normalizeFov} from '../camera/FirstPersonProjection';
import type { EquipmentSlot, GameState, ItemId, ItemStack, PlayerStats, SaveSlotSummary, Settings, Structure,StructureGrade, Vec3 } from '../core/types';
import { DEFAULT_KEYBINDS, DEFAULT_SETTINGS } from '../config/balance';
import { BUILDING_RULES, INVENTORY, SAVE } from '../config/gameplay';
import { ITEMS, isItemId } from '../items/definitions';
import { RECIPES } from '../crafting/recipes';
import { PIECES, validateStructurePlacement } from '../building/rules';
import {migrateStructure} from '../building/grades';
import {ensureTech,validTechNode} from '../crafting/techTree';
import {outfitFits} from '../combat/equipment';
import {attachmentsFit} from '../combat/attachments';
import {maxDurability} from '../combat/durability';
import {roundsFit} from '../combat/rounds';

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown, min = -1e6, max = 1e6): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const integer = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number => finite(value, min, max) && Number.isSafeInteger(value);
const identifier = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 128 && value !== '__proto__' && value !== 'constructor' && value !== 'prototype';
const position = (value: unknown): value is Vec3 => record(value) && finite(value.x) && finite(value.y) && finite(value.z);
const stats = (value: unknown): value is PlayerStats => record(value) && ['health', 'hunger', 'thirst', 'stamina'].every(key => finite(value[key], 0, 100));
const stack = (value: unknown): value is ItemStack => record(value) && isItemId(value.itemId) && integer(value.count, 1, ITEMS[value.itemId].maxStack) && (value.condition===undefined||(maxDurability(value.itemId)>0&&finite(value.condition,1,maxDurability(value.itemId)))) && roundsFit(value as unknown as ItemStack) && attachmentsFit(value as unknown as ItemStack);
const equipmentConditionValid = (player:Record<string,unknown>):boolean => {
  if(player.equipmentCondition===undefined)return true;
  if(!record(player.equipmentCondition))return false;
  const equipment=record(player.equipment)?player.equipment:{};
  return Object.entries(player.equipmentCondition).every(([rawSlot,condition])=>{
    if(!['head','body','legs','feet','back'].includes(rawSlot))return false;
    const itemId=equipment[rawSlot as EquipmentSlot];if(typeof itemId!=='string'||!isItemId(itemId))return false;
    const max=maxDurability(itemId);return max>0&&finite(condition,0,max);
  });
};

/** Reject the whole snapshot, rather than silently discarding the player's saved items. */
/** Half the edge of a saved world in metres, by its generation and revision. */
function savedWorldHalf(value:{worldGeneration?:unknown;worldRevision?:unknown}):number{return value.worldGeneration===5?(value.worldRevision===13||value.worldRevision===14||value.worldRevision===15||value.worldRevision===16?OCEAN_HALF:value.worldRevision===6||value.worldRevision===7||value.worldRevision===8||value.worldRevision===9||value.worldRevision===10||value.worldRevision===11||value.worldRevision===12?832:640):360;}
export function validateGameState(value: unknown): value is GameState {
  // The menu accepts ten digit seeds. Keep the complete safe-integer range
  // here so a valid custom island can be saved and continued later.
  if (!record(value) || value.version !== 1 || !integer(value.seed, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER) || !finite(value.elapsed, 0, 1e10) || !finite(value.timeOfDay, 0, 24) || !integer(value.nextId, 1)) return false;
  if (value.worldGeneration !== undefined && value.worldGeneration !== 1 && value.worldGeneration !== 2 && value.worldGeneration !== 3 && value.worldGeneration !== 4 && value.worldGeneration !== 5) return false;
  if (value.worldRevision !== undefined && value.worldRevision !== 1 && value.worldRevision !== 2 && value.worldRevision !== 3 && value.worldRevision !== 4 && value.worldRevision !== 5 && value.worldRevision !== 6 && value.worldRevision !== 7 && value.worldRevision !== 8 && value.worldRevision !== 9 && value.worldRevision !== 10 && value.worldRevision !== 11 && value.worldRevision !== 12 && value.worldRevision !== 13 && value.worldRevision !== 14 && value.worldRevision !== 15 && value.worldRevision !== 16) return false;
  if ((value.worldRevision === 6 || value.worldRevision === 7 || value.worldRevision === 8 || value.worldRevision === 9 || value.worldRevision === 10 || value.worldRevision === 11 || value.worldRevision === 12 || value.worldRevision === 13 || value.worldRevision === 14 || value.worldRevision === 15 || value.worldRevision === 16) && value.worldGeneration !== 5) return false;
  if (!record(value.player) || !position(value.player.position) || !stats(value.player.stats) || !finite(value.player.yaw) || !finite(value.player.pitch, -Math.PI / 2, Math.PI / 2)) return false;
  if(value.player.oxygen!==undefined&&!finite(value.player.oxygen,0,100))return false;
  if(value.player.salve!==undefined&&!finite(value.player.salve,0,600)||value.player.warmth!==undefined&&!finite(value.player.warmth,0,3600))return false;
  if(['rush','detox','venom'].some(k=>(value.player as Record<string,unknown>)[k]!==undefined&&!finite((value.player as Record<string,unknown>)[k],0,600))||!validBoost(value.player.boost))return false;
  const pack=value.player.pack;if(pack!==undefined&&(!Array.isArray(pack)||pack.length!==PACK_SLOTS||!pack.every(item=>item===null||stack(item))||pack.some(Boolean)&&(!record(value.player.equipment)||value.player.equipment.back!=='fieldPack')))return false;
  if(value.player.torchLit!==undefined&&typeof value.player.torchLit!=='boolean')return false;
  if(value.player.equipment!==undefined&&(!record(value.player.equipment)||!outfitFits(value.player.equipment)))return false;
  if(!equipmentConditionValid(value.player))return false;
  if (!Array.isArray(value.inventory) || value.inventory.length !== INVENTORY.SLOTS || !value.inventory.every(item => item === null || stack(item)) || !integer(value.activeSlot, 0, INVENTORY.HOTBAR_SLOTS - 1)) return false;
  if (!Array.isArray(value.structures) || value.structures.length > BUILDING_RULES.MAX_STRUCTURES || !Array.isArray(value.drops) || value.drops.length > SAVE.MAX_DROPS) return false;
  const ids = new Set<string>();
  const parsedStructures: Structure[] = [];
  for (const entry of value.structures) {
    if (!record(entry) || !identifier(entry.id) || ids.has(entry.id) || typeof entry.pieceType !== 'string' || !Object.hasOwn(PIECES, entry.pieceType) || !position(entry.position) || !finite(entry.rotation) || !finite(entry.createdAt, 0, value.elapsed)) return false;
    if ((entry.parentId !== undefined && !identifier(entry.parentId)) || (entry.socketId !== undefined && !identifier(entry.socketId)) || (entry.open !== undefined && typeof entry.open !== 'boolean') || (entry.locked !== undefined && (entry.pieceType!=='door'||typeof entry.locked!=='boolean'))) return false;
    if ((entry.parentId === undefined) !== (entry.socketId === undefined)) return false;
    if(entry.grade!==undefined&&!['wood','stone','metal','armored'].includes(entry.grade as string))return false;
    if(entry.flipped!==undefined&&(entry.pieceType!=='door'||typeof entry.flipped!=='boolean'))return false;
    const expectedMax=({wood:250,stone:600,metal:1000,armored:2000}[(entry.grade??'wood') as StructureGrade]);
    if(entry.maxHealth!==undefined&&entry.maxHealth!==expectedMax)return false;
    const health=entry.currentHealth??entry.health??expectedMax;
    if(!finite(health,0,expectedMax)||entry.health!==undefined&&!finite(entry.health,0,expectedMax)||entry.currentHealth!==undefined&&!finite(entry.currentHealth,0,expectedMax))return false;
    if(entry.health!==undefined&&entry.currentHealth!==undefined&&entry.health!==entry.currentHealth)return false;
    const structure = entry as unknown as Structure;
    if (validateStructurePlacement({ ...structure, valid: true, reason: '', snapped: !!structure.socketId }, parsedStructures)) return false;
    ids.add(entry.id);
    parsedStructures.push(structure);
  }
  for (const entry of value.drops) {
    if (!record(entry) || !identifier(entry.id) || ids.has(entry.id) || !stack(entry.stack) || !position(entry.position)) return false;
    ids.add(entry.id);
  }
  if ([...ids].some(id => /^(structure|drop)-\d+$/.test(id) && Number(id.split('-')[1]) >= (value.nextId as number))) return false;
  if (!record(value.nodeChanges) || Object.keys(value.nodeChanges).length > SAVE.MAX_NODE_CHANGES || !Object.entries(value.nodeChanges).every(([id, remaining]) => identifier(id) && integer(remaining, 0, 1000000))) return false;
  if (!Array.isArray(value.craftQueue) || value.craftQueue.length > INVENTORY.MAX_CRAFT_QUEUE) return false;
  for (const job of value.craftQueue) {
    if (!record(job) || typeof job.recipeId !== 'string' || !Object.hasOwn(RECIPES, job.recipeId) || !finite(job.total, 0, 3600) || !finite(job.remaining, 0, job.total) || job.total !== RECIPES[job.recipeId].craftTime) return false;
  }
  if(value.progression!==undefined){const p=value.progression;if(!record(p)||p.version!==1||!validateStations(p.stations)||typeof p.lootGenerated!=='boolean'||!record(p.weather)||!['clear','rain','fog','storm','snow'].includes(p.weather.kind as string)||!finite(p.weather.blend,0,1)||!finite(p.weather.remaining,0,3600))return false;
    if(p.rigEdition!==undefined&&p.rigEdition!==1&&p.rigEdition!==2)return false;
    if(p.darkStations!==undefined&&(!Array.isArray(p.darkStations)||p.darkStations.length>64||!p.darkStations.every(identifier)))return false;
    if(p.openDoors!==undefined&&(!Array.isArray(p.openDoors)||new Set(p.openDoors).size!==p.openDoors.length||!p.openDoors.every(isDoorId)))return false;
    if(p.lootEdition!==undefined&&!integer(p.lootEdition,1,2))return false;
    if(p.economyVersion!==undefined&&!integer(p.economyVersion,1,1))return false;
    if(p.tech!==undefined&&(!record(p.tech)||p.tech.version!==1||!Array.isArray(p.tech.unlocked)||p.tech.unlocked.length>32||new Set(p.tech.unlocked).size!==p.tech.unlocked.length||!p.tech.unlocked.every(validTechNode)||!validLearnt(p.tech.recipes)))return false;
    if(!validAccess(p.access))return false;
    const weather=p.weather;if(p.water!==undefined&&(!record(p.water)||Object.keys(p.water).length>64||Object.values(p.water).some(v=>!finite(v,0,1))))return false;for(const bands of [weather.cover,weather.ice])if(bands!==undefined&&(!Array.isArray(bands)||bands.length!==16||bands.some(v=>!finite(v,0,1))))return false;if(['rain','mist','storm','soak','pool','flakes','force','spell','chill'].some(k=>weather[k]!==undefined&&!finite(weather[k],0,1)))return false;
    if(p.taken!==undefined&&(!record(p.taken)||Object.keys(p.taken).length>SAVE.MAX_NODE_CHANGES||!Object.entries(p.taken).every(([id,at])=>identifier(id)&&finite(at,0,value.elapsed as number))))return false;
    if(p.containers!==undefined&&!validContainerMemories(p.containers,value.elapsed as number))return false;
    if(p.train!==undefined&&!validTrain(p.train)||p.deepTrain!==undefined&&!validTrain(p.deepTrain))return false;
    if(p.fishing!==undefined&&!validFishing(p.fishing,value.elapsed as number))return false;if(!validNotebook(p.notebook,savedWorldHalf(value))||!validMissions(p.missions,savedWorldHalf(value),value.elapsed as number)||!validWildfire(p.wildfire,savedWorldHalf(value),value.elapsed as number))return false;
    if(p.spawnId!==undefined&&(typeof p.spawnId!=='string'||!p.stations.some(s=>s.id===p.spawnId&&(s.kind==='bedroll'||s.kind==='fieldBed'))))return false;
    const worldHalf=savedWorldHalf(value);
    if(p.waypoint!==undefined&&(!record(p.waypoint)||!finite(p.waypoint.x,-worldHalf,worldHalf)||!finite(p.waypoint.z,-worldHalf,worldHalf)))return false;
    if(p.balloons!==undefined&&!validBalloons(p.balloons))return false;if(p.bikes!==undefined&&!validBikes(p.bikes))return false;if(p.horses!==undefined&&!validHorses(p.horses,value.elapsed as number))return false;
    if(p.craft!==undefined&&!validCraft(p.craft,id=>id in ITEMS))return false;
    if(p.landing!==undefined&&(!position(p.landing)||!finite(p.landing.x,-worldHalf,worldHalf)||!finite(p.landing.z,-worldHalf,worldHalf)))return false;
    if(p.death!==undefined){const death=p.death;if(!record(death)||!integer(death.sequence,1)||!['dead','respawned'].includes(death.phase as string)||!position(death.position)||!finite(death.occurredAt,0,value.elapsed as number)||death.cause!==undefined&&(typeof death.cause!=='string'||death.cause.length>80)||death.packId!==undefined&&(typeof death.packId!=='string'||!p.stations.some(s=>s.id===death.packId&&s.kind==='deathbag')))return false;}
    if(p.washedAshore!==undefined){const event=p.washedAshore;if(!record(event)||typeof event.stormSeen!=='boolean'||typeof event.resolved!=='boolean'||event.sequence!==undefined&&!integer(event.sequence,0,1_000_000)||event.position!==undefined&&(!position(event.position)||!finite(event.position.x,-worldHalf,worldHalf)||!finite(event.position.z,-worldHalf,worldHalf))||event.appearedAt!==undefined&&!finite(event.appearedAt,0,value.elapsed as number)||((event.position===undefined)!==(event.appearedAt===undefined))||event.position!==undefined&&(value.worldGeneration!==5||!event.resolved&&!event.stormSeen)||event.resolved&&event.position===undefined||event.nextSpawnAt!==undefined&&(!event.resolved||event.position===undefined||!finite(event.nextSpawnAt,0,1e10+3600)))return false;}
    if(p.radioSignal!==undefined){const event=p.radioSignal;if(!record(event)||value.worldGeneration!==5||typeof event.resolved!=='boolean'||!position(event.position)||!finite(event.position.x,-worldHalf,worldHalf)||!finite(event.position.z,-worldHalf,worldHalf)||!finite(event.appearedAt,0,value.elapsed as number))return false;}
    for(const s of p.stations){if(ids.has(s.id))return false;ids.add(s.id);const generated=/^(?:station|deathbag)-(\d+)$/.exec(s.id);if(generated&&Number(generated[1])>=value.nextId)return false;}
    const washedAshore=p.washedAshore;if(record(washedAshore)&&washedAshore.position!==undefined){const id=washedAshore.sequence===undefined?'event-washed-ashore':`event-washed-ashore-${washedAshore.sequence}`,cache=p.stations.some(s=>s.id===id&&s.kind==='loot');if(cache===washedAshore.resolved)return false;}
    const radioSignal=p.radioSignal,radioCache=p.stations.some(s=>s.id==='event-radio-signal'&&s.kind==='loot');if(record(radioSignal)?radioCache===radioSignal.resolved:radioCache)return false;
    if(!validAirDrop(p.airDrop,value.elapsed as number,worldHalf,ids)||!validCargo(p.cargoShip,ids)||!validHarbor(p.harbor,ids)||!validPlacePower(p.placePower,value.elapsed as number)||!validPost(p.outpost,value.elapsed as number)||!validRaids(p.raids)||!validLabs(p.labs))return false;
  }
  return true;
}

interface SaveEnvelope {savedAt:number; state:GameState}
const slotKey=(slot:number):string=>`${SAVE.GAME_KEY}:slot:${Math.max(1,Math.min(SAVE.SLOT_COUNT,Math.trunc(slot)))}`;
function migrateState(state:GameState):GameState {const migrated=structuredClone(state);migrated.player.equipment??={};for(const structure of migrated.structures)migrateStructure(structure);ensureTech(migrated);cleanMapMarkers(migrated);cleanGoal(migrated);return migrated;}
/** Own map markers are a convenience: unreadable ones are left out and never refuse the save. */
/** A goal whose recipe no longer exists is dropped; it must never cost the player a save. */
function cleanGoal(state:GameState):void{const p=state.progression;if(p?.goal!==undefined&&!Object.hasOwn(RECIPES,String(p.goal)))delete p.goal;}
function cleanMapMarkers(state:GameState):void{const p=state.progression;if(!p||p.mapMarkers===undefined)return;const half=savedWorldHalf(state),list=cleanMarkers(p.mapMarkers,half);if(list.length)p.mapMarkers=list;else delete p.mapMarkers;}
function decodeSave(raw:string|null):SaveEnvelope|null {
  if(!raw||raw.length>12_000_000)return null;
  try {
    const parsed:unknown=JSON.parse(raw);
    if(validateGameState(parsed))return {savedAt:0,state:migrateState(parsed)};
    if(record(parsed)&&finite(parsed.savedAt,0,Number.MAX_SAFE_INTEGER)&&validateGameState(parsed.state))return {savedAt:parsed.savedAt,state:migrateState(parsed.state)};
  } catch { /* Invalid or partial browser storage entry. */ }
  return null;
}
/** One copy of what every slot held before this version wrote into it. `KEPT` lists the slots that are settled; a `b` marks those with a copy. */
const KEPT='tideland:backup:v0.21:slots',backupKey=(slot:number):string=>`tideland:backup:v0.21:slot:${slot}`;
const kept=():Map<number,boolean>=>new Map((localStorage.getItem(KEPT)??'').split(',').filter(Boolean).map(part=>[parseInt(part,10),part.endsWith('b')]));
const setKept=(all:ReadonlyMap<number,boolean>):void=>localStorage.setItem(KEPT,[...all].map(([slot,copy])=>`${slot}${copy?'b':''}`).join(','));
/** False when there is no room for the copy: then the older save must not be touched. */
function keepOlder(slot:number):boolean{
  const all=kept();if(all.has(slot))return true;const raw=localStorage.getItem(slotKey(slot));
  try{if(raw!==null)localStorage.setItem(backupKey(slot),raw);all.set(slot,raw!==null);setKept(all);return true;}catch{try{localStorage.removeItem(backupKey(slot));}catch{/* Nothing was written. */}return false;}
}
/** True when a save waits because its older version could not be copied; a file made by `exportSave` settles it. */
export function backupMissing(slot:number):boolean{try{return !kept().has(slot)&&localStorage.getItem(slotKey(slot))!==null;}catch{return false;}}
/** The exact text of a slot, or of the copy of its older version, for a file. */
export function exportSave(slot:number,older=false):{name:string;text:string}|null{
  try{
    const text=localStorage.getItem(older?backupKey(slot):slotKey(slot)),save=decodeSave(text);if(text===null||!save)return null;
    if(!older&&!kept().has(slot))keepOlder(slot);
    return{name:`tideland-slot${slot}-seed${save.state.seed}${older?'-v0.20':''}-${new Date(save.savedAt||Date.now()).toISOString().slice(0,16).replace(/[:T]/g,'-')}.json`,text};
  }catch{return null;}
}
/** After the player has the file, saving goes on even without a copy in the browser. */
export function settleBackup(slot:number):void{try{const all=kept();if(!all.has(slot)){all.set(slot,false);setKept(all);}}catch{/* Storage can be unavailable. */}}
/** Puts a save from a file into the first empty slot; nothing that is there is replaced. */
export function importSave(text:string):{slot:number}|{error:'invalid'|'full'|'storage'}{
  const save=decodeSave(text);if(!save)return{error:'invalid'};const slot=listSaveSlots().find(s=>!s.exists)?.slot;if(!slot)return{error:'full'};
  try{
    if(localStorage.getItem(slotKey(slot))!==null)return{error:'full'};
    localStorage.setItem(slotKey(slot),save.savedAt?text:JSON.stringify({savedAt:Date.now(),state:JSON.parse(text) as GameState} satisfies SaveEnvelope));
    /* the save in the file may be an old one, so it is copied before the first write too */const all=kept();if(all.get(slot)===false){all.delete(slot);setKept(all);}return{slot};
  }catch{return{error:'storage'};}
}
function migrateLegacySave():void {
  try {
    const legacy=localStorage.getItem(SAVE.GAME_KEY);if(!legacy)return;
    if(Array.from({length:SAVE.SLOT_COUNT},(_,i)=>localStorage.getItem(slotKey(i+1))).some(Boolean))return;
    const decoded=decodeSave(legacy);if(!decoded)return;
    localStorage.setItem(slotKey(1),JSON.stringify({savedAt:decoded.savedAt||Date.now(),state:decoded.state} satisfies SaveEnvelope));
    localStorage.removeItem(SAVE.GAME_KEY);
  } catch { /* Storage can be unavailable in private sessions. */ }
}
/** What the list shows of a save, kept with the exact text it was read from: the list is made after every automatic save and must not read five long games again. */
const summaries=new Map<number,{raw:string;summary:SaveSlotSummary}>();
const summarize=(slot:number,savedAt:number,state:GameState):SaveSlotSummary=>({slot,exists:true,seed:state.seed,savedAt,elapsed:state.elapsed,timeOfDay:state.timeOfDay,structures:state.structures.length,worldGeneration:state.worldGeneration});
export function saveGame(state: GameState, slot=1): boolean {
  try {
    if (!validateGameState(state)) return false;
    migrateLegacySave();if(!keepOlder(slot))return false;
    const canonical=migrateState(state);
    const savedAt=Date.now(),raw=JSON.stringify({savedAt,state:canonical} satisfies SaveEnvelope);
    localStorage.setItem(slotKey(slot), raw);
    if(Number.isInteger(slot)&&slot>=1&&slot<=SAVE.SLOT_COUNT)summaries.set(slot,{raw,summary:summarize(slot,savedAt,canonical)});
    return true;
  } catch { return false; }
}

export function loadGame(slot=1): GameState | null {
  try {migrateLegacySave();return decodeSave(localStorage.getItem(slotKey(slot)))?.state??null;} catch { return null; }
}

export function listSaveSlots():SaveSlotSummary[] {
  try {
    migrateLegacySave();const copies=kept(),copy=(slot:number)=>copies.get(slot)?{backup:true}:{};
    return Array.from({length:SAVE.SLOT_COUNT},(_,index)=>{
      const slot=index+1,raw=localStorage.getItem(slotKey(slot)),known=summaries.get(slot);if(raw!==null&&known?.raw===raw)return {...known.summary,...copy(slot)};
      const decoded=decodeSave(raw);
      if(!decoded||raw===null){summaries.delete(slot);return {slot,exists:false,...copy(slot)};}
      const summary=summarize(slot,decoded.savedAt,decoded.state);summaries.set(slot,{raw,summary});return {...summary,...copy(slot)};
    });
  } catch { return Array.from({length:SAVE.SLOT_COUNT},(_,index)=>({slot:index+1,exists:false})); }
}
export function latestSaveSlot():number|null {
  const saves=listSaveSlots().filter(save=>save.exists);
  if(!saves.length)return null;
  saves.sort((a,b)=>(b.savedAt??0)-(a.savedAt??0)||a.slot-b.slot);
  return saves[0]!.slot;
}
export function hasSave(slot?:number): boolean {return slot===undefined?listSaveSlots().some(save=>save.exists):loadGame(slot)!==null;}
export function deleteSave(slot:number):void {try{migrateLegacySave();localStorage.removeItem(slotKey(slot));if(slot===1)localStorage.removeItem(SAVE.GAME_KEY);}catch{/* Storage can be unavailable. */}}
export function resetSave(): void {try{localStorage.removeItem(SAVE.GAME_KEY);for(let slot=1;slot<=SAVE.SLOT_COUNT;slot++){localStorage.removeItem(slotKey(slot));localStorage.removeItem(backupKey(slot));}localStorage.removeItem(KEPT);}catch{/* Storage can be unavailable. */}}

export const FPS_LIMITS:readonly number[]=[0,30,60,75,90,120,144,165,240];
/** Version 3 switched motion blur off once for everyone: the old Ultra preset had turned it on unasked. A later choice is kept. */
const SETTINGS_VERSION=3;
const defaultSettings=():Settings=>({...DEFAULT_SETTINGS,keybinds:{...DEFAULT_KEYBINDS}});
function normalizeSettings(value: unknown): Settings {
  if (!record(value)) return defaultSettings();
  const legacySensitivity=finite(value.sensitivity,0.05,3)?value.sensitivity:1;
  const source=record(value.keybinds)?value.keybinds:{};
  const graphicsQuality=['low','medium','high','ultra'].includes(String(value.quality))?value.quality as Settings['quality']:DEFAULT_SETTINGS.quality;
  const legacyTextureQuality:Settings['textureQuality']=graphicsQuality==='low'?512:graphicsQuality==='medium'?1024:2048;
  const legacyTextureFiltering:Settings['textureFiltering']=graphicsQuality==='low'?2:graphicsQuality==='medium'?4:graphicsQuality==='ultra'?16:8;
  const presetEffectQuality=graphicsQuality==='low'?'low':graphicsQuality==='medium'?'medium':'high';
  const presetFoliageDistance=graphicsQuality==='low'?.65:graphicsQuality==='medium'?.8:graphicsQuality==='ultra'?1.2:1;
  const keybinds={...DEFAULT_KEYBINDS} as Settings['keybinds'];
  for(const action of Object.keys(DEFAULT_KEYBINDS) as (keyof Settings['keybinds'])[]){
    const code=source[action];
    if(typeof code==='string'&&code.length>0&&code.length<=32&&!['F1','F3','F4','F10','Backquote'].includes(code))keybinds[action]=code;
  }
  return {
    language:value.language==='cs'?'cs':'en',
    shaderStyle:isShaderStyle(value.shaderStyle)?value.shaderStyle:DEFAULT_SETTINGS.shaderStyle,
    menuBackdrop:value.menuBackdrop==='forest'||value.menuBackdrop==='highlands'||value.menuBackdrop==='wreck'?value.menuBackdrop:'coast',
    menuMotion:typeof value.menuMotion==='boolean'?value.menuMotion:DEFAULT_SETTINGS.menuMotion,
    sensitivityX:finite(value.sensitivityX,0.05,3)?value.sensitivityX:legacySensitivity,
    sensitivityY:finite(value.sensitivityY,0.05,3)?value.sensitivityY:legacySensitivity,
    fov: finite(value.fov, 55, 110) ? normalizeFov(value.fov) : DEFAULT_SETTINGS.fov,
    viewmodelFov: finite(value.viewmodelFov, 40, 75) ? value.viewmodelFov : DEFAULT_SETTINGS.viewmodelFov,
    invertY: typeof value.invertY === 'boolean' ? value.invertY : DEFAULT_SETTINGS.invertY,
    headBob: typeof value.headBob === 'boolean' ? value.headBob : DEFAULT_SETTINGS.headBob,
    cameraShake: typeof value.cameraShake === 'boolean' ? value.cameraShake : DEFAULT_SETTINGS.cameraShake,
    motionBlur: typeof value.motionBlur === 'boolean' ? value.motionBlur : DEFAULT_SETTINGS.motionBlur,
    masterVolume: finite(value.masterVolume, 0, 1) ? value.masterVolume : DEFAULT_SETTINGS.masterVolume,
    musicVolume: finite(value.musicVolume, 0, 1) ? value.musicVolume : DEFAULT_SETTINGS.musicVolume,
    effectsVolume: finite(value.effectsVolume, 0, 1) ? value.effectsVolume : DEFAULT_SETTINGS.effectsVolume,
    ambientVolume: finite(value.ambientVolume, 0, 1) ? value.ambientVolume : DEFAULT_SETTINGS.ambientVolume,
    natureVolume: finite(value.natureVolume, 0, 1) ? value.natureVolume : DEFAULT_SETTINGS.natureVolume,
    animalVolume: finite(value.animalVolume, 0, 1) ? value.animalVolume : DEFAULT_SETTINGS.animalVolume,
    craftFromChests: typeof value.craftFromChests === 'boolean' ? value.craftFromChests : DEFAULT_SETTINGS.craftFromChests,
    upkeep: typeof value.upkeep === 'boolean' ? value.upkeep : DEFAULT_SETTINGS.upkeep,
    wakeUp: typeof value.wakeUp === 'boolean' ? value.wakeUp : DEFAULT_SETTINGS.wakeUp,
    reduceFlashes: typeof value.reduceFlashes === 'boolean' ? value.reduceFlashes : DEFAULT_SETTINGS.reduceFlashes,
    quality: graphicsQuality,
    textureQuality: [512,1024,2048].includes(Number(value.textureQuality)) ? Number(value.textureQuality) as Settings['textureQuality'] : legacyTextureQuality,
    textureFiltering: [2,4,8,16].includes(Number(value.textureFiltering)) ? Number(value.textureFiltering) as Settings['textureFiltering'] : legacyTextureFiltering,
    modelQuality: ['low','medium','high','ultra'].includes(String(value.modelQuality)) ? value.modelQuality as Settings['modelQuality'] : graphicsQuality,
    renderScale: finite(value.renderScale, 0.5, 1) ? value.renderScale : DEFAULT_SETTINGS.renderScale,
    vsync: typeof value.vsync === 'boolean' ? value.vsync : DEFAULT_SETTINGS.vsync,
    fpsLimit: FPS_LIMITS.includes(Number(value.fpsLimit)) ? Number(value.fpsLimit) : DEFAULT_SETTINGS.fpsLimit,
    shadows: typeof value.shadows === 'boolean' ? value.shadows : DEFAULT_SETTINGS.shadows,
    shadowQuality: value.shadowQuality === 'low' || value.shadowQuality === 'medium' || value.shadowQuality === 'high' ? value.shadowQuality : DEFAULT_SETTINGS.shadowQuality,
    shadowDistance: finite(value.shadowDistance, 35, 120) ? value.shadowDistance : DEFAULT_SETTINGS.shadowDistance,
    foliageDensity: finite(value.foliageDensity, 0.25, 1) ? value.foliageDensity : DEFAULT_SETTINGS.foliageDensity,
    foliageDistance: finite(value.foliageDistance, 0.5, 1.5) ? value.foliageDistance : presetFoliageDistance,
    // Older settings know one number for grass and trees; it leads to the nearest level.
    vegetationDistance: VEGETATION_DISTANCES.includes(value.vegetationDistance as Settings['vegetationDistance']) ? value.vegetationDistance as Settings['vegetationDistance'] : finite(value.foliageDistance, 0.5, 1.5) ? vegetationDistanceFrom(value.foliageDistance) : graphicsQuality,
    waterQuality: value.waterQuality === 'low' || value.waterQuality === 'medium' || value.waterQuality === 'high' ? value.waterQuality : presetEffectQuality,
    weatherEffectsQuality: value.weatherEffectsQuality === 'low' || value.weatherEffectsQuality === 'medium' || value.weatherEffectsQuality === 'high' ? value.weatherEffectsQuality : presetEffectQuality,
    postProcessing: typeof value.postProcessing === 'boolean' ? value.postProcessing : DEFAULT_SETTINGS.postProcessing,
    ambientOcclusion: typeof value.ambientOcclusion === 'boolean' ? value.ambientOcclusion : DEFAULT_SETTINGS.ambientOcclusion,
    bloom: typeof value.bloom === 'boolean' ? value.bloom : DEFAULT_SETTINGS.bloom,
    crosshairOpacity: finite(value.crosshairOpacity, 0, 1) ? value.crosshairOpacity : DEFAULT_SETTINGS.crosshairOpacity,
    crosshairScale: finite(value.crosshairScale, 0.6, 2) ? value.crosshairScale : DEFAULT_SETTINGS.crosshairScale,
    hudScale: finite(value.hudScale, 0.8, 1.45) ? value.hudScale : DEFAULT_SETTINGS.hudScale,
    hudOpacity: finite(value.hudOpacity, 0.55, 1) ? value.hudOpacity : DEFAULT_SETTINGS.hudOpacity,
    brightness: finite(value.brightness, 0.75, 1.35) ? value.brightness : DEFAULT_SETTINGS.brightness,
    showCompass: typeof value.showCompass === 'boolean' ? value.showCompass : DEFAULT_SETTINGS.showCompass,
    showFps: typeof value.showFps === 'boolean' ? value.showFps : DEFAULT_SETTINGS.showFps,
    showTutorialHints: typeof value.showTutorialHints === 'boolean' ? value.showTutorialHints : DEFAULT_SETTINGS.showTutorialHints,
    fpsScale: finite(value.fpsScale, 0.7, 1.8) ? value.fpsScale : DEFAULT_SETTINGS.fpsScale,
    telemetryScale: finite(value.telemetryScale, 0.7, 1.4) ? value.telemetryScale : DEFAULT_SETTINGS.telemetryScale,
    telemetryOpacity: finite(value.telemetryOpacity, 0.55, 1) ? value.telemetryOpacity : DEFAULT_SETTINGS.telemetryOpacity,
    telemetryPerformance: typeof value.telemetryPerformance === 'boolean' ? value.telemetryPerformance : DEFAULT_SETTINGS.telemetryPerformance,
    telemetryPlayer: typeof value.telemetryPlayer === 'boolean' ? value.telemetryPlayer : DEFAULT_SETTINGS.telemetryPlayer,
    telemetryCamera: typeof value.telemetryCamera === 'boolean' ? value.telemetryCamera : DEFAULT_SETTINGS.telemetryCamera,
    telemetryWorld: typeof value.telemetryWorld === 'boolean' ? value.telemetryWorld : DEFAULT_SETTINGS.telemetryWorld,
    keybinds
  };
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SAVE.SETTINGS_KEY);
    if(!raw)return defaultSettings();
    const stored:unknown=JSON.parse(raw),settings=normalizeSettings(stored);
    if(record(stored)&&!(Number(stored.settingsVersion)>=SETTINGS_VERSION))settings.motionBlur=false;
    return settings;
  } catch { return defaultSettings(); }
}

export function saveSettings(settings: Settings): void {
  try { localStorage.setItem(SAVE.SETTINGS_KEY, JSON.stringify({...normalizeSettings(settings),settingsVersion:SETTINGS_VERSION})); } catch { /* Settings still apply for the current session. */ }
}
