import * as THREE from 'three';
import {TRAIN} from '../../world/train';
import {Kit,frame,type KitSlot} from './kit';

type Tint=readonly [number,number,number];
export interface CarShape{root:THREE.Group;/** Solid boxes in the frame of the vehicle: middle and half sizes. */solids:{p:[number,number,number];half:[number,number,number]}[];/** Doors with a ladder from the ground: side, and range along the vehicle. */doors:{side:1|-1;from:number;to:number}[];wheels:THREE.Object3D[]}
const BODY:Tint=[.30,.17,.045],DARK:Tint=[.07,.075,.075],CREAM:Tint=[.55,.52,.42],GREY:Tint=[.34,.35,.35],STEEL:Tint=[.5,.5,.5],OFF=48;
/** Our own small works locomotive and its flat wagon, in the frame of the rails: +Z ahead, Y from the top of the rail. */
export function buildTrain():{loco:CarShape;wagon:CarShape;glow:THREE.Group}{
  const F=TRAIN.FLOOR,W=TRAIN.WIDTH,H=TRAIN.HALF;
  const car=(name:string,make:(kit:Kit,box:(slot:KitSlot,x:number,y:number,z:number,w:number,h:number,d:number,tint?:Tint,solid?:boolean,pitch?:number,yaw?:number)=>void,solids:CarShape['solids'])=>void,doors:CarShape['doors']):CarShape=>{
    const kit=new Kit(),solids:CarShape['solids']=[],box=(slot:KitSlot,x:number,y:number,z:number,w:number,h:number,d:number,tint:Tint=GREY,solid=false,pitch=0,yaw=0)=>{kit.box(slot,frame(OFF+x,y,OFF+z,yaw,pitch),[w,h,d],tint);if(solid)solids.push({p:[x,y,z],half:[w/2,h/2,d/2]});};
    make(kit,box,solids);
    // Frame, buffers and coupling are the same for both.
    box('steel',0,F-.2,0,1.9,.26,H*2-.1,DARK);box('steel',0,F-.07,0,W*2,.14,H*2,GREY);solids.push({p:[0,F-.12,0],half:[W,.12,H]});for(const end of [-1,1]){box('rust',0,F-.32,end*(H-.06),2.5,.36,.14,[.5,.12,.05]);for(const x of [-.86,.86]){kit.tube('steel',frame(OFF+x,F-.34,OFF+end*H,0,end*Math.PI/2),.09,.09,.2,8,STEEL);kit.tube('steel',frame(OFF+x,F-.34,OFF+end*(H+.2),0,end*Math.PI/2),.2,.2,.05,12,STEEL);}box('rust',0,F-.42,end*(H+.16),.12,.16,.5,GREY);
      // Plate over the gap between two vehicles.
      box('steel',0,F-.025,end*(H+.24),1.1,.05,.52,GREY);solids.push({p:[0,F-.05,end*(H+.24)],half:[.55,.05,.27]});}
    for(const d of doors)for(let k=0;k<3;k++)box('steel',d.side*(W+.05),.02+k*.3,(d.from+d.to)/2,.12,.04,Math.min(.6,d.to-d.from-.1),STEEL);for(const d of doors)for(const z of [-.3,.3])box('steel',d.side*(W+.05),.4,(d.from+d.to)/2+z,.05,.95,.05,STEEL);
    const root=new THREE.Group();root.name=name;const body=kit.build(name);body.position.set(-OFF,0,-OFF);root.add(body);
    // Two bogies of two axles; the wheels turn.
    const wheels:THREE.Object3D[]=[];for(const z of [-TRAIN.BOGIE,TRAIN.BOGIE]){const side=new Kit();for(const x of [-.98,.98]){side.box('steel',frame(OFF+x,.44,OFF+z),[.12,.2,1.7],DARK);side.box('rust',frame(OFF+x,.62,OFF+z),[.16,.2,.5],GREY);}const g=side.build(`${name}-bogie`);g.position.set(-OFF,0,-OFF);root.add(g);
      for(const dz of [-.55,.55]){const axle=new Kit();for(const x of [-.735,.735]){axle.tube('steel',frame(OFF+x-.06,0,OFF,0,0,-Math.PI/2),.38,.38,.12,18,[.32,.32,.33]);axle.tube('steel',frame(OFF+x+(x>0?-.1:.06),0,OFF,0,0,-Math.PI/2),.43,.43,.04,18,GREY);axle.box('rust',frame(OFF+x,0,OFF),[.14,.6,.1],GREY);axle.box('rust',frame(OFF+x,0,OFF),[.14,.1,.6],GREY);}axle.tube('steel',frame(OFF-.735,0,OFF,0,0,-Math.PI/2),.07,.07,1.47,8,GREY);const wheel=new THREE.Group(),m=axle.build(`${name}-axle`);m.position.set(-OFF,0,-OFF);wheel.add(m);wheel.position.set(0,.38,z+dz);root.add(wheel);wheels.push(wheel);}}
    return{root,solids,doors,wheels};
  };
  const doorA=-2.35,doorB=-1.35,roof=3.42;
  const loco=car('train-loco',(kit,box)=>{
    // Bonnet with louvres, tank, lamps and a running board on both sides.
    box('enamel',0,F+.72,1.62,1.72,1.44,3.2,BODY,true);box('enamel',0,F+1.5,1.62,1.36,.16,3.1,BODY);for(const s of [-1,1]){for(let k=0;k<9;k++)box('steel',s*.875,F+.62+(k%3)*.28,.7+Math.floor(k/3)*.9,.03,.05,.62,DARK);box('steel',s*(W-.03),F+.92,1.75,.045,.045,2.9,STEEL);for(const z of [.5,1.75,3.1])box('steel',s*(W-.03),F+.46,z,.045,.92,.045,STEEL);box('plastic',s*.42,F+.36,3.24,.3,.3,.06,DARK);}
    for(let k=0;k<7;k++)box('steel',0,F+.55+k*.13,3.24,1.0,.05,.04,DARK);kit.tube('rust',frame(OFF+.45,F+1.5,OFF+1.1),.09,.08,.72,10,DARK);box('enamel',0,F+1.42,3.225,.5,.16,.03,CREAM);
    // Cab with open side doors and a way through to the wagon.
    const wall=(x:number,z:number,w:number,d:number,y0:number,y1:number,tint:Tint=BODY,slot:KitSlot='enamel')=>box(slot,x,(y0+y1)/2,z,w,y1-y0,d,tint,true),c0=-H+.05,c1=-.02,sill=F+.98,head=F+2.02;
    for(const s of [-1,1]){const x=s*(W-.05);wall(x,(c0+doorA)/2,.1,doorA-c0,F,roof-.06);wall(x,(doorB+c1)/2,.1,c1-doorB,F,sill);wall(x,c1-.06,.1,.12,sill,roof-.06);wall(x,doorB+.05,.1,.1,sill,roof-.06);wall(x,(doorA+c1)/2,.1,c1-doorA,F+2.08,roof-.06);box('glass',x,(sill+head)/2,(doorB+c1)/2,.02,head-sill,c1-doorB-.2);box('enamel',s*(W+.004),F+.55,(doorB+c1)/2,.012,.16,c1-doorB-.05,CREAM);
      box('steel',s*(W+.03),F+1.1,doorA-.03,.035,1.5,.035,STEEL);wall(s*.95,c0+.04,.8,.1,F,roof-.06);wall(s*1.02,c1,.6,.1,sill,roof-.06);}
    wall(0,c1,W*2-.1,.1,F,sill);wall(0,c1,W*2-.1,.1,head,roof-.06);box('glass',0,(sill+head)/2,c1,1.45,head-sill,.02);wall(0,c0+.04,1.1,.1,F+2.08,roof-.06);
    box('sheet',0,roof,(c0+c1)/2,W*2+.16,.09,c1-c0+.3,GREY,true);box('steel',0,roof+.12,(c0+c1)/2,.5,.12,.5,DARK);
    box('enamel',0,roof-.07,(c0+c1)/2,W*2-.12,.04,c1-c0-.05,CREAM);box('glow',0,roof-.12,(c0+c1)/2,.5,.05,.18,[1,.86,.62]);for(const s of [-1,1])box('enamel',s*(W-.108),F+1.55,(doorB+c1)/2,.012,.9,.02,CREAM);
    // Desk, regulator, gauges and the seat of the driver.
    box('steel',.55,F+.46,-.3,1.3,.92,.42,GREY,true);box('plastic',.55,F+.98,-.27,1.3,.12,.4,DARK,false,.35);box('steel',-.85,F+.4,-.3,.5,.8,.4,[.4,.1,.05],true);box('wood',.2,F+.5,-2.75,.5,.06,.42,GREY);box('steel',.2,F+.24,-2.75,.12,.48,.12,GREY);
  },[{side:1,from:doorA,to:doorB},{side:-1,from:doorA,to:doorB}]);
  const wagon=car('train-wagon',(_kit,box,solids)=>{
    for(let k=0;k<22;k++)box('planks',0,F+.012,-H+.16+k*.3,W*2-.06,.03,.285,[.62+(k*7%5)*.05,.6+(k*7%5)*.05,.56]);
    // Railings with a gate in the middle of each side and a way through at both ends.
    const rail=(x:number,z:number,w:number,d:number)=>{for(const y of [.5,.98])box('steel',x,F+y,z,Math.max(w,.05),.05,Math.max(d,.05),CREAM);solids.push({p:[x,F+.55,z],half:[Math.max(w,.1)/2,.55,Math.max(d,.1)/2]});};
    for(const s of [-1,1]){for(const z of [-2,2]){rail(s*(W-.05),z,0,2.5);for(const e of [-1.25,0,1.25])box('steel',s*(W-.05),F+.5,z+e,.06,1,.06,CREAM);}for(const end of [-1,1]){rail(s*.93,end*(H-.05),.75,0);for(const x of [.56,1.3])box('steel',s*x,F+.5,end*(H-.05),.06,1,.06,CREAM);}}
    // What the works left on it.
    box('planks',-.82,F+.33,2.3,.85,.6,1.3,[.7,.68,.6],true);box('wood',-.82,F+.65,2.3,.9,.05,1.36,GREY);box('planks',.75,F+.46,-2.4,.9,.07,1.5,[.7,.66,.58],true);for(const z of [-3,-1.8])box('steel',.75,F+.22,z,.8,.44,.07,GREY);box('rust',-.85,F+.18,-2.5,.5,.3,.9,GREY,true);
  },[{side:1,from:-.72,to:.72},{side:-1,from:-.72,to:.72}]);
  // Lamps and the needles of the desk are drawn by plain bright shapes that follow the state.
  const glow=new THREE.Group();glow.name='Train lamps';return{loco,wagon,glow};
}
