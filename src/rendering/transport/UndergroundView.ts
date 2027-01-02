import * as THREE from 'three';
import {LineMaterial} from 'three/examples/jsm/lines/LineMaterial.js';
import {LineSegments2} from 'three/examples/jsm/lines/LineSegments2.js';
import {LineSegmentsGeometry} from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import type {Vec3} from '../../core/types';
import {sidingAt,transportLayers,type RailLine,type TransportPlan} from '../../world/transport';
import {LAB,LAB_DIRS,labWorld,type Lab,type LabRoomKind} from '../../world/labPlan';
import {below} from './underMaterial';
const ROOM:Readonly<Record<LabRoomKind,readonly [cs:string,en:string]>>={pool:['vstup · bazén','entrance · pool'],corridor:['chodba','corridor'],research:['výzkum','research'],technical:['strojovna','pump room'],store:['sklad','store'],living:['ubytování','quarters'],service:['šachta','service room'],stairs:['schodiště','stairs'],landing:['schodiště','stairs']};

/** How the ground is drawn while somebody flies: as in the game, see-through, or not at all. */
export type GroundLook='solid'|'glass'|'hidden';
export const GROUND_LOOKS:readonly GroundLook[]=['solid','glass','hidden'];
/** Colours of the map of the island. */
const METRO=0x8fc4ea,OPEN=0xf4f1e4,LINK=0xe9c77b;
const BACKDROP=new THREE.Color(0x14212b);
export interface UndergroundHost{
  /** Sky, sea and mountains on the horizon. */sky():readonly THREE.Object3D[];
  readonly scene:THREE.Scene;readonly camera:THREE.PerspectiveCamera;readonly ground:readonly THREE.Mesh[];
  /** Everything that grows, lies or flows on the ground; it goes with it. */surface():readonly THREE.Object3D[];/** Parts of `surface` that stay. */keep():readonly THREE.Object3D[];
  /** Built spaces below the ground: tunnels, halls and caves. */spaces():readonly THREE.Object3D[];
  readonly plan:TransportPlan|null;places():readonly {id:string;kind:number}[];heightAt(x:number,z:number):number;readonly labs?:readonly Lab[];language():'cs'|'en';
}
/** Pieces of the line as pairs of points, and whether each lies below the ground. The same points the trains run on and the map draws. */
export function lineMarks(line:RailLine):{points:Vec3[];under:boolean[]}{
  const n=line.points.length,points:Vec3[]=[],under:boolean[]=[],add=(i:number,shift:(i:number)=>number)=>{const at=(k:number)=>{const j=((k%n)+n)%n,p=line.points[j]!,a=line.points[(j-1+n)%n]!,b=line.points[(j+1)%n]!,l=Math.hypot(b.x-a.x,b.z-a.z)||1,d=shift(j);return{x:p.x-(b.z-a.z)/l*d,y:p.y+1.2,z:p.z+(b.x-a.x)/l*d};};points.push(at(i),at(i+1));under.push(line.bed[((i%n)+n)%n]==='tunnel');};
  const step=line.length/n;for(let i=0;i<n;i++)add(i,()=>0);line.sidings.forEach((s,k)=>{const from=Math.round(s.from/step),long=((Math.round(s.to/step)-from)%n+n)%n;for(let i=from;i<from+long;i++)add(i,j=>sidingAt(line,j*step,k));});return{points,under};
}
/**
 * Looking at the railway through the ground, for flying only. Tunnels are built to be seen from inside, so from outside each gets a
 * thin see-through shell on the back of its walls; the inside, the tracks, halls and trains show through it. Nothing of this exists before it is first
 * needed, and leaving it gives everything back as it was.
 */
export class UndergroundView{
  ground:GroundLook='solid';marks=false;
  /** The view is on: draw everything below the ground, however far. */open=false;/** The eye is in the soil, outside every tunnel. */buried=false;/** Sky, sea and far mountains give way to a dark backdrop, as on the map of the metro. */get plain():boolean{return this.open&&!this.wet&&(this.buried||this.look!=='solid');}/** The eye is below the sea, in the water or in the soil under its bed: the water stays round it. */wet=false;private wasPlain=false;private background:THREE.Scene['background']=null;
  private look:GroundLook='solid';private readonly shells:THREE.Mesh[]=[];private shellMaterial:THREE.MeshBasicMaterial|null=null;private hidden=new Set<THREE.Object3D>();private again=0;
  private signs:THREE.Group|null=null;private language='';private readonly own:{dispose():unknown}[]=[];private readonly lineMaterials:LineMaterial[]=[];private far=0;
  constructor(private readonly host:UndergroundHost){}
  /** Things of the surface that are out of the picture now. */
  get covered():number{return this.hidden.size;}
  cycle():GroundLook{return this.ground=GROUND_LOOKS[(GROUND_LOOKS.indexOf(this.ground)+1)%GROUND_LOOKS.length]!;}
  /** Before the picture is drawn. `deep` is the depth inside a tunnel or cave, −1 outside. */
  update(flying:boolean,deep:number,dt:number,trains:readonly Vec3[]):void{
    const {camera}=this.host,eye=camera.position;const land=flying?this.host.heightAt(eye.x,eye.z):0;this.buried=flying&&deep<0&&land-eye.y>.3;this.wet=flying&&deep<0&&land<-.5&&eye.y<-.3;const look=flying?this.ground:'solid',open=flying&&(look!=='solid'||this.marks||this.buried);
    if(open!==this.open){this.open=open;if(open){this.far=camera.far;camera.far=3200;}else camera.far=this.far;camera.updateProjectionMatrix();if(open&&!this.built)this.buildShells();for(const s of this.shells)s.visible=open;}
    // Light of its own only for an eye outside; inside, a tunnel is as dark as in the game.
    below.look.value=open&&deep<0?1:0;const drawn:GroundLook=look==='glass'||!this.buried?look:'hidden';if(drawn!==this.drawn)this.drawGround(drawn);this.look=look;
    if(drawn!=='solid'&&(this.again-=dt)<=0){this.again=2;this.clearSurface();}else if(drawn==='solid'&&this.hidden.size){for(const o of this.hidden)o.layers.enable(0);this.hidden.clear();}
    if(this.plain!==this.wasPlain){this.wasPlain=this.plain;const {scene}=this.host;if(this.plain){this.background=scene.background;scene.background=BACKDROP;}else scene.background=this.background;for(const o of this.host.sky())o.traverse(p=>this.plain?p.layers.disable(0):p.layers.enable(0));}
    const marks=flying&&this.marks;if(marks)this.drawMarks(trains);if(this.signs)this.signs.visible=marks;
  }
  private drawn:GroundLook='solid';private readonly solid=new Map<THREE.Mesh,THREE.Material|THREE.Material[]>();private glassMaterial:THREE.MeshLambertMaterial|null=null;
  /** From below the island is not drawn at all, and the see-through ground has a plain material of its own: the shader of the ground never changes, so nothing is compiled in flight. */
  private drawGround(look:GroundLook):void{
    this.drawn=look;this.again=0;for(const mesh of this.host.ground){if(look==='hidden')mesh.layers.disable(0);else mesh.layers.enable(0);
      if(look==='glass'){if(!this.solid.has(mesh))this.solid.set(mesh,mesh.material);mesh.material=this.glass();}else{const own=this.solid.get(mesh);if(own){/* pictures of the ground may have come meanwhile */if(mesh.material===this.glassMaterial)mesh.material=own;this.solid.delete(mesh);}}}
  }
  private glass():THREE.MeshLambertMaterial{if(!this.glassMaterial)this.own.push(this.glassMaterial=new THREE.MeshLambertMaterial({name:'Ground seen through',color:0x6d7a55,side:THREE.DoubleSide,transparent:true,opacity:.2,depthWrite:false}));return this.glassMaterial;}
  private shellLook():THREE.MeshBasicMaterial{if(!this.shellMaterial)this.own.push(this.shellMaterial=new THREE.MeshBasicMaterial({name:'Tunnel seen from outside',color:0x7fa9b8,side:THREE.BackSide,transparent:true,opacity:.34,depthWrite:false}));return this.shellMaterial;}
  /** One small thing with each material of this view, so that its shaders are ready before somebody flies below the ground. */
  prepare(parent:THREE.Object3D):THREE.Object3D{const g=new THREE.Group(),shape=new THREE.PlaneGeometry(.01,.01);this.own.push(shape);g.name='Materials of the view below the ground';g.visible=false;for(const m of [this.glass(),this.shellLook()])g.add(new THREE.Mesh(shape,m));parent.add(this.ahead=g);return g;}
  private ahead:THREE.Object3D|null=null;private built=false;
  /** By layers, so that the own rules of trees and grass about what is near stay as they are. */
  private clearSurface():void{const keep=new Set<THREE.Object3D>([...this.host.ground,...this.host.keep()]),walk=(o:THREE.Object3D)=>{if(keep.has(o))return;if(o.layers.isEnabled(0)&&!(o instanceof THREE.Light)){o.layers.disable(0);this.hidden.add(o);}o.children.forEach(walk);};for(const o of this.host.surface())o.children.forEach(walk);}
  private buildShells():void{
    const m=this.shellLook();this.built=true;
    const walls:THREE.Mesh[]=[];for(const space of this.host.spaces())this.wallsOf(space,walls);this.clad(walls,m);
  }
  private wallsOf(space:THREE.Object3D,walls:THREE.Mesh[]):void{space.traverse(o=>{if(o instanceof THREE.Mesh&&!(o instanceof THREE.InstancedMesh)&&/concrete|stone|enamel/.test(((o.material as THREE.Material).name+o.name).toLowerCase())&&o.name!=='Tunnel shell')walls.push(o);});}
  /** A section of the deep metro was built, or goes. */
  section(root:THREE.Object3D,there:boolean):void{if(!this.built)return;if(there){const walls:THREE.Mesh[]=[];this.wallsOf(root,walls);this.clad(walls,this.shellLook());return;}const gone=new Set<THREE.Object3D>();root.traverse(o=>gone.add(o));for(let i=this.shells.length-1;i>=0;i--)if(gone.has(this.shells[i]!))this.shells.splice(i,1);}
  private clad(walls:readonly THREE.Mesh[],m:THREE.Material):void{
    for(const wall of walls){const shell=new THREE.Mesh(wall.geometry as THREE.BufferGeometry,m);shell.name='Tunnel shell';shell.renderOrder=2;shell.visible=this.open;this.shells.push(shell);wall.add(shell);}
  }
  /** Names of the rooms, the pool as the way in, and every joint between two rooms; a locked one says so. */
  private markLab(g:THREE.Group,lab:Lab,language:'cs'|'en'):void{
    const cs=language==='cs',top=lab.rooms.some(r=>r.level)?LAB.LEVEL:0,roof=labWorld(lab,0,top+LAB.HIGH+2.4,0);g.add(this.label(cs?'Laboratoř':'Laboratory',`${cs?'pod hladinou':'below the surface'} · −${Math.round(-lab.floor)} m`,true,roof.x,roof.y,roof.z));
    for(const r of lab.rooms){const x=r.gx*LAB.PITCH,z=r.gz*LAB.PITCH,y=r.level*LAB.LEVEL,p=labWorld(lab,x,y+(r.kind==='pool'?.2:1.5),z),s=this.label(ROOM[r.kind][cs?0:1],'',r.kind!=='pool',p.x,p.y,p.z,.62);s.userData.near=70;g.add(s);
      for(const d of r.doors){if(d.to<r.id)continue;const [dx,dz]=LAB_DIRS[d.dir]!,q=labWorld(lab,x+dx*LAB.PITCH/2,y+1.1,z+dz*LAB.PITCH/2),joint=this.label(d.locked?(cs?'zámek na kartu':'card lock'):cs?'spoj':'joint','',!d.locked,q.x,q.y,q.z,.40);joint.userData.near=34;g.add(joint);}}
  }
  private readonly dots:THREE.Sprite[]=[];private dotTexture:THREE.Texture|null=null;
  /** The line, the ways down, the names of the stops and a dot for each engine, over everything. */
  private drawMarks(trains:readonly Vec3[]):void{
    const {plan,camera}=this.host,line=plan?.rail,labs=this.host.labs??[];if(!line&&!labs.length)return;const language=this.host.language();
    if(!this.signs||this.language!==language){this.dropSigns();const g=this.signs=new THREE.Group();g.name='Underground marks';this.language=language;
      for(const lab of labs)this.markLab(g,lab,language);
      if(line&&plan){const rail=transportLayers(plan,this.host.places(),(x,z)=>this.host.heightAt(x,z)).rail!,{points,under}=lineMarks(line),pieces=(test:(i:number)=>boolean)=>points.flatMap((p,i)=>test(i>>1)?[p.x,p.y,p.z]:[]);
      const links=rail.stops.flatMap(s=>{const stop=line.stops.find(q=>q.id===s.id),e=stop?.entrance;if(!e)return[];const p=line.points[Math.round(s.at/(line.length/line.points.length))%line.points.length]!;return[p.x,p.y+1.2,p.z,e.x,p.y+1.2,e.z,e.x,p.y+1.2,e.z,e.x,e.y+3,e.z];});
      const add=(at:number[],color:number,width:number,order:number)=>{if(!at.length)return;const geometry=new LineSegmentsGeometry().setPositions(at),material=new LineMaterial({color,linewidth:width,depthTest:false,transparent:true,fog:false});const mesh=new LineSegments2(geometry,material);mesh.renderOrder=order;mesh.frustumCulled=false;mesh.name='Line of the railway';g.add(mesh);this.lineMaterials.push(material);this.own.push(geometry,material);};
      const deep=pieces(i=>under[i]!),open=pieces(i=>!under[i]);add([...deep,...open],0x10202a,8,900);add(open,OPEN,3,901);add(deep,METRO,5,902);add(links,LINK,2.5,903);
      for(const s of rail.stops){const stop=line.stops.find(q=>q.id===s.id)!,p=line.points[Math.round(s.at/(line.length/line.points.length))%line.points.length]!;g.add(this.label(s.name[language],s.under?`metro · −${Math.round(s.depth)} m`:language==='cs'?'zastávka':'stop',s.under,p.x,p.y+(s.under?7.5:9),p.z));if(stop.entrance)g.add(this.label(language==='cs'?'vchod':'entrance','',true,stop.entrance.x,stop.entrance.y+7,stop.entrance.z,.6));}
      }this.host.scene.add(g);}
    const w=typeof innerWidth==='number'?innerWidth:1280,h=typeof innerHeight==='number'?innerHeight:720;for(const m of this.lineMaterials)m.resolution.set(w,h);
    while(this.dots.length<trains.length){this.dotTexture??=this.paint(64,64,c=>{c.beginPath();c.arc(32,32,24,0,7);c.fillStyle='#e0713c';c.fill();c.lineWidth=6;c.strokeStyle='#10202a';c.stroke();});const dot=new THREE.Sprite(this.sprite(this.dotTexture));dot.renderOrder=905;dot.name='Engine';this.dots.push(dot);this.signs.add(dot);}
    const size=Math.tan(camera.fov*Math.PI/360)*2;this.dots.forEach((dot,i)=>{const t=trains[i];dot.visible=!!t;if(t){dot.position.set(t.x,t.y+2,t.z);dot.scale.setScalar(size*.024);}});for(const o of this.signs.children)if(o.userData.high){o.visible=!o.userData.close||o.position.distanceTo(camera.position)<(o.userData.near??220);o.scale.set(size*o.userData.high*o.userData.wide,size*o.userData.high,1);}
  }
  /** The names of the other language go with everything only they used; the picture of the engine stays. */
  private dropSigns():void{
    if(!this.signs)return;const gone=new Set<{dispose():unknown}>();for(const o of this.signs.children)if(o instanceof THREE.Sprite){gone.add(o.material);if(o.material.map&&o.material.map!==this.dotTexture)gone.add(o.material.map);}else if(o instanceof THREE.Mesh){gone.add(o.geometry as THREE.BufferGeometry);gone.add(o.material as THREE.Material);}
    for(const o of gone){o.dispose();const at=this.own.indexOf(o);if(at>=0)this.own.splice(at,1);}this.signs.removeFromParent();this.signs=null;this.dots.length=0;this.lineMaterials.length=0;
  }
  private sprite(map:THREE.Texture):THREE.SpriteMaterial{const m=new THREE.SpriteMaterial({map,depthTest:false,transparent:true,sizeAttenuation:false,fog:false});this.own.push(m);return m;}
  private paint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void):THREE.Texture{const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d')!);const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;this.own.push(t);return t;}
  private label(name:string,note:string,under:boolean,x:number,y:number,z:number,scale=1):THREE.Sprite{
    const W=512,H=note?128:84,texture=this.paint(W,H,c=>{const font=(size:number)=>`600 ${size}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;let size=54;do c.font=font(size);while(c.measureText(name).width>W-40&&--size>20);const wide=Math.max(c.measureText(name).width,note?190:0)+36;c.fillStyle=under?'#1d4256':'#d9d3bd';c.beginPath();c.roundRect((W-wide)/2,3,wide,H-6,12);c.fill();c.lineWidth=4;c.strokeStyle='#10202a';c.stroke();c.textAlign='center';c.textBaseline='middle';c.fillStyle=under?'#f2ecd9':'#23221e';c.fillText(name,W/2,note?46:H/2+2);if(note){c.font=font(32);c.fillStyle=under?'#d8b04a':'#8c3b26';c.fillText(note,W/2,96);}});
    const s=new THREE.Sprite(this.sprite(texture));s.name=`Name · ${name}`;s.position.set(x,y,z);s.center.set(.5,0);s.renderOrder=910;s.userData.high=.072*(H/128)*scale;s.userData.wide=W/H;s.userData.close=!note;return s;
  }
  dispose():void{if(this.drawn!=='solid')this.drawGround('solid');this.ahead?.removeFromParent();if(this.wasPlain){this.host.scene.background=this.background;for(const o of this.host.sky())o.traverse(p=>p.layers.enable(0));}for(const o of this.hidden)o.layers.enable(0);this.hidden.clear();below.look.value=0;if(this.open)this.host.camera.far=this.far;this.signs?.removeFromParent();for(const s of this.shells)s.removeFromParent();for(const o of this.own)o.dispose();}
}
