import * as THREE from 'three';
import type {CollisionBox} from '../../physics/PhysicsWorld';
import {stopName,type RailLine,type RailStop,type TransportPlan} from '../../world/transport';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {poiName} from '../../crafting/craftingGuidance';
import {snowHold} from '../snowCover';
import {Kit,frame,showKit,within,type KitSlot} from './kit';
import {buildRailWorks,deepZone,type RailPart,type RailWorks} from './railWorks';
import {gravelMaterial,underMaterial} from './underMaterial';
import {StationSigns} from './stationSigns';
import {BallastStones} from './ballast';
import {buildCamp} from './campWorks';
import {skyDimmed,stoneSky,tubeLit} from './underMaterial';
import {crossingShapes} from './crossing';
import {HARBOR} from '../../world/harborFrame';
import {HARBOR_METRO} from '../../world/deepRail';
import {deckMaterial,roadDecks} from './deckMaterial';
import {bridgeRise,buildRoadWorks,type RoadSide,type RoadWorks} from './roadWorks';

export type TransportLanguage='cs'|'en';
const SHORT:Record<TransportLanguage,(name:string)=>string>={cs:name=>name,en:name=>name};
/** Everything built along the roads of revision 12: pictures in few meshes, exact solids, signs in the language of the player. */
export class IslandTransport{
  readonly root=new THREE.Group();readonly solids:CollisionBox[];/** Solids below the ground; nothing on the surface asks about them. */readonly underSolids:CollisionBox[]=[];readonly rail:RailWorks|null=null;/** The deep metro: lamps, levers and signals of the whole line, and what builds its sections. */readonly deep:RailWorks|null=null;readonly stationSigns:StationSigns|null=null;readonly deepSigns:StationSigns|null=null;/** Surfaces below the ground by their slot, once they are dressed. */readonly dark=new Map<string,THREE.Material>();/** Everything below the ground; hidden while nobody can see it. */readonly under=new THREE.Group();/** Lining of the houses over the stairs, drawn as far as the houses, and dark lids over the shafts while the stairs below are not drawn: without them the sky shows through the doors. */readonly porch=new THREE.Group();private lids:THREE.Mesh|null=null;readonly counts:Readonly<Record<string,number>>;readonly triangles:number;
  get samples(){return this.works.samples;}
  private readonly works:RoadWorks;private readonly built:THREE.Group;private readonly decks:THREE.Mesh|null=null;readonly tunnels:THREE.Group;/** Broken stones round the feet of whoever walks by the track. */readonly stones:BallastStones|null=null;private readonly swatch=new THREE.Group();private readonly own:{dispose():unknown}[]=[];private signs:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}|null=null;private language:TransportLanguage|null=null;
  constructor(plan:TransportPlan,private readonly kinds:ReadonlyMap<string,number>,land:RoadSide,seed:number,/** Place of the harbour. */harbor:{x:number;z:number;yaw:number}|null=null){
    this.root.name='Island transport';const kit=new Kit(true);this.works=buildRoadWorks(kit,plan,land,seed);const below=new Kit(),porch=new Kit();const crossings=crossingShapes(plan,land);if(plan.rail){this.rail=buildRailWorks(kit,below,plan.rail,land,crossings,porch);this.underSolids=[...below.solids,...porch.solids];}const deepPorch=new Kit();if(plan.deep){this.deep=buildRailWorks(kit,new Kit(),plan.deep,land,[],deepPorch);this.underSolids.push(...deepPorch.solids);}else if(harbor)harborLid(kit,harbor);for(const c of plan.camps??[])buildCamp(kit,c,(x,z)=>land.heightAt(x,z));this.solids=kit.solids;this.counts=this.works.counts;this.triangles=kit.triangles+below.triangles;this.under.name='Metro';this.tunnels=below.build('metro');this.under.add(this.tunnels);if(this.rail){this.porch.name='Houses over the stairs';this.porch.add(porch.build('metro'),...plan.deep?[deepPorch.build('metro')]:[]);this.root.add(this.porch);this.lids=this.shaftLids(plan);if(this.lids)this.root.add(this.lids);}for(const door of this.rail?.doors??[])this.under.add(door.root);this.root.add(this.under);this.built=kit.build('roads');this.root.add(this.built);
    const places=[...kinds].map(([id,kind])=>({id,kind})),signs=(line:RailLine,zone:(s:RailStop)=>number)=>new StationSigns(line.stops,(s,language)=>stopName(s,line.stops,places)[language],zone);
    if(this.rail){const under=plan.rail!.stops.filter(s=>s.under),s=this.stationSigns=signs(plan.rail!,q=>under.indexOf(q)+1);for(const m of [s.boards(this.rail.boards,true),s.ways(this.rail.ways)])if(m)this.under.add(m);const above=s.boards(this.rail.boards,false);if(above)this.root.add(above);}
    if(this.deep){const line=plan.deep!,s=this.deepSigns=signs(line,q=>deepZone(line.stops.indexOf(q))),above=s.boards(this.deep.boards,false);if(above)this.root.add(above);const all=new Kit(),p=[0,1,2,3].map(k=>new THREE.Vector3(k%3?1:0,0,k>1?1:0));for(const slot of SLOTS)all.quad(slot,p);this.swatch.add(all.build('metro'));}
    const decks=roadDecks(plan,bridgeRise,crossings);if(decks){const m=new THREE.MeshStandardMaterial({color:0x3a3a3b});this.decks=new THREE.Mesh(decks,m);this.decks.name='Road decks';this.decks.receiveShadow=true;this.decks.matrixAutoUpdate=false;this.root.add(this.decks);this.own.push(decks);}
    const lines=[plan.rail,plan.deep].filter((l):l is RailLine=>!!l);if(lines.length){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,flatShading:true,name:'Broken stone'});skyDimmed(m);tubeLit(m);this.stones=new BallastStones({lines:lines.map(line=>({line,heightAt:(x,z)=>land.heightAt(x,z),free:line===plan.rail?crossings.map(c=>({at:c.at,reach:c.reach+Math.abs(c.slope)*2.7})):[]}))},m);this.root.add(this.stones.root);this.own.push(m,this.stones);}
    if(this.works.wires.length){const g=new THREE.BufferGeometry(),m=new THREE.LineBasicMaterial({color:0x15171a,name:'Overhead wires'});g.setAttribute('position',new THREE.Float32BufferAttribute(this.works.wires,3));const lines=new THREE.LineSegments(g,m);lines.name='Overhead wires';this.root.add(lines);this.own.push(g,m);}
  }
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{const made=await library.apply([this.built],'prop',wetness);for(const [slot,m] of made){this.own.push(m);if(slot==='gravel')gravelMaterial(m);/* rails and railings are thin and smooth, a tin roof lets it slide */if(slot==='steel'||slot==='rust')snowHold(m,.42);else if(slot==='sheet')snowHold(m,.8);}if(this.decks){(this.decks.material as THREE.Material).dispose();const m=deckMaterial(wetness);this.decks.material=m;this.own.push(m);}if(this.rail){const dark=await library.apply([this.tunnels,this.swatch,...this.porch.children as THREE.Group[],...this.rail.doors.map(d=>d.root)],'prop',{value:0});for(const [slot,m] of dark){this.own.push(m);this.dark.set(slot,m);if(slot==='gravel')gravelMaterial(m);underMaterial(m,slot);}for(const part of [this.tunnels,this.swatch,...this.porch.children,...this.rail.doors.map(d=>d.root)])part.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=o.receiveShadow=false;this.own.push(o.geometry as THREE.BufferGeometry);}});}this.built.traverse(o=>{if(o instanceof THREE.BatchedMesh)this.own.push(o);else if(o instanceof THREE.Mesh)this.own.push(o.geometry as THREE.BufferGeometry);});}
  private shaftLids(plan:TransportPlan):THREE.Mesh|null{
    const pos:number[]=[],v=new THREE.Vector3();for(const e of [...plan.rail!.stops,...plan.deep?.stops??[]].flatMap(s=>s.entrance&&!s.link?[s.entrance]:[])){const m=new THREE.Matrix4().makeRotationY(e.yaw).setPosition(e.x,e.y-.6,e.z);for(const [x,z] of [[-3,-6],[-3,6],[3,6],[-3,-6],[3,6],[3,-6]] as const){v.set(x,0,z).applyMatrix4(m);pos.push(v.x,v.y,v.z);}}
    if(!pos.length)return null;const g=new THREE.BufferGeometry(),m=new THREE.MeshBasicMaterial({color:0x14130f,name:'Lid of a shaft'});g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));const lids=new THREE.Mesh(g,m);lids.name='Lids of the shafts';lids.visible=false;this.own.push(g,m);return lids;
  }
  /** The station itself is drawn only for somebody near or below. */
  showUnder(on:boolean):void{this.under.visible=on;if(this.lids)this.lids.visible=!on;}
  /** Builds one section of the deep metro, a little with every step. Its surfaces are those of the older metro. */
  *section(part:RailPart):Generator<undefined,DeepSection>{
    const kit=new Kit(),works=this.deep!.section!(part,kit);yield;const root=yield*kit.steps('metro');for(const mesh of root.children as THREE.Mesh[]){const slot=mesh.name.split('__')[2]!,own=mesh.material as THREE.Material;mesh.material=this.dark.get(slot)??own;if(mesh.material!==own)own.dispose();mesh.castShadow=false;}
    for(const door of works.doors)door.root.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const own=o.material as THREE.Material,m=this.dark.get(o.name.split('__')[2]??'');if(m){o.material=m;own.dispose();}});
    const s=this.deepSigns!;for(const m of [s.boards(works.boards,true),s.ways(works.ways)])if(m)root.add(m);root.name='Section of the deep metro';return{root,solids:kit.solids,works};
  }
  /** Small things beside the roads are drawn only near the eye. */
  show(eye:{x:number;y:number;z:number},zoom:number,below=false):void{showKit(this.built,eye.x,eye.z,zoom);stoneSky.value=below?.05:1;this.stones?.update(eye,below);}
  /** Paints the boards at the forks; again only when the language changes. */
  setLanguage(language:TransportLanguage):void{
    if(this.language===language)return;this.language=language;for(const s of [this.stationSigns,this.deepSigns])s?.paint(language);const {signs}=this.works;if(!signs.length)return;const cols=4,rows=Math.ceil(signs.length/cols),W=256,H=56;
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
  dispose():void{this.root.removeFromParent();for(const s of [this.stationSigns,this.deepSigns]){s?.dispose();}this.root.traverse(o=>{if(o instanceof THREE.Mesh&&/^(Station names|Directions below)/.test(o.name))o.geometry.dispose();});for(const thing of this.own)thing.dispose();}
}
export interface DeepSection{root:THREE.Group;solids:CollisionBox[];works:RailWorks}
/** Every surface a section of the deep metro may show. */
const SLOTS:readonly KitSlot[]=['concrete','wood','planks','steel','rust','enamel','sheet','glass','glow','plastic','stone','gravel','canvas'];
/** Harbours of older worlds have no metro below them: a slab of concrete lies over the opening in their yard. */
function harborLid(kit:Kit,h:{x:number;z:number;yaw:number}):void{const m=within(frame(h.x,HARBOR.LEVEL,h.z,h.yaw),HARBOR_METRO.x,0,HARBOR_METRO.z);kit.box('concrete',within(m,0,-.18,0),[HARBOR_METRO.wide*2+.04,.48,HARBOR_METRO.long*2+.04],[.60,.59,.56]);kit.solid(within(m,0,-.44,0),[HARBOR_METRO.wide*2,1,HARBOR_METRO.long*2]);}
