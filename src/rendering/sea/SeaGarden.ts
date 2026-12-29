import * as THREE from 'three';
import {SEA_CELL,SEA_KINDS,seaCell,type SeaBed,type SeaKind,type SeaThing} from '../../world/seaLife';
import {boulderHull,seaShape} from './seaShapes';
import {seaMaterial,seaUniforms} from './seaLight';

/** Metres to which each kind is drawn whole, and as a simpler shape after that; 0 for no second shape. */
const RANGE:Record<string,readonly [number,number]>={grass:[17,54],kelp:[15,76],wrack:[46,0],fan:[50,0],sponge:[46,0],anemone:[34,0],urchin:[28,0],star:[26,0],shell:[26,0],boulder:[20,76]};
const REACH=76,range=(k:SeaKind)=>RANGE[k.startsWith('boulder')?'boulder':k]!;
/** Things grow out of the bed as the eye comes near instead of appearing at once. */
const SHRINK='if(limit>0.){float away=distance(instanceMatrix[3].xz,cameraPosition.xz);transformed*=1.-smoothstep((limit-7.5)*.68,limit-7.5,away);}\n';
interface Batch{kind:SeaKind;lod:number;mesh:THREE.InstancedMesh;from:number;to:number}
interface Cell{x:number;z:number;at:Map<SeaKind,{matrix:Float32Array;color:Float32Array;count:number}>;stones:SeaThing[]}
export interface SeaSolids{set(id:string,hulls:Float32Array[]):void;remove(id:string):void}
/** Draws what lives on the bed round a diver. Squares are worked out a few at a time, nearest first, and only near the water; above it nothing is drawn. */
export class SeaGarden{
  readonly root=new THREE.Group();private readonly cells=new Map<string,Cell>();private readonly batches:Batch[]=[];private readonly solid=new Set<string>();private readonly own:{dispose():unknown}[]=[];
  private clock=0;private dirty=true;private lastX=1e9;private lastZ=1e9;lastMs=0;density=1;
  constructor(private readonly bed:SeaBed,stone:THREE.Material,private readonly solids:SeaSolids|null){
    this.root.name='Life of the sea bed';this.root.visible=false;
    const green=new THREE.MeshStandardMaterial({name:'Sea plants',vertexColors:true,side:THREE.DoubleSide,roughness:.72});
    green.onBeforeCompile=s=>{Object.assign(s.uniforms,seaUniforms);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float bend,limit;uniform float seaTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
{vec3 o=instanceMatrix[3].xyz;float tall=length(instanceMatrix[1].xyz),wide=max(.05,length(instanceMatrix[0].xyz));vec2 swell=vec2(sin(seaTime*.62+o.x*.13+o.z*.07)+.35*sin(seaTime*1.7+o.x*.9+position.y*3.),cos(seaTime*.47+o.z*.12-o.x*.05)*.7+.3*sin(seaTime*1.4+o.z*.8+position.y*2.6));vec3 push=vec3(swell.x,0.,swell.y)*mat3(instanceMatrix);transformed+=push/(wide*wide)*bend*.17*min(tall,2.6);}
${SHRINK}#endif`);
      // Thin leaves let the light through.
      s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.15,.12)*(.10+.90*seaSun);');};
    green.customProgramCacheKey=()=>'sea-plants-1';seaMaterial(green);const rock=stone.clone() as THREE.MeshStandardMaterial;rock.color.setRGB(1.12,1.14,1.06);rock.name='Sea rocks';/* light scattered by the water reaches the far side too */rock.emissive.setRGB(.012,.026,.028);const dressed=rock.onBeforeCompile;rock.onBeforeCompile=function(s,r){Reflect.apply(dressed,this,[s,r]);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float limit;').replace('#include <begin_vertex>',`#include <begin_vertex>\n#ifdef USE_INSTANCING\n${SHRINK}#endif`);};const rockKey=rock.customProgramCacheKey;rock.customProgramCacheKey=function(){return`${rockKey.call(this)}|shrink`;};seaMaterial(rock);this.own.push(green,rock);
    const room:Record<string,number>={grass:1500,kelp:130,wrack:460,fan:320,sponge:300,anemone:260,urchin:90,star:90,shell:140,boulder:160},far:Record<string,number>={grass:4600,kelp:560,boulder:560};
    for(const kind of SEA_KINDS){const [near,out]=range(kind),name=kind.startsWith('boulder')?'boulder':kind;for(const lod of out?[0,1]:[0]){const g=seaShape(kind,lod);/* 0: the simpler shape follows, nothing ends here */g.setAttribute('limit',new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(lod?out:out?0:near),1));const mesh=new THREE.InstancedMesh(g,name==='boulder'?rock:green,(lod?far:room)[name]!);mesh.name=`Sea ${kind}${lod?' far':''}`;mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=!lod&&(name==='boulder'||name==='kelp');mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.setColorAt(0,new THREE.Color(1,1,1));mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);mesh.raycast=()=>{};this.root.add(mesh);this.own.push(g,mesh);this.batches.push({kind,lod,mesh,from:lod?near:0,to:lod?out:near});}}
  }
  private make(cx:number,cz:number):Cell{
    const list=seaCell(this.bed,cx,cz),at:Cell['at']=new Map(),d=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),n=new THREE.Vector3(),lean=new THREE.Quaternion(),turn=new THREE.Quaternion();
    for(const kind of SEA_KINDS){const things=list.filter(t=>t.kind===kind);if(!things.length)continue;const matrix=new Float32Array(things.length*16),color=new Float32Array(things.length*3);things.forEach((t,i)=>{const upright=kind==='kelp'?.1:kind==='grass'?.5:1;n.set(t.nx*upright,1,t.nz*upright).normalize();d.position.set(t.x,t.y-.02,t.z);d.quaternion.copy(lean.setFromUnitVectors(up,n)).multiply(turn.setFromAxisAngle(up,t.yaw));d.scale.set(t.size,t.tall,t.size);d.updateMatrix();d.matrix.toArray(matrix,i*16);const warm=.94+.12*(t.yaw%1);color.set([t.shade*warm,t.shade,t.shade*(2-warm)],i*3);});at.set(kind,{matrix,color,count:things.length});}
    return{x:(cx+.5)*SEA_CELL,z:(cz+.5)*SEA_CELL,at,stones:list.filter(t=>t.kind.startsWith('boulder'))};
  }
  /** Rocks that may stand in the way of a craft. */
  stonesNear(x:number,z:number,reach:number):SeaThing[]{const out:SeaThing[]=[],n=Math.ceil((reach+4)/SEA_CELL),cx=Math.floor(x/SEA_CELL),cz=Math.floor(z/SEA_CELL);for(let i=-n;i<=n;i++)for(let k=-n;k<=n;k++)for(const s of this.cell(cx+i,cz+k).stones)if(Math.hypot(s.x-x,s.z-z)<reach+s.size)out.push(s);return out;}
  private cell(cx:number,cz:number):Cell{const key=`${cx},${cz}`;let c=this.cells.get(key);if(!c)this.cells.set(key,c=this.make(cx,cz));return c;}
  private hulls:Float32Array[]|null=null;private readonly wet=new Map<string,boolean>();
  update(dt:number,eye:{x:number;y:number;z:number},under:boolean):void{
    const start=performance.now(),near=eye.y<5&&this.bed.heightAt(eye.x,eye.z)<-.3;this.root.visible=under;if(!near&&!under){if(this.solid.size&&eye.y>8){for(const id of this.solid)this.solids?.remove(id);this.solid.clear();}this.lastMs=0;return;}
    const cx=Math.floor(eye.x/SEA_CELL),cz=Math.floor(eye.z/SEA_CELL),n=Math.ceil(REACH/SEA_CELL);
    // At most a millisecond of new squares in a frame; right after a jump the first ones come at once.
    const budget=this.cells.size?1.1:14;let made=0;ring:for(let r=0;r<=n;r++)for(let i=-r;i<=r;i++)for(let k=-r;k<=r;k++){if(Math.max(Math.abs(i),Math.abs(k))!==r)continue;const key=`${cx+i},${cz+k}`;if(this.cells.has(key))continue;this.cells.set(key,this.make(cx+i,cz+k));this.dirty=true;if(++made%4===0&&performance.now()-start>budget)break ring;}
    if(this.cells.size>900)for(const [key,c] of this.cells)if(Math.hypot(c.x-eye.x,c.z-eye.z)>REACH*1.7)this.cells.delete(key);
    this.block(eye);this.clock-=dt;const moved=Math.hypot(eye.x-this.lastX,eye.z-this.lastZ);if(under&&(moved>1.5||this.dirty&&this.clock<=0)){this.lastX=eye.x;this.lastZ=eye.z;this.clock=.2;this.dirty=false;this.fill(eye);}
    this.lastMs=performance.now()-start;
  }
  private fill(eye:{x:number;z:number}):void{
    const near=[...this.cells.values()].map(c=>({c,d:Math.hypot(c.x-eye.x,c.z-eye.z)})).filter(v=>v.d<REACH+SEA_CELL).sort((a,b)=>a.d-b.d);
    for(const b of this.batches){const max=b.mesh.instanceMatrix.count,m=b.mesh.instanceMatrix.array as Float32Array,q=b.mesh.instanceColor!.array as Float32Array;let n=0;
      for(const {c,d} of near){if(d>b.to)break;if(d<=b.from&&b.lod)continue;const list=c.at.get(b.kind);if(!list)continue;/* Grass thins out far away, always the same tufts first. */const share=b.kind==='grass'?this.density*(b.lod?1-.5*(d-b.from)/(b.to-b.from):1):1,count=Math.min(max-n,Math.ceil(list.count*share));if(count<=0)break;m.set(count===list.count?list.matrix:list.matrix.subarray(0,count*16),n*16);q.set(count===list.count?list.color:list.color.subarray(0,count*3),n*3);n+=count;}
      b.mesh.count=n;b.mesh.visible=n>0;if(n){b.mesh.instanceMatrix.clearUpdateRanges();b.mesh.instanceMatrix.addUpdateRange(0,n*16);b.mesh.instanceMatrix.needsUpdate=true;b.mesh.instanceColor!.clearUpdateRanges();b.mesh.instanceColor!.addUpdateRange(0,n*3);b.mesh.instanceColor!.needsUpdate=true;}}
  }
  /** Rocks are solid only near the diver. */
  private block(eye:{x:number;y:number;z:number}):void{
    if(!this.solids)return;const want=new Set<string>(),cx=Math.floor(eye.x/SEA_CELL),cz=Math.floor(eye.z/SEA_CELL);for(let i=-2;i<=2;i++)for(let k=-2;k<=2;k++){const key=`${cx+i},${cz+k}`;if(this.cells.get(key)?.stones.length)want.add(key);}
    for(const id of this.solid)if(!want.has(id.slice(4))){this.solids.remove(id);this.solid.delete(id);}
    for(const key of want){const id=`sea:${key}`;if(this.solid.has(id))continue;this.hulls??=[0,1,2].map(boulderHull);const c=this.cells.get(key)!,count=new Map<string,number>(),source=c.stones.map(t=>{const list=c.at.get(t.kind)!,i=count.get(t.kind)??0;count.set(t.kind,i+1);const m=new THREE.Matrix4().fromArray(list.matrix,i*16),v=new THREE.Vector3(),from=this.hulls![Number(t.kind.slice(7))]!,out=new Float32Array(from.length);for(let p=0;p<from.length;p+=3){v.fromArray(from,p).applyMatrix4(m);v.toArray(out,p);}return out;});this.solids.set(id,source);this.solid.add(id);}
  }
  /** Tests: what is drawn now. */
  get stats():Record<string,number>{return Object.fromEntries([...this.batches.map(b=>[b.mesh.name,this.root.visible?b.mesh.count:0] as const),['cells',this.cells.size],['solid',this.solid.size]]);}
  warm(at:THREE.Vector3Like):void{this.root.visible=true;for(const b of this.batches){b.mesh.setMatrixAt(0,new THREE.Matrix4().makeScale(.001,.001,.001).setPosition(at.x,at.y,at.z));b.mesh.count=1;b.mesh.visible=true;b.mesh.instanceMatrix.needsUpdate=true;}this.dirty=true;this.lastX=1e9;}
  dispose():void{for(const id of this.solid)this.solids?.remove(id);this.solid.clear();this.root.removeFromParent();for(const o of this.own)o.dispose();}
}
