import * as THREE from 'three';
import type {CollisionBox} from '../../physics/PhysicsWorld';
import type {TransportPlan} from '../../world/transport';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {poiName} from '../../crafting/craftingGuidance';
import {Kit} from './kit';
import {buildRoadWorks,type RoadSide,type RoadWorks} from './roadWorks';

export type TransportLanguage='cs'|'en';
const SHORT:Record<TransportLanguage,(name:string)=>string>={cs:name=>name,en:name=>name};
/** Everything built along the roads of revision 12: pictures in few meshes, exact solids, signs in the language of the player. */
export class IslandTransport{
  readonly root=new THREE.Group();readonly solids:CollisionBox[];readonly counts:Readonly<Record<string,number>>;readonly triangles:number;
  get samples(){return this.works.samples;}
  private readonly works:RoadWorks;private readonly built:THREE.Group;private readonly own:(THREE.BufferGeometry|THREE.Material|THREE.Texture)[]=[];private signs:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}|null=null;private language:TransportLanguage|null=null;
  constructor(private readonly plan:TransportPlan,private readonly kinds:ReadonlyMap<string,number>,land:RoadSide,seed:number){
    this.root.name='Island transport';const kit=new Kit();this.works=buildRoadWorks(kit,plan,land,seed);this.solids=kit.solids;this.counts=this.works.counts;this.triangles=kit.triangles;this.built=kit.build('roads');this.root.add(this.built);
    if(this.works.wires.length){const g=new THREE.BufferGeometry(),m=new THREE.LineBasicMaterial({color:0x15171a,name:'Overhead wires'});g.setAttribute('position',new THREE.Float32BufferAttribute(this.works.wires,3));const lines=new THREE.LineSegments(g,m);lines.name='Overhead wires';this.root.add(lines);this.own.push(g,m);}
  }
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{const made=await library.apply([this.built],'prop',wetness);for(const m of made.values())this.own.push(m);this.built.traverse(o=>{if(o instanceof THREE.Mesh)this.own.push(o.geometry as THREE.BufferGeometry);});}
  /** Paints the boards at the forks; again only when the language changes. */
  setLanguage(language:TransportLanguage):void{
    const {signs}=this.works;if(!signs.length||this.language===language)return;this.language=language;const cols=4,rows=Math.ceil(signs.length/cols),W=256,H=56;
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
  dispose():void{this.root.removeFromParent();for(const thing of this.own)thing.dispose();}
}
