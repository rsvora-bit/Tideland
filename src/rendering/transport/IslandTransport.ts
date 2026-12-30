import * as THREE from 'three';
import type {CollisionBox} from '../../physics/PhysicsWorld';
import {stopName,type RailStop,type TransportPlan} from '../../world/transport';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {poiName} from '../../crafting/craftingGuidance';
import {snowHold} from '../snowCover';
import {Kit,showKit} from './kit';
import {buildRailWorks,type RailWorks} from './railWorks';
import {boardMaterial,gravelMaterial,underMaterial} from './underMaterial';
import {crossingShapes} from './crossing';
import {deckMaterial,roadDecks} from './deckMaterial';
import {bridgeRise,buildRoadWorks,type RoadSide,type RoadWorks} from './roadWorks';

export type TransportLanguage='cs'|'en';
const SHORT:Record<TransportLanguage,(name:string)=>string>={cs:name=>name,en:name=>name};
/** Everything built along the roads of revision 12: pictures in few meshes, exact solids, signs in the language of the player. */
export class IslandTransport{
  readonly root=new THREE.Group();readonly solids:CollisionBox[];/** Solids below the ground; nothing on the surface asks about them. */readonly underSolids:CollisionBox[]=[];readonly rail:RailWorks|null=null;/** Everything below the ground; hidden while nobody can see it. */readonly under=new THREE.Group();/** Lining of the houses over the stairs, drawn as far as the houses, and dark lids over the shafts while the stairs below are not drawn: without them the sky shows through the doors. */readonly porch=new THREE.Group();private lids:THREE.Mesh|null=null;readonly counts:Readonly<Record<string,number>>;readonly triangles:number;
  get samples(){return this.works.samples;}
  private readonly works:RoadWorks;private readonly built:THREE.Group;private readonly decks:THREE.Mesh|null=null;private readonly tunnels:THREE.Group;private readonly own:{dispose():unknown}[]=[];private signs:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}|null=null;private language:TransportLanguage|null=null;
  constructor(private readonly plan:TransportPlan,private readonly kinds:ReadonlyMap<string,number>,land:RoadSide,seed:number){
    this.root.name='Island transport';const kit=new Kit(true);this.works=buildRoadWorks(kit,plan,land,seed);const below=new Kit(),porch=new Kit();const crossings=crossingShapes(plan,land);if(plan.rail){this.rail=buildRailWorks(kit,below,plan.rail,land,crossings,porch);this.underSolids=[...below.solids,...porch.solids];}this.solids=kit.solids;this.counts=this.works.counts;this.triangles=kit.triangles+below.triangles;this.under.name='Metro';this.tunnels=below.build('metro');this.under.add(this.tunnels);if(this.rail){this.porch.name='Houses over the stairs';this.porch.add(porch.build('metro'));this.root.add(this.porch);this.lids=this.shaftLids(plan);if(this.lids)this.root.add(this.lids);}for(const door of this.rail?.doors??[])this.under.add(door.root);this.root.add(this.under);this.built=kit.build('roads');this.root.add(this.built);
    const decks=roadDecks(plan,bridgeRise,crossings);if(decks){const m=new THREE.MeshStandardMaterial({color:0x3a3a3b});this.decks=new THREE.Mesh(decks,m);this.decks.name='Road decks';this.decks.receiveShadow=true;this.decks.matrixAutoUpdate=false;this.root.add(this.decks);this.own.push(decks);}
    if(this.works.wires.length){const g=new THREE.BufferGeometry(),m=new THREE.LineBasicMaterial({color:0x15171a,name:'Overhead wires'});g.setAttribute('position',new THREE.Float32BufferAttribute(this.works.wires,3));const lines=new THREE.LineSegments(g,m);lines.name='Overhead wires';this.root.add(lines);this.own.push(g,m);}
  }
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{const made=await library.apply([this.built],'prop',wetness);for(const [slot,m] of made){this.own.push(m);if(slot==='gravel')gravelMaterial(m);/* rails and railings are thin and smooth, a tin roof lets it slide */if(slot==='steel'||slot==='rust')snowHold(m,.42);else if(slot==='sheet')snowHold(m,.8);}if(this.decks){(this.decks.material as THREE.Material).dispose();const m=deckMaterial(wetness);this.decks.material=m;this.own.push(m);}if(this.rail){const dark=await library.apply([this.tunnels,...this.porch.children as THREE.Group[],...this.rail.doors.map(d=>d.root)],'prop',{value:0});for(const [slot,m] of dark){this.own.push(m);if(slot==='gravel')gravelMaterial(m);underMaterial(m,slot);}for(const part of [this.tunnels,...this.porch.children,...this.rail.doors.map(d=>d.root)])part.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=o.receiveShadow=false;this.own.push(o.geometry as THREE.BufferGeometry);}});}this.built.traverse(o=>{if(o instanceof THREE.BatchedMesh)this.own.push(o);else if(o instanceof THREE.Mesh)this.own.push(o.geometry as THREE.BufferGeometry);});}
  private shaftLids(plan:TransportPlan):THREE.Mesh|null{
    const pos:number[]=[],v=new THREE.Vector3();for(const e of plan.rail!.stops.flatMap(s=>s.entrance?[s.entrance]:[])){const m=new THREE.Matrix4().makeRotationY(e.yaw).setPosition(e.x,e.y-.6,e.z);for(const [x,z] of [[-3,-6],[-3,6],[3,6],[-3,-6],[3,6],[3,-6]] as const){v.set(x,0,z).applyMatrix4(m);pos.push(v.x,v.y,v.z);}}
    if(!pos.length)return null;const g=new THREE.BufferGeometry(),m=new THREE.MeshBasicMaterial({color:0x14130f,name:'Lid of a shaft'});g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));const lids=new THREE.Mesh(g,m);lids.name='Lids of the shafts';lids.visible=false;this.own.push(g,m);return lids;
  }
  /** The station itself is drawn only for somebody near or below. */
  showUnder(on:boolean):void{this.under.visible=on;if(this.lids)this.lids.visible=!on;}
  /** Small things beside the roads are drawn only near the eye. */
  show(eye:{x:number;z:number},zoom:number):void{showKit(this.built,eye.x,eye.z,zoom);}
  /** Paints the boards at the forks; again only when the language changes. */
  setLanguage(language:TransportLanguage):void{
    if(this.language===language)return;this.language=language;this.paintStops(language);this.paintWays(language);const {signs}=this.works;if(!signs.length)return;const cols=4,rows=Math.ceil(signs.length/cols),W=256,H=56;
    if(!this.signs){const canvas=document.createElement('canvas');canvas.width=cols*W;canvas.height=rows*H;const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;this.signs={canvas,texture};
      const pos:number[]=[],uv:number[]=[],nor:number[]=[],index:number[]=[],v=new THREE.Vector3();signs.forEach((s,i)=>{const u0=(i%cols)/cols,v1=1-Math.floor(i/cols)/rows,at=pos.length/3;for(const [x,y] of [[-.7,-.153],[.7,-.153],[.7,.153],[-.7,.153]] as const){v.set(x,y,0).applyMatrix4(s.m);pos.push(v.x,v.y,v.z);v.set(0,0,1).transformDirection(s.m);nor.push(v.x,v.y,v.z);uv.push(u0+(x>0?1:0)/cols,v1-(y>0?0:1)/rows);}index.push(at,at+1,at+2,at,at+2,at+3);});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);const m=new THREE.MeshStandardMaterial({map:texture,roughness:.75,name:'Road signs'}),mesh=new THREE.Mesh(g,m);mesh.name='Road signs';mesh.receiveShadow=true;this.root.add(mesh);this.own.push(g,m,texture);}
    const c=this.signs.canvas.getContext('2d')!;signs.forEach((s,i)=>{const x=(i%cols)*W,y=Math.floor(i/cols)*H,name=SHORT[language](poiName(language,this.kinds.get(s.place)??0)),metres=s.metres<950?`${Math.round(s.metres/50)*50||50} m`:`${(s.metres/1000).toFixed(1).replace('.',language==='cs'?',':'.')} km`;
      c.save();c.beginPath();c.rect(x,y,W,H);c.clip();c.fillStyle='#5d6350';c.fillRect(x,y,W,H);c.strokeStyle='#d9d3bd';c.lineWidth=2.5;c.strokeRect(x+4,y+4,W-8,H-8);c.fillStyle='#e6e0ca';const tip=s.left?x+12:x+W-12,back=s.left?x+34:x+W-34;c.beginPath();c.moveTo(tip,y+H/2);c.lineTo(back,y+12);c.lineTo(back,y+H-12);c.fill();
      const left=s.left?x+42:x+13,wide=W-60;c.textBaseline='middle';let size=25;do c.font=`600 ${size}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;while(c.measureText(name).width>wide&&--size>11);c.fillText(name,left,y+20);c.font='600 18px "Barlow Condensed","Arial Narrow",Arial,sans-serif';c.fillText(metres,left,y+41);
      // Years of rain and rust.
      let r=i*7919+13;for(let k=0;k<26;k++){r=(r*1103515245+12345)&0x7fffffff;const px=x+r%W,py=y+(r>>9)%H,w=1+(r>>5)%5;c.fillStyle=k%3?'rgba(70,58,44,.35)':'rgba(120,70,38,.45)';c.fillRect(px,py,w,w+((r>>13)%9));}c.restore();});
    this.signs.texture.needsUpdate=true;
  }
  /** Number of the switch of a station below the ground, from 1. */
  private zoneOf(stop:RailStop):number{return (this.plan.rail?.stops??[]).filter(s=>s.under).indexOf(stop)+1;}
  private directions:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}|null=null;
  private stopName(stop:RailStop,language:TransportLanguage):string{return stopName(stop,this.plan.rail?.stops??[],[...this.kinds].map(([id,kind])=>({id,kind})))[language];}
  /** The next stations each way, as somebody on the platform sees them. */
  neighbours(stop:RailStop,way:1|-1):RailStop{const list=[...(this.plan.rail?.stops??[])].sort((a,b)=>a.at-b.at),i=list.indexOf(stop);return list[(i+way+list.length)%list.length]!;}
  private paintWays(language:TransportLanguage):void{
    const ways=this.rail?.ways??[];if(!ways.length)return;const kinds=[...new Map(ways.map(w=>[`${w.stop.id}|${w.left}`,w])).values()],row=(w:{stop:RailStop;left:number})=>kinds.findIndex(k=>k.stop===w.stop&&k.left===w.left),W=768,H=104,rows=kinds.length;
    if(!this.directions){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H*rows;const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;this.directions={canvas,texture};const pos:number[]=[],uv:number[]=[],index:number[]=[],zone:number[]=[],v=new THREE.Vector3(),w=1.8,h=w*H/W;
      for(const b of ways){const at=pos.length/3,r=row(b);for(const [x,y] of [[-w,-h],[w,-h],[w,h],[-w,h]] as const){v.set(x,y,0).applyMatrix4(b.m);pos.push(v.x,v.y,v.z);uv.push(x>0?1:0,1-(r+(y>0?0:1))/rows);zone.push(this.zoneOf(b.stop));}index.push(at,at+1,at+2,at,at+2,at+3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('zone',new THREE.Float32BufferAttribute(zone,1));g.setIndex(index);const m=boardMaterial(texture,'Directions below'),mesh=new THREE.Mesh(g,m);mesh.name=m.name;this.under.add(mesh);this.own.push(g,m,texture);}
    const c=this.directions.canvas.getContext('2d')!;kinds.forEach((k,i)=>{const y=i*H;c.fillStyle='#d9d4c4';c.fillRect(0,y,W,H);c.fillStyle='#1d4256';c.fillRect(0,y,W,9);c.fillRect(W/2-1.5,y+22,3,H-36);c.textBaseline='middle';
      for(const left of [true,false]){const next=this.neighbours(k.stop,(left?k.left:-k.left) as 1|-1),name=this.stopName(next,language),x0=left?18:W/2+18,wide=W/2-36,tip=left?x0:x0+wide,d=left?1:-1;c.fillStyle='#1d4256';c.beginPath();c.moveTo(tip,y+58);c.lineTo(tip+d*30,y+34);c.lineTo(tip+d*30,y+50);c.lineTo(tip+d*52,y+50);c.lineTo(tip+d*52,y+66);c.lineTo(tip+d*30,y+66);c.lineTo(tip+d*30,y+82);c.fill();
        c.textAlign=left?'left':'right';c.fillStyle='#23221e';let size=36;do c.font=`600 ${size}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;while(c.measureText(name).width>wide-66&&--size>15);c.fillText(name,tip+d*64,y+50);c.font='600 18px "Barlow Condensed","Arial Narrow",Arial,sans-serif';c.fillStyle='#6b675b';c.fillText(next.under?(language==='cs'?'podzemní stanice':'underground station'):(language==='cs'?'zastávka na povrchu':'stop on the surface'),tip+d*64,y+80);}
      c.textAlign='left';let r=i*6143+97;for(let q=0;q<50;q++){r=(r*1103515245+12345)&0x7fffffff;c.fillStyle=q%3?'rgba(60,52,44,.26)':'rgba(120,70,38,.36)';c.fillRect(r%W,y+(r>>9)%H,1+(r>>5)%6,2+(r>>13)%12);}});
    this.directions.texture.needsUpdate=true;
  }
  private stops:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}|null=null;
  /** Name boards of the stations: white on blue below the ground, black on white above. One picture for every stop and kind. */
  private paintStops(language:TransportLanguage):void{
    const boards=this.rail?.boards??[],stops=this.plan.rail?.stops??[];if(!boards.length)return;const W=512,H=96,rows=stops.length;
    if(!this.stops){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H*rows;const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;this.stops={canvas,texture};
      for(const below of [false,true]){const pos:number[]=[],uv:number[]=[],nor:number[]=[],index:number[]=[],zone:number[]=[],v=new THREE.Vector3();for(const b of boards){v.setFromMatrixPosition(b.m);const deep=b.stop.under&&!!b.stop.entrance&&v.y<b.stop.entrance.y-1;if(deep!==below)continue;const row=stops.indexOf(b.stop),w=b.width/2,h=b.width*H/W/2,at=pos.length/3;for(const [x,y] of [[-w,-h],[w,-h],[w,h],[-w,h]] as const){v.set(x,y,0).applyMatrix4(b.m);pos.push(v.x,v.y,v.z);v.set(0,0,1).transformDirection(b.m);nor.push(v.x,v.y,v.z);uv.push(x>0?1:0,1-(row+(y>0?0:1))/rows);zone.push(this.zoneOf(b.stop));}index.push(at,at+1,at+2,at,at+2,at+3);}
        if(!index.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));if(below)g.setAttribute('zone',new THREE.Float32BufferAttribute(zone,1));g.setIndex(index);
        /* The boards of the platforms are lit by the lamps above them while those burn. */const m=below?boardMaterial(texture,'Station names below'):new THREE.MeshStandardMaterial({map:texture,roughness:.7,name:'Station names'}),mesh=new THREE.Mesh(g,m);mesh.name=m.name;mesh.receiveShadow=!below;(below?this.under:this.root).add(mesh);this.own.push(g,m);}
      this.own.push(texture);}
    const c=this.stops.canvas.getContext('2d')!;stops.forEach((s,i)=>{const y=i*H,name=this.stopName(s,language);c.save();c.beginPath();c.rect(0,y,W,H);c.clip();c.fillStyle=s.under?'#1d4256':'#d8d3c2';c.fillRect(0,y,W,H);c.fillStyle=s.under?'#d8b04a':'#8c3b26';c.fillRect(0,y+H-11,W,5);
      const ink=s.under?'#eee9da':'#23221e';let from=24;if(s.under){c.fillStyle='#d8b04a';c.beginPath();c.arc(50,y+42,27,0,7);c.fill();c.fillStyle='#1d4256';c.font='700 40px "Barlow Condensed","Arial Narrow",Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('M',50,y+44);from=94;}
      c.textAlign='left';c.textBaseline='middle';c.fillStyle=ink;let size=54;do c.font=`600 ${size}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;while(c.measureText(name).width>W-from-20&&--size>20);c.fillText(name,from,y+43);
      let r=i*7919+31;for(let k=0;k<44;k++){r=(r*1103515245+12345)&0x7fffffff;c.fillStyle=k%3?'rgba(60,52,44,.30)':'rgba(120,70,38,.40)';c.fillRect(r%W,y+(r>>9)%H,1+(r>>5)%6,2+(r>>13)%12);}c.restore();});
    this.stops.texture.needsUpdate=true;
  }
  dispose():void{this.root.removeFromParent();for(const thing of this.own)thing.dispose();}
}
