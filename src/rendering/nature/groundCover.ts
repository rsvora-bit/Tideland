import * as THREE from 'three';
import {hash2,placeCell,DETAIL_RULES,type DetailContext,type DetailRule,type PlacementWorld} from '../envArt/landscape/landscapeCatalog';
import {smoothstep as sst} from '../../world/noise';
import {shrinkWithDistance,type NatureLibrary,type NatureSlot} from './natureAssets';

/**
 * Small plants, stones and litter around the player. Every 8 m cell is a pure function of the seed, so leaving and coming back
 * shows the same ground; nothing here collides, is saved or can be gathered. It belongs to the picture only, for old worlds too.
 */
const not=(v:number)=>1-v,land=(c:DetailContext)=>c.band==='inland'||c.band==='backshore'?1:0,wood=(c:DetailContext)=>land(c)*c.forest*not(c.snow),high=(c:DetailContext)=>land(c)*sst(24,40,c.height)*not(sst(.12,.42,c.snow));
const open=(c:DetailContext)=>land(c)*not(c.forest)*not(c.snow)*not(c.arid)*not(c.marsh)*not(sst(34,48,c.height)),marsh=(c:DetailContext)=>land(c)*c.marsh,dry=(c:DetailContext)=>land(c)*c.arid*not(c.snow),shore=(c:DetailContext)=>c.band==='backshore'?1:c.band==='berm'?.22:0;
const PLANTS:readonly DetailRule[]=[
  {asset:'grass_a',density:105,where:c=>open(c)+.30*wood(c)+.35*marsh(c),scale:[.6,1.35],maxSlope:.75},
  {asset:'grass_b',density:85,where:c=>open(c)+.26*wood(c)+.6*marsh(c)+.3*shore(c),scale:[.6,1.35],maxSlope:.75},
  {asset:'meadow_mix',density:24,where:open,scale:[.7,1.25],maxSlope:.6,cluster:[17,.5]},{asset:'meadow_white',density:16,where:open,scale:[.7,1.2],maxSlope:.6,cluster:[23,.55]},
  {asset:'fern_a',density:15,where:wood,scale:[.7,1.6],maxSlope:.8,cluster:[8,.42]},{asset:'fern_b',density:18,where:c=>wood(c)+.3*marsh(c),scale:[.7,1.5],maxSlope:.8,cluster:[7,.40]},
  {asset:'bilberry_a',density:9,where:wood,scale:[.7,1.25],maxSlope:.7,cluster:[13,.5]},{asset:'bilberry_b',density:6,where:c=>wood(c)+.4*high(c),scale:[.7,1.15],maxSlope:.7,cluster:[15,.54]},
  {asset:'drygrass_a',density:34,where:c=>dry(c)+.8*shore(c)+.12*open(c),scale:[.6,1.3],maxSlope:.8,cluster:[9,.36]},{asset:'drygrass_b',density:30,where:c=>dry(c)*.8+high(c)+.5*shore(c)+.05*land(c)*c.snow*not(sst(.6,.9,c.snow)),scale:[.6,1.25],maxSlope:.9,cluster:[8,.38]},
  {asset:'heather_a',density:15,where:c=>high(c)+.2*open(c)*sst(12,24,c.height),scale:[.7,1.3],maxSlope:.9,cluster:[12,.48]},{asset:'heather_b',density:12,where:c=>high(c)+.12*shore(c),scale:[.7,1.3],maxSlope:.9,cluster:[14,.5]},
  {asset:'juniper',density:.9,where:c=>dry(c)*.8+high(c)+.4*shore(c),scale:[.5,1],maxSlope:.7,cluster:[26,.52]},
  {asset:'reed_a',density:22,where:c=>marsh(c)*not(sst(5,10,c.height)),scale:[.8,1.3],maxSlope:.3,cluster:[7,.45]},{asset:'reed_b',density:18,where:c=>marsh(c)*not(sst(5,10,c.height)),scale:[.8,1.3],maxSlope:.3,cluster:[9,.45]},
];
/** Models and their size next to the existing meadow. */
export const COVER_PLANTS:Readonly<Record<string,number>>={grass_a:1.35,grass_b:1.35,meadow_mix:1.3,meadow_white:1.3,fern_a:1.35,fern_b:1.35,bilberry_a:.9,bilberry_b:.9,drygrass_a:1.25,drygrass_b:1.25,heather_a:1.1,heather_b:1.1,juniper:1,reed_a:1.05,reed_b:1.05};
export const COVER_RULES:readonly DetailRule[]=[...PLANTS,...DETAIL_RULES];
const CELL=8;
export interface CoverLevel{/** metres */reach:number;/** share of the full density */density:number;near:number;far:number}
export const COVER_LEVELS:Readonly<Record<'low'|'medium'|'high'|'ultra',CoverLevel>>={low:{reach:18,density:.28,near:0,far:8},medium:{reach:28,density:.55,near:6,far:14},high:{reach:38,density:.72,near:7,far:16},ultra:{reach:64,density:1,near:15,far:32}};
interface Batch{asset:string;matrices:Float32Array;tones:Float32Array;ranks:Float32Array;count:number}
interface Cell{cx:number;cz:number;batches:Batch[]}
export interface CoverWorld extends PlacementWorld{/** 0 fresh .. 1 sun-bleached, the tone of the meadow around it */dryness(x:number,z:number):number}
export class GroundCover{
  readonly root=new THREE.Group();private readonly cells=new Map<string,Cell>();private readonly meshes=new Map<string,THREE.InstancedMesh[][]>();
  private readonly eye={value:new THREE.Vector2(1e6,1e6)};private readonly reach={value:44};private readonly last=new THREE.Vector3(1e9,0,0);private dirty=true;private level=COVER_LEVELS.high;private share=1;private distance=1;
  constructor(private readonly world:CoverWorld,private readonly seed:number,library:NatureLibrary,private readonly materials:Record<NatureSlot,THREE.Material>){
    this.root.name='Ground cover';for(const material of new Set(Object.values(materials)))shrinkWithDistance(material,this.eye,this.reach);
    for(const asset of new Set(COVER_RULES.map(rule=>rule.asset))){const levels=library.get(asset);if(!levels)throw new Error(`Ground cover model ${asset} is missing`);
      this.meshes.set(asset,levels.map((parts,lod)=>parts.map(part=>{const mesh=new THREE.InstancedMesh(part.geometry,materials[part.slot],64);mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(64*3),3);mesh.name=`Ground cover ${asset} lod${lod}`;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.receiveShadow=true;this.root.add(mesh);return mesh;})));}
  }
  setQuality(quality:keyof typeof COVER_LEVELS,density=1,distance=1):void{this.level=COVER_LEVELS[quality];this.share=this.level.density*density;this.distance=distance;this.reach.value=this.level.reach*distance;this.dirty=true;}
  /** Something was built or removed here: plan the touched cells again. */
  invalidate(x:number,z:number,radius:number):void{for(const [key,cell] of this.cells)if(Math.abs((cell.cx+.5)*CELL-x)<radius+CELL&&Math.abs((cell.cz+.5)*CELL-z)<radius+CELL){this.cells.delete(key);this.dirty=true;}}
  private plan(cx:number,cz:number):Cell{
    const lists=new Map<string,ReturnType<typeof placeCell>>();for(const p of placeCell(this.world,cx,cz,CELL,this.seed+631,COVER_RULES)){const snow=this.world.climateAt(p.x,p.z).snow;if(COVER_PLANTS[p.asset]===undefined?snow>.4:/* plants thin out where the snow closes */hash2(Math.round(p.x*32),Math.round(p.z*32),17)<(snow-.18)/.24)continue;const list=lists.get(p.asset);if(list)list.push(p);else lists.set(p.asset,[p]);}
    const up=new THREE.Vector3(0,1,0),normal=new THREE.Vector3(),turn=new THREE.Quaternion(),tilt=new THREE.Quaternion(),matrix=new THREE.Matrix4(),at=new THREE.Vector3(),scale=new THREE.Vector3(),e=.35,batches:Batch[]=[];
    for(const [asset,list] of lists){const matrices=new Float32Array(list.length*16),tones=new Float32Array(list.length*3),ranks=new Float32Array(list.length),plant=COVER_PLANTS[asset]!==undefined;
      // Rank order lets a lower density keep a stable, evenly thinned subset.
      list.map((p,i)=>({p,rank:hash2(Math.round(p.x*64),Math.round(p.z*64),this.seed+i)})).sort((a,b)=>a.rank-b.rank).forEach(({p,rank},i)=>{ranks[i]=rank;turn.setFromAxisAngle(up,p.yaw);normal.set(this.world.heightAt(p.x-e,p.z)-this.world.heightAt(p.x+e,p.z),2*e,this.world.heightAt(p.x,p.z-e)-this.world.heightAt(p.x,p.z+e)).normalize();if(!p.flat)normal.lerp(up,.6).normalize();turn.premultiply(tilt.setFromUnitVectors(up,normal));
        matrix.compose(at.set(p.x,p.y-(plant?.03:0),p.z),turn,scale.set(p.scale,p.scale*(plant?.8+hash2(Math.round(p.x*50),Math.round(p.z*50),7)*.5:1),p.scale)).toArray(matrices,i*16);
        if(!plant){tones.fill(1,i*3,i*3+3);return;}const grain=hash2(Math.round(p.x*40),Math.round(p.z*40),11),pale=/^dry/.test(asset),faded=pale||/^heather|^reed/.test(asset)?.25:Math.min(1,this.world.dryness(p.x,p.z)*.7+grain*grain*.45),value=(pale?.50:/^fern/.test(asset)?.46:.68)+grain*.26;tones[i*3]=value*(.88+faded*.28);tones[i*3+1]=value*(.92+faded*.03);tones[i*3+2]=value*(.84-faded*.14);});
      batches.push({asset,matrices,tones,ranks,count:list.length});}
    return{cx,cz,batches};
  }
  /** `budget` is the time in milliseconds that may be spent on new cells now. */
  update(eye:THREE.Vector3,budget=2.5):void{
    const reach=this.level.reach*this.distance,cx=Math.floor(eye.x/CELL),cz=Math.floor(eye.z/CELL),n=Math.ceil(reach/CELL),wanted:{key:string;x:number;z:number;d:number}[]=[];this.eye.value.set(eye.x,eye.z);
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const d=Math.hypot((cx+i+.5)*CELL-eye.x,(cz+j+.5)*CELL-eye.z);if(d<reach+CELL*.7)wanted.push({key:`${cx+i},${cz+j}`,x:cx+i,z:cz+j,d});}
    const missing=wanted.filter(cell=>!this.cells.has(cell.key));if(missing.length){missing.sort((a,b)=>a.d-b.d);const start=performance.now();for(const cell of missing){this.cells.set(cell.key,this.plan(cell.x,cell.z));this.dirty=true;if(performance.now()-start>budget)break;}
      if(this.cells.size>700){const keep=new Set(wanted.map(cell=>cell.key));for(const [key,cell] of this.cells)if(!keep.has(key)&&Math.hypot((cell.cx+.5)*CELL-eye.x,(cell.cz+.5)*CELL-eye.z)>reach*2)this.cells.delete(key);}}
    if(!this.dirty&&this.last.distanceToSquared(eye)<4)return;this.dirty=false;this.last.copy(eye);
    const plans=new Map<string,[Batch,number][][]>();
    for(const cell of wanted){const planned=this.cells.get(cell.key);if(!planned)continue;for(const batch of planned.batches){const detailed=COVER_PLANTS[batch.asset]!==undefined,lod=detailed&&cell.d<this.level.near?0:cell.d<(detailed?this.level.far:this.level.near+4)?1:2;if(!detailed&&cell.d>reach*.72)continue;let take=batch.count;if(this.share<1){take=0;while(take<batch.count&&batch.ranks[take]!<this.share)take++;}if(!take)continue;let levels=plans.get(batch.asset);if(!levels)plans.set(batch.asset,levels=[[],[],[]]);levels[lod]!.push([batch,take]);}}
    for(const [asset,levels] of this.meshes)levels.forEach((meshes,lod)=>{const list=plans.get(asset)?.[lod]??[],total=list.reduce((sum,[,take])=>sum+take,0);
      for(const mesh of meshes){mesh.count=total;mesh.visible=total>0;if(!total)continue;
        if(mesh.instanceMatrix.count<total){const size=Math.ceil(total*1.35);mesh.dispose();mesh.instanceMatrix=new THREE.InstancedBufferAttribute(new Float32Array(size*16),16);mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(size*3),3);}
        let at=0;for(const [batch,take] of list){(mesh.instanceMatrix.array as Float32Array).set(batch.matrices.subarray(0,take*16),at*16);(mesh.instanceColor!.array as Float32Array).set(batch.tones.subarray(0,take*3),at*3);at+=take;}
        mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,total*16);mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.clearUpdateRanges();mesh.instanceColor!.addUpdateRange(0,total*3);mesh.instanceColor!.needsUpdate=true;}});
  }
  /** Fill the first view before it is shown. */
  prepare(eye:THREE.Vector3):void{this.update(eye,1000);}
  stats():{cells:number;instances:number;triangles:number;draws:number}{let instances=0,triangles=0,draws=0;for(const levels of this.meshes.values())for(const meshes of levels)meshes.forEach((mesh,i)=>{if(!mesh.count)return;draws++;triangles+=mesh.count*(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3;if(!i)instances+=mesh.count;});return{cells:this.cells.size,instances,triangles:Math.round(triangles),draws};}
  dispose():void{this.root.removeFromParent();for(const levels of this.meshes.values())for(const meshes of levels)for(const mesh of meshes){mesh.geometry.dispose();mesh.dispose();}for(const material of new Set(Object.values(this.materials)))material.dispose();}
}
