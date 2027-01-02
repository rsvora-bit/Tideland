import type { ItemId, PlayerStats, ResourceNode } from '../core/types';

export const INVENTORY = { SLOTS: 30, HOTBAR_SLOTS: 6, MAX_CRAFT_QUEUE: 5 } as const;
export const DEATH = { MAX_LOST_PACKS: 5 } as const;
export const SURVIVAL = {
  STARTING_STATS: { health: 100, hunger: 86, thirst: 78, stamina: 100 } satisfies PlayerStats,
  STARVATION_DAMAGE: 0.35,
  DEHYDRATION_DAMAGE: 0.55,
  PASSIVE_HEAL_RATE: 0.12,
  HEAL_HUNGER_THRESHOLD: 60,
  HEAL_THIRST_THRESHOLD: 50,
  DAY_LENGTH_SECONDS: 1800,
  START_HOUR: 9.4,
} as const;

export type GatherTool='rock'|'hatchet'|'pickaxe';
/** Forged tools gather like their stone counterparts, only more with every blow. */
const GATHER_TOOLS:Partial<Record<ItemId,{like:GatherTool;yield:number}>>={rock:{like:'rock',yield:1},hatchet:{like:'hatchet',yield:1},pickaxe:{like:'pickaxe',yield:1},steelHatchet:{like:'hatchet',yield:1.55},steelPickaxe:{like:'pickaxe',yield:1.55},salvagedAxe:{like:'hatchet',yield:1.9},salvagedIcepick:{like:'pickaxe',yield:1.9},chainsaw:{like:'hatchet',yield:.6},jackhammer:{like:'pickaxe',yield:.85}};
/** Tools that work for as long as the button is held. They find no weak spots; `tank` counts bites of one can of fuel. */
export const POWER_TOOLS:Partial<Record<ItemId,{every:number;tank?:number;repair:Partial<Record<ItemId,number>>}>>={chainsaw:{every:.17,tank:300,repair:{metal:30,machineParts:1}},jackhammer:{every:.2,repair:{metal:30}}};
export const gatherTool=(item:ItemId|null|undefined):GatherTool|null=>item?GATHER_TOOLS[item]?.like??null:null;
export const gatherYield=(item:ItemId|null|undefined):number=>item?GATHER_TOOLS[item]?.yield??1:1;
/** Plants and driftwood picked up with E. */
export const PICKED_KINDS:readonly ResourceNode['kind'][]=['fiber','berries','wood','herbs','mushroom','pebbles','sticks','orebits','mint'];
export interface GatherRule { itemId: ItemId; amount: number; preferredTool?: ItemId; toolMultiplier: number; weakSpotMultiplier?:number; toolYield?:Partial<Record<GatherTool,number>>; label: string }
export const GATHERING: Record<ResourceNode['kind'], GatherRule> = {
  tree: { itemId: 'wood', amount: 18, preferredTool: 'hatchet', toolMultiplier: 1, weakSpotMultiplier:1.5, toolYield:{rock:18,hatchet:42,pickaxe:12}, label: 'Tree' },
  wood: { itemId: 'wood', amount: 35, preferredTool: 'hatchet', toolMultiplier: 1, label: 'Driftwood' },
  stone: { itemId: 'stone', amount: 14, preferredTool: 'pickaxe', toolMultiplier: 1, weakSpotMultiplier:1.5, toolYield:{rock:14,hatchet:7,pickaxe:34}, label: 'Stone' },
  metal: { itemId: 'ore', amount: 8, preferredTool: 'pickaxe', toolMultiplier: 1, weakSpotMultiplier:1.5, toolYield:{rock:8,hatchet:4,pickaxe:22}, label: 'Metal Ore' },
  sulfur: { itemId: 'sulfurOre', amount: 7, preferredTool: 'pickaxe', toolMultiplier: 1, weakSpotMultiplier:1.5, toolYield:{rock:6,hatchet:3,pickaxe:20}, label: 'Sulfur Ore' },
  hqmetal: { itemId: 'hqMetalOre', amount: 3, preferredTool: 'pickaxe', toolMultiplier: 1, weakSpotMultiplier:1.5, toolYield:{rock:2,hatchet:1,pickaxe:8}, label: 'High Quality Metal Ore' },
  fiber: { itemId: 'fiber', amount: 25, toolMultiplier: 1, label: 'Wild flax' },
  berries: { itemId: 'berries', amount: 4, toolMultiplier: 1, label: 'Berry bush' },
  herbs: { itemId: 'herbs', amount: 3, toolMultiplier: 1, label: 'Wild yarrow' },
  mushroom: { itemId: 'mushroom', amount: 2, toolMultiplier: 1, label: 'Wild mushrooms' },
  pebbles: { itemId: 'stone', amount: 8, toolMultiplier: 1, label: 'Loose stones' },
  sticks: { itemId: 'wood', amount: 10, toolMultiplier: 1, label: 'Fallen branches' },
  orebits: { itemId: 'ore', amount: 3, toolMultiplier: 1, label: 'Loose ore' },
  mint: { itemId: 'herbs', amount: 2, toolMultiplier: 1, label: 'Water mint' },
};

export const CONSUMABLES: Partial<Record<ItemId, Partial<PlayerStats>>> = {
  berries: { hunger: 9, thirst: 5 },
  cookedMeat: { hunger: 24 },
  cookedFish: { hunger: 22, health: 3 },
  cannedFood: { hunger: 30, thirst: 6 },
  waterBottle: { thirst: 35 },
  berrySoup: { hunger: 26, thirst: 24 },
  hunterStew: { hunger: 48, thirst: 18, health: 6 },
  islandGoulash: { hunger: 65, thirst: 16, health: 12 },
  bandage: { health: 24 },
  traumaKit: { health: 48 },
  canteen: { thirst: 42 },
  mushroom: { hunger: 6 },
  mushroomSoup: { hunger: 34, thirst: 22 },
  herbTea: { thirst: 30, health: 8 },
  driedMeat: { hunger: 20 },
  cannedFruit: { hunger: 18, thirst: 20 },
  cannedFish: { hunger: 26 },
  waterJug: { thirst: 35 },
  oreTea: { thirst: 25 },
  woodTea: { thirst: 25 },
  scrapTea: { thirst: 25 },
  detoxPills: { health: 5, thirst: -10 },
};
/** Slow healing of a salve and the warmth of a hot drink. */
export const LASTING={SALVE_SECONDS:30,SALVE_HEALTH:36,TEA_SECONDS:240,TEA_COLD:.45,SYRINGE_NOW:15,SYRINGE_HEALTH:20,SYRINGE_SECONDS:10,DETOX_SECONDS:120,DETOX_TOXIC:.3,/** Health lost each second to snake venom, and the health at which it stops. */VENOM_HEALTH:.5,VENOM_FLOOR:6,/** Share of the full condition one sewing kit gives back. */SEWING:.6} as const;
export const JUG_DRINKS=4;

export const BUILDING_RULES = {
  MAX_TERRAIN_VARIATION: 0.72,
  MIN_GROUND_HEIGHT: 0.12,
  FOUNDATION_EMBED: 0.12,
  COLLISION_EPSILON: 0.055,
  MAX_STRUCTURES: 1500,
  HEALTH: 250,
} as const;

export const SAVE = { GAME_KEY: 'tideland:save:v1', SETTINGS_KEY: 'tideland:settings:v1', SLOT_COUNT: 5, MAX_DROPS: 500, MAX_NODE_CHANGES: 50000 } as const;
