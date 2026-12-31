import raw from './siteFittings.json';

/** A container that can be walked into, in the frame of its site: x along, z across, `yaw` about the vertical. Its opening looks to its own -z. */
export interface ContainerDoors{x:number;z:number;y:number;yaw:number;tint:readonly [number,number,number];/** How far a leaf turns: past the side of the container where another row stands close. */swing:number}
/** A window: the middle of the pane, its size and the way it faces. Hard glass only cracks. */
export interface Pane{x:number;z:number;y:number;w:number;h:number;yaw:number;hard:boolean}
/** Written by tools/world-art/build_harbor_v22.py (24) and build_outpost_v22.py (22) next to the models they belong to. */
const FITTINGS=raw as unknown as Readonly<Record<string,{doors:readonly (readonly number[])[];panes:readonly (readonly number[])[]}>>;
export const fittedKinds:readonly number[]=Object.keys(FITTINGS).map(Number);
export const doorsOf=(kind:number):ContainerDoors[]=>(FITTINGS[kind]?.doors??[]).map(d=>({x:d[0]!,z:d[1]!,y:d[2]!,yaw:d[3]!,tint:[d[4]!,d[5]!,d[6]!],swing:d[7]!}));
export const panesOf=(kind:number):Pane[]=>(FITTINGS[kind]?.panes??[]).map(p=>({x:p[0]!,z:p[1]!,y:p[2]!,w:p[3]!,h:p[4]!,yaw:p[5]!,hard:p[6]===1}));

/** Measures of `hollow` and `leaf` in the generator. */
export const BOX={HALF_W:1.07,HALF_L:2.35,HEIGHT:2.3,LEAF:.995,LEAF_H:2.02,THICK:.06,HINGE:1,SILL:.14,FRONT:-2.4} as const;
/** Low steps under the plate at the sill, in the frame of the container. The way in is too low for the player to be lifted over the sill at once. */
export const SILL_STEPS:readonly {position:{x:number;y:number;z:number};halfExtents:{x:number;y:number;z:number}}[]=[.03,.06,.09,.12].map((top,i)=>({position:{x:0,y:top/2,z:-2.77+i*.09+.075},halfExtents:{x:.9,y:top/2,z:.075}}));
export interface Leaf{/** Hinge in the frame of the container. */x:number;z:number;/** Turn about the vertical, and to which side it reaches from its hinge. */turn:number;side:1|-1}
/** Both leaves at `open` 0 shut to 1 open. */
export const leavesAt=(swing:number,open:number):[Leaf,Leaf]=>[{x:-BOX.HINGE,z:BOX.FRONT,turn:swing*open,side:1},{x:BOX.HINGE,z:BOX.FRONT,turn:-swing*open,side:-1}];
/** Middle of a leaf in the frame of the container. */
export const leafMiddle=(l:Leaf):{x:number;z:number}=>({x:l.x+Math.cos(l.turn)*l.side*BOX.LEAF/2,z:l.z-Math.sin(l.turn)*l.side*BOX.LEAF/2});
/** Containers of the sites whose doors the player left open, as the save keeps them. */
export const doorId=(kind:number,index:number):string=>`container-${kind}-${index}`;
const DOOR_IDS:ReadonlySet<string>=new Set(fittedKinds.flatMap(kind=>doorsOf(kind).map((_,i)=>doorId(kind,i))));
export const isDoorId=(id:unknown):id is string=>typeof id==='string'&&DOOR_IDS.has(id);
/** The list after one of the doors was moved; undefined when all are shut, so that nothing is written. */
export function rememberDoor(open:readonly string[]|undefined,id:string,isOpen:boolean):string[]|undefined{const rest=(open??[]).filter(d=>d!==id);if(isOpen&&isDoorId(id))rest.push(id);return rest.length?rest:undefined;}
/** Would a leaf that swings shut meet somebody who stands here (frame of the container)? */
export const inTheWay=(p:{x:number;z:number}):boolean=>Math.abs(p.x)<BOX.HINGE+.45&&p.z>BOX.FRONT-BOX.LEAF-.4&&p.z<BOX.FRONT+.5;
