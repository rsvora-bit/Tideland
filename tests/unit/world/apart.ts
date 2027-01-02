import type {CollisionBox} from '../../../src/physics/PhysicsWorld';
import {CONTAINER_SOLIDS,type ContainerKind} from '../../../src/rendering/lootContainers';

const cornersOf=(s:CollisionBox):number[][]=>{const out:number[][]=[];for(const h of s.hulls??[])for(let i=0;i<h.length;i+=3)out.push([h[i]!,h[i+1]!,h[i+2]!]);if(out.length)return out;const c=Math.cos(s.rotation??0),n=Math.sin(s.rotation??0);for(const u of [-1,1])for(const v of [-1,1])for(const w of [-1,1]){const x=u*s.halfExtents.x,z=w*s.halfExtents.z;out.push([s.position.x+x*c+z*n,s.position.y+v*s.halfExtents.y,s.position.z-x*n+z*c]);}return out;};
/** Solids that a container at this place would stand in. `slack` metres of the shape may touch. */
export function standsIn(spot:{kind:ContainerKind;x:number;y:number;z:number;yaw:number},solids:readonly CollisionBox[],slack=.03):CollisionBox[]{
  const [hx,hy,hz]=CONTAINER_SOLIDS[spot.kind].half,c=Math.cos(spot.yaw),n=Math.sin(spot.yaw),mine=[-1,1].flatMap(u=>[-1,1].map(w=>[spot.x+u*hx*c+w*hz*n,spot.z-u*hx*n+w*hz*c] as const)),apart=(a:number[],b:number[])=>Math.min(...a)>Math.max(...b)-slack||Math.min(...b)>Math.max(...a)-slack;
  return solids.filter(s=>{const p=cornersOf(s),y=p.map(q=>q[1]!);if(apart(y,[spot.y+.05,spot.y+hy*2]))return false;
    // The sides of both shapes are the only lines that can part two convex footprints; the turn of the solid is tried in small steps.
    for(let k=0;k<90;k++){const a=spot.yaw+k*Math.PI/90,x=Math.cos(a),z=-Math.sin(a);if(apart(p.map(q=>q[0]!*x+q[2]!*z),mine.map(q=>q[0]*x+q[1]*z)))return false;}return true;});
}
