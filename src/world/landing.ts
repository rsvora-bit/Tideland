import type {ResourceNode,Vec3} from '../core/types';
import type {CollisionBox} from '../physics/PhysicsWorld';
import {WORLD} from '../config/balance';

export interface LandingWorld {spawn:Vec3;halfSize:number;heightAt:(x:number,z:number)=>number;slopeAt:(x:number,z:number)=>number;biomeAt:(x:number,z:number)=>string;nodes:readonly ResourceNode[];colliders:readonly CollisionBox[];landmarks:readonly {position:Vec3}[]}
const GRID=12;

/** Cells a survivor can walk to from the island's own clearing, without swimming or climbing. */
function reachable(world:LandingWorld):(x:number,z:number)=>boolean{
  const n=Math.floor(world.halfSize*2/GRID),seen=new Uint8Array(n*n),cell=(v:number)=>Math.floor((v+world.halfSize)/GRID),centre=(i:number)=>i*GRID-world.halfSize+GRID/2;
  const start=cell(world.spawn.z)*n+cell(world.spawn.x),queue=[start];seen[start]=1;
  while(queue.length){const at=queue.pop()!,cx=at%n,cz=Math.floor(at/n);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const){const x=cx+dx,z=cz+dz;if(x<0||z<0||x>=n||z>=n)continue;const next=z*n+x;if(seen[next])continue;const h=world.heightAt(centre(x),centre(z));if(h<.9||world.slopeAt(centre(x),centre(z))>.6)continue;seen[next]=1;queue.push(next);}}
  return (x,z)=>{const cx=cell(x),cz=cell(z);return cx>=0&&cz>=0&&cx<n&&cz<n&&seen[cz*n+cx]===1;};
}

/** Every safe place on the shore where a new game may begin: dry, level, open, near trees and driftwood, away from landmarks. */
export function landingPlaces(world:LandingWorld):Vec3[]{
  const canWalk=reachable(world),trees=world.nodes.filter(node=>node.kind==='tree'),wood=world.nodes.filter(node=>node.kind==='wood'),places:Vec3[]=[],near=(list:readonly ResourceNode[],x:number,z:number,r:number)=>list.reduce((count,node)=>count+Number(Math.hypot(node.position.x-x,node.position.z-z)<r),0);
  for(let i=0;i<48;i++){
    const a=i/48*Math.PI*2;let shore=-1;
    for(let r=world.halfSize*.98;r>world.halfSize*.25;r-=4){const x=Math.cos(a)*r,z=Math.sin(a)*r;if(world.heightAt(x,z)>1.2&&canWalk(x,z)){shore=r;break;}}
    if(shore<0)continue;
    for(let inland=6;inland<=46;inland+=5){
      const r=shore-inland,x=Math.cos(a)*r,z=Math.sin(a)*r,h=world.heightAt(x,z);
      if(h<2.2||h>8||world.slopeAt(x,z)>.2||!canWalk(x,z)||/MARSH|SNOW|WATER|MOUNTAIN/.test(world.biomeAt(x,z)))continue;
      if(world.landmarks.some(mark=>Math.hypot(mark.position.x-x,mark.position.z-z)<70))continue;
      if(world.colliders.some(box=>Math.abs(box.position.x-x)<box.halfExtents.x+2.2&&Math.abs(box.position.z-z)<box.halfExtents.z+2.2))continue;
      if(near(trees,x,z,60)<6||near(wood,x,z,90)<2)continue;
      if(places.every(place=>Math.hypot(place.x-x,place.z-z)>90))places.push({x,y:h+.1,z});break;
    }
  }
  return places;
}

/** Open sand just above the highest waves, close to the water: where a new survivor wakes up. */
export function beachPlaces(world:LandingWorld):Vec3[]{
  const canWalk=reachable(world),places:Vec3[]=[];
  for(let i=0;i<96;i++){
    const a=i/96*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
    for(let r=world.halfSize*.98;r>world.halfSize*.25;r-=2){
      const x=c*r,z=s*r,h=world.heightAt(x,z);if(h<1.75)continue;
      // Only the first dry ground from the sea counts; a cliff there means no beach in this direction.
      if(h>3.1||world.slopeAt(x,z)>.2||world.biomeAt(x,z)!=='COAST'||!canWalk(x,z))break;
      if(Math.min(...[10,18,26].map(d=>world.heightAt(x+c*d,z+s*d)))>.2)break;
      if([[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]].some(([dx,dz])=>Math.abs(world.heightAt(x+dx!,z+dz!)-h)>.5))break;
      if(world.landmarks.some(mark=>Math.hypot(mark.position.x-x,mark.position.z-z)<45)||world.colliders.some(box=>Math.abs(box.position.x-x)<box.halfExtents.x+1.6&&Math.abs(box.position.z-z)<box.halfExtents.z+1.6)||world.nodes.some(node=>Math.hypot(node.position.x-x,node.position.z-z)<1.8))continue;
      if(places.every(place=>Math.hypot(place.x-x,place.z-z)>60))places.push({x,y:h+.1,z});break;
    }
  }
  return places;
}
/** Direction that shows the sea on one side and the shore ahead: the first view after waking up. */
export function shoreView(world:Pick<LandingWorld,'heightAt'>,at:Vec3):number{
  let best=0,low=Infinity;for(let i=0;i<24;i++){const yaw=i/24*Math.PI*2;let h=0;for(const d of [12,24,40])h+=world.heightAt(at.x-Math.sin(yaw)*d,at.z-Math.cos(yaw)*d);if(h<low){low=h;best=yaw;}}
  return best+.62;
}

/**
 * Where a new game washes ashore. The seed alone decides, so the same seed always starts at the same place. The reference world
 * keeps its original clearing, because benchmarks and test routes are compared there. Falls back to that clearing on any island
 * without another suitable shore.
 */
export function chooseLanding(seed:number,world:LandingWorld):Vec3{
  if(seed===WORLD.SEED)return {...world.spawn};
  const beach=beachPlaces(world),places=beach.length?beach:[{...world.spawn},...landingPlaces(world).filter(place=>Math.hypot(place.x-world.spawn.x,place.z-world.spawn.z)>90)];
  let hash=(seed^0x9e3779b9)>>>0;hash=Math.imul(hash^hash>>>16,0x45d9f3b)>>>0;hash=(hash^hash>>>15)>>>0;return places[hash%places.length]!;
}
