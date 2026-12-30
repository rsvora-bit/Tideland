import * as THREE from 'three';

export type WildlifeSpecies='islandWolf'|'coastalBoar'|'islandScavenger'|'islandDeer'|'islandFox'|'islandHare'|'mountainGoat'|'brownBear'|'polarBear'|'snake'|'crocodile'|'chicken'|'shark';
export interface SpeciesRule{health:number;radius:number;scale:number;speed:number;damage:number;aggro:number;name:string;color:number;/** Strolling pace; the first species walk at 18 % of their speed. */stroll?:number;/** Distance at which it shows its teeth first. It costs the player nothing and gives time to go. */warn?:number;/** How near it has to be to strike, and the seconds between two blows. */reach?:number;pace?:number}
export const SPECIES:Readonly<Record<WildlifeSpecies,SpeciesRule>>={
  islandWolf:{health:78,radius:.64,scale:1.05,speed:3.25,damage:17,aggro:24,name:'Island wolf',color:0x696d69,warn:30},
  coastalBoar:{health:92,radius:.72,scale:.95,speed:2.8,damage:13,aggro:0,name:'Coastal boar',color:0x735641,warn:6},
  islandScavenger:{health:112,radius:.58,scale:1,speed:2.55,damage:12,aggro:21,name:'Island scavenger',color:0x71664c},
  islandDeer:{health:64,radius:.56,scale:1.08,speed:4.15,damage:0,aggro:0,name:'Island deer',color:0x927653},
  islandFox:{health:36,radius:.42,scale:.66,speed:4.6,damage:0,aggro:0,name:'Island fox',color:0xa35525,stroll:.58},
  islandHare:{health:14,radius:.32,scale:.46,speed:5.2,damage:0,aggro:0,name:'Island hare',color:0x7c684d,stroll:.42},
  mountainGoat:{health:72,radius:.6,scale:.98,speed:4,damage:0,aggro:0,name:'Mountain goat',color:0xb9ae98,stroll:.7},
  brownBear:{health:230,radius:.95,scale:1.42,speed:3.7,damage:27,aggro:13,name:'Brown bear',color:0x4a3021,stroll:.78,warn:19,reach:2.05},
  polarBear:{health:260,radius:1,scale:1.55,speed:3.9,damage:30,aggro:17,name:'Polar bear',color:0xd8d4c6,stroll:.8,warn:25,reach:2.2},
  snake:{health:18,radius:.3,scale:1.1,speed:1.5,damage:8,aggro:0,name:'Island viper',color:0x5a4a2c,stroll:.32,warn:4.6,reach:1.7,pace:1.9},
  crocodile:{health:190,radius:.8,scale:1.35,speed:3.1,damage:24,aggro:6.5,name:'Saltmarsh crocodile',color:0x4c5130,stroll:.36,warn:11,reach:2.4,pace:1.9},
  chicken:{health:8,radius:.22,scale:1.05,speed:2.7,damage:0,aggro:0,name:'Wild hen',color:0xa87d52,stroll:.32},
  shark:{health:210,radius:.8,scale:2,speed:4.6,damage:22,aggro:0,name:'Grey shark',color:0x5b666b,stroll:1.5,reach:2.3,pace:2.6},
};
/** Animals that run from the player: the distance that startles them, how long they keep running and their speed. */
export const SHY:Partial<Record<WildlifeSpecies,{near:number;seconds:number;speed:number}>>={islandDeer:{near:15,seconds:3.8,speed:4.15},islandFox:{near:10,seconds:3.2,speed:4.6},islandHare:{near:8.5,seconds:2.6,speed:5.2},mountainGoat:{near:12,seconds:3.4,speed:4},chicken:{near:4.2,seconds:1.9,speed:2.7}};
/** Centre and radius of the body for shots and blows; the first species keep the values they always had. */
const BODY:Partial<Record<WildlifeSpecies,{height:number;radius:number}>>={islandFox:{height:.36,radius:.34},islandHare:{height:.2,radius:.24},mountainGoat:{height:.74,radius:.55},brownBear:{height:.92,radius:.86},polarBear:{height:1,radius:.92},snake:{height:.14,radius:.36},crocodile:{height:.3,radius:.72},chicken:{height:.24,radius:.25},shark:{height:0,radius:.78}};
export function wildlifeBody(species:WildlifeSpecies,height:number,radius:number):{height:number;radius:number}{return BODY[species]??{height,radius};}
/** Half width, height, front, back and, for those that hang in the water, the lowest point of the drawn body before its scale; the models look towards -z. */
const OUTLINE:Readonly<Record<WildlifeSpecies,readonly [number,number,number,number,number?]>>={islandWolf:[.2,1.12,-.89,.76],coastalBoar:[.25,1.08,-1.04,.62],islandScavenger:[.36,1.82,-.28,.24],islandDeer:[.32,2.08,-.89,.66],islandFox:[.15,1,-.86,.98],islandHare:[.23,.96,-.61,.54],mountainGoat:[.23,1.37,-.88,.61],brownBear:[.31,1,-.84,.62],polarBear:[.29,.94,-.98,.62],snake:[.34,.36,-.55,.5],crocodile:[.33,.36,-1.15,1.6],chicken:[.11,.42,-.2,.26],shark:[.44,.41,-.93,1.03,-.24]};
/** What the crosshair can rest on, in the space of `WildlifeSystem.root()`. */
export const wildlifeShape=(species:WildlifeSpecies):THREE.Box3=>{const [half,top,front,back,low=0]=OUTLINE[species];return new THREE.Box3(new THREE.Vector3(-half,low,front),new THREE.Vector3(half,top,back));};
/** Fat of a killed animal. */
export const wildlifeFat=(species:WildlifeSpecies):number=>species==='brownBear'?4:species==='polarBear'||species==='shark'?5:species==='crocodile'?3:species==='islandHare'||species==='islandScavenger'||species==='chicken'||species==='snake'?0:species==='islandFox'?1:2;
/** Meat and hide of a killed animal. */
export function wildlifeYield(species:WildlifeSpecies):{rawMeat:number;hide:number}{return species==='islandDeer'?{rawMeat:2,hide:3}:species==='islandFox'?{rawMeat:1,hide:2}:species==='islandHare'?{rawMeat:1,hide:1}:species==='mountainGoat'?{rawMeat:3,hide:3}:species==='brownBear'?{rawMeat:6,hide:5}:species==='polarBear'?{rawMeat:7,hide:6}:species==='crocodile'?{rawMeat:4,hide:5}:species==='shark'?{rawMeat:5,hide:4}:species==='chicken'?{rawMeat:1,hide:0}:species==='snake'?{rawMeat:1,hide:1}:{rawMeat:3,hide:2};}

/** Feathers of a killed hen. */
export const wildlifeFeathers=(species:WildlifeSpecies):number=>species==='chicken'?3:0;
export const wildlifeDefinition=(species:WildlifeSpecies)=>SPECIES[species];
