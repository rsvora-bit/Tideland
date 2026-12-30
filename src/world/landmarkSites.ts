import * as THREE from 'three';
import type {CollisionBox} from '../physics/PhysicsWorld';
import type {IslandTerrain} from '../terrain/island';
import type {WorldLayout} from '../survival/WorldSurvival';
import {HARBOR} from './harborFrame';
import {isDeepWreck} from './wreckPlan';
import raw from './landmarkSites.json';

/** Shapes measured on the models by tools/world-art/build_sites_v5.py: solid pieces and the places of saved containers. */
interface SiteShape{triangles:number[];min:number[];max:number[];solids:{c:number[];h:number[];q:number[]}[];anchors:Partial<Record<SiteAnchor,number[]>>}
export type SiteAnchor='loot'|'cache'|'recycler'|'note'|'panel'|'pump'|'bench'|'repair'|'fire'|`vend${number}`|`trader${number}`|`stall${number}`|`tower${number}`|`crate${number}`|'safe';
export interface LandmarkSite{id:string;kind:number;x:number;y:number;z:number;/** turns the front of the model (+Z) */yaw:number}
const SHAPES=raw as unknown as Record<string,SiteShape>;
export const WRECK=5,PIER=6,COAST_STATION=11;
/** Small abandoned places (revision 8), see outposts.ts. */
export const OUTPOST:readonly number[]=[8,9,10,11,12,13,14];
/** Places of v0.20 (revision 10): garage, boat shed, field clinic and the boat on the sea bed. Built by tools/world-art/build_places_v10.py. */
export const BOAT_SHED=16,SUNKEN_BOAT=18,NEW_PLACES:readonly number[]=[15,16,17,18];
/** Places of revision 12, joined by one power line: lighthouse on a headland, petrol station by a road, substation. Built by tools/world-art/build_places_v13.py. */
export const LIGHTHOUSE=19,PETROL_STATION=20,SUBSTATION=21,POWER_PLACES:readonly number[]=[SUBSTATION,PETROL_STATION,LIGHTHOUSE];
/** The walled trading post (revision 15), see outpostPlan.ts. Built by tools/world-art/build_outpost_v22.py. */
export const TRADING_POST=22;
/** The freighter: never a place of the land, see shipLane.ts and ShipService.ts. Built by tools/world-art/build_ship_v22.py. */
export const CARGO_SHIP=23;
/** The Harbor where the freighter docks (revision 15), see harborPlan.ts. Built by tools/world-art/build_harbor_v22.py. */
export const HARBOR_PLACE=24;
const POST_X=26,POST_Z=21;
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));

/** Faces every site down its road, or out to sea, and levels a yard for it. Deterministic: only the terrain and the layout decide. */
export function placeLandmarkSites(terrain:IslandTerrain,layout:WorldLayout):LandmarkSite[]{
  const sites:LandmarkSite[]=[],yards:{x:number;z:number;y:number;inner:number;outer:number;/** The ground falls into the sea before a quay that looks this way. */quay?:{yaw:number;at:number;wide:number}}[]=[];
  for(const poi of layout.pois){const {x,z}=poi.position,seaward=poi.kind===WRECK||poi.kind===PIER||poi.kind===COAST_STATION||poi.kind===BOAT_SHED;let yaw=0;
    if(seaward){let best=Infinity;for(let i=0;i<48;i++){const a=i/48*Math.PI*2;let score=0;for(const [d,w] of [[8,2],[14,2],[20,1.5],[27,1]] as const)for(const side of [-3,0,3])score+=w*Math.max(-4,terrain.heightAt(x+Math.sin(a)*d+Math.cos(a)*side,z+Math.cos(a)*d-Math.sin(a)*side));if(score<best){best=score;yaw=a;}}}
    else{const roads:number[]=[];for(const trail of layout.trails)for(const end of [trail[0],trail.at(-1)]){if(!end||Math.hypot(end.x-x,end.z-z)>1)continue;const points=end===trail[0]?trail:[...trail].reverse(),out=points.find(p=>Math.hypot(p.x-x,p.z-z)>12);if(out)roads.push(Math.atan2(out.x-x,out.z-z));}
      // The buildings stand behind the yard: keep that side as far from every road as possible.
      let best=-Infinity;for(let i=0;i<48;i++){const a=i/48*Math.PI*2,clear=Math.min(Math.PI,...roads.map(road=>Math.abs(wrap(road-a-Math.PI)))),downhill=terrain.heightAt(x,z)-terrain.heightAt(x+Math.sin(a)*14,z+Math.cos(a)*14),score=Math.min(1.75,clear)+downhill*.03;if(score>best){best=score;yaw=a;}}}
    const sin=Math.sin(yaw),cos=Math.cos(yaw),mean=(px:number,pz:number,r:number)=>{let sum=terrain.heightAt(px,pz);for(let i=0;i<8;i++)sum+=terrain.heightAt(px+Math.cos(i*Math.PI/4)*r,pz+Math.sin(i*Math.PI/4)*r);return sum/9;};
    let y:number;
    if(poi.kind===WRECK){const cx=x+sin*5,cz=z+cos*5;y=Math.max(.75,Math.min(2.2,mean(cx,cz,3)));yards.push({x:cx,z:cz,y,inner:8,outer:17});}
    else if(poi.kind===SUNKEN_BOAT){/* Nothing is levelled under water: the boat settles into the lowest part of the sand under it. */y=mean(x,z,3.4)-.12;yaw=Math.sin(x*12.9+z*4.1)*Math.PI;}
    else if(poi.kind===COAST_STATION||poi.kind===BOAT_SHED){const cx=x-sin*4,cz=z-cos*4;y=Math.max(1.25,Math.min(3.2,mean(cx,cz,6)));yards.push({x:cx,z:cz,y,inner:9,outer:17});}
    else if(poi.kind===TRADING_POST){/* The gate opens exactly to the road, and the road was laid for this height. */const road=layout.trails.flatMap(trail=>[trail[0],trail.at(-1)]).filter((p):p is NonNullable<typeof p>=>!!p&&Math.hypot(p.x-x,p.z-z)<30)[0];if(road)yaw=Math.atan2(road.x-x,road.z-z);y=terrain.heightAt(x,z);yards.push({x,z,y,inner:36,outer:66});}
    else if(isDeepWreck(poi.kind)){/* on the bed as it is, a little into the sand */yaw=poi.yaw??0;y=(mean(x,z,4)+mean(x,z,9))/2-.05;}
    else if(poi.kind===HARBOR_PLACE){yaw=poi.yaw??0;y=HARBOR.LEVEL;yards.push({x:x+Math.sin(yaw)*HARBOR.YARD_Z,z:z+Math.cos(yaw)*HARBOR.YARD_Z,y,inner:HARBOR.INNER,outer:HARBOR.OUTER,quay:{yaw,at:HARBOR.QUAY-HARBOR.YARD_Z-1.4,wide:HARBOR.HALF_X}});}
    else if(poi.kind===PIER)y=Math.max(1.5,terrain.heightAt(x,z));
    else{const cx=x-sin*3.4,cz=z-cos*3.4;y=mean(cx,cz,6);yards.push({x:cx,z:cz,y,inner:10,outer:21});}
    sites.push({id:poi.id,kind:poi.kind,x,y,z,yaw});}
  terrain.levelSites(yards);
  for(const poi of layout.pois)poi.position.y=terrain.heightAt(poi.position.x,poi.position.z);
  for(const trail of layout.trails)for(const p of trail)if(yards.some(yard=>Math.hypot(p.x-yard.x,p.z-yard.z)<yard.outer))p.y=terrain.heightAt(p.x,p.z)+.08;
  return sites;
}
export function siteMatrix(site:LandmarkSite,target=new THREE.Matrix4()):THREE.Matrix4{return target.makeRotationY(site.yaw).setPosition(site.x,site.y,site.z);}
/** Exact oriented pieces of the model; the plain box around each one serves quick overlap tests. */
export function siteSolids(site:LandmarkSite):CollisionBox[]{
  const place=siteMatrix(site),matrix=new THREE.Matrix4(),turn=new THREE.Quaternion(),at=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),corner=new THREE.Vector3(),box=new THREE.Box3(),centre=new THREE.Vector3(),size=new THREE.Vector3();
  return SHAPES[site.kind]!.solids.map(solid=>{matrix.compose(at.fromArray(solid.c),turn.fromArray(solid.q).normalize(),one).premultiply(place);const points=new Float32Array(24);box.makeEmpty();
    for(let i=0;i<8;i++){corner.set(solid.h[0]!*(i&1?1:-1),solid.h[1]!*(i&2?1:-1),solid.h[2]!*(i&4?1:-1)).applyMatrix4(matrix);corner.toArray(points,i*3);box.expandByPoint(corner);}
    box.getCenter(centre);box.getSize(size);return{position:{x:centre.x,y:centre.y,z:centre.z},halfExtents:{x:size.x/2,y:size.y/2,z:size.z/2},hulls:[points]};});
}
/** World place of a saved container. `lift` is its height above the yard: inside a house or on a platform. */
export function siteAnchor(site:LandmarkSite,name:SiteAnchor):{x:number;z:number;yaw:number;lift:number}|null{
  const a=SHAPES[site.kind]!.anchors[name];if(!a)return null;const sin=Math.sin(site.yaw),cos=Math.cos(site.yaw);return{x:site.x+a[0]!*cos+a[1]!*sin,z:site.z-a[0]!*sin+a[1]!*cos,yaw:wrap(site.yaw+a[2]!),lift:a[3]??0};
}
/** Whether a plant, tree or rock of this radius would stand in a building, on a deck or on a container. A floor on posts less than `head` metres up counts, too. */
export function siteCovers(site:LandmarkSite,x:number,z:number,margin:number,head=1.2):boolean{
  const dx=x-site.x,dz=z-site.z;if(site.kind===TRADING_POST){const s=Math.sin(site.yaw),c=Math.cos(site.yaw);return Math.abs(dx*c-dz*s)<POST_X+.6+margin&&Math.abs(dx*s+dz*c)<POST_Z+.6+margin;}if(site.kind===HARBOR_PLACE){const s=Math.sin(site.yaw),c=Math.cos(site.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.abs(lx)<HARBOR.HALF_X+1+margin&&lz>HARBOR.BACK-6-margin&&lz<HARBOR.HEAD[1]+margin;}if(dx*dx+dz*dz>(32+margin)**2)return false;const sin=Math.sin(site.yaw),cos=Math.cos(site.yaw),lx=dx*cos-dz*sin,lz=dx*sin+dz*cos;
  return footprints(site.kind,head).some(([x0,x1,z0,z1])=>lx>x0-margin&&lx<x1+margin&&lz>z0-margin&&lz<z1+margin);
}
const FOOT=new Map<number,[number,number,number,number][]>();
function footprints(kind:number,head:number):[number,number,number,number][]{const key=kind+head/100;let list=FOOT.get(key);if(list)return list;list=[];const e=new THREE.Vector3(),q=new THREE.Quaternion(),shape=SHAPES[kind]!;
  for(const solid of shape.solids){const c=solid.c,h=new THREE.Vector3();q.fromArray(solid.q);for(const [i,axis] of [[0,[1,0,0]],[1,[0,1,0]],[2,[0,0,1]]] as const){e.fromArray(axis as unknown as number[]).applyQuaternion(q).multiplyScalar(solid.h[i]!);h.x+=Math.abs(e.x);h.y+=Math.abs(e.y);h.z+=Math.abs(e.z);}
    if(c[1]!-h.y>head)continue;list.push([c[0]!-h.x,c[0]!+h.x,c[2]!-h.z,c[2]!+h.z]);}
  for(const a of Object.values(shape.anchors))if(a)list.push([a[0]!-1.1,a[0]!+1.1,a[1]!-1.1,a[1]!+1.1]);FOOT.set(key,list);return list;}
