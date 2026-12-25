import * as THREE from 'three';
import type {CollisionBox} from '../../physics/PhysicsWorld';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import type {Cave} from '../../world/caves';
import {Kit,frame,within} from '../transport/kit';
import {gravelMaterial,underMaterial} from '../transport/underMaterial';
import {caveSkin,type CaveSkin} from './caveShape';

type Tint=readonly [number,number,number];
const TIMBER:Tint=[.50,.44,.36],OLD:Tint=[.40,.37,.33],RUSTY:Tint=[.34,.27,.22];
export interface CaveLoot{id:string;x:number;y:number;z:number;yaw:number}
/** Caves and mines of an island: rock skins, timber, lamps and the solids that belong to them. */
export class IslandCaves{
  readonly root=new THREE.Group();readonly solids:CollisionBox[];readonly underSolids:CollisionBox[];/** Rock as triangles for physics. */readonly skins:{positions:Float32Array;indices:Uint32Array}[]=[];readonly loot:CaveLoot[]=[];readonly triangles:number;
  private readonly parts:{cave:Cave;under:THREE.Group}[]=[];private readonly open:THREE.Group[]=[];private readonly own:(THREE.BufferGeometry|THREE.Material)[]=[];
  constructor(readonly caves:readonly Cave[],heightAt:(x:number,z:number)=>number){
    this.root.name='Island caves';const solids:CollisionBox[]=[],below:CollisionBox[]=[];let triangles=0;
    for(const cave of caves){const open=new Kit(),under=new Kit(),skin=caveSkin(cave,heightAt);under.light=lightOf(cave);furnish(cave,open,under,this.loot);solids.push(...open.solids);below.push(...under.solids);this.skins.push({positions:skin.positions,indices:Uint32Array.from([...skin.inside,...skin.outside])});triangles+=(skin.inside.length+skin.outside.length)/3+open.triangles+under.triangles;
      const group=under.build(`${cave.id}-in`),front=open.build(`${cave.id}-out`);group.add(rock(skin,skin.inside,`${cave.id}-in`,cave,true));front.add(rock(skin,skin.outside,`${cave.id}-out`,cave,false));this.parts.push({cave,under:group});this.open.push(front);this.root.add(group,front);}
    this.solids=solids;this.underSolids=below;this.triangles=triangles;
  }
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{
    for(const [slot,m] of await library.apply(this.open,'prop',wetness)){this.own.push(m);if(slot==='gravel')gravelMaterial(m);}
    for(const [slot,m] of await library.apply(this.parts.map(p=>p.under),'prop',{value:0})){this.own.push(m);if(slot==='gravel')gravelMaterial(m);underMaterial(m,slot==='glow');}
    this.root.traverse(o=>{if(o instanceof THREE.Mesh)this.own.push(o.geometry as THREE.BufferGeometry);});for(const p of this.parts)p.under.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=o.receiveShadow=false;});
  }
  /** Draws the inside only when somebody can look into it. */
  show(camera:{x:number;z:number}):void{for(const p of this.parts)p.under.visible=Math.hypot(p.cave.mouth.x-camera.x,p.cave.mouth.z-camera.z)<120;}
  dispose():void{this.root.removeFromParent();for(const thing of this.own)thing.dispose();}
}
/** Daylight from the entrance, a trace of light everywhere and the lamp in the large chamber. */
function lightOf(cave:Cave):NonNullable<Kit['light']>{const m=cave.mouth,s=Math.sin(m.out),c=Math.cos(m.out);return(p,n)=>{let v=.016;for(const l of cave.lamps){const x=l.x-p.x,y=l.y-p.y,z=l.z-p.z,d=Math.sqrt(x*x+y*y+z*z)+.01,face=Math.max(0,(x*n.x+y*n.y+z*n.z)/d);v+=(.3+.7*face)*1.15/(1+d*d*.28)*Math.max(0,1-d/12);}
  const deep=Math.max(0,-((p.x-m.x)*s+(p.z-m.z)*c)),day=Math.exp(-Math.max(0,Math.hypot(p.x-m.x,p.z-m.z)-1)/6)*(.75+.25*Math.max(0,n.x*s+n.z*c))*(deep>0||p.y>m.y-1?1:.6);return[v+day*.34,v*.84+day*.37,v*.58+day*.40];};}
function rock(skin:CaveSkin,index:readonly number[],name:string,cave:Cave,inside:boolean):THREE.Mesh{
  // Each face takes its picture from the side it looks to; corners are shared again where they agree.
  const pos:number[]=[],nor:number[]=[],uv:number[]=[],col:number[]=[],out:number[]=[],seen=new Map<number,number>(),{positions:p,normals:q}=skin;
  for(let f=0;f<index.length;f+=3){const t=[index[f]!,index[f+1]!,index[f+2]!];let x=0,y=0,z=0;for(const v of t){x+=q[v*3]!;y+=q[v*3+1]!;z+=q[v*3+2]!;}const axis=Math.abs(y)>=Math.abs(x)&&Math.abs(y)>=Math.abs(z)?1:Math.abs(x)>Math.abs(z)?0:2;
    for(const v of t){const key=v*3+axis;let at=seen.get(key);if(at===undefined){at=pos.length/3;seen.set(key,at);const X=p[v*3]!,Y=p[v*3+1]!,Z=p[v*3+2]!;pos.push(X,Y,Z);nor.push(q[v*3]!,q[v*3+1]!,q[v*3+2]!);uv.push(axis===0?Z:X,axis===1?Z:Y);const w=.82+Math.sin(X*.9+Z*.6)*Math.sin(Y*1.1+Z*.8)*.14,warm=cave.kind==='mine'?.94:.88,up=q[v*3+1]!;if(inside){const f=up>.75?.74:1;col.push(w*f,w*f*(.94+warm*.04),w*f*warm);}else{/* the open rock is weathered: dark in the hollows, mossy where rain stays */const moss=Math.max(0,Math.min(1,(up-.35)*1.6+Math.sin(X*1.7+Z*2.1)*.35)),d=.50*w;col.push(d*(1-moss*.30),d*(.98-moss*.10),d*(.92-moss*.48));}}out.push(at);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(out);
  if(inside){const light=lightOf(cave),bake=new Float32Array(pos.length),a=new THREE.Vector3(),b=new THREE.Vector3();for(let i=0;i<pos.length;i+=3)bake.set(light(a.fromArray(pos,i),b.fromArray(nor,i)),i);g.setAttribute('bake',new THREE.BufferAttribute(bake,3));}
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial());mesh.name=`${name}__lod0__stone`;mesh.castShadow=mesh.receiveShadow=!inside;mesh.matrixAutoUpdate=false;return mesh;
}
function furnish(cave:Cave,open:Kit,under:Kit,loot:CaveLoot[]):void{
  const mine=cave.kind==='mine',set=(kit:Kit,m:THREE.Matrix4,half:number,top:number,tint:Tint)=>{for(const side of [-1,1]){const post=within(m,side*(half-.16),top/2,0,0,0,side*.045);kit.box('wood',post,[.24,top+.2,.24],tint);kit.solid(post,[.24,top+.2,.24]);}const beam=within(m,0,top+.05,0);kit.box('wood',beam,[half*2+.5,.26,.28],tint);kit.solid(beam,[half*2+.5,.26,.28]);};
  const m0=frame(cave.mouth.x,cave.mouth.y,cave.mouth.z,cave.mouth.out);
  if(mine){const f=cave.runs[0]!.find(p=>p.reach>=0)!;set(open,within(m0,0,-.08,.72),f.half-.05,2.45,TIMBER);
    for(const run of cave.runs){for(let i=3;i<run.length-4;i+=2){const p=run[i]!,q=run[i+1]!;if(p.reach<2||run!==cave.runs[0]&&i<4)continue;set(under,frame(p.x,p.y-.06,p.z,Math.atan2(q.x-p.x,q.z-p.z)),p.half+.02,p.top-.52,i%4===3?TIMBER:OLD);}}
    // Narrow rails from the entrance to the large chamber, with the last cart still on them.
    const way=cave.runs[0]!.filter(p=>p.reach>=0).slice(0,-2);for(let i=1;i<way.length;i++){const a=way[i-1]!,b=way[i]!,yaw=Math.atan2(b.x-a.x,b.z-a.z),pitch=-Math.atan2(b.y-a.y,2),m=frame((a.x+b.x)/2,(a.y+b.y)/2+.05,(a.z+b.z)/2,yaw,pitch);for(const side of [-.36,.36])under.box('steel',within(m,side,.06,0),[.05,.08,2.06],RUSTY);for(const z of [-.66,0,.66])under.box('wood',within(m,0,0,z),[1.05,.08,.17],OLD);}
    const a=way.at(-2)!,b=way.at(-1)!,cart=frame(b.x,b.y+.14,b.z,Math.atan2(b.x-a.x,b.z-a.z));for(const x of [-.36,.36])for(const z of [-.36,.36])under.tube('steel',within(cart,x-.04,.16,z,0,0,-Math.PI/2),.15,.15,.08,10,RUSTY);under.box('steel',within(cart,0,.3,0),[.7,.1,1.25],RUSTY);for(const x of [-.42,.42])under.box('steel',within(cart,x,.66,0,0,0,-Math.sign(x)*.14),[.06,.7,1.3],RUSTY);for(const z of [-.64,.64])under.box('steel',within(cart,0,.66,z),[.9,.7,.06],RUSTY);under.box('gravel',within(cart,0,.78,0),[.84,.2,1.2],[.5,.47,.43]);under.solid(within(cart,0,.55,0),[.95,1.1,1.36]);
    // A blind gallery is closed with crossed boards, so nobody looks for a way on.
    for(const e of cave.ends.slice(1)){const m=frame(e.x,e.y,e.z,e.yaw);for(const [y,r] of [[.75,.32],[1.15,-.28],[1.6,.06]] as const)under.box('planks',within(m,0,y,.1,0,0,r),[2.4,.2,.05],OLD);}
  }else for(const run of cave.runs)for(let i=5;i<run.length-1;i++){const p=run[i]!,q=run[i+1]!,yaw=Math.atan2(q.x-p.x,q.z-p.z),r=Math.abs(Math.sin(p.x*12.9+p.z*78.2)*43758.5)%1,side=r<.5?-1:1,off=p.half-.42,m=within(frame(p.x,p.y,p.z,yaw),side*off,0,(r-.5)*1.2),long=.5+r*1.1;
      if(r>.25){const rise=p.top*(1-Math.pow(off/p.half,3)*.55);under.tube('stone',within(m,-side*.25,rise-long+.35,0),.015,.10+r*.09,long,7,[.78,.75,.68]);}if(r<.62&&p.half>1.7){under.tube('stone',within(m,0,-.12,0),.13+r*.12,.025,.35+r*1.1,7,[.74,.71,.64]);under.solid(within(m,0,.2,0),[.22,.6,.22]);}}
  for(const l of cave.lamps){const m=frame(l.x,l.y,l.z,cave.mouth.out);under.tube('steel',within(m,0,.12,0),.012,.012,1.2,5,RUSTY);under.tube('steel',within(m,0,.1,0),.11,.05,.08,10,RUSTY);under.tube('glow',within(m,0,-.14,0),.075,.075,.24,10);under.tube('steel',within(m,0,-.2,0),.1,.1,.06,10,RUSTY);}
  cave.loot.forEach((s,i)=>loot.push({id:`${cave.id}-${i}-${s.kind}`,x:s.x,y:s.y,z:s.z,yaw:s.yaw}));
}
