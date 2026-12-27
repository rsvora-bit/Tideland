import * as THREE from 'three';
import {hash2,placeCell,DETAIL_RULES,type DetailContext,type DetailRule,type PlacementWorld} from '../envArt/landscape/landscapeCatalog';
import {smoothstep as sst} from '../../world/noise';
import type {NatureLibrary,NatureSlot} from './natureAssets';
import {EVERYWHERE,PlantQuarters,fadedCopy,stillGrows,type PlantView} from '../vegetationDistance';

/**
 * Small plants, stones and litter around the player. Every 8 m cell is a pure function of the seed, so leaving and coming back
 * shows the same ground; nothing here collides, is saved or can be gathered. It belongs to the picture only, for old worlds too.
 */
const not=(v:number)=>1-v,/* the ground is painted white from here on */bare=(c:DetailContext)=>not(sst(.24,.6,c.snow)),land=(c:DetailContext)=>c.band==='inland'||c.band==='backshore'?1:0,wood=(c:DetailContext)=>land(c)*c.forest*bare(c),high=(c:DetailContext)=>land(c)*sst(24,40,c.height)*not(sst(.12,.42,c.snow));
const open=(c:DetailContext)=>land(c)*not(c.forest)*bare(c)*not(c.arid)*not(c.marsh)*not(sst(34,48,c.height)),marsh=(c:DetailContext)=>land(c)*c.marsh*bare(c),dry=(c:DetailContext)=>land(c)*c.arid*bare(c),shore=(c:DetailContext)=>c.band==='backshore'?1:c.band==='berm'?.22:0;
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
/** Grass and litter go straight from the detailed to the light model: the middle one differs by a few triangles and would cost a draw call per kind. */
const twoLevels=(asset:string):boolean=>COVER_PLANTS[asset]===undefined||/^(grass|meadow|drygrass)/.test(asset);
/** Where each level comes in and goes out, in metres. Without a detailed level (`near` 0) everything keeps the middle one. */
const edges=(asset:string,{near,far}:CoverLevel):{in:readonly number[];out:readonly number[]}=>{
  if(!near||!twoLevels(asset))return{in:[-1,near||-1,far],out:[near,far,Infinity]};
  const until=COVER_PLANTS[asset]===undefined?near+(far-near)*.3:near;return{in:[-1,Infinity,until],out:[until,-Infinity,Infinity]};
};
const CELL=8;
export interface CoverLevel{/** share of the full density */density:number;/** metres up to which the detailed and the middle model are drawn */near:number;far:number}
export const COVER_LEVELS:Readonly<Record<'low'|'medium'|'high'|'ultra',CoverLevel>>={low:{density:.28,near:0,far:8},medium:{density:.55,near:6,far:14},high:{density:.72,near:5,far:11},ultra:{density:1,near:12,far:26}};
/** Litter, stones and shells lie flat: beyond this many metres nobody can make them out. */
const LITTER_REACH=46;
/** Share of the reach at which the first plants and the first litter end. */
const PLANTS_THIN=.45,LITTER_THIN=.6;
/** Metres walked before the drawn lists are renewed, and how much more than the visible they hold meanwhile. */
const STEP=2.5,SPARE=4;
interface Batch{asset:string;matrices:Float32Array;tones:Float32Array;ranks:Float32Array;count:number}
interface Cell{cx:number;cz:number;batches:Batch[]}
/** A batch of a cell, how many of its plants, and the quarter around the player. */
type Listed=[Batch,number,number];
interface Wanted{key:number;x:number;z:number;d:number}
const cellKey=(x:number,z:number):number=>(x+4096)*8192+z+4096;
export interface CoverWorld extends PlacementWorld{/** 0 fresh .. 1 sun-bleached, the tone of the meadow around it */dryness(x:number,z:number):number}
export class GroundCover{
  readonly root=new THREE.Group();private readonly cells=new Map<number,Cell>();private readonly meshes=new Map<string,PlantQuarters[][]>();
  private readonly eye={value:new THREE.Vector2(1e6,1e6)};private readonly plantReach={value:80};private readonly litterReach={value:LITTER_REACH};private readonly bands=new Map<string,{asset:string;lod:number;band:THREE.Vector4}>();private readonly drawn=new Set<THREE.Material>();
  private readonly listed=new THREE.Vector3(1e9,0,0);private readonly searched=new THREE.Vector3(1e9,0,0);private readonly before=new THREE.Vector3(1e9,0,0);private readonly pace=new THREE.Vector2();private beforeAt=0;
  private missing:Wanted[]=[];private stale=true;private arrived=false;private listedAt=0;private queue:{asset:string;levels:Listed[][]}[]=[];private level=COVER_LEVELS.high;private share=1;
  constructor(private readonly world:CoverWorld,private readonly seed:number,library:NatureLibrary,private readonly materials:Record<NatureSlot,THREE.Material>){
    this.root.name='Ground cover';const copies=new Map<string,THREE.Material>();
    const surface=(slot:NatureSlot,lod:number,plant:boolean,asset:string)=>{const kind=`${lod} ${plant} ${twoLevels(asset)}`,id=`${slot} ${kind}`;let range=this.bands.get(kind);if(!range)this.bands.set(kind,range={asset,lod,band:EVERYWHERE()});let material=copies.get(id);if(!material){material=fadedCopy(materials[slot],{eye:this.eye,reach:plant?this.plantReach:this.litterReach,band:{value:range.band},thinFrom:plant?PLANTS_THIN:LITTER_THIN,widen:plant?.5:0,low:plant});copies.set(id,material);this.drawn.add(material);}return material;};
    for(const asset of new Set(COVER_RULES.map(rule=>rule.asset))){const levels=library.get(asset),plant=COVER_PLANTS[asset]!==undefined;if(!levels)throw new Error(`Ground cover model ${asset} is missing`);
      this.meshes.set(asset,levels.map((parts,lod)=>parts.map(part=>{const quarters=new PlantQuarters(part.geometry,surface(part.slot,lod,plant,asset),`Ground cover ${asset} lod${lod}`,true,lod===2);for(const mesh of quarters.meshes){mesh.receiveShadow=true;this.root.add(mesh);}return quarters;})));}
  }
  setQuality(quality:keyof typeof COVER_LEVELS,density=1,reach=this.plantReach.value):void{
    this.level=COVER_LEVELS[quality];this.share=this.level.density*density;this.plantReach.value=reach;this.litterReach.value=Math.min(LITTER_REACH,reach*.72);
    const blend=(metres:number)=>Math.min(4,metres*.3);
    for(const {asset,lod,band} of this.bands.values()){const edge=edges(asset,this.level),from=edge.in[lod]!,to=edge.out[lod]!;
      if(to<=0||from===Infinity)band.set(-2,-1,-2,-1);else band.set(from>0?from-blend(from):-2,from>0?from:-1,to===Infinity?1e6:to-blend(to),to===Infinity?1e6+1:to);}
    this.stale=true;this.searched.set(1e9,0,0);
  }
  /** Something was built or removed here: plan the touched cells again. */
  invalidate(x:number,z:number,radius:number):void{for(const [key,cell] of this.cells)if(Math.abs((cell.cx+.5)*CELL-x)<radius+CELL&&Math.abs((cell.cz+.5)*CELL-z)<radius+CELL){this.cells.delete(key);this.stale=true;this.searched.set(1e9,0,0);}}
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
  /** Cells within reach that are not planned yet, nearest first. Those on the way of a runner are planned before they can be seen. */
  private search(eye:THREE.Vector3):void{
    const reach=this.plantReach.value+SPARE+CELL,ax=eye.x+this.pace.x*1.6,az=eye.z+this.pace.y*1.6,far=reach+Math.hypot(ax-eye.x,az-eye.z),n=Math.ceil(far/CELL),cx=Math.floor(eye.x/CELL),cz=Math.floor(eye.z/CELL);this.searched.copy(eye);this.missing.length=0;
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const x=cx+i,z=cz+j,key=cellKey(x,z);if(this.cells.has(key))continue;const mx=(x+.5)*CELL,mz=(z+.5)*CELL,d=Math.min(Math.hypot(mx-eye.x,mz-eye.z),Math.hypot(mx-ax,mz-az));if(d<reach)this.missing.push({key,x,z,d});}
    this.missing.sort((a,b)=>b.d-a.d);
    if(this.cells.size>4*(reach/CELL)**2*1.6)for(const [key,cell] of this.cells)if(Math.hypot((cell.cx+.5)*CELL-eye.x,(cell.cz+.5)*CELL-eye.z)>reach*1.4)this.cells.delete(key);
  }
  /** Which plants of which cells belong to every model and detail level now. Neighbouring levels overlap; the shader blends them. */
  private list(eye:THREE.Vector3):void{
    this.listed.copy(eye);this.listedAt=performance.now();this.arrived=false;const plans=new Map<string,Listed[][]>(),plants=this.plantReach.value+SPARE,litter=this.litterReach.value+SPARE,n=Math.ceil(plants/CELL)+1,cx=Math.floor(eye.x/CELL),cz=Math.floor(eye.z/CELL);
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const cell=this.cells.get(cellKey(cx+i,cz+j));if(!cell)continue;const dx=Math.abs((cell.cx+.5)*CELL-eye.x),dz=Math.abs((cell.cz+.5)*CELL-eye.z),closest=Math.hypot(Math.max(0,dx-CELL/2),Math.max(0,dz-CELL/2)),farthest=Math.hypot(dx+CELL/2,dz+CELL/2),quarter=PlantQuarters.of((cell.cx+.5)*CELL-eye.x,(cell.cz+.5)*CELL-eye.z,closest);if(closest>plants)continue;
      for(const batch of cell.batches){if(closest>litter&&COVER_PLANTS[batch.asset]===undefined)continue;let take=batch.count;if(this.share<1){take=0;while(take<batch.count&&batch.ranks[take]!<this.share)take++;}if(!take)continue;let levels=plans.get(batch.asset);if(!levels)plans.set(batch.asset,levels=[[],[],[]]);
        const edge=edges(batch.asset,this.level);for(let lod=0;lod<3;lod++)if(edge.out[lod]!>0&&closest<=edge.out[lod]!+SPARE&&farthest>=edge.in[lod]!*.7-SPARE)levels[lod]!.push([batch,take,quarter]);}}
    this.queue=[...this.meshes.keys()].map(asset=>({asset,levels:plans.get(asset)??[[],[],[]]}));
  }
  private fill({asset,levels}:{asset:string;levels:Listed[][]}):void{
    const plant=COVER_PLANTS[asset]!==undefined,reach=plant?this.plantReach.value:this.litterReach.value,thin=plant?PLANTS_THIN:LITTER_THIN,ex=this.listed.x,ez=this.listed.z,edge=edges(asset,this.level),from=edge.in.map(metres=>metres*.7-SPARE),to=edge.out.map(metres=>metres+SPARE);
    this.meshes.get(asset)!.forEach((parts,lod)=>{const list=levels[lod]!,room=[0,0,0,0,0];for(const [,take,quarter] of list)room[quarter]!+=take;
      for(const quarters of parts){quarters.begin(room);for(const [batch,take,quarter] of list){const m=batch.matrices;for(let i=0;i<take;i++){const x=m[i*16+12]!,z=m[i*16+14]!,d=Math.hypot(x-ex,z-ez);/* A cell reaches over the edge of its level; the shader would throw those plants away. */if(d>=from[lod]!&&d<=to[lod]!&&stillGrows(x,z,d,reach,thin,SPARE))quarters.add(quarter,m,batch.tones,i,1);}}quarters.end();}});
  }
  /** `budget` is the time in milliseconds that may be spent on new cells and lists now. */
  update(eye:THREE.Vector3,budget=1.6,view:PlantView|null=null):void{
    this.renew(eye,budget);for(const levels of this.meshes.values())for(const parts of levels)for(const quarters of parts)quarters.show(view);
  }
  private renew(eye:THREE.Vector3,budget:number):void{
    const start=performance.now(),passed=(start-this.beforeAt)/1000,jump=this.before.distanceToSquared(eye)>144;this.eye.value.set(eye.x,eye.z);
    // A smooth pace tells where a runner will be; a jump to another place is no pace.
    if(jump)this.pace.set(0,0);else if(passed>.001){const ease=Math.min(1,passed*4),limit=9,px=THREE.MathUtils.clamp((eye.x-this.before.x)/passed,-limit,limit),pz=THREE.MathUtils.clamp((eye.z-this.before.z)/passed,-limit,limit);this.pace.x+=(px-this.pace.x)*ease;this.pace.y+=(pz-this.pace.y)*ease;}this.before.copy(eye);this.beforeAt=start;
    if(this.searched.distanceToSquared(eye)>9)this.search(eye);
    if(this.missing.length){const allowed=this.missing[this.missing.length-1]!.d<this.plantReach.value*.5?budget*2.5:budget;while(this.missing.length){const cell=this.missing.pop()!;if(!this.cells.has(cell.key))this.cells.set(cell.key,this.plan(cell.x,cell.z));this.arrived=true;if(performance.now()-start>allowed)break;}}
    // Built ground and jumps show at once; walking spreads the work, for the lists hold a little more than what is seen.
    if(this.stale||jump){this.stale=false;this.list(eye);for(const entry of this.queue)this.fill(entry);this.queue.length=0;return;}
    if(!this.queue.length&&(this.listed.distanceToSquared(eye)>STEP*STEP||this.arrived&&start-this.listedAt>250)){this.list(eye);return;}
    while(this.queue.length&&performance.now()-start<budget)this.fill(this.queue.shift()!);
  }
  /** Fill the first view before it is shown. */
  prepare(eye:THREE.Vector3):void{this.searched.set(1e9,0,0);this.update(eye,1e6);this.stale=true;this.update(eye,1e6);}
  stats():{cells:number;instances:number;triangles:number;draws:number}{let instances=0,triangles=0,draws=0;for(const levels of this.meshes.values())for(const meshes of levels)meshes.forEach((quarters,i)=>{for(const mesh of quarters.meshes){if(!mesh.visible)continue;draws++;triangles+=mesh.count*(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3;if(!i)instances+=mesh.count;}});return{cells:this.cells.size,instances,triangles:Math.round(triangles),draws};}
  dispose():void{this.root.removeFromParent();for(const levels of this.meshes.values())for(const parts of levels)for(const quarters of parts)for(const mesh of quarters.meshes){mesh.geometry.dispose();mesh.dispose();}for(const material of [...this.drawn,...new Set(Object.values(this.materials))])material.dispose();}
}
