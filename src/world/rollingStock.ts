import type {ItemId} from '../core/types';

export type EngineKind='metro'|'open'|'covered'|'heavy';
export type WagonKind='flat'|'metalOre'|'sulfurOre'|'charcoal'|'fuelTank'|'loot'|'service';
export type VehicleKind=EngineKind|WagonKind;
type Point=readonly [number,number,number];
export interface Solid{p:[number,number,number];half:[number,number,number]}
export interface Door{side:1|-1;from:number;to:number;/** Level of the floor behind it and distance of the wall from the middle. */y:number;x:number}
export interface EngineSpec{/** Pull at a standstill, kilonewtons. */force:number;/** Highest speed ahead and back, metres a second. */top:number;back:number;/** Highest speed on the fast step, where the line allows it. */fast:number;/** Share of the usual brake: a heavy engine needs a longer way. */grip:number;/** Fuel cans. */tank:number;/** Cans a second at full power. */burn:number;/** Cab: rear and front wall and the level of its floor. */cab:{from:number;to:number;floor:number};
  /** Middles of the head lamps and tail lamps, with their radius. */head:readonly (readonly [number,number,number,number])[];tail:readonly (readonly [number,number,number,number])[]}
export interface CargoSpec{/** How many pieces it holds. */room:number;/** What may be loaded; null takes everything. */items:readonly ItemId[]|null}
export interface VehicleSpec{/** Half of the length over the frame, half of the width, distance of a bogie from the middle, metres. */half:number;width:number;bogie:number;/** Tonnes, empty. */mass:number;floor:number;engine?:EngineSpec;cargo?:CargoSpec;solids:readonly Solid[];doors:readonly Door[]}
/** Room between two coupled frames, and tonnes of a full load. */
export const COUPLER=.5,LOAD_MASS=16;

const box=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number):Solid=>({p:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],half:[Math.abs(x1-x0)/2,Math.abs(y1-y0)/2,Math.abs(z1-z0)/2]});
const both=(make:(s:1|-1)=>readonly Solid[]):Solid[]=>[...make(1),...make(-1)];
/** Deck with its end plates over the couplings. */
const deck=(half:number,w:number,y=1):Solid[]=>[box(-w,w,y-.24,y,-half,half),...[1,-1].map(e=>box(-.55,.55,.9,1,e*(half-.02),e*(half+.27)))];
const rail=(x0:number,x1:number,z0:number,z1:number,y=1):Solid=>box(x0-(x0===x1?.05:0),x1+(x0===x1?.05:0),y,y+1.05,z0-(z0===z1?.05:0),z1+(z0===z1?.05:0));
/** Walls, desk and roof of a cab like `cab` of tools/world-art/build_trains_v12.py. */
/** Free height of the doorway of a cab: a standing player and some air. */
const HEAD=1.95;
const cab=(z0:number,z1:number,y:number,w:number,top:number,d0:number,d1:number,rear:number):Solid[]=>[box(-w,w,y,top,z1-.1,z1),box(-w,w,top,top+.14,z0-.1,z1+.1),box(-w+.12,w-.12,y,y+.95,z1-.52,z1-.1),...both(s=>[box(s*(w-.09),s*w,y,top,z0,z0+d0),box(s*(w-.09),s*w,y,top,z0+d1,z1),box(s*(w-.09),s*w,Math.max(top-.24,y+HEAD),top,z0,z1),...(rear<w-.1?[box(s*rear,s*w,y,top,z0,z0+.09)]:[])])];
const cabDoors=(z0:number,d0:number,d1:number,y:number,w:number):Door[]=>[1,-1].map(side=>({side:side as 1|-1,from:z0+d0,to:z0+d1,y,x:w}));
const doors=(from:number,to:number,y=1,x=1.35):Door[]=>[1,-1].map(side=>({side:side as 1|-1,from,to,y,x}));
const TUB:readonly Solid[]=[...deck(3.3,1.35),...both(s=>[box(s*1.08,s*1.3,1,2.4,-2.76,2.76),box(-1.3,1.3,1,2.4,s*2.66,s*2.8)])],TUB_DOORS=[...doors(2.75,3.2),...doors(-3.2,-2.75)];

export const STOCK:Readonly<Record<VehicleKind,VehicleSpec>>={
  metro:{half:2.9,width:1.28,bogie:1.75,mass:12,floor:1,engine:{force:14,top:13,back:6,fast:18,grip:1.15,tank:8,burn:.006,cab:{from:.35,to:2.78,floor:1},head:[[.95,1.52,2.82,.11],[-.95,1.52,2.82,.11],[.17,3.23,2.67,.085],[-.17,3.23,2.67,.085]],tail:[[1.02,.84,-2.9,.06],[-1.02,.84,-2.9,.06]]},
    solids:[...deck(2.9,1.28),...cab(.35,2.78,1,1.28,3.05,.12,.84,.52),box(-1.21,.17,1,2.1,-2.65,-.25),rail(1.23,1.23,-.15,.3),rail(1.23,1.23,-2.85,-1),rail(-1.23,.2,-2.84,-2.84),rail(.95,1.23,-2.84,-2.84)],doors:[...cabDoors(.35,.12,.84,1,1.28),{side:1,from:-.95,to:-.2,y:1,x:1.28}]},
  open:{half:3.4,width:1.35,bogie:2.1,mass:14,floor:1,engine:{force:17,top:16,back:6.5,fast:23,grip:1.05,tank:10,burn:.008,cab:{from:1.05,to:3.28,floor:1},head:[[-.55,3.42,3.2,.1],[-.18,3.42,3.2,.1],[.18,3.42,3.2,.1],[.55,3.42,3.2,.1],[1.02,1.42,3.32,.12],[-1.02,1.42,3.32,.12]],tail:[[1.06,.84,-3.4,.065],[-1.06,.84,-3.4,.065]]},
    solids:[...deck(3.4,1.35),...cab(1.05,3.28,1,1.35,3.22,.12,.84,.52),box(-1.28,-.44,1,1.92,.09,.95),box(.54,1.3,1,1.62,.3,.95),...both(s=>[rail(s*1.32,s*1.32,-3.22,-.75),rail(Math.min(s*.5,s*1.3),Math.max(s*.5,s*1.3),-3.34,-3.34)])],doors:[...cabDoors(1.05,.12,.84,1,1.35),...doors(-.62,.05)]},
  covered:{half:3.7,width:1.35,bogie:2.3,mass:17,floor:1,engine:{force:19,top:15.5,back:6.5,fast:22,grip:1,tank:12,burn:.009,cab:{from:1.45,to:3.58,floor:1},head:[[-.28,3.42,3.5,.1],[.28,3.42,3.5,.1],[1.02,1.42,3.62,.12],[-1.02,1.42,3.62,.12]],tail:[[1.06,.84,-3.7,.065],[-1.06,.84,-3.7,.065]]},cargo:{room:300,items:null},
    solids:[...deck(3.7,1.35),...cab(1.45,3.58,1,1.35,3.22,.12,.84,.52),box(-1.22,-.5,1,1.82,.63,1.4),box(-1.4,1.4,3.1,3.28,-3.45,1.45),...both(s=>[box(s*1.25,s*1.36,1,3.1,-3.35,-1.62),box(s*1.25,s*1.36,1,3.1,-.38,1.45),box(s*.55,s*1.35,1,3.1,-3.4,-3.3)])],doors:[...cabDoors(1.45,.12,.84,1,1.35),...doors(-1.6,-.4)]},
  heavy:{half:4.6,width:1.3,bogie:2.8,mass:46,floor:1.5,engine:{force:64,top:18.5,back:7.5,fast:26.5,grip:.72,tank:24,burn:.02,cab:{from:1,to:3.1,floor:1.5},head:[[.3,1.92,4.36,.125],[-.3,1.92,4.36,.125],[-.27,4,2.94,.105],[.27,4,2.94,.105]],tail:[[.3,3.16,-4.07,.11],[-.3,3.16,-4.07,.11],[1.02,.8,-4.6,.065],[-1.02,.8,-4.6,.065]]},
    solids:[...deck(4.6,1.3,1.5),...cab(1,3.1,1.5,1.3,3.8,.1,.82,2),box(-.81,.81,1.5,2.4,3.1,4.34),box(-.74,.74,1.5,3.5,-4.02,1.07),box(-1.05,1.05,.37,1.03,-1.3,1.2),...both(s=>[rail(s*1.27,s*1.27,-3.72,.9,1.5),rail(s*1.27,s*1.27,3.6,4.05,1.5),rail(Math.min(s*.45,s*.95),Math.max(s*.45,s*.95),4.54,4.54,1.5),rail(Math.min(s*.45,s*.95),Math.max(s*.45,s*.95),-4.54,-4.54,1.5)])],doors:[...cabDoors(1,.1,.82,1.5,1.3),...doors(4.05,4.55,1.5,1.28),...doors(-4.55,-4.05,1.5,1.28)]},
  flat:{half:3.3,width:1.35,bogie:2.2,mass:8,floor:1,cargo:{room:600,items:['wood','stone','metalPipe','sheetMetal','rope','scrap']},solids:[...deck(3.3,1.35),...both(s=>[rail(Math.min(s*.5,s*1.3),Math.max(s*.5,s*1.3),3.25,3.25),rail(Math.min(s*.5,s*1.3),Math.max(s*.5,s*1.3),-3.25,-3.25)])],doors:doors(-.35,.35)},
  metalOre:{half:3.3,width:1.35,bogie:2.2,mass:10,floor:1,cargo:{room:900,items:['ore','hqMetalOre','stone']},solids:TUB,doors:TUB_DOORS},
  sulfurOre:{half:3.3,width:1.35,bogie:2.2,mass:10,floor:1,cargo:{room:900,items:['sulfurOre','sulfur']},solids:TUB,doors:TUB_DOORS},
  charcoal:{half:3.3,width:1.35,bogie:2.2,mass:10,floor:1,cargo:{room:900,items:['charcoal','wood']},solids:TUB,doors:TUB_DOORS},
  fuelTank:{half:3.3,width:1.35,bogie:2.2,mass:11,floor:1,cargo:{room:60,items:['fuel']},solids:[...deck(3.3,1.35),box(-.72,.72,1.2,3.16,-2.72,2.72),box(-.98,.98,1.55,2.85,-2.6,2.6)],doors:TUB_DOORS},
  loot:{half:3.3,width:1.35,bogie:2.2,mass:11,floor:1,cargo:{room:400,items:null},solids:[...deck(3.3,1.35),box(-1.35,1.35,3.15,3.3,-3,3),box(-1.3,1.3,1,3.15,-3,-2.9),box(-1.3,1.3,1,3.15,2.9,3),...both(s=>[box(s*1.25,s*1.36,1,3.15,-2.95,-.8),box(s*1.25,s*1.36,1,3.15,.8,2.95)])],doors:doors(-.75,.75)},
  service:{half:3.3,width:1.35,bogie:2.2,mass:12,floor:1,cargo:{room:200,items:null},solids:[...deck(3.3,1.35),box(-1.4,1.4,3.05,3.2,-2.6,3.4),box(-1.13,-.71,1,1.75,.15,.55),...both(s=>[box(s*1.25,s*1.35,1,3.05,-1.75,3.2),box(s*.5,s*1.35,1,3.05,-1.8,-1.7),box(s*.5,s*1.35,1,3.05,3.15,3.25),rail(s*1.3,s*1.3,-3.24,-2.7),rail(Math.min(s*.5,s*1.3),Math.max(s*.5,s*1.3),-3.24,-3.24)]),box(.66,1.2,1,1.46,-.4,2.2),box(-1.2,-.66,1,1.46,.85,2.35)],doors:doors(-2.65,-2.05)}
};
export const VEHICLES=Object.keys(STOCK) as VehicleKind[];
export const isEngine=(kind:VehicleKind):kind is EngineKind=>!!STOCK[kind].engine;
export const VEHICLE_NAME:Readonly<Record<VehicleKind,readonly [cs:string,en:string]>>={metro:['Důlní drezína','Tunnel workcart'],open:['Otevřená drezína','Open workcart'],covered:['Krytá drezína','Covered workcart'],heavy:['Těžká lokomotiva','Heavy locomotive'],flat:['Plošinový vůz','Flat wagon'],metalOre:['Vůz na kovovou rudu','Metal ore wagon'],sulfurOre:['Vůz na sírovou rudu','Sulfur ore wagon'],charcoal:['Vůz na dřevěné uhlí','Charcoal wagon'],fuelTank:['Cisterna','Fuel tank wagon'],loot:['Krytý nákladní vůz','Closed goods wagon'],service:['Služební vůz','Service wagon']};
export type {Point};
