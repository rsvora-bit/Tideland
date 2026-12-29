import * as THREE from 'three';
import {randomSource} from '../../world/noise';
import {RIG,rigLayout,type Rig,type RigLamp,type RigLayout,type RigOpening,type RigPad,type RigRoom,type RigSide,type RigStair} from '../../world/rigPlan';
import {RIG_POOL} from '../../world/largeRigPlan';
import type {CollisionBox} from '../../physics/PhysicsWorld';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {Kit,frame,showKit,within,type KitSlot,type UnderLight} from '../transport/kit';
import {DUCT,RIG_ALARMS,ductFloor,rigDeckLabel,rigDucts,rigFittings,rigSteam,type RigDuct} from '../../world/rigFittings';
import {AlarmGlow,Steam} from './rigEffects';
import {SeaProps,type PropSpot} from './seaProps';
import {flameMaterial,gratingShadow,rigMaterial,RIG_ZONES} from './rigMaterial';
import {switchBox} from '../transport/metroRooms';

type Tint=readonly [number,number,number];type V=readonly [number,number,number];
const ORANGE:Tint=[.74,.24,.07],WHITE:Tint=[.70,.71,.67],DECK:Tint=[.30,.33,.32],DARK:Tint=[.13,.15,.15],STEEL:Tint=[.48,.50,.49],YELLOW:Tint=[.72,.50,.08],RED:Tint=[.50,.08,.05],BLUE:Tint=[.10,.24,.40],TEAL:Tint=[.13,.27,.27],PALE:Tint=[.50,.55,.51],WOOD:Tint=[.55,.42,.28],NAVY:Tint=[.13,.21,.27],RUSTRED:Tint=[.40,.11,.06];
const UP=new THREE.Vector3(0,1,0);
/** A grate of a ventilation shaft: where it hangs, which deck it is on and which one lies at the other end. */
export interface RigHatch{id:string;m:THREE.Matrix4;/** Middle of the opening. */at:THREE.Vector3;deck:number;to:number;open:number;wanted:boolean}
interface Lamp{x:number;y:number;z:number;room:string|null;level:number;power:number;color:Tint;/** Waits for a fuse. */fused:boolean;fit?:RigLamp['fit']}
/** Metres to which the furniture of a room is drawn on the large rig. */
const INSIDE=75;
const SIDE:Readonly<Record<RigSide,readonly [number,number]>>={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]};

/** Builds an oil rig from its plan. The shape is in the coordinates of the world; one draw for a surface, small pieces are left out in the distance. */
export class RigWorks{
  readonly root=new THREE.Group();readonly solids:CollisionBox[];readonly triangles:number;
  /** Where the hand reaches: the fuse box, the reader outside and the button inside. They look along +Z. */
  fuseBox!:THREE.Matrix4;reader!:THREE.Matrix4;button!:THREE.Matrix4;/** Middle of the locked doorway on the floor. */gate!:THREE.Matrix4;
  readonly hums:{x:number;y:number;z:number;kind:'generator'|'buzz'|'flare'}[]=[];
  /** One light switch for each deck and each room; `lit` is how bright the lamps of every zone burn. */readonly switches:{zone:number;name:string;deck:number;room:RigRoom|null;m:THREE.Matrix4}[]=[];readonly lit={value:new Float32Array(RIG_ZONES.ALL).fill(1)};
  private readonly at:THREE.Matrix4;private readonly body:THREE.Group;private readonly leaf:THREE.Group;private readonly lamps:Lamp[]=[];private readonly own:{dispose():unknown}[]=[];private readonly material:THREE.Material[]=[];
  private readonly flames:THREE.Mesh;private readonly lights:{fuse:THREE.MeshBasicMaterial;door:THREE.MeshBasicMaterial};private signs:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}|null=null;private readonly boards:{m:THREE.Matrix4;text:Sign|Level;width:number}[]=[];
  private readonly inv:THREE.Matrix4;private readonly q=new THREE.Vector3();
  private readonly L:RigLayout;private readonly large:boolean;/** Moves the furniture of a room of the small rig into one of the same size elsewhere. */private sx=0;private sz=0;
  /** Red lamps that turn while the vault is being opened. */private readonly beacons:THREE.MeshBasicMaterial|null=null;private readonly glow:AlarmGlow|null=null;private readonly steam:Steam;
  /** Pipes, cabinets, tanks and other fittings out of the model pack. */readonly props:SeaProps;readonly hatches:RigHatch[]=[];private readonly grilles:number[]=[];private readonly fit:ReturnType<typeof rigFittings>;private readonly ducts:readonly RigDuct[];
  constructor(readonly rig:Rig,private readonly bedAt:(x:number,z:number)=>number){
    this.L=rigLayout(rig);this.large=rig.size==='large';this.fit=rigFittings(rig);this.ducts=rigDucts(rig);const L=this.L;
    this.at=frame(rig.x,0,rig.z,rig.yaw);this.inv=this.at.clone().invert();this.root.name=`Oil rig ${rig.id}`;this.lampPlan();
    const kit=new Kit(true),light=(p:THREE.Vector3,n:THREE.Vector3,slot:KitSlot)=>this.lightAt(p,n,slot);kit.light=light;
    this.legs(kit);L.decks.forEach((_,i)=>this.deck(kit,i));for(const s of L.stairs)this.stair(kit,s);for(const p of L.pads)this.pad(kit,p);for(const r of L.rooms)this.room(kit,r);this.goods(kit);this.tower(kit);this.crane(kit);this.flare(kit);this.fittings(kit);if(this.large)this.dock(kit);this.markings(kit);const spots=this.equip(kit);for(const d of this.ducts)this.duct(kit,d,spots);for(const p of L.switchPosts)this.switchPost(kit,p);
    this.triangles=kit.triangles;this.solids=[...kit.solids];this.body=kit.build('rig');this.root.add(this.body);this.props=new SeaProps('Rig fittings',spots);this.root.add(this.props.root);this.steam=new Steam(rigSteam(rig).map(p=>({at:this.w(p.x,p.y,p.z),way:p.yaw+rig.yaw})));this.root.add(this.steam.mesh);
    const k=new Kit();k.light=light;this.door(k);this.leaf=k.build('rig');this.root.add(this.leaf);
    const fg=new THREE.PlaneGeometry(2.6,5.2).translate(0,2.6,0),fm=flameMaterial();this.flames=new THREE.Mesh(fg,fm);const second=new THREE.Mesh(fg,fm);second.rotation.y=Math.PI/2;this.flames.add(second);const tip=this.w(...L.flare.to);this.flames.position.copy(tip).y+=.5;this.flames.rotation.z=.12;this.flames.name=second.name='Rig flare';this.flames.renderOrder=second.renderOrder=7;this.root.add(this.flames);this.own.push(fg,fm);this.hums.push({x:tip.x,y:tip.y,z:tip.z,kind:'flare'});
    const lamp=(m:THREE.Matrix4,r:number)=>{const g=new THREE.SphereGeometry(r,10,8),mat=new THREE.MeshBasicMaterial({color:0x3a0805}),o=new THREE.Mesh(g,mat);o.name='Rig signal';o.applyMatrix4(m);this.root.add(o);this.own.push(g,mat);return mat;};this.lights={fuse:lamp(within(this.fuseBox,.14,.3,.0),.035),door:lamp(within(this.reader,0,.2,0),.03)};
    if(this.large){const g=new THREE.SphereGeometry(.135,14,10),mat=this.beacons=new THREE.MeshBasicMaterial({color:0x2a0503});this.own.push(g,mat);for(const [x,level,z] of RIG_ALARMS){const o=new THREE.Mesh(g,mat);o.name='Rig alarm';o.position.copy(this.w(x,this.floor(level)+3.55,z));this.root.add(o);}this.glow=new AlarmGlow(RIG_ALARMS.map(([x,level,z])=>this.w(x,this.floor(level)+3.55,z)));this.root.add(this.glow.mesh);}
  }
  private floor(level:number):number{return this.L.decks[level]!.y;}
  private m(x:number,y:number,z:number,yaw=0,pitch=0,roll=0):THREE.Matrix4{return within(this.at,x+this.sx,y,z+this.sz,yaw,pitch,roll);}
  private w(x:number,y:number,z:number):THREE.Vector3{return new THREE.Vector3(x+this.sx,y,z+this.sz).applyMatrix4(this.at);}
  /** A straight member between two points of the rig. */
  private beam(kit:Kit,slot:KitSlot,a:V,b:V,r:number,tint:Tint,sides=6):void{const p=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(p),l=d.length(),m=new THREE.Matrix4().compose(p,new THREE.Quaternion().setFromUnitVectors(UP,d.divideScalar(l)),new THREE.Vector3(1,1,1)).premultiply(this.at);kit.tube(slot,m,r,r,l,sides,tint,false);}
  private box(kit:Kit,slot:KitSlot,x:number,y:number,z:number,size:V,tint:Tint,solid=false,yaw=0):void{const m=this.m(x,y,z,yaw);kit.box(slot,m,size,tint);if(solid)kit.solid(m,size);}

  private deckSwitch(kit:Kit,level:number,m:THREE.Matrix4):void{switchBox(kit,m);this.switches.push({zone:RIG_ZONES.DECK+level,name:`${this.rig.id}-deck${level}`,deck:level,room:null,m});}
  /** A deck without a room has its switch on a short post. */
  private switchPost(kit:Kit,p:RigLayout['switchPosts'][number]):void{const y=this.floor(p.level);kit.box('steel',this.m(p.x,y+.78,p.z,p.yaw),[.10,1.56,.10],DARK);kit.box('steel',this.m(p.x,y+.02,p.z,p.yaw),[.30,.04,.30],STEEL);kit.solid(this.m(p.x,y+.78,p.z,p.yaw),[.2,1.56,.2]);this.deckSwitch(kit,p.level,within(this.m(p.x,y,p.z,p.yaw),0,1.3,.05));}
  /** Whose switch a lamp obeys; the shafts have none. */
  /** Lamps that burn within some metres of a place in the world: those of its room, or those of the decks. */
  lampsNear(at:{x:number;y:number;z:number},reach:number):{id:string;x:number;y:number;z:number;strength:number}[]{
    const q=new THREE.Vector3(at.x,at.y+1,at.z).applyMatrix4(this.inv),here=this.L.rooms.find(r=>q.x>r.x0&&q.x<r.x1&&q.z>r.z0&&q.z<r.z1&&q.y>this.floor(r.level)-.1&&q.y<this.floor(r.level)+r.h)?.id??null,out:{id:string;x:number;y:number;z:number;strength:number}[]=[];
    this.lamps.forEach((l,i)=>{if((l.room??null)!==here||l.power<=0)return;const lit=this.lit.value[this.zoneOf(l)]??1;if(lit<.1||l.fused)return;const p=new THREE.Vector3(l.x,l.y,l.z);if(p.distanceTo(q)>reach)return;p.applyMatrix4(this.at);out.push({id:`${this.rig.id}-${i}`,x:p.x,y:p.y,z:p.z,strength:lit});});return out;
  }
  private zoneOf(l:Lamp):number{if(l.room===null)return RIG_ZONES.DECK+l.level;const i=this.L.rooms.findIndex(r=>r.id===l.room);return i<0?0:RIG_ZONES.ROOM+i;}
  private lampPlan():void{
    const warm:Tint=[1,.80,.54],cold:Tint=[.86,.95,1],put=(x:number,y:number,z:number,level:number,room:Lamp['room'],power:number,color:Tint,fused=false)=>this.lamps.push({x,y,z,level,room,power,color,fused});
    for(const r of this.L.rooms){const y=this.floor(r.level)+r.h-.3,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,locked=r.id===this.L.room;for(const s of [-1.8,1.8])put(cx+s,y,cz,r.level,r.id,locked?4.6:4.2,r.kind==='cabin'?warm:cold,locked);if(locked)put(r.x0+.6,y,r.z1-.5,r.level,r.id,.9,[1,.16,.08]);}
    for(const l of this.L.lamps)this.lamps.push({...l,room:null,fused:false});this.ducts.forEach((d,i)=>{const x=(d.x0+d.x1)/2;put(x,ductFloor(this.L,d,x)+DUCT.high-.12,-this.L.half-DUCT.back-DUCT.wide/2,d.low,`duct${i}`,2.6,[1,.66,.36]);});
  }
  private roomAt(x:number,y:number,z:number):RigRoom|null{for(const r of this.L.rooms){const f=this.floor(r.level);if(x>r.x0-.02&&x<r.x1+.02&&z>r.z0-.02&&z<r.z1+.02&&y>f-.05&&y<f+r.h+.02)return r;}return null;}
  /** Name of the shaft in which a point lies. */
  private ductAt(x:number,y:number,z:number):string|null{const e=this.L.half+DUCT.back;if(z>-e+.01||z<-e-DUCT.wide-.01)return null;const i=this.ducts.findIndex(d=>{if(x<d.x0-DUCT.half-.01||x>d.x1+DUCT.half+.01)return false;const f=ductFloor(this.L,d,x);return y>f-.02&&y<f+DUCT.high+.02;});return i<0?null:`duct${i}`;}
  private lightAt(p:THREE.Vector3,n:THREE.Vector3,slot:KitSlot):UnderLight{
    const q=this.q.copy(p).applyMatrix4(this.inv),x=q.x,y=q.y,z=q.z;if(slot==='glow'){const l=this.lamps.find(o=>Math.abs(o.x-x)<(o.room?.75:.3)&&Math.abs(o.z-z)<.3&&Math.abs(o.y-y)<.45);return[0,0,0,0,1,0,l?this.zoneOf(l):0];}const c=Math.cos(this.rig.yaw),s=Math.sin(this.rig.yaw),nx=n.x*c-n.z*s,nz=n.x*s+n.z*c,/* a little in front of the face, so that both sides of a wall know their room */room=this.roomAt(x+nx*.05,y+n.y*.05,z+nz*.05),duct=room?null:this.ductAt(x+nx*.05,y+n.y*.05,z+nz*.05),here=room?.id??duct,out=[0,0,0];let live=0,zone=0,most=0;
    if(y<-2)return[0,0,0,0,1,0];
    for(const l of this.lamps){if((l.room??null)!==here)continue;const dx=l.x-x,dy=l.y-y,dz=l.z-z,d2=dx*dx+dy*dy+dz*dz;if(d2>150)continue;/* decks keep the light of the floor above and below away */if(!here&&(y>l.y+.7&&l.level<this.L.decks.length-1||l.level>0&&y<this.floor(l.level)-.3&&!(l.level===1&&y<2)))continue;const d=Math.sqrt(d2)||1,face=Math.max(0,(dx*nx+dy*n.y+dz*nz)/d),w=l.power*(.14+.86*face)/(1.5+d2)*.62;if(w>most){most=w;zone=this.zoneOf(l);}if(l.fused)live+=w;else for(let i=0;i<3;i++)out[i]!+=l.color[i]!*w;}
    // Little sky comes into a room or below a deck; more of it near the edge.
    let sky=1;if(room)sky=.5;else if(duct)sky=.36;else for(const d of this.L.decks)if(d.level>1&&y<d.y-.05&&y>this.floor(d.level-1)-.4&&x>d.x0&&x<d.x1&&z>d.z0&&z<d.z1){const edge=Math.min(x-d.x0,d.x1-x,z-d.z0,d.z1-z);sky=Math.min(sky,.88-.34*Math.min(1,edge/6));}if(y<this.floor(1)-.3&&y>1&&Math.abs(x)<this.L.half&&Math.abs(z)<this.L.half)sky=.6;
    if(here)for(let i=0;i<3;i++)out[i]!+=.012;return[out[0]!,out[1]!,out[2]!,live,sky,0,zone];
  }

  private legs(kit:Kit):void{
    const L=this.L.legAt-.2,R=this.L.legR,k=R/RIG.LEG,tower=this.L.tower,top=this.floor(1)-.45,feet:V[]=[];
    for(const [x,z] of [[-L,-L],[L,-L],[L,L],[-L,L]] as const){const g=this.w(x,0,z),bed=this.bedAt(g.x,g.z)-1.2;feet.push([x,bed,z]);const m=this.m(x,bed,z);kit.tube('enamel',this.m(x,-1.2,z),R,R,top+1.2,16,ORANGE,false);kit.tube('rust',m,R,R,-1.2-bed,16,[.38,.40,.30],false);kit.tube('rust',m,1.7*k,1.5*k,1.8*k,16,[.34,.36,.28]);kit.tube('enamel',this.m(x,.9,z),R+.05,R+.05,.5,16,YELLOW);kit.solid(this.m(x,(top+bed)/2,z),[R*1.75,top-bed,R*1.75]);}
    // Braces cross on every side in two storeys, down to the bed.
    const low=Math.max(...feet.map(f=>f[1]))+2,mid=(low-1)/2;for(let i=0;i<4;i++){const a=feet[i]!,b=feet[(i+1)%4]!;const cross=(y0:number,y1:number,slot:KitSlot,tint:Tint)=>{this.beam(kit,slot,[a[0],y0,a[2]],[b[0],y1,b[2]],.27,tint,8);this.beam(kit,slot,[b[0],y0,b[2]],[a[0],y1,a[2]],.27,tint,8);};
      if(low<-6){cross(low,mid,'rust',[.36,.38,.29]);cross(mid,-1.4,'rust',[.36,.38,.29]);this.beam(kit,'rust',[a[0],mid,a[2]],[b[0],mid,b[2]],.3,[.36,.38,.29],8);}else cross(low,-1.4,'rust',[.36,.38,.29]);this.beam(kit,'enamel',[a[0],-.9,a[2]],[b[0],-.9,b[2]],.3,ORANGE,8);}
    for(let i=0;i<4;i++){const a=feet[i]!,b=feet[(i+1)%4]!,cx=(a[0]+b[0])/2,cz=(a[2]+b[2])/2;/* the side of the landing stays open for boats */if(cz>5)continue;this.beam(kit,'enamel',[a[0],-.8,a[2]],[cx,top-.2,cz],.22,ORANGE,8);this.beam(kit,'enamel',[b[0],-.8,b[2]],[cx,top-.2,cz],.22,ORANGE,8);}
    // The drill goes down in the middle.
    const g=this.w(tower.x,0,tower.z);kit.tube('rust',this.m(tower.x,this.bedAt(g.x,g.z)-1,tower.z),.42*k,.42*k,this.floor(1)-this.bedAt(g.x,g.z)+.6,14,[.40,.37,.32],false);kit.solid(this.m(tower.x,-4*k,tower.z),[.8*k,18*k,.8*k]);
    // The landing hangs from the first deck and stands on piles.
    const d=this.L.decks[0]!,z=d.z1-.8,edge=this.floor(1);for(const x of [d.x0+1.4,this.large?(d.x0+d.x1)/2:-1,d.x1-1.2])kit.tube('enamel',this.m(x,-3.2,z),.16,.16,4.4,10,YELLOW);for(const x of [d.x0+1.4,d.x1-1.2]){this.beam(kit,'steel',[x,1.2,d.z0+.1],[x,edge-.4,this.L.half-.2],.07,STEEL);this.beam(kit,'steel',[x,1.2,d.z1-.4],[x,edge-.4,this.L.half],.045,STEEL);}
  }
  private deck(kit:Kit,i:number):void{
    const d=this.L.decks[i]!,roof=i===this.L.decks.length-1,T=.22,nx=Math.round((d.x1-d.x0)/1.3),nz=Math.round((d.z1-d.z0)/1.3),dx=(d.x1-d.x0)/nx,dz=(d.z1-d.z0)/nz;
    // Plates where things stand, open gratings along the edges and across the bays, so the sea and the decks below show through.
    const open=Array.from({length:nx},(_,a)=>Array.from({length:nz},(_,b)=>this.grated(i,a,b,nx,nz,d.x0+(a+.5)*dx,d.z0+(b+.5)*dz)));
    for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){const x=d.x0+a*dx,z=d.z0+b*dz,quad=(y:number,up:boolean,grate=false)=>kit.quad(grate?'grating':'steel',(up?[[x,z+dz],[x+dx,z+dz],[x+dx,z],[x,z]]:[[x,z],[x+dx,z],[x+dx,z+dz],[x,z+dz]]).map(([u,v])=>this.w(u!,y,v!)),up?roof&&!grate?[.22,.27,.25]:grate?STEEL:DECK:[.20,.22,.22],grate?[[0,0],[1.32,0],[1.32,1.32],[0,1.32]]:undefined);
      if(open[a]![b]){quad(d.y,true,true);/* a frame round the open bay */for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]] as const)if(open[a+u]?.[b+v]===false)this.box(kit,'steel',x+dx/2+u*(dx/2-.015),d.y-T/2-.004,z+dz/2+v*(dz/2-.015),[u?.03:dx,T,u?dz:.03],DARK);continue;}quad(d.y,true);quad(d.y-T,false);}
    kit.solid(this.m((d.x0+d.x1)/2,d.y-T/2,(d.z0+d.z1)/2),[d.x1-d.x0,T,d.z1-d.z0]);
    // Seams of the plates, the fascia and girders below.
    for(let a=2;a<nx;a+=2)this.box(kit,'steel',d.x0+a*dx,d.y+.004,(d.z0+d.z1)/2,[.03,.008,d.z1-d.z0],DARK);
    const cx=(d.x0+d.x1)/2,cz=(d.z0+d.z1)/2,w=d.x1-d.x0,l=d.z1-d.z0,h=i?.5:.26;for(const s of [d.z0,d.z1])this.box(kit,'enamel',cx,d.y-h/2-.01,s,[w+.16,h,.14],roof?WHITE:i?ORANGE:YELLOW);for(const s of [d.x0,d.x1])this.box(kit,'enamel',s,d.y-h/2-.01,cz,[.14,h,l+.16],roof?WHITE:i?ORANGE:YELLOW);
    if(i){for(let x=d.x0+2.6;x<d.x1-1;x+=2.6)this.box(kit,'steel',x,d.y-T-.14,cz,[.16,.28,l-.2],TEAL);for(let z=d.z0+4;z<d.z1-1;z+=5)this.box(kit,'steel',cx,d.y-T-.2,z,[w-.2,.4,.2],TEAL);}
    // Posts carry the upper decks.
    const posts=this.L.pillars[i]??[];for(const [x,z] of posts){const y0=this.floor(i-1),t=d.y-T-y0;this.box(kit,'enamel',x!,y0+t/2,z!,[.32,t,.32],ORANGE);kit.solid(this.m(x!,y0+t/2,z!),[.32,t,.32]);this.box(kit,'steel',x!,y0+.03,z!,[.56,.06,.56],STEEL);}
    // Railings run round the edge and leave out the ways to the flights. The landing is open to the boats.
    const gaps:Record<RigSide,(readonly [number,number])[]>={north:[],south:[],east:[],west:[]};
    if(i===0)for(const side of ['north','south','east','west'] as const)gaps[side].push(...this.L.landingGaps[side]??[]);
    else{for(const p of this.L.pads){if(p.y!==d.y)continue;if(p.x0===d.x1)gaps.east.push([p.z0+.05,p.z1-.05]);else if(p.x1===d.x0)gaps.west.push([p.z0+.05,p.z1-.05]);else if(p.z0===d.z1)gaps.south.push([p.x0+.05,p.x1-.05]);}/* the grates of the shafts stand in the railing */for(const o of this.ducts)for(const [on,x] of [[o.low,o.x0],[o.high,o.x1]] as const)if(on===i)gaps.north.push([x-DUCT.half,x+DUCT.half]);for(const list of Object.values(gaps))list.sort((a,b)=>a[0]-b[0]);}
    for(const side of ['north','south','east','west'] as const){const flat=side==='north'||side==='south',from=flat?d.x0:d.z0,to=flat?d.x1:d.z1,line=side==='north'?d.z0:side==='south'?d.z1:side==='east'?d.x1:d.x0;let at=from;for(const [a,b] of [...gaps[side],[to,to]] as const){if(a-at>.3)flat?this.rail(kit,at,line,a,line,d.y):this.rail(kit,line,at,line,a,d.y);at=b;}}
  }
  /** Whether a tile of a deck is a grating: walkways along the edges and every other bay in the middle; never below a room, the tower, the crane, tanks or the helipad. */
  private grated(level:number,a:number,b:number,nx:number,nz:number,x:number,z:number):boolean{
    const L=this.L,edge=Math.min(a,b,nx-1-a,nz-1-b);if(!level)return edge>0;const far=(px:number,pz:number,r:number)=>Math.hypot(px-x,pz-z)>r+.95,{heliport:h,tower:t,crane:c}=L;
    if(L.rooms.some(r=>r.level===level&&x>r.x0-.7&&x<r.x1+.7&&z>r.z0-.7&&z<r.z1+.7)||level===t.level&&Math.max(Math.abs(t.x-x),Math.abs(t.z-z))<t.half+.8||level===c.level&&!far(c.x,c.z,c.r)||level===1&&L.tanks.some(o=>!far(o.x,o.z,o.r)))return false;
    if(level===L.decks.length-1)return edge<2&&far(h.x,h.z,h.r+.2);return edge<2||Math.floor(a/5)%2===1&&Math.floor(b/4)%2===(level&1);
  }
  private rail(kit:Kit,x0:number,z0:number,x1:number,z1:number,y:number):void{
    const l=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(l/1.7)),cx=(x0+x1)/2,cz=(z0+z1)/2,flat=Math.abs(x1-x0)>Math.abs(z1-z0),size=(h:number,t:number):V=>flat?[l,h,t]:[t,h,l];for(let i=0;i<=n;i++)this.box(kit,'enamel',x0+(x1-x0)*i/n,y+RIG.RAIL/2,z0+(z1-z0)*i/n,[.05,RIG.RAIL,.05],YELLOW);
    for(const h of [.55,RIG.RAIL])this.box(kit,'enamel',cx,y+h,cz,size(.05,.05),YELLOW);this.box(kit,'enamel',cx,y+.08,cz,size(.15,.02),YELLOW);
    // Painted sheets close some bays of the longer railings against the wind.
    if(n>4)for(let i=0;i<n;i++){const c=PANELS[(i+Math.round(y*3+Math.abs(x0+z0)))%PANELS.length];if(!c)continue;const f=(i+.5)/n,w=l/n-.12;this.box(kit,'enamel',x0+(x1-x0)*f,y+.60,z0+(z1-z0)*f,flat?[w,.84,.03]:[.03,.84,w],c);for(const k of [-.25,.25])this.box(kit,'enamel',x0+(x1-x0)*(f+k/n),y+.60,z0+(z1-z0)*(f+k/n),flat?[.05,.84,.06]:[.06,.84,.05],c);}kit.solid(this.m(cx,y+RIG.RAIL/2,cz),size(RIG.RAIL,.1),true);
  }
  private stair(kit:Kit,s:RigStair):void{
    const run=Math.hypot(s.x1-s.x0,s.z1-s.z0),rise=s.y1-s.y0,n=Math.round(rise/.2),dx=(s.x1-s.x0)/run,dz=(s.z1-s.z0)/run,yaw=Math.atan2(dx,dz),base=this.m(s.x0,s.y0,s.z0,yaw),W=RIG.STAIR,deep=run/n,h=rise/n,pitch=-Math.atan2(rise,run),long=Math.hypot(run,rise);
    for(let i=0;i<n;i++){const y=h*(i+1),z=(i+.5)*deep;{const t=within(base,0,y,z),w=(W-.06)/2,e=(deep+.02)/2;kit.within(190,()=>kit.quad('grating',([[-w,-e],[-w,e],[w,e],[w,-e]] as const).map(([u,v])=>new THREE.Vector3(u,0,v).applyMatrix4(t)),STEEL,[[0,0],[.30,0],[.30,1.32],[0,1.32]]));for(const s of [-1,1])kit.box('steel',within(t,0,-.02,s*(e-.012)),[W-.06,.045,.024],STEEL);}kit.box('enamel',within(base,0,y+.003,z-deep/2+.03),[W-.06,.012,.05],YELLOW);}
    for(const side of [-1,1]){const x=side*(W/2-.02);kit.box('enamel',within(base,x,rise/2-.02,run/2,0,pitch),[.06,.28,long],ORANGE);for(const up of [.55,RIG.RAIL])kit.box('enamel',within(base,x,rise/2+up,run/2,0,pitch),[.05,.05,long],YELLOW);for(let i=0;i<=5;i++)kit.box('enamel',within(base,x,rise*i/5+.5,run*i/5),[.05,1.1,.05],YELLOW);
      // Railings of the flight are as steep as it is.
      const e=.05,c:THREE.Vector3[]=[];for(const u of [x-e,x+e])for(const [z,y] of [[0,-.1],[run,rise-.1],[0,RIG.RAIL],[run,rise+RIG.RAIL]] as const)c.push(new THREE.Vector3(u,y,z).applyMatrix4(base));kit.hull(c,true);}
    // One slope under the steps: feet glide over it.
    const c:THREE.Vector3[]=[];for(const u of [-W/2,W/2])for(const [z,y] of [[-.12,-.09],[run,rise],[run,rise-.3],[.3,-.09]] as const)c.push(new THREE.Vector3(u,y,z).applyMatrix4(base));kit.hull(c);
    if(s.y0>1)for(const k of [.35,.8])this.beam(kit,'steel',[s.x0+dx*run*k,s.y0+rise*k-.2,s.z0+dz*run*k],[s.x0+dx*run*k-(Math.abs(dz)>.5?Math.sign(s.x0)*1.1:0),s.y0+rise*k-1.4,s.z0+dz*run*k-(Math.abs(dx)>.5?1.2:0)],.05,TEAL);
  }
  /** A level piece of open floor. */
  private plank(kit:Kit,x:number,y:number,z:number,w:number,d:number):void{const u=Math.max(1,Math.round(w/.06))*.06,v=Math.max(1,Math.round(d/.12))*.12;kit.quad('grating',([[-1,1],[1,1],[1,-1],[-1,-1]] as const).map(([a,b])=>this.w(x+a*w/2,y,z+b*d/2)),STEEL,[[0,0],[u,0],[u,v],[0,v]]);}
  private pad(kit:Kit,p:RigPad):void{const cx=(p.x0+p.x1)/2,cz=(p.z0+p.z1)/2,W=p.x1-p.x0,D=p.z1-p.z0;kit.solid(this.m(cx,p.y-.06,cz),[W,.12,D]);this.plank(kit,cx,p.y,cz,W,D);for(const s of [-1,1]){this.box(kit,'enamel',cx,p.y-.14,cz+s*(D/2-.05),[W,.26,.1],ORANGE);this.box(kit,'enamel',cx+s*(W/2-.05),p.y-.14,cz,[.1,.26,D],ORANGE);}this.box(kit,'steel',cx,p.y-.12,cz,[.08,.16,D-.1],TEAL);for(const side of ['north','south','east','west'] as const){if(p.open.includes(side))continue;const [sx,sz]=SIDE[side];sx?this.rail(kit,sx>0?p.x1-.04:p.x0+.04,p.z0,sx>0?p.x1-.04:p.x0+.04,p.z1,p.y):this.rail(kit,p.x0,sz>0?p.z1-.04:p.z0+.04,p.x1,sz>0?p.z1-.04:p.z0+.04,p.y);}
    const joined=this.L.decks.find(d=>d.y===p.y&&(p.x0===d.x1||p.x1===d.x0));if(joined){const edge=p.x0===joined.x1?joined.x1-.2:joined.x0+.2;this.beam(kit,'steel',[cx,p.y-.2,p.z0+.2],[edge,p.y-1.7,p.z0+.2],.06,TEAL);this.beam(kit,'steel',[cx,p.y-.2,p.z1-.2],[edge,p.y-1.7,p.z1-.2],.06,TEAL);}}

  /** Walls of sheet outside and paint inside, with the openings of the plan. */
  private room(kit:Kit,r:RigRoom):void{
    const y=this.floor(r.level),T=.14,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,W=r.x1-r.x0,D=r.z1-r.z0,outer:Tint=r.kind==='control'?[.62,.63,.58]:r.kind==='cabin'?[.20,.34,.40]:r.kind==='generator'?[.50,.38,.12]:r.kind==='vault'?[.44,.12,.08]:r.kind==='pumps'?[.16,.28,.40]:[.42,.45,.42],lower:Tint=r.kind==='cabin'?[.40,.30,.18]:r.kind==='generator'||r.kind==='vault'?DARK:TEAL;
    for(const side of ['north','south','east','west'] as const){
      const [sx,sz]=SIDE[side],flat=sz!==0,len=flat?W:D,mid=flat?cx:cz,wall=this.m(flat?cx:sx>0?r.x1:r.x0,y,flat?sz>0?r.z1:r.z0:cz,/* +Z looks out */Math.atan2(sx,sz)),dir=flat?(sz>0?1:-1):sx>0?-1:1,holes=r.openings.filter(o=>o.side===side).map(o=>({...o,u:(o.at-mid)*dir})).sort((a,b)=>a.u-b.u);
      const piece=(u0:number,u1:number,v0:number,v1:number)=>{if(u1-u0<.02||v1-v0<.02)return;const m=within(wall,(u0+u1)/2,(v0+v1)/2,-T/2),size:V=[u1-u0,v1-v0,T];kit.box('enamel',m,size,outer,[0]);kit.solid(m,size);for(let u=Math.ceil((u0+.06)/.36)*.36;u<u1-.06;u+=.36)kit.box('enamel',within(wall,u,(v0+v1)/2,.02),[.13,v1-v0,.045],outer,[0,4,5]);
        const nu=Math.max(1,Math.round((u1-u0)/.9)),split=Math.max(v0,Math.min(v1,1));for(const [a,b,tint] of [[v0,split,lower],[split,v1,PALE]] as const){if(b-a<.02)continue;const nv=Math.max(1,Math.round((b-a)/.9));for(let i=0;i<nu;i++)for(let k=0;k<nv;k++){const p=u0+(u1-u0)*i/nu,q=u0+(u1-u0)*(i+1)/nu,s=a+(b-a)*k/nv,t=a+(b-a)*(k+1)/nv;kit.quad('enamel',[[q,s],[p,s],[p,t],[q,t]].map(([u,v])=>new THREE.Vector3(u,v,-T).applyMatrix4(wall)),tint);}}};
      let at=-len/2;for(const o of holes){piece(at,o.u-o.w/2,0,r.h);piece(o.u-o.w/2,o.u+o.w/2,0,o.y0);piece(o.u-o.w/2,o.u+o.w/2,o.y1,r.h);{const m=within(wall,o.u,0,-T/2);this.opening(kit,m,o);if(o.door&&!this.switches.some(q=>q.room===r)){/* inside beside the door; outside of the first open room of a deck hangs the switch of the deck */const inside=within(m,(o.locked?-1:1)*(o.w/2+.42),1.3,-.075,Math.PI);switchBox(kit,inside);this.switches.push({zone:RIG_ZONES.ROOM+this.L.rooms.indexOf(r),name:`${this.rig.id}-${r.id}`,deck:r.level,room:r,m:inside});if(!o.locked&&!this.switches.some(q=>!q.room&&q.deck===r.level))this.deckSwitch(kit,r.level,within(m,o.w/2+.42,1.3,.115));}}at=o.u+o.w/2;}piece(at,len/2,0,r.h);
      kit.box('enamel',within(wall,0,r.h-.05,.03),[len+.1,.16,.1],WHITE);for(const s of [-1,1])kit.box('enamel',within(wall,s*(len/2-.04),r.h/2,.03),[.12,r.h,.1],WHITE);}
    // Ceiling, roof and lamps.
    const nx=Math.round(W/1.2),nz=Math.round(D/1.2);for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const x0=r.x0+W*i/nx,x1=r.x0+W*(i+1)/nx,z0=r.z0+D*k/nz,z1=r.z0+D*(k+1)/nz;kit.quad('enamel',[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([u,v])=>this.w(u!,y+r.h-.02,v!)),PALE);}
    this.box(kit,'steel',cx,y+r.h+.07,cz,[W+.3,.16,D+.3],[.40,.42,.40],true);
    for(const l of this.lamps)if(l.room===r.id&&l.power>2){this.box(kit,'steel',l.x,y+r.h-.07,l.z,[1.3,.08,.2],STEEL);this.box(kit,l.fused?'enamel':'glow',l.x,y+r.h-.12,l.z,[1.2,.03,.12],l.fused?[.9,.94,.95]:l.color);}
    // Furniture keeps the coordinates of the small rig and moves with the corner of its room.
    const [ox,oz]=HOME[r.kind]??[r.x0,r.z0],fill=()=>{this.sx=r.x0-ox;this.sz=r.z0-oz;if(r.kind==='generator')this.generator(kit,y);else if(r.kind==='cabin')this.cabin(kit,y);else if(r.kind==='control')this.control(kit,y);else if(r.kind==='workshop')this.workshop(kit,y);else{this.sx=this.sz=0;if(r.kind==='pumps')this.pumps(kit,r,y);else if(r.kind==='store')this.store(kit,r,y);else this.vault(kit,r,y);}this.sx=this.sz=0;};
    if(this.large)kit.within(INSIDE,fill);else fill();
  }
  /** `m` stands in the middle of the opening on the floor and looks out. */
  private opening(kit:Kit,m:THREE.Matrix4,o:RigOpening):void{
    const h=o.y1-o.y0,c=(o.y0+o.y1)/2;for(const s of [-1,1])kit.box('enamel',within(m,s*(o.w/2-.03),c,0),[.08,h,.24],o.door?YELLOW:STEEL);kit.box('enamel',within(m,0,o.y1-.03,0),[o.w,.08,.24],o.door?YELLOW:STEEL);
    if(!o.door){kit.box('enamel',within(m,0,o.y0+.03,0),[o.w,.08,.28],STEEL);kit.box('glass',within(m,0,c,0),[o.w-.1,h-.1,.02],[.55,.68,.68]);for(let x=-o.w/2+.8;x<o.w/2-.3;x+=.8)kit.box('enamel',within(m,x,c,0),[.05,h,.08],STEEL);kit.solid(within(m,0,c,0),[o.w,h,.12]);return;}
    if(o.locked){this.gate=m;this.reader=within(m,o.w/2+.42,1.35,.12);this.button=within(m,o.w/2+.42,1.3,-.12,Math.PI);for(const p of [this.reader,this.button]){kit.box('steel',within(p,0,.03,.02),[.2,.36,.05],DARK);kit.box('enamel',within(p,0,-.03,.05),[.14,.15,.03],p===this.reader?BLUE:RED);}kit.box('plastic',within(this.reader,0,-.15,.05),[.15,.015,.06],DARK);return;}
    // Open leaves are fastened back to the wall.
    kit.box('enamel',within(m,-o.w-.02,1.08,.15),[o.w-.08,2.1,.05],[.44,.16,.07]);kit.tube('steel',within(m,-o.w-.42,1.05,.2,0,Math.PI/2),.03,.03,.08,8,STEEL);kit.box('glass',within(m,-o.w-.02,1.6,.18),[.34,.4,.01],[.4,.5,.5]);kit.solid(within(m,-o.w-.02,1.08,.15),[o.w-.08,2.1,.06]);
  }
  private door(k:Kit):void{const m=this.gate;k.box('enamel',within(m,0,1.09,0),[RIG.DOOR-.1,2.14,.1],TEAL);for(const y of [.3,1.1,1.86])k.box('steel',within(m,0,y,0),[RIG.DOOR-.16,.07,.15],STEEL);for(let i=0;i<5;i++)for(const s of [1,-1])k.box('enamel',within(m,-.44+i*.22,1.48,s*.056,0,0,.6),[.075,.3,.012],i%2?DARK:YELLOW);for(const s of [1,-1])k.box('glass',within(m,0,1.72,s*.055),[.3,.16,.01],[.3,.4,.4]);}
  private generator(kit:Kit,y:number):void{
    this.box(kit,'concrete',-7.4,y+.09,-7.6,[4.2,.18,2],[.42,.42,.40]);this.box(kit,'enamel',-8,y+.86,-7.6,[2.4,1.34,1.3],ORANGE);this.box(kit,'enamel',-6.2,y+.72,-7.6,[1.1,1,1],[.24,.31,.32]);kit.solid(this.m(-7.4,y+.76,-7.6),[4,1.52,1.7]);for(let i=0;i<9;i++)this.box(kit,'plastic',-9.05+i*.24,y+1,-6.94,[.12,.8,.02],DARK);
    kit.tube('rust',this.m(-8.6,y+1.5,-7.6),.13,.13,1.7,12,[.42,.36,.31]);kit.tube('steel',this.m(-8.6,y+1.5,-7.6),.2,.2,.08,12,STEEL);this.box(kit,'enamel',-6.2,y+1.42,-7.6,[.7,.42,.5],PALE);for(let i=0;i<3;i++){kit.tube('steel',this.m(-6.4+i*.2,y+1.45,-7.34,0,Math.PI/2),.065,.065,.02,12,DARK);kit.tube('enamel',this.m(-6.4+i*.2,y+1.45,-7.318,0,Math.PI/2),.055,.055,.004,12,[.8,.79,.7]);}
    const p=this.w(-7.6,y+1,-7.6);this.hums.push({x:p.x,y:p.y,z:p.z,kind:'generator'});
    // The fuse box on the north wall, with cables to the floor above.
    this.fuseBox=this.m(-6.2,y+1.45,-10.86);const f=this.fuseBox;kit.box('enamel',within(f,0,0,.04),[.62,.86,.14],[.40,.45,.42]);kit.box('enamel',within(f,-.36,0,.26),[.03,.84,.5],[.44,.50,.46]);kit.box('plastic',within(f,0,-.04,.115),[.44,.5,.02],DARK);for(const s of [-1,1])kit.box('steel',within(f,s*.09,-.04,.135),[.05,.3,.04],[.62,.42,.2]);for(let i=0;i<4;i++)kit.box('enamel',within(f,-.16+i*.1,-.35,.12,0,0,.6),[.045,.1,.01],i%2?DARK:YELLOW);for(const s of [-.18,.18])kit.tube('steel',within(f,s,.42,.04),.03,.03,1.3,8,STEEL);
    for(let i=0;i<4;i++){this.box(kit,'enamel',-9.6+i*.72,y+1,-10.66,[.68,2,.4],[.32,.38,.36]);this.box(kit,'enamel',-9.6+i*.72,y+1.05,-10.45,[.6,1.8,.02],[.40,.46,.43]);for(let k=0;k<2;k++)this.box(kit,'glow',-9.75+i*.72+k*.18,y+1.7,-10.435,[.04,.04,.015],k?[1,.6,.1]:[.1,.9,.3]);}kit.solid(this.m(-8.52,y+1,-10.66),[2.86,2,.42]);
    for(const z of [-5.7,-4.95])kit.tube('enamel',this.m(-10.4,y,z),.3,.3,.9,14,z<-5.2?RED:BLUE);kit.solid(this.m(-10.4,y+.45,-5.32),[.62,.9,1.4]);
  }
  private cabin(kit:Kit,y:number):void{
    for(const h of [.42,1.5]){this.box(kit,'steel',6,y+h,-10.4,[2.1,.07,.86],STEEL);this.box(kit,'canvas',6,y+h+.12,-10.4,[2.02,.16,.8],[.40,.42,.40]);this.box(kit,'canvas',6.2,y+h+.215,-10.4,[1.55,.05,.82],h<1?[.35,.16,.10]:[.13,.24,.30]);this.box(kit,'canvas',5.2,y+h+.24,-10.4,[.36,.1,.56],[.72,.70,.64]);}for(const x of [4.95,7.05])for(const z of [-10.8,-9.98])this.box(kit,'steel',x,y+1,z,[.06,2,.06],DARK);kit.solid(this.m(6,y+.9,-10.4),[2.16,1.8,.9]);
    this.box(kit,'planks',7.4,y+.74,-6.4,[1.5,.05,.8],WOOD);for(const [x,z] of [[6.75,-6.7],[8.05,-6.7],[6.75,-6.1],[8.05,-6.1]] as const)kit.tube('steel',this.m(x,y,z),.025,.025,.72,7,DARK);kit.solid(this.m(7.4,y+.38,-6.4),[1.5,.76,.8]);kit.tube('enamel',this.m(7.7,y+.77,-6.3),.04,.045,.1,10,RED);this.box(kit,'canvas',7.1,y+.775,-6.45,[.3,.012,.22],[.8,.78,.68],false,.3);for(const x of [6.9,7.9]){kit.tube('steel',this.m(x,y,-7.15),.13,.03,.42,10,DARK);kit.tube('canvas',this.m(x,y+.42,-7.15),.19,.19,.06,14,[.35,.16,.10]);}
    this.box(kit,'enamel',2.36,y+.45,-7.6,[.6,.9,2],[.46,.36,.22]);this.box(kit,'steel',2.38,y+.92,-7.6,[.66,.05,2.06],[.6,.61,.59]);kit.solid(this.m(2.38,y+.47,-7.6),[.66,.94,2.06]);for(const z of [-8.1,-7.85])kit.tube('steel',this.m(2.4,y+.945,z),.1,.1,.012,14,DARK);kit.tube('steel',this.m(2.4,y+.95,-8.1),.11,.11,.16,14,STEEL);this.box(kit,'enamel',2.26,y+2.1,-7.6,[.36,.6,2],[.58,.46,.29]);
    for(let i=0;i<4;i++){this.box(kit,'steel',9.86,y+1.7,-7+i*.4,[.1,.03,.03],STEEL);}this.box(kit,'canvas',9.78,y+1.25,-6.6,[.14,.8,.42],[.70,.28,.06]);kit.tube('enamel',this.m(9.76,y+1.68,-6.2),.15,.1,.14,14,YELLOW);this.box(kit,'canvas',4,y+.006,-6.1,[1.4,.012,.8],[.16,.17,.16]);
  }
  private control(kit:Kit,y:number):void{
    const desk=(x:number,z:number,yaw:number,n:number)=>{const b=this.m(x,y,z,yaw),W=n*1.1;kit.box('enamel',within(b,0,.4,0),[W,.8,.6],[.24,.31,.32]);kit.box('steel',within(b,0,.88,.03,0,.24),[W,.05,.66],[.34,.38,.38]);kit.solid(within(b,0,.5,0),[W,1,.66]);for(let i=0;i<n*5;i++)for(let k=0;k<3;k++){const on=(i*7+k*5)%4===0;kit.box(on?'glow':'plastic',within(b,-W/2+.12+i*.22,.96-k*.04,-.14+k*.16,0,.24),[.05,.03,.05],on?[[1,.3,.1],[.2,1,.4],[1,.75,.2]][(i+k)%3] as unknown as Tint:DARK);}
      for(let i=0;i<n;i++){const u=-W/2+.55+i*1.1;kit.box('plastic',within(b,u,1.22,-.2),[.72,.48,.09],DARK);kit.box('glow',within(b,u,1.22,-.15),[.62,.38,.01],[.02,.16,.18]);for(let k=0;k<5;k++)kit.box('glow',within(b,u-.22+k*.11,1.1+((i*3+k*2)%5)*.03,-.143),[.05,.05+((i+k*3)%5)*.045,.006],[.10,.75,.60]);kit.box('plastic',within(b,u,.97,-.2),[.1,.1,.1],DARK);}};
    desk(-7.4,-10.3,0,3);desk(-10.3,-7.6,Math.PI/2,2);
    for(const [x,z] of [[-7.2,-9.2],[-9.1,-7.6]] as const){kit.tube('steel',this.m(x,y,z),.24,.03,.46,10,DARK);this.box(kit,'canvas',x,y+.5,z,[.5,.1,.5],[.12,.13,.13]);this.box(kit,'canvas',x+(x<-8?.24:0),y+.86,z+(x<-8?0:.24),x<-8?[.08,.6,.46]:[.46,.6,.08],[.12,.13,.13]);kit.solid(this.m(x,y+.28,z),[.42,.56,.42]);}
    // A table with a chart of the well, a cabinet with drawers.
    this.box(kit,'steel',-6.4,y+.86,-7,[1.9,.05,1.1],[.5,.52,.5]);this.box(kit,'canvas',-6.4,y+.89,-7,[1.5,.008,.86],[.72,.70,.60]);for(let i=0;i<6;i++)this.box(kit,'enamel',-6.9+i*.2,y+.896,-7+(i%3)*.08,[.012,.004,.6-(i%4)*.08],i%2?BLUE:RED);for(const [x,z] of [[-7.25,-7.45],[-5.55,-7.45],[-7.25,-6.55],[-5.55,-6.55]] as const)this.box(kit,'steel',x,y+.42,z,[.06,.84,.06],DARK);kit.solid(this.m(-6.4,y+.44,-7),[1.9,.88,1.1]);
    for(let i=0;i<2;i++){this.box(kit,'enamel',-3.36,y+1,-7.4+i*.8,[.46,2,.74],[.30,.36,.35]);for(let k=0;k<5;k++){this.box(kit,'plastic',-3.6,y+.35+k*.34,-7.4+i*.8,[.02,.24,.62],DARK);this.box(kit,'glow',-3.615,y+.35+k*.34,-7.62+i*.8,[.01,.03,.03],k%2?[.1,.9,.3]:[1,.6,.1]);}}kit.solid(this.m(-3.36,y+1,-7),[.5,2,1.56]);
  }
  private workshop(kit:Kit,y:number):void{
    this.box(kit,'planks',8.2,y+.88,-11,[3.4,.08,.8],WOOD);for(const x of [6.7,8.2,9.7])this.box(kit,'steel',x,y+.42,-11,[.08,.84,.7],DARK);kit.solid(this.m(8.2,y+.46,-11),[3.4,.92,.8]);this.box(kit,'steel',9.3,y+1.02,-10.8,[.3,.2,.24],TEAL);this.box(kit,'steel',9.3,y+1.06,-10.55,[.2,.1,.24],STEEL);kit.tube('steel',this.m(9.3,y+1.03,-10.45,0,Math.PI/2),.02,.02,.24,7,STEEL);
    this.box(kit,'enamel',8.6,y+.86,-6,[1.4,.24,.7],TEAL);this.box(kit,'enamel',8.2,y+.4,-6,[.4,.8,.6],TEAL);this.box(kit,'enamel',9.1,y+.4,-6,[.3,.8,.6],TEAL);kit.tube('steel',this.m(8.2,y+1.1,-6,0,0,-Math.PI/2),.13,.13,.4,14,STEEL);kit.tube('steel',this.m(8.6,y+1.1,-6,0,0,-Math.PI/2),.04,.04,.7,10,STEEL);kit.solid(this.m(8.6,y+.6,-6),[1.5,1.2,.74]);
    for(const h of [.2,.9,1.6])this.box(kit,'steel',11.6,y+h,-8.6,[.6,.04,2.4],STEEL);for(const z of [-9.75,-7.45])for(const x of [11.36,11.84])this.box(kit,'steel',x,y+1,z,[.05,2,.05],DARK);kit.solid(this.m(11.6,y+1,-8.6),[.62,2,2.4]);const rand=randomSource(77);for(const h of [.22,.92,1.62])for(let i=0;i<4;i++){const q=.2+rand()*.24;this.box(kit,rand()<.5?'wood':'plastic',11.6,y+h+q/2,-9.5+i*.6,[.4,q,.36+rand()*.14],[[.44,.36,.24],[.16,.27,.30],[.42,.30,.08]][Math.floor(rand()*3)] as unknown as Tint);}
  }
  private goods(kit:Kit):void{
    for(const g of this.L.goods){const y=this.floor(g.level);kit.timber=g.what==='crate';kit.solid(this.m(g.x,y+g.h/2,g.z),[g.w,g.h,g.d]);kit.timber=false;
      if(g.what==='container'){this.box(kit,'enamel',g.x,y+g.h/2,g.z,[g.w-.1,g.h-.1,g.d-.1],BLUE);for(let i=0;i<Math.round(g.w/.3);i++)for(const s of [-1,1])this.box(kit,'enamel',g.x-g.w/2+.2+i*.3,y+g.h/2,g.z+s*(g.d/2-.03),[.14,g.h-.3,.06],[.12,.28,.46]);for(const sx of [-1,1])for(const sz of [-1,1])this.box(kit,'enamel',g.x+sx*(g.w/2-.06),y+g.h/2,g.z+sz*(g.d/2-.06),[.14,g.h,.14],[.09,.20,.34]);for(const s of [-1,1])for(const x of [-.4,.4])kit.tube('steel',this.m(g.x+s*(g.w/2+.02),y+.2,g.z+x),.02,.02,g.h-.4,6,STEEL);}
      else if(g.what==='crate'){const n=Math.max(1,Math.round(g.d/1.3));for(let i=0;i<n;i++){const z=g.z-g.d/2+(i+.5)*g.d/n,d=g.d/n-.06;this.box(kit,'planks',g.x,y+g.h/2,z,[g.w-.08,g.h-.04,d],WOOD);for(const h of [.12,g.h-.12])this.box(kit,'wood',g.x,y+h,z,[g.w,.12,d+.05],[.44,.33,.21]);for(const s of [-1,1])this.box(kit,'wood',g.x+s*(g.w/2-.07),y+g.h/2,z,[.12,g.h,d+.05],[.44,.33,.21]);}}
      else if(g.what==='pipes'){for(let r=0;r<3;r++)for(let i=0;i<6-r;i++)kit.tube(i%3?'rust':'steel',this.m(g.x-g.w/2,y+.16+r*.27,g.z-.62+i*.25+r*.125,0,0,-Math.PI/2),.13,.13,g.w,10,i%3?[.42,.35,.30]:STEEL);for(const s of [-1,1])for(const z of [-.76,.76])this.box(kit,'enamel',g.x+s*1.5,y+.5,g.z+z,[.08,1,.08],YELLOW);}
      else{this.box(kit,'steel',g.x,y+.5,g.z,[g.w,1,g.d],TEAL);this.box(kit,'gravel',g.x,y+1.001,g.z,[g.w-.2,.01,g.d-.2],[.28,.22,.15]);for(const x of [-1.2,1.2]){this.box(kit,'enamel',g.x+x,y+1.25,g.z,[.7,.5,.6],ORANGE);kit.tube('steel',this.m(g.x+x,y+.2,g.z),.05,.05,1,8,STEEL);}for(const s of [-1,1])this.box(kit,'steel',g.x,y+.96,g.z+s*g.d/2,[g.w+.06,.08,.08],YELLOW);}}
    for(const t of this.L.tanks){const y=this.floor(1);kit.tube('enamel',this.m(t.x,y+.2,t.z),t.r,t.r,t.h-.4,24,WHITE,false);kit.tube('enamel',this.m(t.x,y+t.h-.2,t.z),t.r,.4,.34,24,WHITE);kit.tube('steel',this.m(t.x,y,t.z),t.r+.06,t.r+.06,.22,24,DARK);for(const h of [1.1,2.2])kit.tube('enamel',this.m(t.x,y+h,t.z),t.r+.02,t.r+.02,.09,24,ORANGE,false);kit.solid(this.m(t.x,y+t.h/2,t.z),[t.r*1.7,t.h,t.r*1.7]);kit.solid(this.m(t.x,y+t.h/2,t.z,Math.PI/4),[t.r*1.7,t.h,t.r*1.7]);}
    // Pipes run under the ceiling of the first deck and along its edge.
    const edge=this.L.half-.8,tower=this.L.tower,up=this.floor(1),over=this.floor(2);for(const [z,r,c] of [[6.2,.14,RED],[6.6,.1,BLUE],[-3.9,.12,YELLOW]] as const)this.beam(kit,'enamel',[-edge,over-.7,z],[edge,over-.7,z],r,c,10);this.beam(kit,'rust',[tower.x,up,tower.z],[tower.x,over,tower.z],.3,[.42,.36,.31],14);kit.solid(this.m(tower.x,up+2.2,tower.z),[.6,4.4,.6]);
    if(this.large)for(const [level,x0,x1,z] of [[3,-18,8,5.6],[4,-18,8,2.6],[5,-18,4,-6.4]] as const)for(const [k,c] of [[0,RED],[.4,BLUE],[.8,STEEL]] as const)this.beam(kit,'enamel',[x0,this.floor(level)-.72,z+k],[x1,this.floor(level)-.72,z+k],.1+.03*k,c,8);
  }
  /** Lattice tower over the drill, red and white, with a light on top. */
  private tower(kit:Kit):void{
    const {x,z,half,top,level}=this.L.tower,y0=this.floor(level),n=this.large?11:8,at=(k:number)=>{const f=k/n;return{y:y0+3+(top-y0-3)*f,h:half*(1-f)+.55*f};};for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){this.beam(kit,'enamel',[x+sx*half,y0,z+sz*half],[x+sx*half,y0+3,z+sz*half],.17,ORANGE,8);kit.solid(this.m(x+sx*half,y0+1.5,z+sz*half),[.36,3,.36]);this.box(kit,'steel',x+sx*half,y0+.04,z+sz*half,[.7,.08,.7],STEEL);}
    for(let k=0;k<n;k++){const a=at(k),b=at(k+1),tint=k%2?WHITE:ORANGE,c=[[-1,-1],[1,-1],[1,1],[-1,1]] as const;for(let i=0;i<4;i++){const p=c[i]!,q=c[(i+1)%4]!;this.beam(kit,'enamel',[x+p[0]*a.h,a.y,z+p[1]*a.h],[x+p[0]*b.h,b.y,z+p[1]*b.h],.11,tint);this.beam(kit,'enamel',[x+p[0]*a.h,a.y,z+p[1]*a.h],[x+q[0]*a.h,a.y,z+q[1]*a.h],.07,tint);this.beam(kit,'enamel',[x+p[0]*a.h,a.y,z+p[1]*a.h],[x+q[0]*b.h,b.y,z+q[1]*b.h],.05,tint);this.beam(kit,'enamel',[x+q[0]*a.h,a.y,z+q[1]*a.h],[x+p[0]*b.h,b.y,z+p[1]*b.h],.05,tint);}}
    this.box(kit,'steel',x,top+.1,z,[1.5,.2,1.5],DARK);this.box(kit,'enamel',x,top+.6,z,[.7,.8,.4],YELLOW);this.beam(kit,'steel',[x,top,z],[x,y0+7,z],.04,DARK);this.box(kit,'enamel',x,y0+6.6,z,[.6,1,.5],YELLOW);kit.tube('steel',this.m(x,y0+.2,z),.11,.11,6,10,STEEL);
    this.box(kit,'steel',x,y0+.12,z,[2.2,.24,2.2],DARK,true);kit.tube('enamel',this.m(x,y0+.24,z),.7,.62,.26,18,YELLOW);kit.solid(this.m(x,y0+1.4,z),[.9,2.6,.9]);kit.tube('glow',this.m(x,top+1.05,z),.13,.13,.26,10,[1,.07,.03]);
    // Winch and drum beside it.
    this.box(kit,'enamel',x,y0+.6,z+1.75,[2,.9,.9],TEAL,true);kit.tube('steel',this.m(x-.8,y0+1.15,z+1.75,0,0,-Math.PI/2),.34,.34,1.6,16,STEEL);
  }
  private crane(kit:Kit):void{
    const {x,z,r,level}=this.L.crane,y=this.floor(level);kit.tube('enamel',this.m(x,y,z),r,r*.85,5.2,18,YELLOW);kit.solid(this.m(x,y+2.6,z),[r*1.7,5.2,r*1.7]);kit.tube('steel',this.m(x,y+5.2,z),1.05,1.05,.24,20,DARK);this.box(kit,'enamel',x+.2,y+6.2,z-.6,[2,1.7,2.3],YELLOW);this.box(kit,'glass',x+.2,y+6.4,z+.57,[1.7,1,.03],[.4,.52,.54]);this.box(kit,'steel',x+.2,y+5.8,z-2,[1.9,1.1,.8],DARK);
    const a:V=[x+.2,y+5.8,z+.6],b:V=[x+3,y+13.5,z+12];for(const [u,v] of [[-.45,0],[.45,0],[-.3,.6],[.3,.6]] as const)this.beam(kit,'enamel',[a[0]+u,a[1]+v,a[2]],[b[0]+u*.5,b[1]+v*.5,b[2]],.055,YELLOW);const n=9;for(let i=0;i<n;i++){const p=(f:number,s:number,h:number):V=>{const k=1-f*.5;return[a[0]+(b[0]-a[0])*f+s*k,a[1]+(b[1]-a[1])*f+h*k,a[2]+(b[2]-a[2])*f];};this.beam(kit,'enamel',p(i/n,-.45,0),p((i+1)/n,.45,0),.03,YELLOW);this.beam(kit,'enamel',p(i/n,-.45,0),p((i+.5)/n,-.3,.6),.03,YELLOW);this.beam(kit,'enamel',p(i/n,.45,0),p((i+.5)/n,.3,.6),.03,YELLOW);}
    this.beam(kit,'steel',[x+.2,y+8.6,z-1.6],b,.025,DARK);this.beam(kit,'enamel',[x+.2,y+7,z-1.6],[x+.2,y+8.7,z-1.6],.1,YELLOW);this.beam(kit,'steel',b,[b[0],y+3.4,b[2]],.02,DARK);this.box(kit,'enamel',b[0],y+3.1,b[2],[.3,.6,.2],RED);kit.tube('steel',this.m(b[0],y+2.5,b[2]),.05,.05,.35,8,STEEL);
  }
  private flare(kit:Kit):void{const a=this.L.flare.from,b=this.L.flare.to,n=8,p=(f:number,s:number,h:number):V=>[a[0]+(b[0]-a[0])*f+s*.7071,a[1]+(b[1]-a[1])*f+h,a[2]+(b[2]-a[2])*f+s*.7071];for(const [s,h] of [[-.5,0],[.5,0],[0,.8]] as const)this.beam(kit,'enamel',p(0,s,h),p(1,s*.4,h*.4),.07,ORANGE);for(let i=0;i<n;i++){const k=1-.6*i/n,l=1-.6*(i+1)/n;this.beam(kit,'enamel',p(i/n,-.5*k,0),p((i+1)/n,.5*l,0),.035,WHITE);this.beam(kit,'enamel',p(i/n,-.5*k,0),p((i+1)/n,0,.8*l),.035,WHITE);this.beam(kit,'enamel',p(i/n,.5*k,0),p((i+1)/n,0,.8*l),.035,WHITE);}this.beam(kit,'rust',p(0,0,.3),[b[0],b[1]+.5,b[2]],.09,[.42,.36,.31],9);kit.tube('steel',this.m(b[0],b[1],b[2]),.16,.26,.55,12,DARK);}
  private fittings(kit:Kit):void{
    const roof=this.L.decks.at(-1)!,top=roof.y,{x:hx,z:hz,r:hr}=this.L.heliport,k=hr/5.6,n=this.large?12:8;// The landing circle with its letter, lamps round it and a wind sock.
    {const ring=(r1:number,r0:number,y:number,tint:Tint,m=48)=>{for(let i=0;i<m;i++){const a=i/m*Math.PI*2,b=(i+1)/m*Math.PI*2,q=(r:number,t:number)=>this.w(hx+Math.cos(t)*r,top+y,hz+Math.sin(t)*r);kit.quad('enamel',[q(r1,b),q(r1,a),q(r0,a),q(r0,b)],tint);}};
      for(let i=0;i<4;i++)ring(hr*(4-i)/4,hr*(3-i)/4,.012,[.075,.115,.125]);ring(hr,hr-.85*k,.026,[.82,.56,.05],64);ring(hr+.16,hr,.020,WHITE,64);
      const bar=(x:number,z:number,w:number,d:number,y:number,tint:Tint)=>this.box(kit,'enamel',hx+x*k,top+y,hz+z*k,[w*k,.010,d*k],tint);for(const s of [-1,1]){bar(s*1.25,0,1.02,4.5,.030,[.82,.56,.05]);}bar(0,0,1.6,1.02,.030,[.82,.56,.05]);for(const s of [-1,1])bar(s*1.25,0,.80,4.28,.040,[.86,.87,.82]);bar(0,0,1.8,.80,.040,[.86,.87,.82]);}
    for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2,x=hx+Math.cos(a)*(hr+.5),z=hz+Math.sin(a)*(hr+.5);kit.tube('enamel',this.m(x,top,z),.15,.12,.07,12,YELLOW);kit.tube('glow',this.m(x,top+.07,z),.085,.06,.09,12,i%3?[.15,1,.32]:[1,.72,.18]);}
    {const x=roof.x0+.4,z=roof.z1-.4;this.beam(kit,'steel',[x,top,z],[x,top+3.6,z],.04,STEEL);kit.tube('canvas',this.m(x,top+3.4,z,.7,1.35),.24,.1,1.4,12,[.8,.28,.06],false);}
    for(const l of this.lamps){if(!l.fit)continue;if(l.fit==='pole'){this.beam(kit,'steel',[l.x,top,l.z],[l.x,l.y+.2,l.z],.06,STEEL);this.box(kit,'steel',l.x,l.y+.16,l.z,[.5,.3,.3],DARK);this.box(kit,'glow',l.x,l.y,l.z,[.42,.03,.22],l.color);}else if(l.fit!=='ceiling'){this.box(kit,'steel',l.x,l.y+.12,l.z,[.4,.2,.26],DARK);this.box(kit,'glow',l.x,l.y,l.z,[.32,.04,.2],l.color);if(l.fit==='landing')this.beam(kit,'steel',[l.x,l.y+.2,l.z],[l.x,this.floor(1)-.4,l.z-.5],.04,STEEL);else this.beam(kit,'steel',[l.x,this.floor(l.level),l.z],[l.x,l.y+.1,l.z],.06,STEEL);}else{this.box(kit,'steel',l.x,l.y+.12,l.z,[.3,.12,.3],DARK);kit.tube('glow',this.m(l.x,l.y-.06,l.z),.08,.11,.14,10,l.color);}}
    // The landing goes down into the water: a boat comes to its side and never under it. Wooden fenders on the outside.
    {const d=this.L.decks[0]!,lo=-1.5,hi=d.y-.24,y=(lo+hi)/2,h=hi-lo;for(const [x,z,w,t] of [[(d.x0+d.x1)/2,d.z1-.1,d.x1-d.x0,.2],[(d.x0+d.x1)/2,d.z0+.1,d.x1-d.x0,.2],[d.x0+.1,(d.z0+d.z1)/2,.2,d.z1-d.z0-.4],[d.x1-.1,(d.z0+d.z1)/2,.2,d.z1-d.z0-.4]] as const){this.box(kit,'steel',x,y,z,[w,h,t],DARK);kit.solid(this.m(x,y,z),[w,h,t]);}
      for(let x=d.x0+.5;x<d.x1;x+=1.4)this.box(kit,'enamel',x,y,d.z1+.06,[.24,h,.12],[.09,.09,.10]);for(let z=d.z0+.6;z<d.z1;z+=1.3)this.box(kit,'enamel',d.x0-.06,y,z,[.12,h,.24],[.09,.09,.10]);}
    // Antennas on the corner, lifebuoys, boat fenders and extinguishers.
    {const x=roof.x1-.5,z=roof.z0+.5;this.beam(kit,'steel',[x,top,z],[x,top+7,z],.05,STEEL);for(const h of [3,4.4,5.8])this.beam(kit,'steel',[x-.6,top+h,z],[x+.6,top+h,z],.02,STEEL);kit.tube('enamel',this.m(x,top+2.2,z+.2,0,1.1),.5,.05,.22,16,WHITE);}
    const f=(level:number)=>this.floor(level),E=Math.PI/2,large=this.large;
    for(const [x,y,z,yaw] of large?[[-7,f(1)+.6,18.9,0],[18.9,f(2)+.6,-4,E],[-18.9,f(3)+.6,-8,-E],[-6,f(4)+.6,6.9,0],[4.9,f(5)+.6,-9,E]] as const:[[-3,f(1)+.6,12.9,0],[12.9,f(2)+.6,3.4,E],[-7.4,2,13.28,0]] as const)for(let i=0;i<14;i++){const a=i/14*Math.PI*2;kit.box('enamel',within(this.m(x,y,z,yaw),Math.cos(a)*.3,Math.sin(a)*.3,.08,0,0,a),[.1,.15,.1],i%4<2?ORANGE:WHITE);}
    for(const [x,y,z] of large?[[-15,f(1),-9.82],[11.2,f(1),-9.32],[-14,f(2),-10.32],[-13.4,f(3),-10.82],[-1.4,f(3),-10.82],[-9.3,f(4),-10.32],[-12.4,f(5),-8.32]] as const:[[-8.6,f(1),-3.82],[2.9,f(1),-4.82],[-3.5,f(2),-4.3]] as const){kit.tube('enamel',this.m(x,y+.7,z),.08,.08,.45,12,RED);this.box(kit,'steel',x,y+1.2,z,[.05,.12,.05],DARK);}
    if(!large)this.boards.push({m:this.m(-7.5,f(1)+2.55,-3.925),text:'generator',width:1.9},{m:this.m(4,f(1)+2.55,-4.925),text:'cabin',width:1.6},{m:this.m(-4.6,f(2)+2.6,-4.425),text:'control',width:1.9},{m:this.m(5.925,f(2)+2.6,-8.2,-E),text:'workshop',width:1.7},{m:this.m(-6,f(1)+.25-.52,13.09),text:'name',width:4.4},{m:this.m(13.09,f(2)-.27,2,E),text:'name',width:4.4},{m:this.m(-13.09,f(1)-.27,-3,-E),text:'name',width:4.4},{m:within(this.fuseBox,0,.62,.03),text:'fuse',width:.9});
    else{
      // One sign over every door, the name on the edges of the decks, arrows by the flights.
      for(const r of this.L.rooms)for(const o of r.openings)if(o.door){const [x,z]=SIDE[o.side],flat=z!==0;this.boards.push({m:this.m(flat?o.at:x>0?r.x1+.075:r.x0-.075,f(r.level)+2.56,flat?z>0?r.z1+.075:r.z0-.075:o.at,Math.atan2(x,z)),text:r.id as Sign,width:1.7});}
      this.boards.push({m:this.m(-10,f(1)-.27,19.09),text:'title',width:6.4},{m:this.m(19.09,f(1)-.27,-6,E),text:'title',width:6.4},{m:this.m(-19.09,f(2)-.27,-6,-E),text:'title',width:6.4},{m:this.m(0,f(2)-.27,-19.09,Math.PI),text:'title',width:6.4},{m:this.m(-7,top-.27,5.09),text:'title',width:6.4},{m:within(this.fuseBox,0,.62,.03),text:'vaultFuse',width:.9},{m:this.m(RIG_POOL.x,3.02,RIG_POOL.z-RIG_POOL.l/2+.1),text:'dock',width:2.6});
      for(const [x,z] of [[-2.4,-18.7],[-18.7,-2.4]] as const)for(const level of [1,2,3,4])this.box(kit,'enamel',x,f(level)+.02,z,[x>-3?3:.3,.012,x>-3?.3:3],YELLOW);
    }
  }
  /** Pump room: two pumps on their beds, a manifold with wheels, a board of dials. */
  private pumps(kit:Kit,r:RigRoom,y:number):void{
    const z=-14.9;for(const x of [6.8,10.4]){this.box(kit,'concrete',x,y+.1,z,[2.6,.2,1.5],[.42,.42,.40]);kit.tube('enamel',this.m(x-.9,y+.72,z,0,0,-Math.PI/2),.42,.42,1.1,16,BLUE);kit.tube('steel',this.m(x+.2,y+.72,z,0,0,-Math.PI/2),.1,.1,.5,10,STEEL);kit.tube('enamel',this.m(x+.62,y+.72,z,0,0,-Math.PI/2),.52,.52,.42,18,ORANGE);kit.tube('steel',this.m(x+.83,y+1.2,z),.18,.18,1.5,12,TEAL);kit.solid(this.m(x,y+.65,z),[2.6,1.3,1.5]);for(let i=0;i<7;i++)this.box(kit,'plastic',x-.8+i*.13,y+.72,z,[.03,.92,.92],DARK);}
    this.beam(kit,'enamel',[4.4,y+2.7,z],[14.6,y+2.7,z],.2,TEAL,12);for(const x of [5.4,9,12.9]){this.beam(kit,'enamel',[x,y+2.7,z],[x,y+2.7,r.z0+.1],.12,TEAL,10);kit.tube('enamel',this.m(x,y+2.35,z+.02,0,Math.PI/2),.26,.26,.04,16,RED);}
    for(let i=0;i<3;i++){this.box(kit,'enamel',14.72,y+1,-15.6+i*.92,[.42,2,.86],[.40,.46,.43]);for(let k=0;k<3;k++){kit.tube('steel',this.m(14.5,y+1.55-k*.32,-15.8+i*.92,-Math.PI/2,Math.PI/2),.1,.1,.02,14,DARK);kit.tube('enamel',this.m(14.48,y+1.55-k*.32,-15.8+i*.92,-Math.PI/2,Math.PI/2),.085,.085,.004,14,[.8,.79,.7]);}this.box(kit,'glow',14.5,y+1.72,-15.38+i*.92,[.01,.05,.05],i%2?[1,.6,.1]:[.1,.9,.3]);}kit.solid(this.m(14.72,y+1,-14.68),[.44,2,2.76]);
    const p=this.w(8.6,y+1,z);this.hums.push({x:p.x,y:p.y,z:p.z,kind:'generator'});
  }
  /** Shelves with boxes along both long walls. */
  private store(kit:Kit,r:RigRoom,y:number):void{
    const rand=randomSource(431);for(const [x0,x1,z] of [[r.x0+.5,r.x1-2.4,r.z0+.52]] as const){const w=x1-x0,cx=(x0+x1)/2;for(const h of [.2,.95,1.7])this.box(kit,'steel',cx,y+h,z,[w,.04,.7],STEEL);for(let x=x0;x<=x1+.01;x+=w/3)for(const s of [-.33,.33])this.box(kit,'steel',x,y+1.1,z+s,[.05,2.2,.05],DARK);kit.solid(this.m(cx,y+1.1,z),[w,2.2,.74]);for(const h of [.22,.97,1.72])for(let x=x0+.4;x<x1-.2;x+=.62){const q=.24+rand()*.3;this.box(kit,rand()<.55?'wood':'plastic',x,y+h+q/2,z,[.38+rand()*.14,q,.46],[[.44,.36,.24],[.16,.27,.30],[.42,.30,.08]][Math.floor(rand()*3)] as unknown as Tint);}}
    for(const [x,z,n] of [[-16,-12.6,2],[-14.6,-12.7,1]] as const)for(let i=0;i<n;i++){this.box(kit,'planks',x,y+.4+i*.8,z,[1,.76,1],WOOD);this.box(kit,'wood',x,y+.08+i*.8,z,[1.04,.1,1.04],[.44,.33,.21]);if(!i){kit.timber=true;kit.solid(this.m(x,y+.4*n,z),[1.04,.8*n,1.04]);kit.timber=false;}}
  }
  /** The locked room: lockers of steel along the wall, a barred cage behind the chest and the lamp of its clock. */
  private vault(kit:Kit,r:RigRoom,y:number):void{
    for(let i=0;i<4;i++){const x=r.x0+.75+i*.9;this.box(kit,'enamel',x,y+1.05,r.z0+.42,[.84,2.1,.6],[.27,.31,.32]);this.box(kit,'steel',x+.28,y+1.1,r.z0+.735,[.05,.34,.04],STEEL);this.box(kit,'glow',x-.26,y+1.8,r.z0+.73,[.05,.05,.02],i%2?[1,.1,.05]:[1,.6,.1]);}kit.solid(this.m(r.x0+2.1,y+1.05,r.z0+.42),[3.5,2.1,.62]);
    this.box(kit,'steel',-10.5,y+.012,-14.2,[2.6,.02,1.7],[.55,.40,.08]);for(let i=0;i<8;i++)this.box(kit,'enamel',-11.6+i*.32,y+.026,-13.3,[.16,.008,.14],i%2?DARK:YELLOW);
    for(let i=0;i<9;i++)this.box(kit,'steel',-8.4,y+1.5,-15.2+i*.24,[.04,3,.04],STEEL);for(const h of [.5,1.6,2.7])this.box(kit,'steel',-8.4,y+h,-14.24,[.06,.06,2.1],STEEL);kit.solid(this.m(-8.4,y+1.5,-14.24),[.1,3,2.1]);
    this.box(kit,'enamel',-13.6,y+.9,-12.4,[1.2,.06,.8],TEAL);for(const s of [-1,1])this.box(kit,'steel',-13.6+s*.52,y+.45,-12.4,[.07,.9,.7],DARK);kit.solid(this.m(-13.6,y+.46,-12.4),[1.2,.92,.8]);this.box(kit,'plastic',-13.6,y+1.18,-12.5,[.62,.44,.08],DARK);this.box(kit,'glow',-13.6,y+1.18,-12.45,[.54,.36,.01],[.30,.05,.02]);
  }
  /** A pool in a cage of steel beside the landing. A submarine comes in from below and is held at the top; its crew steps over to the landing. */
  private dock(kit:Kit):void{
    const {x,z,w,l,depth}=RIG_POOL,x0=x-w/2,x1=x+w/2,z0=z-l/2,z1=z+l/2,rust:Tint=[.36,.38,.29];
    for(const u of [x0,x1])for(const v of [z0,z,z1]){kit.tube('rust',this.m(u,-depth,v),.17,.17,depth,10,rust,false);kit.tube('enamel',this.m(u,-.2,v),.19,.19,1.5,10,YELLOW);kit.solid(this.m(u,(1.3-depth)/2,v),[.3,depth+1.3,.3]);}
    for(const y of [-depth+.3,-3.6,-.5]){const slot:KitSlot=y<-1?'rust':'enamel',tint=y<-1?rust:ORANGE;for(const u of [x0,x1])this.beam(kit,slot,[u,y,z0],[u,y,z1],.12,tint,8);this.beam(kit,slot,[x0,y,z0],[x1,y,z0],.12,tint,8);/* the outer end stays open below */if(y>-1)this.beam(kit,slot,[x0,y,z1],[x1,y,z1],.12,tint,8);}
    // Collars that guide the hull, and lamps that show the way up.
    for(const y of [-5.4,-2.2])for(const s of [-1,1])for(const v of [-2.6,0,2.6]){this.box(kit,'plastic',x+s*(w/2-.28),y,z+v,[.26,.5,1.1],DARK);this.box(kit,'steel',x+s*(w/2-.1),y,z+v,[.14,.12,.5],STEEL);}
    for(const y of [-depth+.7,-4.4,-1.6])for(const u of [x0+.16,x1-.16])for(const v of [z0+.2,z1-.2])this.box(kit,'glow',u,y,v,[.14,.3,.14],[.55,1,.95]);
    // A gangway from the landing along the pool, held by the first deck.
    const d=this.L.decks[0]!,y=d.y;kit.solid(this.m(x,y-.06,z0-.5),[w+.2,.12,.9]);this.plank(kit,x,y,z0-.5,w+.2,.9);for(const s of [-1,1])this.box(kit,'enamel',x,y-.08,z0-.5+s*.42,[w+.2,.16,.06],YELLOW);this.rail(kit,x0-.1,z0-.9,x0-.1,z0-.1,y);kit.solid(this.m((x1+d.x0)/2,y-.06,21.7),[d.x0-x1+.1,.12,3]);this.plank(kit,(x1+d.x0)/2,y,21.7,d.x0-x1+.1,3);
    for(const u of [x0+.3,x1-.3])this.beam(kit,'steel',[u,y-.1,z0-.5],[u,this.floor(1)-.3,this.L.half-.3],.07,STEEL);for(const s of [-1,1])this.beam(kit,'steel',[x+s*1.36,3.3,z0+.05],[x+s*1.36,y,z0-.2],.05,STEEL);this.box(kit,'steel',x,3.02,z0+.02,[2.8,.44,.06],DARK);
  }

  /** Numbers of the decks on plates over the railing at both ends of every flight, seen by whoever comes up and from the sea. */
  private markings(kit:Kit):void{
    const plate=(x:number,y:number,z:number,yaw:number,label:number)=>{const m=this.m(x,y,z,yaw);kit.box('enamel',m,[1.44,1.10,.05],[.10,.13,.14]);for(const s of [-1,1]){kit.box('steel',within(m,s*.60,-.62,-.0),[.06,.62,.06],STEEL);this.boards.push({m:within(m,0,0,s*.030,s>0?0:Math.PI),text:`L${label}` as Level,width:1.36});}};
    for(const p of this.L.pads){const level=this.L.decks.findIndex(d=>d.y===p.y),joined:RigSide=p.x0===this.L.decks[level]!.x1?'west':p.x1===this.L.decks[level]!.x0?'east':'north',flight=p.open.find(s=>s!==joined)!,[fx,fz]=SIDE[flight],x=fx?(fx>0?p.x0+.05:p.x1-.05):(p.x0+p.x1)/2,z=fz?(fz>0?p.z0+.05:p.z1-.05):(p.z0+p.z1)/2;plate(x,p.y+RIG.RAIL+.62,z,Math.atan2(fx,fz),rigDeckLabel(this.rig,level));}
    if(!this.large){const d=this.L.decks[0]!;plate(1.2,d.y+1.85,d.z0+.14,0,1);for(const s of [-1,1])this.box(kit,'steel',1.2+s*.6,d.y+.8,d.z0+.14,[.06,1.6,.06],STEEL);}
  }
  /** Pipes and the places of the fittings with the light that reaches them. */
  private equip(kit:Kit):PropSpot[]{
    const tint={navy:NAVY,red:RUSTRED,steel:STEEL} as const;for(const p of this.fit.pipes)this.beam(kit,'enamel',p.a,p.b,p.r,tint[p.color],12);
    return this.fit.props.map(p=>{if(p.solid)kit.solid(this.m(p.x,p.y+p.solid[1]/2,p.z,p.yaw),p.solid);const m=this.m(p.x,p.y,p.z,p.yaw,p.pitch,p.roll);if(p.scale)m.scale(new THREE.Vector3(p.scale,p.scale,p.scale));return this.spot(p.name,m,p.solid);});
  }
  private spot(name:string,m:THREE.Matrix4,solid?:V):PropSpot{
    const p=new THREE.Vector3(0,.4,.35).applyMatrix4(m),up=this.lightAt(p,new THREE.Vector3(0,1,0),'enamel'),front=this.lightAt(p,new THREE.Vector3(0,0,1).transformDirection(m),'enamel'),mix=(i:number)=>(up[i]!+front[i]!)*.5;return{name,m,light:[mix(0),mix(1),mix(2),up[4]+2*(up[6]??0)],...(solid?{solid}:{})};
  }
  /** A shaft of sheet steel outside the north railing: a chamber behind each grate and a slope between them. Too low to stand in. */
  private duct(kit:Kit,d:RigDuct,spots:PropSpot[]):void{
    const e=this.L.half+DUCT.back,zi=-e,zo=-e-DUCT.wide,H=DUCT.high,h=DUCT.half,at:[number,number][]=[d.x0-h,d.x0+h,d.x1-h,d.x1+h].map(x=>[x,ductFloor(this.L,d,x)]),OUT:Tint=[.27,.33,.35],IN:Tint=[.40,.42,.41],v=(x:number,y:number,z:number)=>this.w(x,y,z);
    const quad=(slot:KitSlot,p:[number,number,number][],tint:Tint)=>kit.quad(slot,p.map(q=>v(...q)),tint),slab=(x0:number,x1:number,y0:number,y1:number,lo:number,hi:number,z0:number,z1:number)=>{const c:THREE.Vector3[]=[];for(const [x,y] of [[x0,y0],[x1,y1]] as const)for(const k of [lo,hi])for(const z of [z0,z1])c.push(v(x,y+k,z));kit.hull(c);};
    for(let i=0;i<3;i++){const [xa,ya]=at[i]!,[xb,yb]=at[i+1]!,n=i===1?6:1,o=.05;
      for(let k=0;k<n;k++){const x0=xa+(xb-xa)*k/n,x1=xa+(xb-xa)*(k+1)/n,y0=ya+(yb-ya)*k/n,y1=ya+(yb-ya)*(k+1)/n;
        quad('steel',[[x0,y0,zi],[x1,y1,zi],[x1,y1,zo],[x0,y0,zo]],DECK);quad('enamel',[[x0,y0-.1,zo-o],[x1,y1-.1,zo-o],[x1,y1-.1,zi],[x0,y0-.1,zi]],OUT);quad('enamel',[[x0,y0+H,zo],[x1,y1+H,zo],[x1,y1+H,zi],[x0,y0+H,zi]],IN);quad('enamel',[[x0,y0+H+o,zi],[x1,y1+H+o,zi],[x1,y1+H+o,zo-o],[x0,y0+H+o,zo-o]],OUT);
        quad('enamel',[[x0,y0,zo],[x1,y1,zo],[x1,y1+H,zo],[x0,y0+H,zo]],IN);quad('enamel',[[x1,y1-.1,zo-o],[x0,y0-.1,zo-o],[x0,y0+H+o,zo-o],[x1,y1+H+o,zo-o]],OUT);
        if(i===1){const w=zi-.02;/* clear of the edge beam of the deck */quad('enamel',[[x1,y1,w],[x0,y0,w],[x0,y0+H,w],[x1,y1+H,w]],IN);quad('enamel',[[x0,y0-.1,zi+.02],[x1,y1-.1,zi+.02],[x1,y1+H+o,zi+.02],[x0,y0+H+o,zi+.02]],OUT);}
        // Ribs hold the sheets; treads give a crawling body something to push against.
        if(i===1){kit.box('steel',this.m(x0,y0+H/2-.03,zo-o-.03),[.07,H+.24,.06],STEEL);if(k)kit.box('steel',this.m(x0,y0+.012,(zi+zo)/2),[.04,.03,DUCT.wide-.1],STEEL);}}
      slab(xa,xb,ya,yb,-.16,0,zo-.1,zi+.04);slab(xa,xb,ya,yb,H,H+.14,zo-.1,zi+.04);slab(xa,xb,ya,yb,-.1,H+.1,zo-.14,zo);if(i===1)slab(xa,xb,ya,yb,-.1,H+.1,zi,zi+.06);}
    for(const [k,x] of [[0,d.x0],[1,d.x1]] as const){const y=at[k*3]![1],s=k?1:-1,end=x+s*h,level=k?d.high:d.low;
      quad('enamel',s>0?[[end,y,zo],[end,y,zi],[end,y+H,zi],[end,y+H,zo]]:[[end,y,zi],[end,y,zo],[end,y+H,zo],[end,y+H,zi]],IN);this.box(kit,'enamel',end+s*.04,y+H/2-.025,(zi+zo)/2-.02,[.06,H+.15,DUCT.wide+.06],OUT);kit.solid(this.m(end+s*.06,y+H/2,(zi+zo)/2),[.12,H+.2,DUCT.wide+.2]);
      for(const u of [-1,1]){this.box(kit,'enamel',x+u*(h-.04),y+H/2,zi+.03,[.08,H,.05],OUT);kit.solid(this.m(x+u*(DUCT.door/2+.10),y+H/2,zi+.06),[.18,H,.16]);this.beam(kit,'steel',[x+u*.4,y-.1,zo+.1],[x+u*.4,y-1.1,-this.L.half],.045,TEAL);}this.box(kit,'enamel',x,y+(DUCT.clear+H)/2,zi+.03,[h*2,H-DUCT.clear,.05],OUT);kit.solid(this.m(x,y+(DUCT.clear+H)/2+.02,zi+.06),[h*2,H-DUCT.clear,.16]);this.box(kit,'steel',x,y-.006,zi+.02,[DUCT.door+.1,.012,.2],DECK);
      const m=this.m(x,y,-this.L.half);spots.push(this.spot('ductHatch',m));this.grilles.push(spots.length);spots.push(this.spot('ductGrille',within(m,0,DUCT.clear,.04)));this.hatches.push({id:`${this.rig.id}-shaft${d.low}${k?'b':'a'}`,m,at:new THREE.Vector3(0,.75,0).applyMatrix4(m),deck:level,to:k?d.low:d.high,open:0,wanted:false});}
    const x=(d.x0+d.x1)/2;this.box(kit,'steel',x,ductFloor(this.L,d,x)+H-.05,zo+.12,[.36,.07,.14],DARK);this.box(kit,'glow',x,ductFloor(this.L,d,x)+H-.09,zo+.12,[.28,.03,.09],[1,.55,.22]);
  }
  /** What closes a grate that is shut; it stands in the line of the railing. */
  hatchSolid(i:number):CollisionBox[]{const k=new Kit();k.solid(within(this.hatches[i]!.m,0,DUCT.clear/2,0),[DUCT.half*2,DUCT.clear,.1]);return k.solids;}

  async dress(library:V4SurfaceLibrary):Promise<void>{const made=await library.apply([this.body,this.leaf],'prop',{value:0});for(const [slot,m] of made){rigMaterial(m,slot,false,this.lit);this.material.push(m);}for(const o of this.body.children)if(o.name.endsWith('grating')){const shade=gratingShadow();(o as THREE.Mesh).customDepthMaterial=shade;this.own.push(shade);}await this.props.dress('rig_props_v21',library,(m,slot)=>rigMaterial(m,slot,true,this.lit),true);}
  setLanguage(cs:boolean):void{
    const kinds=[...new Set(this.boards.map(b=>b.text))].filter((k):k is Sign=>k in SIGNS),W=512,R=64,/* numbers of the decks: three in a row below the signs */top=R*kinds.length,full=top+256;if(!this.signs){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=full;const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;this.signs={canvas,texture};
      const pos:number[]=[],uv:number[]=[],nor:number[]=[],index:number[]=[];for(const b of this.boards){const row=kinds.indexOf(b.text as Sign),deck=row<0?Number(b.text.slice(1))-1:0,n=pos.length/3,h=row<0?b.width*.375:b.width*R/W/2,f=new THREE.Vector3(0,0,1).transformDirection(b.m);for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){const p=new THREE.Vector3(x*b.width/2,y*h,0).applyMatrix4(b.m);pos.push(p.x,p.y,p.z);nor.push(f.x,f.y,f.z);row<0?uv.push((deck%3+(x+1)/2)/3,1-(top+(Math.floor(deck/3)+(1-y)/2)*128)/full):uv.push((x+1)/2,1-(row+(1-y)/2)*R/full);}index.push(n,n+1,n+2,n,n+2,n+3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);const m=new THREE.MeshStandardMaterial({map:texture,name:'Rig signs',roughness:.6,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.12}),mesh=new THREE.Mesh(g,m);mesh.name='Rig signs';mesh.receiveShadow=true;this.root.add(mesh);this.own.push(g,m,texture);}
    const c=this.signs.canvas.getContext('2d')!;kinds.forEach((k,i)=>{const name=k==='name'||k==='title';c.fillStyle=name?'#c4551c':k==='vault'?'#7a1a12':k==='control'?'#173f6b':k==='fuse'||k==='vaultFuse'?'#8a6410':'#1c3a3a';c.fillRect(0,i*R,W,R);if(!name){c.strokeStyle='#d6dacd';c.lineWidth=3;c.strokeRect(5,i*R+5,W-10,R-10);}c.fillStyle='#f0f0e4';c.font="700 38px 'Barlow Condensed',sans-serif";c.textAlign='center';c.textBaseline='middle';c.fillText(SIGNS[k][cs?1:0],W/2,i*R+R/2+2,W-36);});
    for(let i=0;i<6;i++){const w=W/3,x=i%3*w,y=top+Math.floor(i/3)*128;c.fillStyle='#d99a12';c.fillRect(x,y,w,128);c.fillStyle='#14191a';c.fillRect(x+6,y+6,w-12,116);c.save();c.beginPath();c.rect(x+6,y+102,w-12,20);c.clip();c.fillStyle='#d99a12';for(let k=-1;k<9;k++){c.beginPath();c.moveTo(x+k*24,y+124);c.lineTo(x+k*24+12,y+124);c.lineTo(x+k*24+32,y+100);c.lineTo(x+k*24+20,y+100);c.fill();}c.restore();c.fillStyle='#f3f1e2';c.font="700 98px 'Barlow Condensed',sans-serif";c.fillText(`L${i+1}`,x+w/2,y+57,w-24);}this.signs.texture.needsUpdate=true;
  }
  openGate(open:boolean):void{this.leaf.visible=!open;}
  gateSolid():CollisionBox[]{const k=new Kit();k.solid(within(this.gate,0,1.1,0),[RIG.DOOR,2.2,.16]);return k.solids;}
  /** Lamps beside the fuse and the reader. */
  signal(fuse:boolean,door:'shut'|'ready'|'open'):void{this.lights.fuse.color.setHex(fuse?0x2cff5a:0x5a0c06);this.lights.door.color.setHex(door==='open'?0x2cff5a:door==='ready'?0x3a9cff:0x5a0c06);}
  /** The alarm: `phase` 0 to 1 is the brightness of its lamps now. */
  alarm(phase:number):void{this.beacons?.color.setRGB(.10+phase*3.2,.012+phase*.10,.008+phase*.05);this.glow?.set(phase);}
  show(eye:THREE.Vector3,zoom=1):void{showKit(this.body,eye.x,eye.z,zoom);this.props.show(eye,zoom);this.steam.mesh.visible=Math.hypot(eye.x-this.rig.x,eye.z-this.rig.z)<130;this.flames.rotation.y=Math.atan2(eye.x-this.flames.position.x,eye.z-this.flames.position.z)+.4;}
  /** Moves the grates towards what somebody asked for. */
  update(dt:number):void{this.hatches.forEach((o,i)=>{const to=o.wanted?1:0;if(o.open===to)return;o.open=THREE.MathUtils.clamp(o.open+(to-o.open>0?1:-1)*dt/.45,0,1);const k=o.open*o.open*(3-2*o.open);this.props.move(this.grilles[i]!,/* right up, flat against the plate above: nobody has it before their eyes */within(o.m,0,DUCT.clear,.04+.12*k,0,-3.04*k));});}
  dispose():void{this.props.dispose();this.steam.dispose();this.glow?.dispose();this.root.removeFromParent();this.root.traverse(o=>{if(o instanceof THREE.BatchedMesh)o.dispose();else if(o instanceof THREE.Mesh)(o.geometry as THREE.BufferGeometry).dispose();});for(const m of [...this.material,...this.own])m.dispose();}
}
/** Colours of the sheets in the railings, in turn: navy, rusty red and safety yellow with open bays between. */
const PANELS:readonly (Tint|null)[]=[NAVY,NAVY,null,null,RUSTRED,null,null,NAVY,null,[.66,.44,.05],null,null];
const SIGNS={name:['TIDELAND OFFSHORE · SKERRY 2','TIDELAND OFFSHORE · SKERRY 2'],generator:['GENERATOR','GENERÁTOR'],cabin:['CREW CABIN','KAJUTA POSÁDKY'],control:['CONTROL ROOM','VELÍN'],workshop:['WORKSHOP','DÍLNA'],fuse:['CONTROL ROOM FUSE','POJISTKA VELÍNU'],title:['TIDELAND OFFSHORE · DEEPWATER 7','TIDELAND OFFSHORE · DEEPWATER 7'],pumps:['PUMP ROOM','ČERPADLA'],store:['STORE','SKLAD'],sickbay:['SICKBAY','OŠETŘOVNA'],laboratory:['LABORATORY','LABORATOŘ'],vault:['VAULT · RED CARD','TREZOR · ČERVENÁ KARTA'],vaultFuse:['VAULT FUSE','POJISTKA TREZORU'],dock:['SUBMARINE DOCK','DOK PRO PONORKU']} as const;
type Sign=keyof typeof SIGNS;type Level=`L${number}`;
/** Corner of the room of the small rig in which a kind of furniture was laid out. */
const HOME:Partial<Record<RigRoom['kind'],readonly [number,number]>>={generator:[-11,-11],cabin:[2,-11],control:[-11,-11],workshop:[6,-11.5]};
