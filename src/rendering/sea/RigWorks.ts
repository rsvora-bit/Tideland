import * as THREE from 'three';
import {randomSource} from '../../world/noise';
import {RIG,RIG_CRANE,RIG_DECKS,RIG_FLARE,RIG_GOODS,RIG_PADS,RIG_ROOMS,RIG_STAIRS,RIG_TANKS,RIG_TOWER,rigFloor,type Rig,type RigOpening,type RigRoom,type RigSide} from '../../world/rigPlan';
import type {CollisionBox} from '../../physics/PhysicsWorld';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {Kit,frame,showKit,within,type KitSlot,type UnderLight} from '../transport/kit';
import {flameMaterial,rigMaterial} from './rigMaterial';

type Tint=readonly [number,number,number];type V=readonly [number,number,number];
const ORANGE:Tint=[.74,.24,.07],WHITE:Tint=[.70,.71,.67],DECK:Tint=[.30,.33,.32],DARK:Tint=[.13,.15,.15],STEEL:Tint=[.48,.50,.49],YELLOW:Tint=[.72,.50,.08],RED:Tint=[.50,.08,.05],BLUE:Tint=[.10,.24,.40],TEAL:Tint=[.13,.27,.27],PALE:Tint=[.50,.55,.51],WOOD:Tint=[.55,.42,.28];
const UP=new THREE.Vector3(0,1,0);
interface Lamp{x:number;y:number;z:number;room:RigRoom['id']|null;level:number;power:number;color:Tint;/** Waits for a fuse. */fused:boolean}
const SIDE:Readonly<Record<RigSide,readonly [number,number]>>={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]};

/** Builds the oil rig from its plan. The shape is in the coordinates of the world; one draw for a surface, small pieces are left out in the distance. */
export class RigWorks{
  readonly root=new THREE.Group();readonly solids:CollisionBox[];readonly triangles:number;
  /** Where the hand reaches: the fuse box, the reader outside and the button inside. They look along +Z. */
  fuseBox!:THREE.Matrix4;reader!:THREE.Matrix4;button!:THREE.Matrix4;/** Middle of the locked doorway on the floor. */gate!:THREE.Matrix4;
  readonly hums:{x:number;y:number;z:number;kind:'generator'|'buzz'|'flare'}[]=[];
  private readonly at:THREE.Matrix4;private readonly body:THREE.Group;private readonly leaf:THREE.Group;private readonly lamps:Lamp[]=[];private readonly own:{dispose():unknown}[]=[];private readonly material:THREE.Material[]=[];
  private readonly flames:THREE.Mesh;private readonly lights:{fuse:THREE.MeshBasicMaterial;door:THREE.MeshBasicMaterial};private signs:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}|null=null;private readonly boards:{m:THREE.Matrix4;text:keyof typeof SIGNS;width:number}[]=[];
  private readonly inv:THREE.Matrix4;private readonly q=new THREE.Vector3();
  constructor(readonly rig:Rig,private readonly bedAt:(x:number,z:number)=>number){
    this.at=frame(rig.x,0,rig.z,rig.yaw);this.inv=this.at.clone().invert();this.root.name=`Oil rig ${rig.id}`;this.lampPlan();
    const kit=new Kit(true),light=(p:THREE.Vector3,n:THREE.Vector3,slot:KitSlot)=>this.lightAt(p,n,slot);kit.light=light;
    this.legs(kit);RIG_DECKS.forEach((_,i)=>this.deck(kit,i));for(const s of RIG_STAIRS)this.stair(kit,s);for(const p of RIG_PADS)this.pad(kit,p);for(const r of RIG_ROOMS)this.room(kit,r);this.goods(kit);this.tower(kit);this.crane(kit);this.flare(kit);this.fittings(kit);
    this.triangles=kit.triangles;this.solids=[...kit.solids];this.body=kit.build('rig');this.root.add(this.body);
    const k=new Kit();k.light=light;this.door(k);this.leaf=k.build('rig');this.root.add(this.leaf);
    const fg=new THREE.PlaneGeometry(2.6,5.2).translate(0,2.6,0),fm=flameMaterial();this.flames=new THREE.Mesh(fg,fm);const second=new THREE.Mesh(fg,fm);second.rotation.y=Math.PI/2;this.flames.add(second);const tip=this.w(...RIG_FLARE.to);this.flames.position.copy(tip).y+=.5;this.flames.rotation.z=.12;this.flames.name=second.name='Rig flare';this.flames.renderOrder=second.renderOrder=7;this.root.add(this.flames);this.own.push(fg,fm);this.hums.push({x:tip.x,y:tip.y,z:tip.z,kind:'flare'});
    const lamp=(m:THREE.Matrix4,r:number)=>{const g=new THREE.SphereGeometry(r,10,8),mat=new THREE.MeshBasicMaterial({color:0x3a0805}),o=new THREE.Mesh(g,mat);o.name='Rig signal';o.applyMatrix4(m);this.root.add(o);this.own.push(g,mat);return mat;};this.lights={fuse:lamp(within(this.fuseBox,.14,.3,.0),.035),door:lamp(within(this.reader,0,.2,0),.03)};
  }
  private m(x:number,y:number,z:number,yaw=0,pitch=0,roll=0):THREE.Matrix4{return within(this.at,x,y,z,yaw,pitch,roll);}
  private w(x:number,y:number,z:number):THREE.Vector3{return new THREE.Vector3(x,y,z).applyMatrix4(this.at);}
  /** A straight member between two points of the rig. */
  private beam(kit:Kit,slot:KitSlot,a:V,b:V,r:number,tint:Tint,sides=6):void{const p=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(p),l=d.length(),m=new THREE.Matrix4().compose(p,new THREE.Quaternion().setFromUnitVectors(UP,d.divideScalar(l)),new THREE.Vector3(1,1,1)).premultiply(this.at);kit.tube(slot,m,r,r,l,sides,tint,false);}
  private box(kit:Kit,slot:KitSlot,x:number,y:number,z:number,size:V,tint:Tint,solid=false,yaw=0):void{const m=this.m(x,y,z,yaw);kit.box(slot,m,size,tint);if(solid)kit.solid(m,size);}

  private lampPlan():void{
    const warm:Tint=[1,.80,.54],cold:Tint=[.86,.95,1],put=(x:number,y:number,z:number,level:number,room:Lamp['room'],power:number,color:Tint,fused=false)=>this.lamps.push({x,y,z,level,room,power,color,fused});
    for(const r of RIG_ROOMS){const y=rigFloor(r.level)+r.h-.3,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2;for(const s of [-1.8,1.8])put(cx+s,y,cz,r.level,r.id,r.id==='control'?4.6:4.2,r.id==='cabin'?warm:cold,r.id==='control');if(r.id==='control')put(r.x0+.6,y,r.z1-.5,r.level,r.id,.9,[1,.16,.08]);}
    for(const [x,z] of [[-11,5.2],[0,5.2],[11.4,3],[-1.2,-11.6]] as const)put(x,rigFloor(2)-.55,z,1,null,5.5,warm);for(const [x,z] of [[-7,-3.9],[0,1.5],[-11,4],[3,-11]] as const)put(x,rigFloor(3)-.55,z,2,null,5.5,warm);
    for(const [x,z] of [[-12.4,-12.4],[4.4,-12.4],[-12.4,4.4],[4.4,4.4]] as const)put(x,rigFloor(3)+3.4,z,3,null,7,cold);put(-2.4,4.6,13.6,0,null,6,warm);put(12.2,rigFloor(2)+4.2,6.4,2,null,7,cold);
  }
  private roomAt(x:number,y:number,z:number):RigRoom|null{for(const r of RIG_ROOMS){const f=rigFloor(r.level);if(x>r.x0-.02&&x<r.x1+.02&&z>r.z0-.02&&z<r.z1+.02&&y>f-.05&&y<f+r.h+.02)return r;}return null;}
  private lightAt(p:THREE.Vector3,n:THREE.Vector3,slot:KitSlot):UnderLight{
    if(slot==='glow')return[0,0,0,0,1,0];const q=this.q.copy(p).applyMatrix4(this.inv),x=q.x,y=q.y,z=q.z,c=Math.cos(this.rig.yaw),s=Math.sin(this.rig.yaw),nx=n.x*c-n.z*s,nz=n.x*s+n.z*c,/* a little in front of the face, so that both sides of a wall know their room */room=this.roomAt(x+nx*.05,y+n.y*.05,z+nz*.05),out=[0,0,0];let live=0;
    if(y<-2)return[0,0,0,0,1,0];
    for(const l of this.lamps){if((l.room??null)!==(room?.id??null))continue;const dx=l.x-x,dy=l.y-y,dz=l.z-z,d2=dx*dx+dy*dy+dz*dz;if(d2>150)continue;/* decks keep the light of the floor above and below away */if(!room&&(y>l.y+.7&&l.level<3||l.level>0&&y<rigFloor(l.level)-.3&&!(l.level===1&&y<2)))continue;const d=Math.sqrt(d2)||1,face=Math.max(0,(dx*nx+dy*n.y+dz*nz)/d),w=l.power*(.14+.86*face)/(1.5+d2)*.62;if(l.fused)live+=w;else for(let i=0;i<3;i++)out[i]!+=l.color[i]!*w;}
    // Little sky comes into a room or below a deck; more of it near the edge.
    let sky=1;if(room)sky=.5;else for(const d of RIG_DECKS)if(d.level>1&&y<d.y-.05&&y>rigFloor(d.level-1)-.4&&x>d.x0&&x<d.x1&&z>d.z0&&z<d.z1){const edge=Math.min(x-d.x0,d.x1-x,z-d.z0,d.z1-z);sky=Math.min(sky,.88-.34*Math.min(1,edge/6));}if(y<rigFloor(1)-.3&&y>1&&Math.abs(x)<13&&Math.abs(z)<13)sky=.6;
    if(room)for(let i=0;i<3;i++)out[i]!+=.012;return[out[0]!,out[1]!,out[2]!,live,sky,0];
  }

  private legs(kit:Kit):void{
    const L=RIG.LEG_AT-.2,top=rigFloor(1)-.45,feet:V[]=[];
    for(const [x,z] of [[-L,-L],[L,-L],[L,L],[-L,L]] as const){const g=this.w(x,0,z),bed=this.bedAt(g.x,g.z)-1.2;feet.push([x,bed,z]);const m=this.m(x,bed,z);kit.tube('enamel',this.m(x,-1.2,z),RIG.LEG,RIG.LEG,top+1.2,16,ORANGE,false);kit.tube('rust',m,RIG.LEG,RIG.LEG,-1.2-bed,16,[.38,.40,.30],false);kit.tube('rust',m,1.7,1.5,1.8,16,[.34,.36,.28]);kit.tube('enamel',this.m(x,.9,z),RIG.LEG+.05,RIG.LEG+.05,.5,16,YELLOW);kit.solid(this.m(x,(top+bed)/2,z),[RIG.LEG*1.75,top-bed,RIG.LEG*1.75]);}
    // Braces cross on every side in two storeys, down to the bed.
    const low=Math.max(...feet.map(f=>f[1]))+2,mid=(low-1)/2;for(let i=0;i<4;i++){const a=feet[i]!,b=feet[(i+1)%4]!;const cross=(y0:number,y1:number,slot:KitSlot,tint:Tint)=>{this.beam(kit,slot,[a[0],y0,a[2]],[b[0],y1,b[2]],.27,tint,8);this.beam(kit,slot,[b[0],y0,b[2]],[a[0],y1,a[2]],.27,tint,8);};
      if(low<-6){cross(low,mid,'rust',[.36,.38,.29]);cross(mid,-1.4,'rust',[.36,.38,.29]);this.beam(kit,'rust',[a[0],mid,a[2]],[b[0],mid,b[2]],.3,[.36,.38,.29],8);}else cross(low,-1.4,'rust',[.36,.38,.29]);this.beam(kit,'enamel',[a[0],-.9,a[2]],[b[0],-.9,b[2]],.3,ORANGE,8);}
    for(let i=0;i<4;i++){const a=feet[i]!,b=feet[(i+1)%4]!,cx=(a[0]+b[0])/2,cz=(a[2]+b[2])/2;/* the side of the landing stays open for boats */if(cz>5)continue;this.beam(kit,'enamel',[a[0],-.8,a[2]],[cx,top-.2,cz],.22,ORANGE,8);this.beam(kit,'enamel',[b[0],-.8,b[2]],[cx,top-.2,cz],.22,ORANGE,8);}
    // The drill goes down in the middle.
    const g=this.w(RIG_TOWER.x,0,RIG_TOWER.z);kit.tube('rust',this.m(RIG_TOWER.x,this.bedAt(g.x,g.z)-1,RIG_TOWER.z),.42,.42,rigFloor(1)-this.bedAt(g.x,g.z)+.6,14,[.40,.37,.32],false);kit.solid(this.m(RIG_TOWER.x,-4,RIG_TOWER.z),[.8,18,.8]);
    for(const x of [-6.6,-1,1.8])kit.tube('enamel',this.m(x,-3.2,17.2),.16,.16,4.4,10,YELLOW);for(const x of [-6.6,1.8]){this.beam(kit,'steel',[x,1.2,13.3],[x,5.4,12.8],.07,STEEL);this.beam(kit,'steel',[x,1.2,17.6],[x,5.4,13],.045,STEEL);}
  }
  private deck(kit:Kit,i:number):void{
    const d=RIG_DECKS[i]!,T=.22,nx=Math.round((d.x1-d.x0)/1.3),nz=Math.round((d.z1-d.z0)/1.3),dx=(d.x1-d.x0)/nx,dz=(d.z1-d.z0)/nz;
    for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){const x=d.x0+a*dx,z=d.z0+b*dz,quad=(y:number,up:boolean)=>kit.quad('steel',(up?[[x,z+dz],[x+dx,z+dz],[x+dx,z],[x,z]]:[[x,z],[x+dx,z],[x+dx,z+dz],[x,z+dz]]).map(([u,v])=>this.w(u!,y,v!)),up?i===3?[.22,.27,.25]:DECK:DARK);quad(d.y,true);quad(d.y-T,false);}
    kit.solid(this.m((d.x0+d.x1)/2,d.y-T/2,(d.z0+d.z1)/2),[d.x1-d.x0,T,d.z1-d.z0]);
    // Seams of the plates, the fascia and girders below.
    for(let a=2;a<nx;a+=2)this.box(kit,'steel',d.x0+a*dx,d.y+.004,(d.z0+d.z1)/2,[.03,.008,d.z1-d.z0],DARK);
    const cx=(d.x0+d.x1)/2,cz=(d.z0+d.z1)/2,w=d.x1-d.x0,l=d.z1-d.z0,h=i?.5:.26;for(const s of [d.z0,d.z1])this.box(kit,'enamel',cx,d.y-h/2-.01,s,[w+.16,h,.14],i===3?WHITE:i?ORANGE:YELLOW);for(const s of [d.x0,d.x1])this.box(kit,'enamel',s,d.y-h/2-.01,cz,[.14,h,l+.16],i===3?WHITE:i?ORANGE:YELLOW);
    if(i){for(let x=d.x0+2.6;x<d.x1-1;x+=2.6)this.box(kit,'steel',x,d.y-T-.14,cz,[.16,.28,l-.2],TEAL);for(let z=d.z0+4;z<d.z1-1;z+=5)this.box(kit,'steel',cx,d.y-T-.2,z,[w-.2,.4,.2],TEAL);}
    // Posts carry the upper decks.
    const posts=i===2?[[-12.4,-12.4],[12.4,-12.4],[-12.4,6.4],[12.4,6.4],[0,6.4]]:i===3?[[-12.4,-12.4],[4.4,-12.4],[-12.4,4.4],[4.4,4.4],[-4,4.4]]:[];for(const [x,z] of posts){const y0=rigFloor(i-1),t=d.y-T-y0;this.box(kit,'enamel',x!,y0+t/2,z!,[.32,t,.32],ORANGE);kit.solid(this.m(x!,y0+t/2,z!),[.32,t,.32]);this.box(kit,'steel',x!,y0+.03,z!,[.56,.06,.56],STEEL);}
    // Railings run round the edge and leave out the ways to the flights. The landing is open to the boats.
    const gaps:Record<RigSide,readonly (readonly [number,number])[]>=i===0?{north:[],south:[[-8,3]],west:[],east:[[15.2,16.8]]}:i===1?{north:[],south:[[.05,2.15]],west:[],east:[[6.05,7.95]]}:i===2?{north:[],south:[],west:[[4.35,6.25]],east:[[-2.55,-.65]]}:{north:[],south:[],west:[[-3.95,-2.05]],east:[]};
    for(const side of ['north','south','east','west'] as const){const flat=side==='north'||side==='south',from=flat?d.x0:d.z0,to=flat?d.x1:d.z1,line=side==='north'?d.z0:side==='south'?d.z1:side==='east'?d.x1:d.x0;let at=from;for(const [a,b] of [...gaps[side],[to,to]] as const){if(a-at>.3)flat?this.rail(kit,at,line,a,line,d.y):this.rail(kit,line,at,line,a,d.y);at=b;}}
  }
  private rail(kit:Kit,x0:number,z0:number,x1:number,z1:number,y:number):void{
    const l=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(l/1.7)),cx=(x0+x1)/2,cz=(z0+z1)/2,flat=Math.abs(x1-x0)>Math.abs(z1-z0),size=(h:number,t:number):V=>flat?[l,h,t]:[t,h,l];for(let i=0;i<=n;i++)this.box(kit,'enamel',x0+(x1-x0)*i/n,y+RIG.RAIL/2,z0+(z1-z0)*i/n,[.05,RIG.RAIL,.05],YELLOW);
    for(const h of [.55,RIG.RAIL])this.box(kit,'enamel',cx,y+h,cz,size(.05,.05),YELLOW);this.box(kit,'enamel',cx,y+.08,cz,size(.15,.02),YELLOW);kit.solid(this.m(cx,y+RIG.RAIL/2,cz),size(RIG.RAIL,.1));
  }
  private stair(kit:Kit,s:(typeof RIG_STAIRS)[number]):void{
    const run=Math.hypot(s.x1-s.x0,s.z1-s.z0),rise=s.y1-s.y0,n=Math.round(rise/.2),dx=(s.x1-s.x0)/run,dz=(s.z1-s.z0)/run,yaw=Math.atan2(dx,dz),base=this.m(s.x0,s.y0,s.z0,yaw),W=RIG.STAIR,deep=run/n,h=rise/n,pitch=-Math.atan2(rise,run),long=Math.hypot(run,rise);
    for(let i=0;i<n;i++){const y=h*(i+1),z=(i+.5)*deep;kit.box('steel',within(base,0,y-.02,z),[W-.06,.04,deep+.02],STEEL);kit.box('enamel',within(base,0,y+.003,z-deep/2+.03),[W-.06,.012,.05],YELLOW);}
    for(const side of [-1,1]){const x=side*(W/2-.02);kit.box('enamel',within(base,x,rise/2-.02,run/2,0,pitch),[.06,.28,long],ORANGE);for(const up of [.55,RIG.RAIL])kit.box('enamel',within(base,x,rise/2+up,run/2,0,pitch),[.05,.05,long],YELLOW);for(let i=0;i<=5;i++)kit.box('enamel',within(base,x,rise*i/5+.5,run*i/5),[.05,1.1,.05],YELLOW);
      // Railings of the flight are as steep as it is.
      const e=.05,c:THREE.Vector3[]=[];for(const u of [x-e,x+e])for(const [z,y] of [[0,-.1],[run,rise-.1],[0,RIG.RAIL],[run,rise+RIG.RAIL]] as const)c.push(new THREE.Vector3(u,y,z).applyMatrix4(base));kit.hull(c);}
    // One slope under the steps: feet glide over it.
    const c:THREE.Vector3[]=[];for(const u of [-W/2,W/2])for(const [z,y] of [[-.12,-.09],[run,rise],[run,rise-.3],[.3,-.09]] as const)c.push(new THREE.Vector3(u,y,z).applyMatrix4(base));kit.hull(c);
    if(s.y0>1&&s.y0<20)for(const k of [.35,.8])this.beam(kit,'steel',[s.x0+dx*run*k,s.y0+rise*k-.2,s.z0+dz*run*k],[s.x0+dx*run*k-(Math.abs(dz)>.5?Math.sign(s.x0)*1.1:0),s.y0+rise*k-1.4,s.z0+dz*run*k-(Math.abs(dx)>.5?1.2:0)],.05,TEAL);
  }
  private pad(kit:Kit,p:(typeof RIG_PADS)[number]):void{const cx=(p.x0+p.x1)/2,cz=(p.z0+p.z1)/2;this.box(kit,'steel',cx,p.y-.06,cz,[p.x1-p.x0,.12,p.z1-p.z0],DECK,true);this.box(kit,'enamel',cx,p.y-.2,cz,[p.x1-p.x0-.1,.16,p.z1-p.z0-.1],ORANGE);for(const side of ['north','south','east','west'] as const){if(p.open.includes(side))continue;const [sx,sz]=SIDE[side];sx?this.rail(kit,sx>0?p.x1-.04:p.x0+.04,p.z0,sx>0?p.x1-.04:p.x0+.04,p.z1,p.y):this.rail(kit,p.x0,sz>0?p.z1-.04:p.z0+.04,p.x1,sz>0?p.z1-.04:p.z0+.04,p.y);}
    const s=Math.sign(cx)*(Math.abs(cx)>10?1:0);if(s){this.beam(kit,'steel',[cx,p.y-.2,p.z0+.2],[s*12.8,p.y-1.7,p.z0+.2],.06,TEAL);this.beam(kit,'steel',[cx,p.y-.2,p.z1-.2],[s*12.8,p.y-1.7,p.z1-.2],.06,TEAL);}}

  /** Walls of sheet outside and paint inside, with the openings of the plan. */
  private room(kit:Kit,r:RigRoom):void{
    const y=rigFloor(r.level),T=.14,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,W=r.x1-r.x0,D=r.z1-r.z0,outer:Tint=r.id==='control'?[.62,.63,.58]:r.id==='cabin'?[.20,.34,.40]:r.id==='generator'?[.50,.38,.12]:[.42,.45,.42],lower:Tint=r.id==='cabin'?[.40,.30,.18]:r.id==='generator'?DARK:TEAL;
    for(const side of ['north','south','east','west'] as const){
      const [sx,sz]=SIDE[side],flat=sz!==0,len=flat?W:D,mid=flat?cx:cz,wall=this.m(flat?cx:sx>0?r.x1:r.x0,y,flat?sz>0?r.z1:r.z0:cz,/* +Z looks out */Math.atan2(sx,sz)),dir=flat?(sz>0?1:-1):sx>0?-1:1,holes=r.openings.filter(o=>o.side===side).map(o=>({...o,u:(o.at-mid)*dir})).sort((a,b)=>a.u-b.u);
      const piece=(u0:number,u1:number,v0:number,v1:number)=>{if(u1-u0<.02||v1-v0<.02)return;const m=within(wall,(u0+u1)/2,(v0+v1)/2,-T/2),size:V=[u1-u0,v1-v0,T];kit.box('enamel',m,size,outer,[0]);kit.solid(m,size);for(let u=Math.ceil((u0+.06)/.36)*.36;u<u1-.06;u+=.36)kit.box('enamel',within(wall,u,(v0+v1)/2,.02),[.13,v1-v0,.045],outer,[0,4,5]);
        const nu=Math.max(1,Math.round((u1-u0)/.9)),split=Math.max(v0,Math.min(v1,1));for(const [a,b,tint] of [[v0,split,lower],[split,v1,PALE]] as const){if(b-a<.02)continue;const nv=Math.max(1,Math.round((b-a)/.9));for(let i=0;i<nu;i++)for(let k=0;k<nv;k++){const p=u0+(u1-u0)*i/nu,q=u0+(u1-u0)*(i+1)/nu,s=a+(b-a)*k/nv,t=a+(b-a)*(k+1)/nv;kit.quad('enamel',[[q,s],[p,s],[p,t],[q,t]].map(([u,v])=>new THREE.Vector3(u,v,-T).applyMatrix4(wall)),tint);}}};
      let at=-len/2;for(const o of holes){piece(at,o.u-o.w/2,0,r.h);piece(o.u-o.w/2,o.u+o.w/2,0,o.y0);piece(o.u-o.w/2,o.u+o.w/2,o.y1,r.h);this.opening(kit,within(wall,o.u,0,-T/2),o);at=o.u+o.w/2;}piece(at,len/2,0,r.h);
      kit.box('enamel',within(wall,0,r.h-.05,.03),[len+.1,.16,.1],WHITE);for(const s of [-1,1])kit.box('enamel',within(wall,s*(len/2-.04),r.h/2,.03),[.12,r.h,.1],WHITE);}
    // Ceiling, roof and lamps.
    const nx=Math.round(W/1.2),nz=Math.round(D/1.2);for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const x0=r.x0+W*i/nx,x1=r.x0+W*(i+1)/nx,z0=r.z0+D*k/nz,z1=r.z0+D*(k+1)/nz;kit.quad('enamel',[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([u,v])=>this.w(u!,y+r.h-.02,v!)),PALE);}
    this.box(kit,'steel',cx,y+r.h+.07,cz,[W+.3,.16,D+.3],[.40,.42,.40],true);
    for(const l of this.lamps)if(l.room===r.id&&l.power>2){this.box(kit,'steel',l.x,y+r.h-.07,l.z,[1.3,.08,.2],STEEL);this.box(kit,l.fused?'enamel':'glow',l.x,y+r.h-.12,l.z,[1.2,.03,.12],l.fused?[.9,.94,.95]:l.color);}
    if(r.id==='generator')this.generator(kit);else if(r.id==='cabin')this.cabin(kit);else if(r.id==='control')this.control(kit);else this.workshop(kit);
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
  private generator(kit:Kit):void{
    const y=rigFloor(1);this.box(kit,'concrete',-7.4,y+.09,-7.6,[4.2,.18,2],[.42,.42,.40]);this.box(kit,'enamel',-8,y+.86,-7.6,[2.4,1.34,1.3],ORANGE);this.box(kit,'enamel',-6.2,y+.72,-7.6,[1.1,1,1],[.24,.31,.32]);kit.solid(this.m(-7.4,y+.76,-7.6),[4,1.52,1.7]);for(let i=0;i<9;i++)this.box(kit,'plastic',-9.05+i*.24,y+1,-6.94,[.12,.8,.02],DARK);
    kit.tube('rust',this.m(-8.6,y+1.5,-7.6),.13,.13,1.7,12,[.42,.36,.31]);kit.tube('steel',this.m(-8.6,y+1.5,-7.6),.2,.2,.08,12,STEEL);this.box(kit,'enamel',-6.2,y+1.42,-7.6,[.7,.42,.5],PALE);for(let i=0;i<3;i++){kit.tube('steel',this.m(-6.4+i*.2,y+1.45,-7.34,0,Math.PI/2),.065,.065,.02,12,DARK);kit.tube('enamel',this.m(-6.4+i*.2,y+1.45,-7.318,0,Math.PI/2),.055,.055,.004,12,[.8,.79,.7]);}
    const p=this.w(-7.6,y+1,-7.6);this.hums.push({x:p.x,y:p.y,z:p.z,kind:'generator'});
    // The fuse box on the north wall, with cables to the floor above.
    this.fuseBox=this.m(-6.2,y+1.45,-10.86);const f=this.fuseBox;kit.box('enamel',within(f,0,0,.04),[.62,.86,.14],[.40,.45,.42]);kit.box('enamel',within(f,-.36,0,.26),[.03,.84,.5],[.44,.50,.46]);kit.box('plastic',within(f,0,-.04,.115),[.44,.5,.02],DARK);for(const s of [-1,1])kit.box('steel',within(f,s*.09,-.04,.135),[.05,.3,.04],[.62,.42,.2]);for(let i=0;i<4;i++)kit.box('enamel',within(f,-.16+i*.1,-.35,.12,0,0,.6),[.045,.1,.01],i%2?DARK:YELLOW);for(const s of [-.18,.18])kit.tube('steel',within(f,s,.42,.04),.03,.03,1.3,8,STEEL);
    for(let i=0;i<4;i++){this.box(kit,'enamel',-9.6+i*.72,y+1,-10.66,[.68,2,.4],[.32,.38,.36]);this.box(kit,'enamel',-9.6+i*.72,y+1.05,-10.45,[.6,1.8,.02],[.40,.46,.43]);for(let k=0;k<2;k++)this.box(kit,'glow',-9.75+i*.72+k*.18,y+1.7,-10.435,[.04,.04,.015],k?[1,.6,.1]:[.1,.9,.3]);}kit.solid(this.m(-8.52,y+1,-10.66),[2.86,2,.42]);
    for(const z of [-5.7,-4.95])kit.tube('enamel',this.m(-10.4,y,z),.3,.3,.9,14,z<-5.2?RED:BLUE);kit.solid(this.m(-10.4,y+.45,-5.32),[.62,.9,1.4]);
  }
  private cabin(kit:Kit):void{
    const y=rigFloor(1);for(const h of [.42,1.5]){this.box(kit,'steel',6,y+h,-10.4,[2.1,.07,.86],STEEL);this.box(kit,'canvas',6,y+h+.12,-10.4,[2.02,.16,.8],[.40,.42,.40]);this.box(kit,'canvas',6.2,y+h+.215,-10.4,[1.55,.05,.82],h<1?[.35,.16,.10]:[.13,.24,.30]);this.box(kit,'canvas',5.2,y+h+.24,-10.4,[.36,.1,.56],[.72,.70,.64]);}for(const x of [4.95,7.05])for(const z of [-10.8,-9.98])this.box(kit,'steel',x,y+1,z,[.06,2,.06],DARK);kit.solid(this.m(6,y+.9,-10.4),[2.16,1.8,.9]);
    this.box(kit,'planks',7.4,y+.74,-6.4,[1.5,.05,.8],WOOD);for(const [x,z] of [[6.75,-6.7],[8.05,-6.7],[6.75,-6.1],[8.05,-6.1]] as const)kit.tube('steel',this.m(x,y,z),.025,.025,.72,7,DARK);kit.solid(this.m(7.4,y+.38,-6.4),[1.5,.76,.8]);kit.tube('enamel',this.m(7.7,y+.77,-6.3),.04,.045,.1,10,RED);this.box(kit,'canvas',7.1,y+.775,-6.45,[.3,.012,.22],[.8,.78,.68],false,.3);for(const x of [6.9,7.9]){kit.tube('steel',this.m(x,y,-7.15),.13,.03,.42,10,DARK);kit.tube('canvas',this.m(x,y+.42,-7.15),.19,.19,.06,14,[.35,.16,.10]);}
    this.box(kit,'enamel',2.36,y+.45,-7.6,[.6,.9,2],[.46,.36,.22]);this.box(kit,'steel',2.38,y+.92,-7.6,[.66,.05,2.06],[.6,.61,.59]);kit.solid(this.m(2.38,y+.47,-7.6),[.66,.94,2.06]);for(const z of [-8.1,-7.85])kit.tube('steel',this.m(2.4,y+.945,z),.1,.1,.012,14,DARK);kit.tube('steel',this.m(2.4,y+.95,-8.1),.11,.11,.16,14,STEEL);this.box(kit,'enamel',2.26,y+2.1,-7.6,[.36,.6,2],[.58,.46,.29]);
    for(let i=0;i<4;i++){this.box(kit,'steel',9.86,y+1.7,-7+i*.4,[.1,.03,.03],STEEL);}this.box(kit,'canvas',9.78,y+1.25,-6.6,[.14,.8,.42],[.70,.28,.06]);kit.tube('enamel',this.m(9.76,y+1.68,-6.2),.15,.1,.14,14,YELLOW);this.box(kit,'canvas',4,y+.006,-6.1,[1.4,.012,.8],[.16,.17,.16]);
  }
  private control(kit:Kit):void{
    const y=rigFloor(2),desk=(x:number,z:number,yaw:number,n:number)=>{const b=this.m(x,y,z,yaw),W=n*1.1;kit.box('enamel',within(b,0,.4,0),[W,.8,.6],[.24,.31,.32]);kit.box('steel',within(b,0,.88,.03,0,.24),[W,.05,.66],[.34,.38,.38]);kit.solid(within(b,0,.5,0),[W,1,.66]);for(let i=0;i<n*5;i++)for(let k=0;k<3;k++){const on=(i*7+k*5)%4===0;kit.box(on?'glow':'plastic',within(b,-W/2+.12+i*.22,.96-k*.04,-.14+k*.16,0,.24),[.05,.03,.05],on?[[1,.3,.1],[.2,1,.4],[1,.75,.2]][(i+k)%3] as unknown as Tint:DARK);}
      for(let i=0;i<n;i++){const u=-W/2+.55+i*1.1;kit.box('plastic',within(b,u,1.22,-.2),[.72,.48,.09],DARK);kit.box('glow',within(b,u,1.22,-.15),[.62,.38,.01],[.02,.16,.18]);for(let k=0;k<5;k++)kit.box('glow',within(b,u-.22+k*.11,1.1+((i*3+k*2)%5)*.03,-.143),[.05,.05+((i+k*3)%5)*.045,.006],[.10,.75,.60]);kit.box('plastic',within(b,u,.97,-.2),[.1,.1,.1],DARK);}};
    desk(-7.4,-10.3,0,3);desk(-10.3,-7.6,Math.PI/2,2);
    for(const [x,z] of [[-7.2,-9.2],[-9.1,-7.6]] as const){kit.tube('steel',this.m(x,y,z),.24,.03,.46,10,DARK);this.box(kit,'canvas',x,y+.5,z,[.5,.1,.5],[.12,.13,.13]);this.box(kit,'canvas',x+(x<-8?.24:0),y+.86,z+(x<-8?0:.24),x<-8?[.08,.6,.46]:[.46,.6,.08],[.12,.13,.13]);kit.solid(this.m(x,y+.28,z),[.42,.56,.42]);}
    // A table with a chart of the well, a cabinet with drawers.
    this.box(kit,'steel',-6.4,y+.86,-7,[1.9,.05,1.1],[.5,.52,.5]);this.box(kit,'canvas',-6.4,y+.89,-7,[1.5,.008,.86],[.72,.70,.60]);for(let i=0;i<6;i++)this.box(kit,'enamel',-6.9+i*.2,y+.896,-7+(i%3)*.08,[.012,.004,.6-(i%4)*.08],i%2?BLUE:RED);for(const [x,z] of [[-7.25,-7.45],[-5.55,-7.45],[-7.25,-6.55],[-5.55,-6.55]] as const)this.box(kit,'steel',x,y+.42,z,[.06,.84,.06],DARK);kit.solid(this.m(-6.4,y+.44,-7),[1.9,.88,1.1]);
    for(let i=0;i<2;i++){this.box(kit,'enamel',-3.36,y+1,-7.4+i*.8,[.46,2,.74],[.30,.36,.35]);for(let k=0;k<5;k++){this.box(kit,'plastic',-3.6,y+.35+k*.34,-7.4+i*.8,[.02,.24,.62],DARK);this.box(kit,'glow',-3.615,y+.35+k*.34,-7.62+i*.8,[.01,.03,.03],k%2?[.1,.9,.3]:[1,.6,.1]);}}kit.solid(this.m(-3.36,y+1,-7),[.5,2,1.56]);
  }
  private workshop(kit:Kit):void{
    const y=rigFloor(2);this.box(kit,'planks',8.2,y+.88,-11,[3.4,.08,.8],WOOD);for(const x of [6.7,8.2,9.7])this.box(kit,'steel',x,y+.42,-11,[.08,.84,.7],DARK);kit.solid(this.m(8.2,y+.46,-11),[3.4,.92,.8]);this.box(kit,'steel',9.3,y+1.02,-10.8,[.3,.2,.24],TEAL);this.box(kit,'steel',9.3,y+1.06,-10.55,[.2,.1,.24],STEEL);kit.tube('steel',this.m(9.3,y+1.03,-10.45,0,Math.PI/2),.02,.02,.24,7,STEEL);
    this.box(kit,'enamel',8.6,y+.86,-6,[1.4,.24,.7],TEAL);this.box(kit,'enamel',8.2,y+.4,-6,[.4,.8,.6],TEAL);this.box(kit,'enamel',9.1,y+.4,-6,[.3,.8,.6],TEAL);kit.tube('steel',this.m(8.2,y+1.1,-6,0,0,-Math.PI/2),.13,.13,.4,14,STEEL);kit.tube('steel',this.m(8.6,y+1.1,-6,0,0,-Math.PI/2),.04,.04,.7,10,STEEL);kit.solid(this.m(8.6,y+.6,-6),[1.5,1.2,.74]);
    for(const h of [.2,.9,1.6])this.box(kit,'steel',11.6,y+h,-8.6,[.6,.04,2.4],STEEL);for(const z of [-9.75,-7.45])for(const x of [11.36,11.84])this.box(kit,'steel',x,y+1,z,[.05,2,.05],DARK);kit.solid(this.m(11.6,y+1,-8.6),[.62,2,2.4]);const rand=randomSource(77);for(const h of [.22,.92,1.62])for(let i=0;i<4;i++){const q=.2+rand()*.24;this.box(kit,rand()<.5?'wood':'plastic',11.6,y+h+q/2,-9.5+i*.6,[.4,q,.36+rand()*.14],[[.44,.36,.24],[.16,.27,.30],[.42,.30,.08]][Math.floor(rand()*3)] as unknown as Tint);}
  }
  private goods(kit:Kit):void{
    for(const g of RIG_GOODS){const y=rigFloor(g.level);kit.solid(this.m(g.x,y+g.h/2,g.z),[g.w,g.h,g.d]);
      if(g.what==='container'){this.box(kit,'enamel',g.x,y+g.h/2,g.z,[g.w-.1,g.h-.1,g.d-.1],BLUE);for(let i=0;i<Math.round(g.w/.3);i++)for(const s of [-1,1])this.box(kit,'enamel',g.x-g.w/2+.2+i*.3,y+g.h/2,g.z+s*(g.d/2-.03),[.14,g.h-.3,.06],[.12,.28,.46]);for(const sx of [-1,1])for(const sz of [-1,1])this.box(kit,'enamel',g.x+sx*(g.w/2-.06),y+g.h/2,g.z+sz*(g.d/2-.06),[.14,g.h,.14],[.09,.20,.34]);for(const s of [-1,1])for(const x of [-.4,.4])kit.tube('steel',this.m(g.x+s*(g.w/2+.02),y+.2,g.z+x),.02,.02,g.h-.4,6,STEEL);}
      else if(g.what==='crate'){const n=Math.max(1,Math.round(g.d/1.3));for(let i=0;i<n;i++){const z=g.z-g.d/2+(i+.5)*g.d/n,d=g.d/n-.06;this.box(kit,'planks',g.x,y+g.h/2,z,[g.w-.08,g.h-.04,d],WOOD);for(const h of [.12,g.h-.12])this.box(kit,'wood',g.x,y+h,z,[g.w,.12,d+.05],[.44,.33,.21]);for(const s of [-1,1])this.box(kit,'wood',g.x+s*(g.w/2-.07),y+g.h/2,z,[.12,g.h,d+.05],[.44,.33,.21]);}}
      else if(g.what==='pipes'){for(let r=0;r<3;r++)for(let i=0;i<6-r;i++)kit.tube(i%3?'rust':'steel',this.m(g.x-g.w/2,y+.16+r*.27,g.z-.62+i*.25+r*.125,0,0,-Math.PI/2),.13,.13,g.w,10,i%3?[.42,.35,.30]:STEEL);for(const s of [-1,1])for(const z of [-.76,.76])this.box(kit,'enamel',g.x+s*1.5,y+.5,g.z+z,[.08,1,.08],YELLOW);}
      else{this.box(kit,'steel',g.x,y+.5,g.z,[g.w,1,g.d],TEAL);this.box(kit,'gravel',g.x,y+1.001,g.z,[g.w-.2,.01,g.d-.2],[.28,.22,.15]);for(const x of [-1.2,1.2]){this.box(kit,'enamel',g.x+x,y+1.25,g.z,[.7,.5,.6],ORANGE);kit.tube('steel',this.m(g.x+x,y+.2,g.z),.05,.05,1,8,STEEL);}for(const s of [-1,1])this.box(kit,'steel',g.x,y+.96,g.z+s*g.d/2,[g.w+.06,.08,.08],YELLOW);}}
    for(const t of RIG_TANKS){const y=rigFloor(1);kit.tube('enamel',this.m(t.x,y+.2,t.z),t.r,t.r,t.h-.4,24,WHITE,false);kit.tube('enamel',this.m(t.x,y+t.h-.2,t.z),t.r,.4,.34,24,WHITE);kit.tube('steel',this.m(t.x,y,t.z),t.r+.06,t.r+.06,.22,24,DARK);for(const h of [1.1,2.2])kit.tube('enamel',this.m(t.x,y+h,t.z),t.r+.02,t.r+.02,.09,24,ORANGE,false);kit.solid(this.m(t.x,y+t.h/2,t.z),[t.r*1.7,t.h,t.r*1.7]);kit.solid(this.m(t.x,y+t.h/2,t.z,Math.PI/4),[t.r*1.7,t.h,t.r*1.7]);}
    // Pipes run under the ceiling of the first deck and along its edge.
    for(const [z,r,c] of [[6.2,.14,RED],[6.6,.1,BLUE],[-3.9,.12,YELLOW]] as const)this.beam(kit,'enamel',[-12.2,rigFloor(2)-.7,z],[12.2,rigFloor(2)-.7,z],r,c,10);this.beam(kit,'rust',[RIG_TOWER.x,rigFloor(1),RIG_TOWER.z],[RIG_TOWER.x,rigFloor(2),RIG_TOWER.z],.3,[.42,.36,.31],14);kit.solid(this.m(RIG_TOWER.x,rigFloor(1)+2.2,RIG_TOWER.z),[.6,4.4,.6]);
  }
  /** Lattice tower over the drill, red and white, with a light on top. */
  private tower(kit:Kit):void{
    const {x,z,half,top}=RIG_TOWER,y0=rigFloor(2),n=8,at=(k:number)=>{const f=k/n;return{y:y0+3+(top-y0-3)*f,h:half*(1-f)+.55*f};};for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){this.beam(kit,'enamel',[x+sx*half,y0,z+sz*half],[x+sx*half,y0+3,z+sz*half],.17,ORANGE,8);kit.solid(this.m(x+sx*half,y0+1.5,z+sz*half),[.36,3,.36]);this.box(kit,'steel',x+sx*half,y0+.04,z+sz*half,[.7,.08,.7],STEEL);}
    for(let k=0;k<n;k++){const a=at(k),b=at(k+1),tint=k%2?WHITE:ORANGE,c=[[-1,-1],[1,-1],[1,1],[-1,1]] as const;for(let i=0;i<4;i++){const p=c[i]!,q=c[(i+1)%4]!;this.beam(kit,'enamel',[x+p[0]*a.h,a.y,z+p[1]*a.h],[x+p[0]*b.h,b.y,z+p[1]*b.h],.11,tint);this.beam(kit,'enamel',[x+p[0]*a.h,a.y,z+p[1]*a.h],[x+q[0]*a.h,a.y,z+q[1]*a.h],.07,tint);this.beam(kit,'enamel',[x+p[0]*a.h,a.y,z+p[1]*a.h],[x+q[0]*b.h,b.y,z+q[1]*b.h],.05,tint);this.beam(kit,'enamel',[x+q[0]*a.h,a.y,z+q[1]*a.h],[x+p[0]*b.h,b.y,z+p[1]*b.h],.05,tint);}}
    this.box(kit,'steel',x,top+.1,z,[1.5,.2,1.5],DARK);this.box(kit,'enamel',x,top+.6,z,[.7,.8,.4],YELLOW);this.beam(kit,'steel',[x,top,z],[x,y0+7,z],.04,DARK);this.box(kit,'enamel',x,y0+6.6,z,[.6,1,.5],YELLOW);kit.tube('steel',this.m(x,y0+.2,z),.11,.11,6,10,STEEL);
    this.box(kit,'steel',x,y0+.12,z,[2.2,.24,2.2],DARK,true);kit.tube('enamel',this.m(x,y0+.24,z),.7,.62,.26,18,YELLOW);kit.solid(this.m(x,y0+1.4,z),[.9,2.6,.9]);kit.tube('glow',this.m(x,top+1.05,z),.13,.13,.26,10,[1,.07,.03]);
    // Winch and drum beside it.
    this.box(kit,'enamel',x,y0+.6,z+1.75,[2,.9,.9],TEAL,true);kit.tube('steel',this.m(x-.8,y0+1.15,z+1.75,0,0,-Math.PI/2),.34,.34,1.6,16,STEEL);
  }
  private crane(kit:Kit):void{
    const {x,z,r}=RIG_CRANE,y=rigFloor(1);kit.tube('enamel',this.m(x,y,z),r,r*.85,5.2,18,YELLOW);kit.solid(this.m(x,y+2.6,z),[r*1.7,5.2,r*1.7]);kit.tube('steel',this.m(x,y+5.2,z),1.05,1.05,.24,20,DARK);this.box(kit,'enamel',x+.2,y+6.2,z-.6,[2,1.7,2.3],YELLOW);this.box(kit,'glass',x+.2,y+6.4,z+.57,[1.7,1,.03],[.4,.52,.54]);this.box(kit,'steel',x+.2,y+5.8,z-2,[1.9,1.1,.8],DARK);
    const a:V=[x+.2,y+5.8,z+.6],b:V=[x+3,y+13.5,z+12];for(const [u,v] of [[-.45,0],[.45,0],[-.3,.6],[.3,.6]] as const)this.beam(kit,'enamel',[a[0]+u,a[1]+v,a[2]],[b[0]+u*.5,b[1]+v*.5,b[2]],.055,YELLOW);const n=9;for(let i=0;i<n;i++){const p=(f:number,s:number,h:number):V=>{const k=1-f*.5;return[a[0]+(b[0]-a[0])*f+s*k,a[1]+(b[1]-a[1])*f+h*k,a[2]+(b[2]-a[2])*f];};this.beam(kit,'enamel',p(i/n,-.45,0),p((i+1)/n,.45,0),.03,YELLOW);this.beam(kit,'enamel',p(i/n,-.45,0),p((i+.5)/n,-.3,.6),.03,YELLOW);this.beam(kit,'enamel',p(i/n,.45,0),p((i+.5)/n,.3,.6),.03,YELLOW);}
    this.beam(kit,'steel',[x+.2,y+8.6,z-1.6],b,.025,DARK);this.beam(kit,'enamel',[x+.2,y+7,z-1.6],[x+.2,y+8.7,z-1.6],.1,YELLOW);this.beam(kit,'steel',b,[b[0],y+3.4,b[2]],.02,DARK);this.box(kit,'enamel',b[0],y+3.1,b[2],[.3,.6,.2],RED);kit.tube('steel',this.m(b[0],y+2.5,b[2]),.05,.05,.35,8,STEEL);
  }
  private flare(kit:Kit):void{const a=RIG_FLARE.from,b=RIG_FLARE.to,n=8,p=(f:number,s:number,h:number):V=>[a[0]+(b[0]-a[0])*f+s*.7071,a[1]+(b[1]-a[1])*f+h,a[2]+(b[2]-a[2])*f+s*.7071];for(const [s,h] of [[-.5,0],[.5,0],[0,.8]] as const)this.beam(kit,'enamel',p(0,s,h),p(1,s*.4,h*.4),.07,ORANGE);for(let i=0;i<n;i++){const k=1-.6*i/n,l=1-.6*(i+1)/n;this.beam(kit,'enamel',p(i/n,-.5*k,0),p((i+1)/n,.5*l,0),.035,WHITE);this.beam(kit,'enamel',p(i/n,-.5*k,0),p((i+1)/n,0,.8*l),.035,WHITE);this.beam(kit,'enamel',p(i/n,.5*k,0),p((i+1)/n,0,.8*l),.035,WHITE);}this.beam(kit,'rust',p(0,0,.3),[b[0],b[1]+.5,b[2]],.09,[.42,.36,.31],9);kit.tube('steel',this.m(b[0],b[1],b[2]),.16,.26,.55,12,DARK);}
  private fittings(kit:Kit):void{
    const top=rigFloor(3);// The landing circle with its letter, lamps round it and a wind sock.
    for(let i=0;i<48;i++){const a=i/48*Math.PI*2,b=(i+1)/48*Math.PI*2,q=(r:number,t:number)=>this.w(-4.2+Math.cos(t)*r,top+.012,-4.2+Math.sin(t)*r);kit.quad('enamel',[q(5.6,b),q(5.6,a),q(5.1,a),q(5.1,b)],YELLOW);}for(const [x,z,w,d] of [[-5.3,-4.2,.5,3.4],[-3.1,-4.2,.5,3.4],[-4.2,-4.2,1.8,.5]] as const)this.box(kit,'enamel',x,top+.01,z,[w,.012,d],WHITE);
    for(let i=0;i<8;i++){const a=(i+.5)/8*Math.PI*2;kit.tube('steel',this.m(-4.2+Math.cos(a)*6.1,top,-4.2+Math.sin(a)*6.1),.1,.08,.06,10,DARK);kit.tube('glow',this.m(-4.2+Math.cos(a)*6.1,top+.06,-4.2+Math.sin(a)*6.1),.06,.05,.05,10,[.2,1,.35]);}
    this.beam(kit,'steel',[-12.6,top,4.6],[-12.6,top+3.6,4.6],.04,STEEL);kit.tube('canvas',this.m(-12.6,top+3.4,4.6,.7,1.35),.24,.1,1.4,12,[.8,.28,.06],false);
    for(const l of this.lamps){if(l.room)continue;if(l.level===3){this.beam(kit,'steel',[l.x,top,l.z],[l.x,l.y+.2,l.z],.06,STEEL);this.box(kit,'steel',l.x,l.y+.16,l.z,[.5,.3,.3],DARK);this.box(kit,'glow',l.x,l.y,l.z,[.42,.03,.22],l.color);}else if(l.level===0||l.y>rigFloor(2)+4){this.box(kit,'steel',l.x,l.y+.12,l.z,[.4,.2,.26],DARK);this.box(kit,'glow',l.x,l.y,l.z,[.32,.04,.2],l.color);if(l.level===0)this.beam(kit,'steel',[l.x,l.y+.2,l.z],[l.x,5.4,l.z-.5],.04,STEEL);else this.beam(kit,'steel',[l.x,rigFloor(2),l.z],[l.x,l.y+.1,l.z],.06,STEEL);}else{this.box(kit,'steel',l.x,l.y+.12,l.z,[.3,.12,.3],DARK);kit.tube('glow',this.m(l.x,l.y-.06,l.z),.08,.11,.14,10,l.color);}}
    // The landing goes down into the water: a boat comes to its side and never under it. Wooden fenders on the outside.
    {const d=RIG_DECKS[0]!,lo=-1.5,hi=d.y-.24,y=(lo+hi)/2,h=hi-lo;for(const [x,z,w,t] of [[(d.x0+d.x1)/2,d.z1-.1,d.x1-d.x0,.2],[(d.x0+d.x1)/2,d.z0+.1,d.x1-d.x0,.2],[d.x0+.1,(d.z0+d.z1)/2,.2,d.z1-d.z0-.4],[d.x1-.1,(d.z0+d.z1)/2,.2,d.z1-d.z0-.4]] as const){this.box(kit,'steel',x,y,z,[w,h,t],DARK);kit.solid(this.m(x,y,z),[w,h,t]);}
      for(let x=d.x0+.5;x<d.x1;x+=1.4)this.box(kit,'enamel',x,y,d.z1+.06,[.24,h,.12],[.09,.09,.10]);for(let z=d.z0+.6;z<d.z1;z+=1.3)this.box(kit,'enamel',d.x0-.06,y,z,[.12,h,.24],[.09,.09,.10]);}
    // Antennas on the corner, lifebuoys, boat fenders and extinguishers.
    this.beam(kit,'steel',[4.5,top,-12.5],[4.5,top+7,-12.5],.05,STEEL);for(const h of [3,4.4,5.8])this.beam(kit,'steel',[3.9,top+h,-12.5],[5.1,top+h,-12.5],.02,STEEL);kit.tube('enamel',this.m(4.5,top+2.2,-12.3,0,1.1),.5,.05,.22,16,WHITE);
    for(const [x,y,z,yaw] of [[-3,rigFloor(1)+.6,12.9,0],[12.9,rigFloor(2)+.6,3.4,Math.PI/2],[-7.4,2,13.28,0]] as const)for(let i=0;i<14;i++){const a=i/14*Math.PI*2;kit.box('enamel',within(this.m(x,y,z,yaw),Math.cos(a)*.3,Math.sin(a)*.3,.08,0,0,a),[.1,.15,.1],i%4<2?ORANGE:WHITE);}
    for(let x=-7.4;x<3;x+=1.7){kit.tube('plastic',this.m(x,.35,18.14),.17,.17,.9,10,[.06,.06,.06]);}for(const x of [-5.4,.6]){kit.tube('steel',this.m(x,1.4,17.6),.09,.09,.34,10,DARK);this.box(kit,'steel',x,1.72,17.6,[.42,.07,.12],DARK);}
    for(const [x,y,z] of [[-8.6,rigFloor(1),-3.82],[2.9,rigFloor(1),-4.82],[-3.5,rigFloor(2),-4.3]] as const){kit.tube('enamel',this.m(x,y+.7,z),.08,.08,.45,12,RED);this.box(kit,'steel',x,y+1.2,z,[.05,.12,.05],DARK);}
    this.boards.push({m:this.m(-7.5,rigFloor(1)+2.55,-3.98),text:'generator',width:1.9},{m:this.m(4,rigFloor(1)+2.55,-4.98),text:'cabin',width:1.6},{m:this.m(-4.6,rigFloor(2)+2.6,-4.48),text:'control',width:1.9},{m:this.m(5.98,rigFloor(2)+2.6,-8.2,-Math.PI/2),text:'workshop',width:1.7},{m:this.m(-6,rigFloor(1)+.25-.52,13.09),text:'name',width:4.4},{m:this.m(13.09,rigFloor(2)-.27,2,Math.PI/2),text:'name',width:4.4},{m:this.m(-13.09,rigFloor(1)-.27,-3,-Math.PI/2),text:'name',width:4.4},{m:within(this.fuseBox,0,.62,.03),text:'fuse',width:.9});
  }

  async dress(library:V4SurfaceLibrary):Promise<void>{const made=await library.apply([this.body,this.leaf],'prop',{value:0});for(const [slot,m] of made){rigMaterial(m,slot);this.material.push(m);}}
  setLanguage(cs:boolean):void{
    const kinds=Object.keys(SIGNS) as (keyof typeof SIGNS)[],W=512,R=64;if(!this.signs){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=R*kinds.length;const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;this.signs={canvas,texture};
      const pos:number[]=[],uv:number[]=[],nor:number[]=[],index:number[]=[];for(const b of this.boards){const row=kinds.indexOf(b.text),n=pos.length/3,h=b.width*R/W/2,f=new THREE.Vector3(0,0,1).transformDirection(b.m);for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){const p=new THREE.Vector3(x*b.width/2,y*h,0).applyMatrix4(b.m);pos.push(p.x,p.y,p.z);nor.push(f.x,f.y,f.z);uv.push((x+1)/2,1-(row+(1-y)/2)/kinds.length);}index.push(n,n+1,n+2,n,n+2,n+3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);const m=new THREE.MeshStandardMaterial({map:texture,name:'Rig signs',roughness:.6,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.12}),mesh=new THREE.Mesh(g,m);mesh.name='Rig signs';mesh.receiveShadow=true;this.root.add(mesh);this.own.push(g,m,texture);}
    const c=this.signs.canvas.getContext('2d')!;kinds.forEach((k,i)=>{const name=k==='name';c.fillStyle=name?'#c4551c':k==='control'?'#173f6b':k==='fuse'?'#8a6410':'#1c3a3a';c.fillRect(0,i*R,W,R);if(!name){c.strokeStyle='#d6dacd';c.lineWidth=3;c.strokeRect(5,i*R+5,W-10,R-10);}c.fillStyle='#f0f0e4';c.font="700 38px 'Barlow Condensed',sans-serif";c.textAlign='center';c.textBaseline='middle';c.fillText(SIGNS[k][cs?1:0],W/2,i*R+R/2+2,W-36);});this.signs.texture.needsUpdate=true;
  }
  openGate(open:boolean):void{this.leaf.visible=!open;}
  gateSolid():CollisionBox[]{const k=new Kit();k.solid(within(this.gate,0,1.1,0),[RIG.DOOR,2.2,.16]);return k.solids;}
  /** Lamps beside the fuse and the reader. */
  signal(fuse:boolean,door:'shut'|'ready'|'open'):void{this.lights.fuse.color.setHex(fuse?0x2cff5a:0x5a0c06);this.lights.door.color.setHex(door==='open'?0x2cff5a:door==='ready'?0x3a9cff:0x5a0c06);}
  show(eye:THREE.Vector3,zoom=1):void{showKit(this.body,eye.x,eye.z,zoom);this.flames.rotation.y=Math.atan2(eye.x-this.flames.position.x,eye.z-this.flames.position.z)+.4;}
  dispose():void{this.root.removeFromParent();this.root.traverse(o=>{if(o instanceof THREE.BatchedMesh)o.dispose();else if(o instanceof THREE.Mesh)(o.geometry as THREE.BufferGeometry).dispose();});for(const m of [...this.material,...this.own])m.dispose();}
}
const SIGNS={name:['TIDELAND OFFSHORE · SKERRY 2','TIDELAND OFFSHORE · SKERRY 2'],generator:['GENERATOR','GENERÁTOR'],cabin:['CREW CABIN','KAJUTA POSÁDKY'],control:['CONTROL ROOM','VELÍN'],workshop:['WORKSHOP','DÍLNA'],fuse:['CONTROL ROOM FUSE','POJISTKA VELÍNU']} as const;
