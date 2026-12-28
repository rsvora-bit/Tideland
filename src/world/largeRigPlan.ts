import type {RigLayout,RigLamp,RigOpening,RigSide} from './rigPlan';

/** The large oil rig: six storeys on 38 by 38 metres under a wide helipad, with a landing for boats and a pool for submarines.
 * Same rules as the small one: +Z looks at the island, heights are above the sea, every flight hangs outside of its decks. */
const door=(side:RigSide,at:number,locked=false):RigOpening=>({side,at,w:1.2,y0:0,y1:2.2,door:true,...(locked?{locked:true}:{})}),pane=(side:RigSide,at:number,w=1.6):RigOpening=>({side,at,w,y0:1.05,y1:2.15});
const Y=[1.4,6.2,11,15.8,20.4,25,29.6] as const,WARM=[1,.80,.54] as const,COLD=[.86,.95,1] as const;
const under=(level:number,spots:readonly (readonly [number,number])[]):RigLamp[]=>spots.map(([x,z])=>({x,y:Y[level+1]!-.55,z,level,power:7,color:WARM,fit:'ceiling'}));
/** Bottom of the submarine pool; the hull comes in from below. */
export const RIG_POOL={x:-11.3,z:21.7,w:4.4,l:9,depth:7.5} as const;
export const LARGE_RIG:RigLayout={
  half:19,legAt:17.6,legR:1.15,card:'redAccessCard',reach:25,
  switchPosts:[{level:0,x:3.4,z:19.6,yaw:0},{level:5,x:-18.3,z:-4.9,yaw:Math.PI/2},{level:6,x:4.5,z:-4.6,yaw:-Math.PI/2}],
  decks:[
    {level:0,y:Y[0],x0:-9,x1:4,z0:19.2,z1:24.4},
    {level:1,y:Y[1],x0:-19,x1:19,z0:-19,z1:19},
    {level:2,y:Y[2],x0:-19,x1:19,z0:-19,z1:13},
    {level:3,y:Y[3],x0:-19,x1:9,z0:-19,z1:11},
    {level:4,y:Y[4],x0:-19,x1:9,z0:-19,z1:7},
    {level:5,y:Y[5],x0:-19,x1:5,z0:-19,z1:5},
    {level:6,y:Y[6],x0:-19,x1:5,z0:-19,z1:5},
  ],
  rooms:[
    {id:'generator',kind:'generator',level:1,x0:-17,x1:-10,z0:-17,z1:-10,h:3.4,openings:[door('south',-13.5)]},
    {id:'pumps',kind:'pumps',level:1,x0:4,x1:15,z0:-17,z1:-9.5,h:3.6,openings:[door('south',9.5),pane('west',-13.5,2)]},
    {id:'store',kind:'store',level:2,x0:-17,x1:-8,z0:-17,z1:-10.5,h:3.2,openings:[door('south',-12.5),pane('north',-10.5,2)]},
    {id:'workshop',kind:'workshop',level:2,x0:9,x1:15,z0:-17,z1:-11,h:3.2,openings:[door('west',-13.7),pane('north',12,2)]},
    {id:'cabin',kind:'cabin',level:3,x0:-17,x1:-9,z0:-17,z1:-11,h:3.1,openings:[door('south',-15),pane('south',-11.4,2),pane('north',-13,3)]},
    {id:'sickbay',kind:'cabin',level:3,x0:-5,x1:3,z0:-17,z1:-11,h:3.1,openings:[door('south',-3),pane('south',.6,2),pane('east',-14)]},
    {id:'control',kind:'control',level:4,x0:-17,x1:-9,z0:-17,z1:-10.5,h:3.1,openings:[door('south',-10.6),pane('south',-14.6,2.6),pane('west',-13.8,3),pane('north',-13,3.4)]},
    {id:'laboratory',kind:'workshop',level:4,x0:0,x1:6,z0:-17,z1:-11,h:3.1,openings:[door('west',-13.7),pane('north',3,2)]},
    {id:'vault',kind:'vault',level:5,x0:-15,x1:-6,z0:-15.5,z1:-8.5,h:3.3,openings:[door('south',-10.5,true),pane('south',-7.6,1.2),pane('east',-12,2.2)]},
  ],
  /** The first one leads out of the water. */
  stairs:[
    {x0:9,z0:22,y0:-2.4,x1:4,z1:22,y1:Y[0]},
    {x0:-6.5,z0:20.1,y0:Y[0],x1:0,z1:20.1,y1:Y[1]},
    {x0:19.9,z0:8,y0:Y[1],x1:19.9,z1:1.4,y1:Y[2]},
    {x0:-19.9,z0:8,y0:Y[2],x1:-19.9,z1:1.4,y1:Y[3]},
    {x0:9.9,z0:5,y0:Y[3],x1:9.9,z1:-1.6,y1:Y[4]},
    {x0:-19.9,z0:5,y0:Y[4],x1:-19.9,z1:-1.6,y1:Y[5]},
    {x0:5.9,z0:1,y0:Y[5],x1:5.9,z1:-5.6,y1:Y[6]},
  ],
  pads:[
    {y:Y[1],x0:0,x1:2.2,z0:19,z1:20.9,open:['north','west']},
    {y:Y[1],x0:19,x1:20.7,z0:8,z1:10,open:['west','north']},{y:Y[2],x0:19,x1:20.7,z0:-.6,z1:1.4,open:['west','south']},
    {y:Y[2],x0:-20.7,x1:-19,z0:8,z1:10,open:['east','north']},{y:Y[3],x0:-20.7,x1:-19,z0:-.6,z1:1.4,open:['east','south']},
    {y:Y[3],x0:9,x1:10.7,z0:5,z1:7,open:['west','north']},{y:Y[4],x0:9,x1:10.7,z0:-3.6,z1:-1.6,open:['west','south']},
    {y:Y[4],x0:-20.7,x1:-19,z0:5,z1:7,open:['east','north']},{y:Y[5],x0:-20.7,x1:-19,z0:-3.6,z1:-1.6,open:['east','south']},
    {y:Y[5],x0:5,x1:6.7,z0:1,z1:3,open:['west','north']},{y:Y[6],x0:5,x1:6.7,z0:-7.6,z1:-5.6,open:['west','south']},
  ],
  landingGaps:{south:[[-9,4]],east:[[21.2,22.8]],west:[[20.2,23.2]]},
  pillars:{
    2:[[-18.4,-18.4],[18.4,-18.4],[-18.4,12.4],[18.4,12.4],[0,12.4],[0,-18.4],[-18.4,-3],[18.4,-8]],
    3:[[-18.4,-18.4],[8.4,-18.4],[-18.4,10.6],[8.4,10.4],[-5,10.4],[-6.4,-18.4]],
    4:[[-18.4,-18.4],[8.4,-18.4],[-18.4,6.4],[8.4,3.6],[-6,6.4],[-7,-18.4]],
    5:[[-18.4,-18.4],[4.4,-18.4],[-18.4,4.2],[4.4,4.4],[-7,4.4],[-7,-18.4]],
    6:[[-18.4,-18.4],[4.4,-18.4],[-18.4,4.4],[4.4,4.4],[-7,4.4],[-7,-18.4]],
  },
  walk:{1:{x0:-17,x1:12.6,z0:-8.4,z1:4.4},2:{x0:-17,x1:8.4,z0:-9.2,z1:5},3:{x0:-17,x1:7.4,z0:-9.6,z1:3.2},4:{x0:-17,x1:7.4,z0:-9.2,z1:3.2},5:{x0:-17,x1:3.4,z0:-7.2,z1:2.8},6:{x0:-17,x1:3,z0:-17,z1:3}},
  goods:[
    {level:1,x:-3,z:-15,w:3,h:1.2,d:3.2,what:'crate'},{level:1,x:-12,z:11.4,w:6,h:2.5,d:2.4,what:'container'},{level:1,x:-4,z:11.4,w:6,h:2.5,d:2.4,what:'container'},{level:1,x:6,z:11,w:2.6,h:1.2,d:2.6,what:'crate'},{level:1,x:17.4,z:-6,w:1.8,h:1.1,d:3,what:'crate'},
    {level:1,x:-11,z:6.4,w:6,h:2.5,d:2.4,what:'container'},{level:1,x:-4.4,z:6.6,w:2.6,h:1.2,d:2.6,what:'crate'},{level:1,x:6.4,z:6.2,w:6,h:1.5,d:2.2,what:'mud'},
    {level:2,x:-11,z:6.6,w:6,h:1.5,d:2.2,what:'mud'},{level:2,x:-4.6,z:6.8,w:2.4,h:1.2,d:2.8,what:'crate'},{level:2,x:4,z:6.7,w:6,h:2.5,d:2.4,what:'container'},
    {level:3,x:-11.6,z:4.9,w:6,h:2.5,d:2.4,what:'container'},{level:3,x:-3.4,z:4.8,w:4.4,h:.9,d:1.6,what:'pipes'},{level:4,x:.8,z:5,w:6,h:2.5,d:2.4,what:'container'},{level:4,x:-12.4,z:5,w:3,h:1.2,d:2.2,what:'crate'},{level:5,x:-12.4,z:3.9,w:3.4,h:1.2,d:1.4,what:'crate'},
    {level:2,x:-1,z:-15.6,w:6,h:.9,d:1.6,what:'pipes'},{level:2,x:3.6,z:-12.4,w:5,h:1.5,d:2,what:'mud'},{level:2,x:-9,z:10.8,w:6,h:2.5,d:2.4,what:'container'},{level:2,x:4,z:10.8,w:5,h:.9,d:1.6,what:'pipes'},{level:2,x:15,z:-5,w:2.4,h:1.2,d:2.6,what:'crate'},
    {level:3,x:6.6,z:-14.5,w:1.8,h:1.2,d:3.2,what:'crate'},{level:3,x:-12,z:8.9,w:5,h:.9,d:1.6,what:'pipes'},
    {level:4,x:-4.6,z:-14.5,w:2.2,h:1.2,d:3,what:'crate'},{level:5,x:.6,z:-12.6,w:2.2,h:1.2,d:2.8,what:'crate'},
  ],
  tanks:[{x:14.2,z:15.4,r:2,h:4.2},{x:9.2,z:15.8,r:2,h:4.2}],
  tower:{x:14.2,z:5,half:3,level:2,top:50},crane:{x:-14.6,z:15.8,level:1,r:.95},flare:{from:[18.6,10.7,-18.6],to:[31,28,-31]},heliport:{x:-7,z:-7,r:8.6},
  lamps:[
    ...under(1,[[-13,2],[-4,2],[5,2],[15,0],[-13,-7],[0,-8],[15,-8],[-6,-14],[-13,9],[4,9]]),...under(2,[[-13,2],[-4,2],[5,2],[-13,-8],[-2,-8],[5,-15],[-13,9],[2,8]]),...under(3,[[-13,1],[-3,1],[5,1],[-13,-8],[-2,-8],[5,-8]]),...under(4,[[-12,1],[-2,1],[-13,-7],[-3,-8],[-6,-14]]),...under(5,[[-13,0],[-3,0],[-12,-6.6],[0,-7],[-1,-16]]),
    ...([[-18.4,-18.4],[4.4,-18.4],[-18.4,4.4],[4.4,4.4]] as const).map(([x,z]):RigLamp=>({x,y:Y[6]+3.8,z,level:6,power:11,color:COLD,fit:'pole'})),
    {x:-3,y:5,z:19.6,level:0,power:7,color:WARM,fit:'landing'},{x:18.2,y:Y[2]+4.4,z:11,level:2,power:9,color:COLD,fit:'stand'},{x:12,y:Y[2]+4.4,z:-8,level:2,power:9,color:COLD,fit:'stand'},{x:-7.4,y:Y[1]+4.2,z:17.6,level:1,power:8,color:COLD,fit:'stand'},{x:4.4,y:Y[1]+4.2,z:17.4,level:1,power:8,color:COLD,fit:'stand'},
  ],
  loot:[
    ['dock-barrel','barrelBlue',0,3.3,23.6,.4],['generator-chest','toolChest',1,-16.2,-16.2,.8],['pumps-chest','toolChest',1,14.2,-10.4,-2.4],['deck-barrel-a','barrelYellow',1,-18,-8,.2],['deck-barrel-b','redBarrel',1,-18,-6.9,1.1],['deck-barrel-c','redBarrel',1,17.8,12,.6],
    ['store-crate','supplyCrate',2,-9.1,-16,-.6],['store-case','medicalCase',2,-9,-11.4,-1.4],['shop-chest','toolChest',2,14.2,-16.2,-.8],['work-barrel','barrelYellow',2,17.8,-10,.3],
    ['cabin-food','foodCrate',3,-9.8,-16.2,-.8],['sickbay-case','medicalCase',3,-4.2,-16.2,.8],['sickbay-case-b','medicalCase',3,2.2,-15.2,-1.57],['cabin-bag','foodCrate',3,-16.2,-11.9,2.2],
    ['control-chest','toolChest',4,-16.2,-11.3,2.3],['lab-chest','toolChest',4,5.2,-16.2,-.8],['lab-case','medicalCase',4,5.2,-11.9,-2.3],
    ['vault-chest','supplyCrate',5,-10.5,-14.2,0],['vault-crate','supplyCrate',5,-13.9,-10.2,1.57],['vault-tools','toolChest',5,-7,-14.6,-.8],['pad-crate','supplyCrate',6,3.4,-17.4,-.7],
  ],
  vaultChest:'vault-chest',room:'vault',
  posts:[
    {id:'a',archetype:'scavenger',level:1,x:-9,z:3},{id:'b',archetype:'lookout',level:1,x:8,z:-4},{id:'c',archetype:'guard',level:2,x:-10,z:0},{id:'d',archetype:'scavenger',level:2,x:4,z:3},
    {id:'e',archetype:'scavenger',level:3,x:-10,z:-4},{id:'f',archetype:'lookout',level:3,x:2,z:2},{id:'g',archetype:'guard',level:4,x:-12,z:-3},{id:'h',archetype:'guard',level:4,x:2,z:-4},{id:'i',archetype:'guard',level:5,x:-10,z:-2},{id:'j',archetype:'lookout',level:6,x:-14,z:-12},{id:'k',archetype:'guard',level:6,x:-2,z:-2},
  ],
  fenders:true,
};
/** Seconds from the start of the unlocking to the open chest, how long it stays open, and at which rest of the time guards arrive. */
export const VAULT={SECONDS:180,OPEN:900,WAVES:[165,90],EACH:3,HEALTH:190,FORGET:150} as const;
