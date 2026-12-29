import * as THREE from 'three';
import {labRoomAt} from '../../world/labPlan';
import {beaconMesh,type Beacon} from './labBeacons';
import {seaUniforms} from './seaLight';
import {randomSource} from '../../world/noise';
import {LAB,LAB_DIRS,labHalf,labWayOut,type Lab,type LabDir,type LabRoom,type LabRoomKind} from '../../world/labPlan';
import type {CollisionBox} from '../../physics/PhysicsWorld';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {Kit,frame,within,type KitSlot,type UnderLight} from '../transport/kit';
import {hullMaterial,labGlass,labMaterial,poolSurface,portGlass,type LabPlace,labUniforms} from './labMaterial';
import {SeaProps,type PropSpot} from './seaProps';

type Tint=readonly [number,number,number];
const WHITE:Tint=[.66,.70,.68],PALE:Tint=[.52,.58,.56],TEAL:Tint=[.10,.25,.26],FLOOR:Tint=[.34,.37,.38],DARK:Tint=[.16,.18,.19],STEEL:Tint=[.48,.50,.50],YELLOW:Tint=[.66,.46,.07],RED:Tint=[.46,.08,.05],HULL:Tint=[2.3,1.95,1.02],HULL_LOW:Tint=[1.25,1.35,1.2],RUST:Tint=[.42,.36,.31],WOOD:Tint=[.62,.52,.40];
/** Colours that lead through a laboratory: blue the water, yellow the machines, red what is locked, green work and rest. */
const BLUE:Tint=[.035,.20,.46],SAFETY:Tint=[.66,.43,.03],LOCKED:Tint=[.52,.045,.03],GREEN:Tint=[.045,.34,.12],WAY:Tint=[.50,.53,.50];
export const LAB_SECTION:Readonly<Record<LabRoomKind,'water'|'machines'|'secure'|'people'|'way'>>={pool:'water',technical:'machines',service:'machines',store:'secure',research:'people',living:'people',corridor:'way',stairs:'way',landing:'way'};
const SECTION={water:{tint:BLUE,sign:'#114a86'},machines:{tint:SAFETY,sign:'#8a6206'},secure:{tint:LOCKED,sign:'#8a1c12'},people:{tint:GREEN,sign:'#14633a'},way:{tint:WAY,sign:'#2b3b3f'}} as const;
const H=LAB.HIGH,P=LAB.PITCH,T=.2;
interface Lamp{x:number;y:number;z:number;room:number;/** Emergency light burns without power. */always:boolean;color:Tint;power:number}
export interface LabBoard{room:number;m:THREE.Matrix4;kind:LabRoomKind|'exit';width:number}
export interface LabGate{room:number;/** Place of the leaf and the card reader. */m:THREE.Matrix4;reader:THREE.Matrix4;/** Button inside the store, for a door that shuts by itself. */exit:THREE.Matrix4}
export const LAB_ROOM_NAMES:Readonly<Record<LabRoomKind,readonly [string,string]>>={pool:['Moon pool','Vstupní bazén'],corridor:['Corridor','Chodba'],research:['Research','Výzkum'],technical:['Pump room','Strojovna'],store:['Secure store','Zajištěný sklad'],living:['Quarters','Ubikace'],service:['Service','Servis'],stairs:['Upper deck','Horní patro'],landing:['Lower deck','Dolní patro']};

/** Builds one laboratory from its plan: rooms seen from inside, the hull seen from the sea, and everything that is solid. Local coordinates; the group stands at the place of the laboratory. */
export class LabWorks{
  readonly root=new THREE.Group();readonly solids:CollisionBox[];readonly boards:LabBoard[]=[];readonly gates:LabGate[]=[];/** The switchboard. */board:THREE.Matrix4|null=null;readonly hums:{x:number;y:number;z:number;kind:'pump'|'air'|'buzz'}[]=[];readonly pools:{x:number;y:number;z:number}[]=[];readonly triangles:number;
  private readonly inner:THREE.Group;private readonly outer:THREE.Group;private readonly glass:THREE.Mesh;private readonly water:THREE.Mesh[]=[];private readonly leaves:THREE.Group[]=[];private readonly own:{dispose():unknown}[]=[];private signs:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}|null=null;private readonly material:THREE.Material[]=[];
  private readonly lamps:Lamp[]=[];private readonly at:THREE.Matrix4;private readonly panes:number[]=[];private readonly spots:PropSpot[]=[];/** Middle and direction of the round ports. */readonly ports:THREE.Matrix4[]=[];/** Desks, frames, lamps and other fittings out of the model pack. */readonly props:SeaProps;private readonly place:LabPlace;
  constructor(readonly lab:Lab,bedAt:(x:number,z:number)=>number,seed:number){
    this.at=frame(lab.x,lab.floor,lab.z,lab.yaw);this.root.name=`Laboratory ${lab.id}`;
    const kit=new Kit(),hull=new Kit(),rand=randomSource((seed+lab.id.charCodeAt(4)*977)|0),way=labWayOut(lab.rooms);
    for(const r of lab.rooms)this.lampsOf(r);
    kit.light=(p,n,slot)=>this.lightAt(p,n,slot);
    for(const r of lab.rooms)this.room(kit,hull,r,way,rand,bedAt);
    this.triangles=kit.triangles+hull.triangles;this.solids=[...kit.solids,...hull.solids];
    this.inner=kit.build('lab');this.outer=hull.build('labhull');this.root.add(this.inner,this.outer);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.panes,3));const n=this.panes.length/12,index:number[]=[];for(let i=0;i<n;i++)index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);g.setIndex(index);g.computeVertexNormals();const gm=labGlass();this.glass=new THREE.Mesh(g,gm);this.glass.name='Portholes';this.glass.renderOrder=6;this.root.add(this.glass);this.own.push(g,gm);
    this.portsOf();this.props=new SeaProps('Laboratory fittings',this.spots);this.root.add(this.props.root);const inverse=this.at.clone().invert();this.place={labInverse:{value:inverse},labPools:{value:[0,1].map(i=>{const p=this.pools[i];return p?new THREE.Vector3(p.x,p.y+LAB.WATER,p.z).applyMatrix4(inverse):new THREE.Vector3(0,-999,0);})}};
    const pm=poolSurface();this.own.push(pm);for(const p of this.pools){const pg=new THREE.PlaneGeometry(LAB.POOL_X*2,LAB.POOL_Z*2,14,16).rotateX(-Math.PI/2).applyMatrix4(frame(0,0,0,lab.yaw));const m=new THREE.Mesh(pg,pm);m.position.set(p.x,p.y,p.z);m.name='Moon pool';m.renderOrder=5;this.water.push(m);this.root.add(m);this.own.push(pg);}
    this.lights=beaconMesh(this.beacons,labUniforms.labTime,seaUniforms.seaView);this.root.add(this.lights);this.own.push(this.lights.geometry,this.lights.material as THREE.Material);
    // Doors of the locked rooms: two leaves with a stripe, drawn with the materials of the rooms.
    for(const gate of this.gates){const k=new Kit();k.light=kit.light;const m=gate.m;k.box('enamel',within(m,0,1.12,0),[1.5,2.24,.10],TEAL);for(const y of [.35,1.12,1.9])k.box('steel',within(m,0,y,0),[1.44,.07,.15],STEEL);for(let i=0;i<5;i++)for(const s of [1,-1])k.box('enamel',within(m,-.56+i*.28,1.52,s*.056,0,0,.6),[.09,.34,.012],i%2?DARK:YELLOW);const leaf=k.build('lab');this.leaves.push(leaf);this.root.add(leaf);}
  }
  private readonly beacons:Beacon[]=[];private readonly lights:THREE.Mesh;
  /** From afar only the hull and the position lights are drawn, and further off the lights alone; those burn only in the water. */
  showAt(whole:boolean,hull:boolean,water:boolean):void{for(const o of this.root.children)o.visible=o===this.lights?water:o===this.outer?hull:whole;}
  /** Panes of the round ports in one draw. */
  private portsOf():void{
    if(!this.ports.length)return;const pos:number[]=[],nor:number[]=[],mid:number[]=[],index:number[]=[],n=24,v=new THREE.Vector3();for(const m of this.ports){const from=pos.length/3,c=new THREE.Vector3(0,0,.034).applyMatrix4(m),z=new THREE.Vector3(0,0,1).transformDirection(m);for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,k=i===n?0:.335;v.set(Math.cos(a)*k,Math.sin(a)*k,.034).applyMatrix4(m);pos.push(v.x,v.y,v.z);nor.push(z.x,z.y,z.z);mid.push(c.x,c.y,c.z);if(i<n)index.push(from+n,from+i,from+(i+1)%n);}}
    const g=new THREE.BufferGeometry();for(const [name,data] of [['position',pos],['normal',nor],['centre',mid]] as const)g.setAttribute(name,new THREE.Float32BufferAttribute(data,3));g.setIndex(index);const m=portGlass(),mesh=new THREE.Mesh(g,m);mesh.name='Round ports';this.root.add(mesh);this.own.push(g,m);
  }
  /** Stands a fitting in a room, with the light that falls on it there. `glow` colours a lamp. */
  private put(name:string,m:THREE.Matrix4,glow?:Tint):void{
    if(glow){this.spots.push({name,m,light:[glow[0],glow[1],glow[2],2.02]});return;}const p=new THREE.Vector3(0,.3,.3).applyMatrix4(m),up=this.lightAt(p,new THREE.Vector3(0,1,0),'enamel'),front=this.lightAt(p,new THREE.Vector3(0,0,1).transformDirection(m),'enamel'),mix=(i:number)=>(up[i]!+front[i]!)*.5;this.spots.push({name,m,light:[mix(3),mix(4),mix(5),Math.min(1,(mix(0)+mix(1)+mix(2))/3)]});
  }
  /** A port: ring and pane inside, a lit eye in the hull outside. */
  private port(hull:Kit,wall:THREE.Matrix4,x:number,y:number):void{const m=within(wall,x,y,.004);this.ports.push(m);this.put('porthole',m);const o=within(wall,x,y,-T-.03,0,-Math.PI/2);hull.tube('rust',o,.47,.44,.10,20,RUST);hull.tube('glow',within(o,0,.09,0),.31,.31,.02,20,[.16,.42,.36],true);}
  private m(x:number,y:number,z:number,yaw=0):THREE.Matrix4{return within(this.at,x,y,z,yaw);}
  private lampsOf(r:LabRoom):void{
    const x=r.gx*P,y=r.level*LAB.LEVEL,z=r.gz*P,put=(dx:number,dy:number,dz:number,color:Tint,power:number,always=false)=>{const p=new THREE.Vector3(x+dx,y+dy,z+dz).applyMatrix4(this.at);this.lamps.push({x:p.x,y:p.y,z:p.z,room:r.id,always,color,power});};
    const warm:Tint=[1,.84,.62],cold:Tint=[.80,.96,1],plain:Tint=[.93,1,.90];
    if(r.kind==='corridor'||r.kind==='service')put(0,H-.3,0,plain,4.2);else{const c=r.kind==='living'?warm:r.kind==='research'?cold:plain;for(const s of [-1.45,1.45])put(s,H-.25,0,c,r.kind==='technical'?3.8:4.6);}
    if(r.kind==='pool'){for(const s of [-1,1])put(0,-.9,s*.7,[.10,.62,.80],2.6,true);}
    // What little light the deep sea sends through the panes.
    if(r.kind!=='technical'&&r.kind!=='store')for(const d of [0,1,2,3] as LabDir[]){if(r.doors.some(o=>o.dir===d)||r.stair===d)continue;const [dx,dz]=LAB_DIRS[d]!,k=labHalf(r.kind)-.5,big=r.kind==='pool'||r.kind==='research'||r.kind==='living';if(big||r.kind==='corridor')put(dx*k,1.65,dz*k,[.07,.62,.70],big?1.5:.7,true);}
    put(labHalf(r.kind)*.55,H-.35,-labHalf(r.kind)*.55,[1,.16,.08],1.15,true);
  }
  /** Lamps of the room somebody stands in that burn now. */
  lampsNear(at:{x:number;y:number;z:number},reach:number):{id:string;x:number;y:number;z:number;strength:number}[]{
    const room=labRoomAt(this.lab,{x:at.x,y:at.y+1,z:at.z});if(room===null)return[];const lit=labUniforms.labPower.value,index=room.room;
    return this.lamps.flatMap((l,i)=>l.room===index&&(l.always||lit>.1)&&Math.hypot(l.x-at.x,l.y-at.y,l.z-at.z)<reach?[{id:`${this.lab.id}-${i}`,x:l.x,y:l.y,z:l.z,strength:l.always?.5:lit}]:[]);
  }
  /** Light at a point of a room: lamps that always burn, and those that wait for the power. A lamp hardly reaches the next room. */
  private lightAt(p:THREE.Vector3,n:THREE.Vector3,slot:KitSlot):UnderLight{
    const live=[0,0,0],calm=[.013,.020,.024];if(slot==='glow')return[0,0,0,1,0,0];const room=this.near(p);
    for(const l of this.lamps){const dx=l.x-p.x,dy=l.y-p.y,dz=l.z-p.z,d2=dx*dx+dy*dy+dz*dz;if(d2>110)continue;const d=Math.sqrt(d2)||1,face=Math.max(0,(dx*n.x+dy*n.y+dz*n.z)/d),same=l.room===room,w=l.power*(.16+.84*face)/(1.3+d2)*(same?1:.16);const to=l.always?calm:live;to[0]!+=l.color[0]*w*.62;to[1]!+=l.color[1]*w*.62;to[2]!+=l.color[2]*w*.62;}
    // Light that has gone round the walls a few times, and corners that get less of it.
    const up=.055+.02*n.y;live[0]!+=up;live[1]!+=up*1.05;live[2]!+=up;return[calm[0]!,calm[1]!,calm[2]!,live[0]!,live[1]!,live[2]!];
  }
  private readonly inv=new THREE.Matrix4();private readonly q=new THREE.Vector3();
  private near(p:THREE.Vector3):number{this.inv.copy(this.at).invert();this.q.copy(p).applyMatrix4(this.inv);let best=0,d=1e9;for(const r of this.lab.rooms){const v=Math.max(Math.abs(this.q.x-r.gx*P),Math.abs(this.q.z-r.gz*P))+Math.abs(this.q.y-r.level*LAB.LEVEL-1.4)*1.6;if(v<d){d=v;best=r.id;}}return best;}
  private pane(m:THREE.Matrix4,w:number,h:number):void{for(const [x,y] of [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]] as const){const p=new THREE.Vector3(x,y,0).applyMatrix4(m);this.panes.push(p.x,p.y,p.z);}}

  private room(kit:Kit,hull:Kit,r:LabRoom,way:readonly number[],rand:()=>number,bedAt:(x:number,z:number)=>number):void{
    const h=labHalf(r.kind),X=r.gx*P,Y=r.level*LAB.LEVEL,Z=r.gz*P,base=this.m(X,Y,Z),narrow=r.kind==='corridor',upper=r.kind==='landing',stairs=r.kind==='stairs',pool=r.kind==='pool',out=h+T;
    const box=(slot:KitSlot,x:number,y:number,z:number,size:[number,number,number],tint:Tint,yaw=0,solid=false)=>{const m=within(base,x,y,z,yaw);kit.box(slot,m,size,tint);if(solid)kit.solid(m,size);};
    /** Level plates with a rectangle left open. */
    const plate=(y:number,thick:number,side:'floor'|'ceiling',hole:readonly [number,number,number,number]|null,tint:Tint)=>{
      const parts:([number,number,number,number])[]=hole?[[-out,hole[0],-out,out],[hole[1],out,-out,out],[hole[0],hole[1],-out,hole[2]],[hole[0],hole[1],hole[3],out]]:[[-out,out,-out,out]];
      for(const [x0,x1,z0,z1] of parts){if(x1-x0<.02||z1-z0<.02)continue;const m=within(base,(x0+x1)/2,y+(side==='floor'?-thick/2:thick/2),(z0+z1)/2);
        // Small tiles take the light of the lamps in between their corners.
        const nx=Math.max(1,Math.round((x1-x0)/.8)),nz=Math.max(1,Math.round((z1-z0)/.8));for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const a=x0+(x1-x0)*i/nx,b=x0+(x1-x0)*(i+1)/nx,c=z0+(z1-z0)*k/nz,d=z0+(z1-z0)*(k+1)/nz,q=(side==='floor'?[[a,d],[b,d],[b,c],[a,c]]:[[a,c],[b,c],[b,d],[a,d]]).map(([u,v])=>new THREE.Vector3(u,y,v).applyMatrix4(base));kit.quad(side==='floor'?'steel':'enamel',q,tint);}
        kit.solid(m,[x1-x0,thick,z1-z0]);}
    };
    const stairAt=r.stair===undefined?null:this.stairBox(r.stair);
    plate(0,.22,'floor',pool?[-LAB.POOL_X,LAB.POOL_X,-LAB.POOL_Z,LAB.POOL_Z]:upper?stairAt:null,narrow?[.30,.33,.34]:FLOOR);plate(H,.2,'ceiling',stairs?stairAt:null,PALE);
    // Seams of the floor plates and a warning edge round openings.
    if(!pool&&!upper)for(let x=-h+1.2;x<h-.3;x+=1.2)box('steel',x,.003,0,[.02,.008,h*2],DARK);
    // Walls: one for each side, with a door, a window or neither.
    const plainWalls:LabDir[]=[];for(const dir of [0,1,2,3] as LabDir[]){
      const door=r.doors.find(d=>d.dir===dir),[dx,dz]=LAB_DIRS[dir]!,yaw=Math.atan2(-dx,-dz),wall=within(base,dx*h,0,dz*h,yaw),face=(x0:number,x1:number,y0:number,y1:number)=>{if(x1-x0<.01||y1-y0<.01)return;const nx=Math.max(1,Math.round((x1-x0)/.8)),low=Math.max(y0,Math.min(y1,1));
          for(const [a,b,tint] of [[y0,low,r.kind==='technical'?DARK:TEAL],[low,y1,WHITE]] as const){if(b-a<.01)continue;const ny=Math.max(1,Math.round((b-a)/.8));for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const u=x0+(x1-x0)*i/nx,v=x0+(x1-x0)*(i+1)/nx,s=a+(b-a)*j/ny,t=a+(b-a)*(j+1)/ny;kit.quad('enamel',[[u,s],[v,s],[v,t],[u,t]].map(([x,y])=>new THREE.Vector3(x,y,0).applyMatrix4(wall)),tint);}}
          const c=within(wall,(x0+x1)/2,(y0+y1)/2,-T/2);kit.solid(c,[x1-x0,y1-y0,T]);const o=within(wall,(x0+x1)/2,(y0+y1)/2,-T);hull.box('sheet',o,[x1-x0,y1-y0,.05],HULL,[1]);};
      const section=SECTION[LAB_SECTION[r.kind]].tint,band=(x0:number,x1:number)=>{if(x1-x0>.05){kit.box('enamel',within(wall,(x0+x1)/2,.87,.006),[x1-x0,.17,.014],section);kit.box('enamel',within(wall,(x0+x1)/2,.755,.006),[x1-x0,.028,.014],section);}};
      if(door){band(-h+.12,-LAB.DOOR-.2);band(LAB.DOOR+.2,h-.12);face(-h-T,-LAB.DOOR,0,H);face(LAB.DOOR,h+T,0,H);face(-LAB.DOOR,LAB.DOOR,LAB.LINTEL,H);this.neck(kit,hull,wall,h,door.locked&&r.kind==='store');
        this.boards.push({room:r.id,m:within(wall,0,2.57,.10),kind:this.lab.rooms[door.to]!.kind,width:1.3});if(way[r.id]===dir)this.boards.push({room:r.id,m:within(wall,1.32,1.75,.03),kind:'exit',width:.8});
        this.put('pressureFrame',within(wall,0,0,.012));if(r.kind!=='technical')this.put('wallBox',within(wall,narrow?-1.06:-1.35,1.3,.012));
        const lead=SECTION[LAB_SECTION[this.lab.rooms[door.to]!.kind]].tint;if(narrow){/* lines on the floor and on the frame lead to the rooms */const s=dir%2?-.42:.42;for(const o of [s,s+.13])kit.box('enamel',within(wall,o,.005,h/2-.1),[.085,.008,h-.2],lead);}for(const s of [-1,1])kit.box('enamel',within(wall,s*(LAB.DOOR+.24),1.62,.008),[.10,1.1,.014],lead);
        if(r.kind==='technical'&&door===r.doors[0]||r.kind==='research'&&door===r.doors[0]){const b=within(wall,1.75,0,.01);this.put('gasBottles',b);kit.solid(within(b,0,.73,.17),[.92,1.46,.32]);}
        if(door.locked&&r.kind!=='store'){const gate=within(wall,0,0,-(4-h));this.gates.push({room:door.to,m:gate,reader:within(wall,1.05,1.3,.06),exit:within(gate,1.05,1.3,-(4-LAB.HALF)-.06,Math.PI)});{const b=this.gates.at(-1)!.exit;kit.box('steel',within(b,0,0,-.01),[.2,.28,.08],DARK);kit.box('enamel',within(b,0,0,.04),[.11,.11,.03],[.12,.42,.20]);}kit.box('steel',within(wall,1.05,1.3,.05),[.24,.34,.09],DARK);kit.box('glow',within(wall,1.05,1.4,.1),[.14,.06,.02],[1,.18,.08]);kit.box('enamel',within(wall,1.05,1.24,.1),[.16,.05,.02],YELLOW);}}
      else{
        const window=!narrow&&r.kind!=='store'&&r.kind!=='technical'&&r.stair!==dir&&(pool||r.kind==='research'||r.kind==='living'?true:rand()<.6);
        if(window){const w=1.05,y0=1.12,y1=2.12;face(-h-T,-w,0,H);face(w,h+T,0,H);face(-w,w,0,y0);face(-w,w,y1,H);
          // Frame, bolts and two bars; the pane carries the water.
          for(const [x,y,a,b] of [[0,y0,w*2+.24,.12],[0,y1,w*2+.24,.12],[-w,(y0+y1)/2,.12,y1-y0],[w,(y0+y1)/2,.12,y1-y0]] as const){kit.box('steel',within(wall,x,y,.02),[a,b,.12],STEEL);hull.box('rust',within(wall,x,y,-T-.05),[a+.04,b+.04,.14],RUST);kit.box('steel',within(wall,x,y,-T/2),[a,b*.5,T+.1],DARK);}
          for(const x of [-.35,.35])kit.box('steel',within(wall,x,(y0+y1)/2,-T/2),[.05,y1-y0,.07],DARK);for(let i=0;i<7;i++)for(const y of [y0-.01,y1+.01])kit.tube('steel',within(wall,-w+i*w/3,y,.075,0,Math.PI/2),.018,.018,.022,6,[.62,.62,.6]);
          this.pane(within(wall,0,(y0+y1)/2,-T/2),w*2,y1-y0);kit.solid(within(wall,0,(y0+y1)/2,-T/2),[w*2,y1-y0,.1]);
          // A lamp over the window outside.
          hull.box('steel',within(wall,0,y1+.34,-T-.2),[.5,.08,.34],DARK);hull.box('glow',within(wall,0,y1+.29,-T-.24),[.38,.03,.2],[.72,.95,1]);}
        else{face(-h-T,h+T,0,H);}
        band(-h+.12,h-.12);if(narrow){this.port(hull,wall,0,1.62);this.put('wallValve',within(wall,.92,1.35,.012));}else if(!window&&r.stair!==dir&&(r.kind==='stairs'||r.kind==='landing'||r.kind==='service'))for(const x of h>2.5?[-1.9,1.9]:[0])if(!r.stair||h<=2.5||plainWalls.length>1)this.port(hull,wall,x,1.55);
        if(!narrow&&r.stair!==dir)plainWalls.push(dir);this.dressWall(kit,within(wall,0,0,.012),h,window,rand);}
    }
    // Ribs in the corners, a cable tray and pipes under the ceiling.
    for(const sx of [-1,1])for(const sz of [-1,1]){box('steel',sx*(h-.05),H/2,sz*(h-.05),[.14,H,.14],STEEL);hull.box('rust',within(base,sx*(out+.03),H/2,sz*(out+.03)),[.2,H+.5,.2],RUST);}
    for(const s of [-1,1]){box('steel',0,H-.12,s*(h-.12),[h*2,.16,.2],STEEL);box('steel',s*(h-.12),H-.12,0,[.2,.16,h*2],STEEL);}
    if(!narrow&&!stairs&&!upper){box('steel',-.62,H-.42,0,[.34,.03,h*2-.3],DARK);for(const [k,c] of [[0,[.13,.13,.14]],[1,[.4,.12,.06]],[2,[.12,.2,.3]]] as const)kit.tube('plastic',within(base,-.72+k*.1,H-.38,-h+.15,0,Math.PI/2),.03,.03,h*2-.3,6,c);}
    for(const [x,rr,c] of [[.5,.07,RUST],[.72,.045,STEEL]] as const)if(!stairs&&!upper)kit.tube('steel',within(base,x,H-.34,-h+.1,0,Math.PI/2),rr,rr,h*2-.2,9,c);
    // Tubes, their housings and the red light by the door.
    const two=r.kind==='corridor'||r.kind==='service'?[0]:[-1.45,1.45];for(const s of two){const c=r.kind==='living'?[1,.80,.55] as Tint:[.86,1,.95] as Tint;this.put('tubeLight',within(base,s,H-.002,0),c);}
    if(narrow){box('steel',-.72,H-.42,0,[.30,.03,h*2-.3],DARK);for(const [k,c] of [[0,[.13,.13,.14]],[1,[.4,.12,.06]],[2,[.12,.2,.3]]] as const)kit.tube('plastic',within(base,-.80+k*.08,H-.39,-h+.15,0,Math.PI/2),.028,.028,h*2-.3,6,c);}
    {const q=h*.55;kit.within(99,()=>{});kit.box('steel',within(base,q,H-.05,-q),[.2,.08,.2],DARK);kit.box('steel',within(base,q,H-.13,-q),[.14,.1,.14],[.9,.12,.06]);}
    // Hull: roof, belly, girders and what stands on top.
    const roofed=!stairs,low=!this.lab.rooms.some(o=>o.gx===r.gx&&o.gz===r.gz&&o.level<r.level);if(roofed){hull.box('sheet',within(base,0,H+.36,0),[out*2+.1,.3,out*2+.1],HULL);hull.solid(within(base,0,H+.36,0),[out*2+.1,.32,out*2+.1]);for(const s of [-1,0,1])hull.box('rust',within(base,s*out*.62,H+.55,0),[.12,.12,out*2+.2],RUST);
      if(!narrow&&!this.lab.rooms.some(o=>o.gx===r.gx&&o.gz===r.gz&&o.level>r.level)){const pick=rand();if(pick<.4){hull.tube('sheet',within(base,-1.1,H+.5,.8),.55,.55,1.1,14,HULL_LOW);hull.tube('rust',within(base,-1.1,H+1.6,.8),.62,.3,.22,14,RUST);}else if(pick<.75){hull.box('sheet',within(base,.7,H+.95,-.6),[1.7,.9,1.2],HULL_LOW);for(let i=0;i<6;i++)hull.box('steel',within(base,.0+i*.28,H+.98,.02),[.08,.6,.06],DARK);}hull.tube('rust',within(base,1.9,H+.45,1.9),.05,.04,2.3,7,RUST);hull.box('glow',within(base,1.9,H+2.78,1.9),[.14,.1,.14],[1,.25,.10]);}}
    else hull.box('sheet',within(base,0,H+.45,0),[out*2+.1,.88,out*2+.1],HULL,[4,5]);
    for(const y of [-.13,H-.05])for(const s of [-1,1]){hull.box('rust',within(base,0,y,s*(out+.05)),[out*2+.3,.16,.12],RUST);hull.box('rust',within(base,s*(out+.05),y,0),[.12,.16,out*2+.3],RUST);}
    if(low){const hole=pool?[LAB.POOL_X+.14,LAB.POOL_Z+.14] as const:null;if(hole){for(const s of [-1,1]){hull.box('sheet',within(base,s*(out+hole[0])/2,-.45,0),[out-hole[0],.46,out*2],HULL_LOW);hull.box('sheet',within(base,0,-.45,s*(out+hole[1])/2),[hole[0]*2,.46,out-hole[1]],HULL_LOW);}}else hull.box('sheet',within(base,0,-.45,0),[out*2,.46,out*2],HULL_LOW);
      if(!narrow)hull.solid(within(base,pool?-(out+LAB.POOL_X)/2:0,-.45,0),[pool?out-LAB.POOL_X:out*2,.46,out*2]);else hull.solid(within(base,0,-.45,0),[out*2,.46,out*2]);if(pool)hull.solid(within(base,(out+LAB.POOL_X)/2,-.45,0),[out-LAB.POOL_X,.46,out*2]);
      // Legs down to the bed with wide feet and braces.
      const legs=narrow?[[0,0]] as const:[[-1,-1],[1,-1],[-1,1],[1,1]] as const;for(const [sx,sz] of legs){const x=sx*(h-.25),z=sz*(h-.25),top=new THREE.Vector3(x,-.6,z).applyMatrix4(base),bed=bedAt(top.x,top.z),long=top.y-bed+.35;if(long<.2)continue;hull.tube('rust',within(base,x,-.6-long,z),.23,.19,long,10,RUST);hull.solid(within(base,x,-.6-long/2,z),[.42,long,.42]);/* a wide foot cast into the bed, and a collar over it */hull.tube('concrete',within(base,x,-.6-long-.35,z),1.05,.74,.98,14,[.46,.47,.42]);hull.tube('rust',within(base,x,-.6-long+.6,z),.34,.30,.34,10,RUST);hull.solid(within(base,x,-.6-long+.1,z),[1.3,1,1.3]);hull.box('steel',within(base,x,-.8,z),[.5,.12,.5],DARK);
        if(!narrow&&sx===sz){const len=Math.min(long,3.2);hull.box('rust',within(base,x-sx*len*.32,-.6-len*.32,z,0,0,sx*-.785),[.08,len*.92,.08],RUST);}}}
    if(stairs&&stairAt){const [x0,x1,z0,z1]=stairAt,y=(H+LAB.LEVEL)/2-.02,t=LAB.LEVEL-H-.04;for(const s of [x0-.03,x1+.03])box('steel',s,y,(z0+z1)/2,[.06,t,z1-z0+.12],STEEL);for(const s of [z0-.03,z1+.03])box('steel',(x0+x1)/2,y,s,[x1-x0,t,.06],STEEL);}
    if(pool)this.poolOf(kit,hull,base,X,Z);if(stairs&&stairAt)this.stairsOf(kit,base,r.stair!);if(upper&&stairAt)this.railOf(kit,base,r.stair!);
    this.furnish(kit,base,r,h,plainWalls,rand);
  }
  /** Passage from a room to the middle between two rooms. `wall` looks into the room. */
  private neck(kit:Kit,hull:Kit,wall:THREE.Matrix4,h:number,/** The far side of a gate is not marked twice. */quiet:boolean):void{
    const l=4-h,w=LAB.DOOR,t=LAB.LINTEL,q=(p:readonly (readonly [number,number,number])[],slot:KitSlot,tint:Tint)=>kit.quad(slot,p.map(v=>new THREE.Vector3(...v).applyMatrix4(wall)),tint),n=Math.max(1,Math.round(l/.8));
    for(let i=0;i<n;i++){const a=-l*i/n,b=-l*(i+1)/n;q([[-w,0,a],[w,0,a],[w,0,b],[-w,0,b]],'steel',DARK);q([[-w,t,b],[w,t,b],[w,t,a],[-w,t,a]],'enamel',PALE);q([[-w,0,a],[-w,0,b],[-w,t,b],[-w,t,a]],'enamel',PALE);q([[w,0,b],[w,0,a],[w,t,a],[w,t,b]],'enamel',PALE);}
    kit.solid(within(wall,0,-.11,-l/2),[w*2+.4,.22,l+.02]);kit.solid(within(wall,0,t+.1,-l/2),[w*2+.4,.2,l+.02]);for(const s of [-1,1])kit.solid(within(wall,s*(w+.1),t/2,-l/2),[.2,t,l+.02]);
    // Seal in the room and in the middle: steel ring, black rubber, bolts.
    for(const [z,f] of [[.03,.12],[-l+.05,.1]] as const){for(const s of [-1,1]){kit.box('steel',within(wall,s*(w+.03),t/2,z),[.14,t+.1,f],STEEL);kit.box('plastic',within(wall,s*(w-.03),t/2,z),[.03,t,f*.6],[.05,.05,.055]);}kit.box('steel',within(wall,0,t+.04,z),[w*2+.2,.14,f],STEEL);kit.box('plastic',within(wall,0,t-.03,z),[w*2-.06,.03,f*.6],[.05,.05,.055]);if(!quiet&&z<0)for(let i=0;i<4;i++)for(const s of [-1,1])kit.tube('steel',within(wall,s*(w+.05),.35+i*.55,z+f/2,0,Math.PI/2),.022,.022,.02,6,[.62,.62,.6]);}
    kit.box('enamel',within(wall,0,.004,.12),[w*2,.012,.16],YELLOW);
    if(l>.3){hull.box('sheet',within(wall,0,t/2+.02,-l/2),[w*2+.5,t+.55,l],HULL_LOW,[0,1]);hull.solid(within(wall,0,-.3,-l/2),[w*2+.5,.2,l]);for(const s of [-1,1]){hull.box('rust',within(wall,s*(w+.31),t/2+.02,-l+.09),[.12,t+.8,.18],RUST);hull.box('rust',within(wall,0,t/2+.02+s*(t/2+.34),-l+.09),[w*2+.5,.12,.18],RUST);}if(l>1)for(const x of [-.55,.55])hull.tube('rust',within(wall,x,t+.42,-l,0,Math.PI/2),.07,.07,l,8,RUST);}
  }
  private dressWall(kit:Kit,wall:THREE.Matrix4,h:number,window:boolean,rand:()=>number):void{
    kit.box('steel',within(wall,0,1.0,.01),[h*2-.2,.05,.03],STEEL);kit.box('plastic',within(wall,0,.06,.02),[h*2-.2,.12,.04],DARK);for(let x=-h+.75;x<h-.4;x+=1.5)if(!window||Math.abs(x)>1.25)kit.box('steel',within(wall,x,(1+H)/2,.005),[.035,H-1.1,.02],[.42,.45,.44]);
    // An air outlet with slats, high up.
    const x=(rand()<.5?-1:1)*Math.min(h-.7,2);if(h>2){kit.box('steel',within(wall,x,2.5,.03),[.7,.36,.06],STEEL);for(let i=0;i<5;i++)kit.box('plastic',within(wall,x,2.38+i*.06,.065),[.6,.025,.02],DARK);}
  }
  private poolOf(kit:Kit,hull:Kit,base:THREE.Matrix4,X:number,Z:number):void{
    const px=LAB.POOL_X,pz=LAB.POOL_Z,d=LAB.SKIRT,p=new THREE.Vector3(0,-LAB.WATER,0).applyMatrix4(base);this.pools.push({x:p.x,y:p.y,z:p.z});this.hums.push({x:p.x,y:p.y+.4,z:p.z,kind:'air'});
    // Shaft walls, seen from the water, and the steps out of it.
    for(const [x,z,w,l,yaw] of [[px,0,pz*2,.14,-Math.PI/2],[-px,0,pz*2,.14,Math.PI/2],[0,pz,px*2,.14,Math.PI],[0,-pz,px*2,.14,0]] as const){const side=within(base,x,0,z,yaw);for(let i=0;i<4;i++)for(let j=0;j<3;j++){const u=-w/2+w*i/4,v=-w/2+w*(i+1)/4,s=-d+d*j/3,t=-d+d*(j+1)/3;kit.quad('enamel',[[u,s],[v,s],[v,t],[u,t]].map(([a,b])=>new THREE.Vector3(a,b,0).applyMatrix4(side)),[.30,.52,.54]);}kit.solid(within(side,0,-d/2,-l/2),[w+.2,d,l]);hull.box('sheet',within(side,0,-d/2-.35,-.12),[w+.28,d-.7,.05],HULL_LOW,[1]);
      kit.box('steel',within(side,0,-d,-.05),[w+.24,.1,.22],STEEL);kit.box('glow',within(side,0,-d+.18,.012),[w*.8,.05,.02],[.22,.85,1]);
      kit.box('steel',within(side,0,.02,-.1),[w+.36,.06,.2],STEEL);for(let k=0;k<Math.floor(w/.28);k++)kit.box('enamel',within(side,-w/2+.14+k*.28,.056,-.1),[.14,.006,.19],k%2?DARK:YELLOW);}
    for(let k=0;k<5;k++){const y=-.3*(k+1),z=-pz+.15+k*.3;kit.box('steel',within(base,0,y-.05,z),[px*2-.02,.1,.3],[.40,.43,.43]);kit.solid(within(base,0,y-.2,z),[px*2-.02,.4,.3]);kit.box('enamel',within(base,0,y+.004,z+.13),[px*2-.04,.012,.04],YELLOW);}
    // Position lights: white-green round the way in, a line of lamps that hangs down under it, and an amber flash on a mast over the roof.
    const light=(x:number,y:number,z:number,color:Tint,size:number,flash=0)=>{const q=new THREE.Vector3(x,y,z).applyMatrix4(base);this.beacons.push({at:{x:q.x,y:q.y,z:q.z},color,size,flash});};
    for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){const lx=x*(px+.34),lz=z*(pz+.34);hull.tube('steel',within(base,lx,-d-.16,lz),.09,.09,.18,8,DARK);hull.tube('glow',within(base,lx,-d-.24,lz),.075,.075,.08,8,[.55,1,.92],true);light(lx,-d-.22,lz,[.55,1.25,1.15],1.15);
      const fx=x*(LAB.HALF+.1),fz=z*(LAB.HALF+.1);hull.box('steel',within(base,fx,-.2,fz),[.2,.2,.2],DARK);hull.tube('glow',within(base,fx,-.38,fz),.07,.07,.08,8,[.3,.95,1],true);light(fx,-.36,fz,[.25,.9,1.05],.95);}
    for(let k=0;k<3;k++){const y=-d-.75-k*.62;hull.tube('steel',within(base,0,y,pz+.34),.012,.012,.62,5,DARK);hull.tube('glow',within(base,0,y-.05,pz+.34),.05,.05,.09,7,[.75,1,.8],true);light(0,y,pz+.34,[.7,1.2,.95],.7,.02+(2-k)*.09);}
    const top=(this.lab.rooms.some(r=>r.level===1&&r.gx*P===X&&r.gz*P===Z)?LAB.LEVEL:0)+H+.2;hull.tube('steel',within(base,px+.6,top,pz+.6),.05,.035,1.5,8,STEEL);hull.tube('glow',within(base,px+.6,top+1.5,pz+.6),.10,.10,.16,9,[1,.62,.18],true);light(px+.6,top+1.6,pz+.6,[2.1,1.05,.28],1.7,.5);
    // Hand rails beside the steps, a hoist over the water.
    for(const s of [-1,1]){const x=s*(px+.12);for(const z of [-pz-.05,-.2,pz])kit.tube('steel',within(base,x,0,z),.025,.025,1.05,7,YELLOW);kit.box('steel',within(base,x,1.05,0),[.05,.05,pz*2+.1],YELLOW);kit.box('steel',within(base,x,.55,0),[.035,.035,pz*2+.1],YELLOW);kit.solid(within(base,x,.55,.02),[.08,1.1,pz*2]);}
    kit.box('steel',within(base,0,H-.3,.6),[.18,.2,LAB.HALF*2-.4],YELLOW,[4]);kit.box('rust',within(base,0,H-.5,.6),[.36,.26,.5],RUST);kit.tube('steel',within(base,0,H-1.25,.6),.012,.012,.65,5,DARK);kit.box('steel',within(base,0,H-1.3,.6),[.1,.16,.06],YELLOW);
  }
  /** x0,x1,z0,z1 of the opening above the stairs. */
  private stairBox(dir:LabDir):[number,number,number,number]{const a=1.72,b=2.98,/* early enough for a head on the third step */z0=-1.95,z1=2.6;return dir===0?[a,b,z0,z1]:dir===2?[-b,-a,-z1,-z0]:dir===1?[-z1,-z0,a,b]:[z0,z1,-b,-a];}
  /** Frame at the foot of the stairs: +Z the way up, middle of the steps at x 0. */
  private stairFrame(base:THREE.Matrix4,dir:LabDir):THREE.Matrix4{return within(within(base,0,0,0,[0,-Math.PI/2,Math.PI,Math.PI/2][dir]!),2.35,0,-1.75);}
  private stairsOf(kit:Kit,base:THREE.Matrix4,dir:LabDir):void{
    const m=this.stairFrame(base,dir),n=13,rise=LAB.LEVEL/n,deep=.33,w=1.2;for(let k=0;k<n;k++){const y=rise*(k+1),z=(k+.5)*deep;kit.box('steel',within(m,0,y-.03,z),[w,.06,deep+.03],[.36,.39,.39]);kit.box('enamel',within(m,0,y+.003,z-deep/2+.03),[w,.012,.05],YELLOW);kit.solid(within(m,0,y-.15,z),[w,.3,deep+.02]);}
    const l=Math.hypot(n*deep,LAB.LEVEL),pitch=-Math.atan2(LAB.LEVEL,n*deep);for(const s of [-1,1])kit.box('steel',within(m,s*(w/2+.03),LAB.LEVEL/2-.05,n*deep/2,0,pitch),[.05,.24,l],TEAL);
    kit.box('steel',within(m,-w/2-.03,(LAB.LEVEL-1.2)/2+.95,(n-4)*deep/2,0,pitch),[.045,.045,l*(n-4)/n],YELLOW);for(const k of [0,4,8])kit.tube('steel',within(m,-w/2-.03,rise*(k+1)-.1,(k+.5)*deep),.02,.02,1.05,6,YELLOW);
  }
  private railOf(kit:Kit,base:THREE.Matrix4,dir:LabDir):void{
    const m=this.stairFrame(base,dir),x=-.66,z0=-.24,/* the last steps lead out to the side */z1=3.2;for(let z=z0;z<=z1+.01;z+=(z1-z0)/4)kit.tube('steel',within(m,x,0,z),.022,.022,1.05,7,YELLOW);for(const y of [.55,1.05])kit.box('steel',within(m,x,y,(z0+z1)/2),[.045,.045,z1-z0],YELLOW);kit.solid(within(m,x,.55,(z0+z1)/2-.0),[.07,1.1,z1-z0-.2]);
    for(const y of [.55,1.05])kit.box('steel',within(m,0,y,z0),[1.25,.045,.045],YELLOW);kit.solid(within(m,0,.55,z0),[1.25,1.1,.07]);
  }
  /** Furniture stands along walls without a door; corners stay free. `wall` looks into the room. */
  private furnish(kit:Kit,base:THREE.Matrix4,r:LabRoom,h:number,walls:readonly LabDir[],rand:()=>number):void{
    const at=(d:LabDir)=>{const [dx,dz]=LAB_DIRS[d]!;return within(base,dx*h,0,dz*h,Math.atan2(-dx,-dz));},sets:Partial<Record<LabRoomKind,((m:THREE.Matrix4)=>void)[]>>={
      pool:[m=>this.lockers(kit,m,rand),m=>this.bench(kit,m)],research:[m=>this.desk(kit,m,rand),m=>this.specimens(kit,m,rand),m=>this.desk(kit,m,rand)],technical:[m=>this.switchboard(kit,m),m=>this.pumps(kit,m),m=>this.pumps(kit,m)],store:[m=>this.shelves(kit,m,rand),m=>this.shelves(kit,m,rand),m=>this.shelves(kit,m,rand)],living:[m=>this.bunks(kit,m),m=>this.kitchen(kit,m),m=>this.bench(kit,m)],service:[m=>this.console(kit,m),m=>this.lockers(kit,m,rand)],landing:[m=>this.console(kit,m),m=>this.bench(kit,m)],stairs:[m=>this.lockers(kit,m,rand)]};
    const list=sets[r.kind];if(!list)return;walls.forEach((d,i)=>list[i]?.(at(d)));
    if(r.kind==='technical'&&!this.board)this.switchboard(kit,within(at(r.doors[0]!.dir),-1.75,0,0),true);
    if(r.kind==='living'){const m=within(base,0,0,.2);kit.box('planks',within(m,0,.74,0),[1.3,.05,.8],WOOD);for(const [x,z] of [[-.55,-.3],[.55,-.3],[-.55,.3],[.55,.3]] as const)kit.tube('steel',within(m,x,0,z),.025,.025,.72,7,DARK);kit.solid(within(m,0,.38,0),[1.3,.76,.8]);kit.tube('enamel',within(m,.2,.77,.1),.04,.045,.1,10,[.7,.2,.1]);kit.box('canvas',within(m,-.25,.775,-.05,.3),[.3,.012,.22],[.8,.78,.68]);for(const s of [-1,1]){kit.tube('steel',within(m,0,0,s*.72),.13,.03,.42,10,DARK);kit.tube('canvas',within(m,0,.42,s*.72),.2,.2,.06,14,[.35,.16,.1]);}}
    if(r.kind==='technical'){const p=new THREE.Vector3(0,1,0).applyMatrix4(base);this.hums.push({x:p.x,y:p.y,z:p.z,kind:'pump'});}
  }
  private desk(kit:Kit,m:THREE.Matrix4,rand:()=>number):void{
    this.put('labDesk',m);kit.solid(within(m,0,.46,.4),[3.1,.92,.76]);
    // Two screens or one and a meter, keyboards, a microscope, a rack of samples.
    for(const [x,on] of [[-1.05,true],[-.35,rand()<.6]] as const){this.put(on?'monitor':'instrument',within(m,x,.912,.30));if(on)kit.box('plastic',within(m,x,.925,.60),[.44,.025,.15],[.12,.13,.13]);}
    this.put('microscope',within(m,.42,.912,.42));
    kit.box('steel',within(m,1.08,.95,.4),[.56,.03,.16],STEEL);for(let i=0;i<6;i++){kit.tube('glass',within(m,.86+i*.09,.93,.4),.018,.018,.16,8,[.8,.9,.9]);kit.tube('glow',within(m,.86+i*.09,.94,.4),.012,.012,.05+rand()*.06,7,[[.1,.8,.5],[.9,.5,.1],[.2,.5,.95]][i%3] as unknown as Tint);}
    kit.tube('steel',within(m,-.7,0,1.12),.2,.03,.5,10,DARK);kit.tube('canvas',within(m,-.7,.5,1.12),.2,.2,.07,14,DARK);
  }
  private specimens(kit:Kit,m:THREE.Matrix4,rand:()=>number):void{
    kit.box('steel',within(m,0,.2,.45),[2.7,.4,.8],DARK);kit.box('steel',within(m,0,2.3,.45),[2.7,.24,.8],STEEL);kit.solid(within(m,0,1.2,.45),[2.7,2.4,.8]);
    for(const [i,x] of [-.9,0,.9].entries()){const c:Tint=i===1?[.10,.75,.62]:[.08,.52,.70];kit.tube('steel',within(m,x,.4,.45),.38,.38,.1,18,STEEL);kit.tube('steel',within(m,x,2.1,.45),.38,.38,.1,18,STEEL);for(let k=0;k<4;k++){const a=k*1.571+.785;kit.tube('steel',within(m,x+Math.cos(a)*.36,.45,.45+Math.sin(a)*.36),.014,.014,1.7,6,STEEL);}
      kit.tube('glow',within(m,x,2.06,.45),.26,.26,.03,16,c,true);kit.tube('glow',within(m,x,.5,.45),.27,.27,.03,16,[c[0]*.5,c[1]*.5,c[2]*.5],true);
      // What was grown here: a stem with leaves, or a coral.
      for(let k=0;k<9;k++){const a=k*2.4+rand(),y=.6+k*.12;kit.box(i===1?'canvas':'stone',within(m,x+Math.cos(a)*.07,y,.45+Math.sin(a)*.07,a,.5+rand()*.7),[.03+.02*(i%2),.26,.06],i===1?[.35,.62,.16]:[.85,.36,.22]);}
      kit.box('enamel',within(m,x,.22,.86),[.34,.12,.02],[.8,.78,.66]);}
    for(const x of [-.9,0,.9])for(let k=0;k<8;k++){const a=k/8*Math.PI*2,b=(k+1)/8*Math.PI*2;if(Math.sin((a+b)/2)<-.4)continue;const p=[[Math.cos(b),.5],[Math.cos(a),.5],[Math.cos(a),2.1],[Math.cos(b),2.1]].map(([u,y],i)=>new THREE.Vector3(x+u!*.34,y!,.45+(i===0||i===3?Math.sin(b):Math.sin(a))*.34).applyMatrix4(m));for(const v of p)this.panes.push(v.x,v.y,v.z);}
  }
  private lockers(kit:Kit,m:THREE.Matrix4,rand:()=>number):void{for(let i=0;i<4;i++){const x=-1.05+i*.7,open=rand()<.25;kit.box('enamel',within(m,x,1,.24),[.66,2,.46],i%2?[.16,.30,.33]:[.19,.34,.36]);if(!open)kit.box('enamel',within(m,x,1,.475),[.6,1.9,.02],[.22,.39,.41]);else{kit.box('plastic',within(m,x,1,.475),[.58,1.86,.01],[.02,.03,.03]);kit.box('enamel',within(m,x-.3,1,.76),[.02,1.9,.58],[.22,.39,.41]);}for(let k=0;k<4;k++)kit.box('plastic',within(m,x,1.62+k*.06,.488),[.3,.02,.01],DARK);kit.box('steel',within(m,x+.22,1.02,.5),[.03,.16,.03],STEEL);}kit.solid(within(m,0,1,.25),[2.8,2,.5]);}
  private bench(kit:Kit,m:THREE.Matrix4):void{kit.box('planks',within(m,0,.46,.34),[2.4,.05,.42],WOOD);for(const x of [-1,1])kit.box('steel',within(m,x,.22,.34),[.05,.44,.36],DARK);kit.solid(within(m,0,.24,.34),[2.4,.48,.42]);kit.box('steel',within(m,0,1.72,.04),[2.2,.07,.04],STEEL);for(let i=0;i<5;i++)kit.box('steel',within(m,-.9+i*.45,1.66,.1),[.03,.03,.12],STEEL);/* a suit and a mask left behind */kit.box('canvas',within(m,-.45,1.2,.13),[.44,.78,.12],[.10,.12,.13]);kit.box('canvas',within(m,-.45,1.42,.2),[.3,.08,.02],YELLOW);kit.box('plastic',within(m,.45,1.5,.14),[.24,.16,.12],[.08,.10,.10]);}
  private bunks(kit:Kit,m:THREE.Matrix4):void{for(const y of [.42,1.42]){kit.box('steel',within(m,0,y,.46),[2.1,.07,.86],STEEL);kit.box('canvas',within(m,0,y+.12,.46),[2.02,.16,.8],[.40,.42,.40]);kit.box('canvas',within(m,.2,y+.215,.46),[1.55,.05,.82],y<1?[.35,.16,.10]:[.13,.24,.30]);kit.box('canvas',within(m,-.8,y+.24,.46),[.36,.1,.56],[.72,.70,.64]);kit.solid(within(m,0,y+.06,.46),[2.1,.3,.86]);}for(const x of [-1.05,1.05])for(const z of [.05,.87])kit.box('steel',within(m,x,1,z),[.06,2,.06],DARK);for(let i=0;i<4;i++)kit.box('steel',within(m,.86,.6+i*.27,.93),[.34,.03,.03],STEEL);kit.box('glow',within(m,-.8,2.02,.1),[.24,.05,.1],[1,.72,.42]);}
  private kitchen(kit:Kit,m:THREE.Matrix4):void{kit.box('enamel',within(m,0,.44,.36),[2.8,.88,.62],[.46,.36,.22]);kit.box('steel',within(m,0,.9,.37),[2.86,.05,.7],[.60,.61,.59]);kit.solid(within(m,0,.46,.37),[2.86,.92,.7]);for(let i=0;i<4;i++){kit.box('enamel',within(m,-1.05+i*.7,.46,.68),[.62,.74,.02],[.58,.46,.29]);kit.box('steel',within(m,-1.05+i*.7,.74,.7),[.2,.025,.03],DARK);}kit.box('plastic',within(m,-.8,.93,.38),[.6,.02,.44],DARK);for(const x of [-.94,-.66])kit.tube('steel',within(m,x,.94,.38),.1,.1,.012,16,[.3,.1,.05]);kit.tube('steel',within(m,-.94,.955,.38),.11,.11,.16,14,STEEL);kit.box('plastic',within(m,.55,.925,.38),[.5,.012,.38],[.1,.12,.12]);kit.tube('steel',within(m,.55,.92,.14),.015,.015,.26,7,STEEL);kit.box('steel',within(m,.55,1.18,.22),[.03,.03,.18],STEEL);kit.box('enamel',within(m,0,2.42,.2),[2.8,.5,.38],[.58,.46,.29]);for(let i=0;i<5;i++)kit.tube('enamel',within(m,-.1+i*.24,.925,.62),.035,.04,.1,9,[[.7,.2,.1],[.75,.72,.6],[.2,.35,.4]][i%3] as unknown as Tint);}
  private shelves(kit:Kit,m:THREE.Matrix4,rand:()=>number):void{for(const y of [.14,.85,1.56,2.2])kit.box('steel',within(m,0,y,.32),[3,.04,.56],STEEL);for(const x of [-1.48,0,1.48])for(const z of [.06,.58])kit.box('steel',within(m,x,1.12,z),[.05,2.24,.05],DARK);kit.solid(within(m,0,1.12,.32),[3,2.24,.58]);for(const y of [.16,.87,1.58])for(let i=0;i<4;i++){if(rand()<.2)continue;const w=.42+rand()*.2,q=.26+rand()*.24;kit.box(rand()<.5?'wood':'plastic',within(m,-1.1+i*.74,y+q/2,.32,(rand()-.5)*.2),[w,q,.4],[[.44,.36,.24],[.16,.27,.30],[.42,.30,.08]][Math.floor(rand()*3)] as unknown as Tint);}}
  private pumps(kit:Kit,m:THREE.Matrix4):void{
    kit.box('concrete',within(m,0,.1,.55),[2.9,.2,1],[.42,.42,.40]);kit.solid(within(m,0,.7,.55),[2.9,1.4,1]);for(const x of [-.85,.55]){const c=within(m,x,.62,.55,Math.PI/2,Math.PI/2);kit.tube('enamel',within(c,0,-.45,0),.30,.30,.62,16,TEAL);kit.tube('steel',within(c,0,.17,0),.36,.36,.08,16,STEEL);kit.tube('enamel',within(c,0,.25,0),.42,.30,.26,16,[.18,.34,.36]);for(let i=0;i<6;i++)kit.box('enamel',within(m,x-.35+i*.1,.93,.55),[.03,.1,.4],TEAL);kit.box('steel',within(m,x,.28,.55),[.8,.18,.5],DARK);kit.tube('rust',within(m,x+.38,.8,.55),.11,.11,2.0,12,RUST);kit.tube('steel',within(m,x+.38,1.36,.55),.17,.17,.07,12,STEEL);
      // A hand wheel and a gauge.
      kit.tube('steel',within(m,x+.38,1.62,.7,0,Math.PI/2),.02,.02,.2,6,STEEL);for(let i=0;i<10;i++){const a=i/10*6.283;kit.box('enamel',within(m,x+.38+Math.cos(a)*.15,1.62+Math.sin(a)*.15,.9,0,0,a),[.03,.1,.03],RED);}kit.box('enamel',within(m,x+.38,1.62,.9),[.28,.03,.02],RED);kit.box('enamel',within(m,x+.38,1.62,.9),[.03,.28,.02],RED);kit.tube('steel',within(m,x-.1,1.12,.7,0,Math.PI/2),.09,.09,.05,14,STEEL);kit.tube('enamel',within(m,x-.1,1.12,.752,0,Math.PI/2),.075,.075,.004,14,[.8,.79,.7]);kit.box('plastic',within(m,x-.08,1.14,.76,0,0,-.7),[.07,.01,.006],RED);}
    kit.tube('rust',within(m,-1.4,1.95,.35,0,0,-Math.PI/2),.09,.09,2.8,11,RUST);
  }
  private switchboard(kit:Kit,m:THREE.Matrix4,small=false):void{
    const w=small?.8:2.2;kit.box('enamel',within(m,0,1.15,.18),[w,2.1,.34],[.30,.35,.34]);kit.solid(within(m,0,1.1,.18),[w,2.2,.36]);for(let i=0;i<(small?1:3);i++){const x=small?0:-.72+i*.72;kit.box('enamel',within(m,x,1.15,.36),[.66,1.9,.02],[.38,.44,.42]);kit.box('steel',within(m,x+.24,1.15,.385),[.03,.2,.03],DARK);for(let k=0;k<3;k++){kit.tube('steel',within(m,x-.18+k*.18,1.78,.37,0,Math.PI/2),.055,.055,.03,12,DARK);kit.tube('enamel',within(m,x-.18+k*.18,1.78,.401,0,Math.PI/2),.045,.045,.004,12,[.78,.77,.68]);kit.box('glow',within(m,x-.18+k*.18,1.62,.375),[.04,.04,.02],k===1?[1,.6,.1]:[.1,.9,.3]);kit.box('plastic',within(m,x-.18+k*.18,1.35,.385),[.05,.12,.05],k===0?RED:DARK);}}
    kit.box('enamel',within(m,0,.62,.375),[.3,.26,.01],YELLOW);kit.box('plastic',within(m,0,.62,.383),[.06,.16,.008],DARK);for(const x of [-.2,.2])kit.tube('steel',within(m,x,2.2,.18),.04,.04,.7,8,STEEL);this.board=within(m,0,1.35,.4);const p=new THREE.Vector3().setFromMatrixPosition(this.board);this.hums.push({x:p.x,y:p.y,z:p.z,kind:'buzz'});
  }
  private console(kit:Kit,m:THREE.Matrix4):void{kit.box('enamel',within(m,0,.4,.36),[1.9,.8,.6],[.24,.31,.32]);kit.solid(within(m,0,.5,.36),[1.9,1,.62]);kit.box('steel',within(m,0,.86,.42,0,-.32),[1.9,.05,.56],[.32,.36,.36]);for(let i=0;i<9;i++)for(let k=0;k<3;k++)kit.box((i+k)%4?'plastic':'glow',within(m,-.8+i*.2,.86+k*.05,.56-k*.14,0,-.32),[.05,.03,.05],(i+k)%4?DARK:[[1,.3,.1],[.2,1,.4],[1,.75,.2]][(i*k)%3] as unknown as Tint);kit.box('plastic',within(m,0,1.32,.12),[1.5,.6,.12],DARK);kit.box('glow',within(m,-.36,1.32,.185),[.62,.46,.01],[.03,.26,.30]);for(let i=1;i<4;i++)kit.tube('glow',within(m,-.36,1.32,.186+i*.001,0,Math.PI/2),.07*i,.07*i,.002,20,i%2?[.05,.45,.45]:[.03,.26,.30]);kit.box('enamel',within(m,.42,1.32,.185),[.56,.46,.01],[.62,.61,.52]);}

  async dress(library:V4SurfaceLibrary):Promise<void>{
    const inside=await library.apply([this.inner,...this.leaves],'prop',{value:0});for(const [slot,m] of inside){labMaterial(m,slot,this.place);this.material.push(m);}
    await this.props.dress('lab_props_v21',library,(m,slot)=>labMaterial(m,slot,undefined,true),false);
    const outside=await library.apply([this.outer],'prop',{value:0});for(const [slot,m] of outside){if(slot==='glow'){labMaterial(m,'lamp');}else{if(m instanceof THREE.MeshStandardMaterial){m.emissive.setRGB(.010,.022,.024);m.emissiveIntensity=1;}hullMaterial(m);}this.material.push(m);}
    for(const g of [this.inner,...this.leaves])g.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=o.receiveShadow=false;}});this.outer.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=false;o.receiveShadow=false;}});
  }
  /** Signs over the doors, in the language of the player. */
  setLanguage(cs:boolean):void{
    const kinds=[...Object.keys(LAB_ROOM_NAMES),'exit'] as (LabRoomKind|'exit')[],W=512,R=80;if(!this.signs){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=R*kinds.length;const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;this.signs={canvas,texture};
      const pos:number[]=[],uv:number[]=[],index:number[]=[];for(const b of this.boards){const row=kinds.indexOf(b.kind),n=pos.length/3,hh=b.width*R/W/2;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){const p=new THREE.Vector3(x*b.width/2,y*hh,0).applyMatrix4(b.m);pos.push(p.x,p.y,p.z);uv.push((x+1)/2,1-(row+(1-y)/2)/kinds.length);}index.push(n,n+1,n+2,n,n+2,n+3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);const m=new THREE.MeshBasicMaterial({map:texture,name:'Laboratory signs',color:0xb8b8b8});const mesh=new THREE.Mesh(g,m);mesh.name='Laboratory signs';this.root.add(mesh);this.own.push(g,m,texture);}
    const c=this.signs.canvas.getContext('2d')!;kinds.forEach((k,i)=>{const exit=k==='exit';c.fillStyle=exit?'#0e6a48':SECTION[LAB_SECTION[k]].sign;c.fillRect(0,i*R,W,R);c.strokeStyle='#cfd6cc';c.lineWidth=4;c.strokeRect(6,i*R+6,W-12,R-12);c.fillStyle='#e9eee2';c.font="700 44px 'Barlow Condensed',sans-serif";c.textAlign='center';c.textBaseline='middle';c.fillText(exit?(cs?'↑  VÝCHOD K BAZÉNU':'↑  EXIT TO THE POOL'):LAB_ROOM_NAMES[k][cs?1:0].toUpperCase(),W/2,i*R+R/2+2,W-40);});this.signs.texture.needsUpdate=true;
  }
  /** Shows the open or shut leaves of the locked rooms. */
  openGates(open:boolean):void{for(const leaf of this.leaves)leaf.visible=!open;}
  gateSolid(i:number):CollisionBox[]{const k=new Kit();k.solid(within(this.gates[i]!.m,0,1.12,0),[1.5,2.24,.16]);return k.solids;}
  dispose():void{this.props.dispose();this.root.removeFromParent();this.root.traverse(o=>{if(o instanceof THREE.Mesh)(o.geometry as THREE.BufferGeometry).dispose();});for(const m of [...this.material,...this.own])m.dispose();}
}
