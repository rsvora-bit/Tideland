import * as THREE from 'three';
import type {CollisionBox} from '../physics/PhysicsWorld';
import {placeCell,type DetailContext,type DetailRule,type Placement,type PlacementWorld} from '../rendering/envArt/landscape/landscapeCatalog';
import {randomSource,smoothstep as sst} from './noise';

/**
 * Solid landforms of world revision 7: crags, ledges, arches, sea stacks, cliffs, boulder groups and fallen trees. The plan is a
 * pure function of the seed and the ground, so the drawn rock and its collider always agree and nothing has to be saved.
 */
export type LandformHulls=Readonly<Record<string,number[][]>>;
export interface Landform extends Placement{id:string;radius:number;big:boolean}
const CELL=40;
const not=(v:number)=>1-v,land=(c:DetailContext)=>c.band==='inland'||c.band==='backshore'?1:0,gentle=(c:DetailContext)=>not(sst(.30,.5,c.slope)),steep=(c:DetailContext)=>sst(.34,.6,c.slope),high=(c:DetailContext)=>sst(20,34,c.height);
const wood=(c:DetailContext)=>land(c)*c.forest*not(c.snow),meadow=(c:DetailContext)=>land(c)*not(c.forest)*not(c.snow)*not(c.arid)*not(c.marsh),sea=(from:number,to:number)=>(c:DetailContext)=>c.height>from&&c.height<to?1:0;
/** Densities are instances per 100 square metres where `where` is 1, before overlapping ones are dropped. */
const BIG:readonly DetailRule[]=[
  {asset:'crag_a',density:.055,where:c=>land(c)*high(c)*(.35+.65*steep(c)),scale:[.9,1.9],maxSlope:1.3,foot:3.2,sink:.55},
  {asset:'crag_b',density:.045,where:c=>land(c)*high(c)*(.35+.65*steep(c)),scale:[.9,1.7],maxSlope:1.3,foot:2.4,sink:.5},
  {asset:'ridge_a',density:.022,where:c=>land(c)*sst(26,40,c.height),scale:[.8,1.4],maxSlope:.9,foot:4,sink:.6},
  {asset:'ledge_a',density:.026,where:c=>(wood(c)*.8+meadow(c))*(.35+.65*sst(.16,.34,c.slope)),scale:[.75,1.6],maxSlope:.75,foot:2.6,sink:.4},
  {asset:'mesa_a',density:.030,where:c=>land(c)*c.arid*gentle(c),scale:[.9,1.9],maxSlope:.5,foot:2.6,sink:.35},
  {asset:'arch_a',density:.012,where:c=>land(c)*c.arid*gentle(c),scale:[1,1.7],maxSlope:.35,foot:2.8,sink:.3},
  {asset:'hoodoo_a',density:.034,where:c=>land(c)*c.arid*gentle(c),scale:[.8,1.7],maxSlope:.5,cluster:[60,.45],foot:1.6,sink:.3},
  {asset:'cliff_face_a',density:.16,where:c=>c.height>1.4&&c.height<13?sst(.40,.62,c.slope):0,scale:[.6,1],maxSlope:1.7,foot:3.6,sink:.8},
  {asset:'cliff_face_b',density:.16,where:c=>c.height>1.4&&c.height<13?sst(.40,.62,c.slope):0,scale:[.6,1],maxSlope:1.7,foot:3,sink:.8},
  {asset:'cliff_face_c',density:.16,where:c=>c.height>1.4&&c.height<13?sst(.40,.62,c.slope):0,scale:[.7,1.1],maxSlope:1.7,foot:2.4,sink:.7},
  {asset:'sea_stack_a',density:.016,where:sea(-3.4,-.5),scale:[.8,1.7],maxSlope:.8,cluster:[90,.55],foot:2,sink:.3},
  {asset:'sea_stack_b',density:.024,where:sea(-3,-.4),scale:[.8,1.6],maxSlope:.8,cluster:[90,.55],foot:2,sink:.3},
  {asset:'reef_a',density:.030,where:sea(-1.6,.5),scale:[.8,1.6],maxSlope:.8,cluster:[70,.5],foot:2.2,sink:.2},
  {asset:'tide_boulders_a',density:.030,where:sea(-.5,1.2),scale:[.6,1.3],maxSlope:.7,cluster:[60,.5],foot:1.6,sink:.25},
  {asset:'wave_shelf_a',density:.008,where:sea(-.6,.9),scale:[.8,1.2],maxSlope:.4,cluster:[90,.55],foot:2.6,sink:.15},
];
const SMALL:readonly DetailRule[]=[
  {asset:'boulder_a',density:.050,where:c=>land(c)*(.35+.65*high(c)),scale:[.7,1.7],maxSlope:.9,cluster:[48,.52],foot:.9,sink:.22},
  {asset:'boulder_b',density:.040,where:c=>land(c)*not(c.arid*.4),scale:[.6,1.6],maxSlope:.9,cluster:[52,.54],foot:1.1,sink:.25},
  {asset:'boulder_c',density:.050,where:c=>c.height>.8?.5+.5*c.arid:0,scale:[.7,1.6],maxSlope:.9,cluster:[44,.52],foot:.8,sink:.22},
  {asset:'boulder_d',density:.045,where:c=>c.height>.8?.4+.6*Math.max(c.arid,meadow(c)*.6):0,scale:[.7,1.5],maxSlope:.9,cluster:[50,.54],foot:.8,sink:.22},
  {asset:'boulder_e',density:.045,where:c=>wood(c)+.6*c.marsh*land(c),scale:[.7,1.6],maxSlope:.9,cluster:[46,.5],foot:.8,sink:.22},
  {asset:'log_mossy',density:.050,where:c=>wood(c)*not(sst(22,32,c.height)),scale:[.8,1.25],maxSlope:.38,cluster:[34,.5],flat:true,foot:1.2,sink:.03},
  {asset:'log_conifer',density:.045,where:c=>land(c)*c.forest*sst(8,20,c.height),scale:[.75,1.1],maxSlope:.38,cluster:[40,.5],flat:true,foot:1.6,sink:.03},
  {asset:'log_birch',density:.030,where:c=>wood(c)*.7+land(c)*c.marsh,scale:[.8,1.1],maxSlope:.38,cluster:[40,.5],flat:true,foot:1.4,sink:.03},
  {asset:'windthrow_spruce',density:.012,where:c=>land(c)*c.forest,scale:[.8,1.1],maxSlope:.25,foot:1.6,sink:.06},
  {asset:'stump_conifer',density:.040,where:wood,scale:[.8,1.3],maxSlope:.45,cluster:[30,.5],foot:.4,sink:.05},
  {asset:'stump_oak',density:.030,where:c=>wood(c)*.8+meadow(c)*.25,scale:[.7,1.1],maxSlope:.45,cluster:[34,.52],foot:.5,sink:.05},
  {asset:'snag_conifer',density:.016,where:c=>land(c)*(c.marsh+c.forest*.35+.4*high(c)*not(c.snow*.5)),scale:[.6,1],maxSlope:.45,foot:.4,sink:.15},
  {asset:'snag_broad',density:.016,where:c=>land(c)*(c.marsh+c.arid*.6),scale:[.8,1.2],maxSlope:.4,foot:.4,sink:.12},
];
const BASE_BOULDERS=['boulder_a','boulder_b','boulder_c','boulder_d','boulder_e'] as const;
export const LANDFORM_ASSETS:readonly string[]=[...new Set([...BIG,...SMALL].map(rule=>rule.asset))];

/** Half width of an asset on the ground, from its collision shape. */
export function landformRadius(hulls:LandformHulls,asset:string):number{let r=0;for(const hull of hulls[asset]??[])for(let i=0;i<hull.length;i+=3)r=Math.max(r,Math.hypot(hull[i]!,hull[i+2]!));return r;}

export function planLandforms(world:PlacementWorld,halfSize:number,seed:number,hulls:LandformHulls):Landform[]{
  const out:Landform[]=[],grid=new Map<string,Landform[]>(),key=(x:number,z:number)=>`${Math.floor(x/24)},${Math.floor(z/24)}`,radii=new Map(LANDFORM_ASSETS.map(asset=>[asset,landformRadius(hulls,asset)]));
  const tooClose=(x:number,z:number,r:number,share:number)=>{const cx=Math.floor(x/24),cz=Math.floor(z/24);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const other of grid.get(`${cx+i},${cz+j}`)??[])if(Math.hypot(other.x-x,other.z-z)<(other.radius+r)*share)return true;return false;};
  const add=(p:Placement,big:boolean)=>{const radius=(radii.get(p.asset)??1)*p.scale,item:Landform={...p,id:`landform-${out.length}`,radius,big};out.push(item);const k=key(p.x,p.z),cell=grid.get(k);if(cell)cell.push(item);else grid.set(k,[item]);};
  const n=Math.ceil(halfSize/CELL),cells:[number,number][]=[];for(let i=-n;i<n;i++)for(let j=-n;j<n;j++)cells.push([i,j]);
  for(const [cx,cz] of cells)for(const p of placeCell(world,cx,cz,CELL,seed+4801,BIG)){const r=(radii.get(p.asset)??1)*p.scale;if(!world.free(p.x,p.z,r)||tooClose(p.x,p.z,r,1.15))continue;add(p,true);}
  // Broken pieces at the foot of a crag tie it to the ground; a lone model would look put down.
  const rand=randomSource(seed+9127);for(const rock of [...out]){const wet=rock.y<.4,count=wet?1:2+Math.floor(rand()*4);for(let i=0;i<count;i++){const a=rand()*Math.PI*2,d=rock.radius*(.78+rand()*.55),x=rock.x+Math.cos(a)*d,z=rock.z+Math.sin(a)*d,scale=.45+rand()*rand()*1.1,asset=BASE_BOULDERS[Math.floor(rand()*BASE_BOULDERS.length)]!,yaw=rand()*Math.PI*2;if(!world.free(x,z,scale))continue;let y=Infinity;for(let q=0;q<6;q++)y=Math.min(y,world.heightAt(x+Math.cos(q*1.047)*scale*.8,z+Math.sin(q*1.047)*scale*.8));add({asset,x,y:y-.14*scale,z,yaw,scale,flat:false},false);}}
  for(const [cx,cz] of cells)for(const p of placeCell(world,cx,cz,CELL,seed+7717,SMALL)){const r=(radii.get(p.asset)??1)*p.scale;if(!world.free(p.x,p.z,r)||tooClose(p.x,p.z,r,1))continue;add(p,false);}
  return out;
}
const UP=new THREE.Vector3(0,1,0);
/** Pose of a landform, shared by the picture and its collider. Trunks lie along the slope, rocks stand upright. */
export function landformMatrix(form:Placement,heightAt:(x:number,z:number)=>number,target=new THREE.Matrix4()):THREE.Matrix4{
  const turn=new THREE.Quaternion().setFromAxisAngle(UP,form.yaw);
  if(form.flat){const e=1.6;turn.premultiply(new THREE.Quaternion().setFromUnitVectors(UP,new THREE.Vector3(heightAt(form.x-e,form.z)-heightAt(form.x+e,form.z),2*e,heightAt(form.x,form.z-e)-heightAt(form.x,form.z+e)).normalize()));}
  return target.compose(new THREE.Vector3(form.x,form.y,form.z),turn,new THREE.Vector3().setScalar(form.scale));
}
/** One axis-aligned box for quick tests, with the exact convex pieces for physics. */
export function landformCollider(form:Landform,hulls:LandformHulls,heightAt:(x:number,z:number)=>number):CollisionBox{
  const matrix=landformMatrix(form,heightAt),box=new THREE.Box3(),point=new THREE.Vector3(),pieces=(hulls[form.asset]??[]).map(hull=>{const o=new Float32Array(hull.length);for(let i=0;i<hull.length;i+=3){point.set(hull[i]!,hull[i+1]!,hull[i+2]!).applyMatrix4(matrix);box.expandByPoint(point);point.toArray(o,i);}return o;});
  const centre=box.getCenter(new THREE.Vector3()),half=box.getSize(new THREE.Vector3()).multiplyScalar(.5);
  return{position:{x:centre.x,y:centre.y,z:centre.z},halfExtents:{x:half.x,y:half.y,z:half.z},hulls:pieces};
}
