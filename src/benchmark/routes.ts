import * as THREE from 'three';
import type {BenchmarkSceneDefinition} from './protocol';

export interface RoutePoint {x:number;y:number;z:number}
export interface RouteTree {position:RoutePoint;scale:number}
export interface RouteCollider {position:RoutePoint;halfExtents:RoutePoint}
export interface WorldCameraRoute {positions:THREE.CatmullRomCurve3;targets:THREE.CatmullRomCurve3;length:number;speed:number;minimumTerrainClearance:number;minimumObstacleClearance:number;correctedSamples:number}
const side=(direction:THREE.Vector2)=>new THREE.Vector2(-direction.y,direction.x);
const curve=(points:THREE.Vector3[])=>new THREE.CatmullRomCurve3(points,false,'centripetal',.5);

/** Makes a route from actual seeded world coordinates, then applies a deterministic
 * clearance pass before the benchmark starts measuring. No gameplay objects are spawned. */
export function createWorldCameraRoute(input:{scene:BenchmarkSceneDefinition;anchor:RoutePoint;direction:{x:number;z:number};durationSeconds:number;halfSize:number;heightAt:(x:number,z:number)=>number;trees:readonly RouteTree[];colliders:readonly RouteCollider[]}):WorldCameraRoute{
  const {scene,anchor,durationSeconds,halfSize,heightAt,trees,colliders}=input;
  const forward=new THREE.Vector2(input.direction.x,input.direction.z).normalize(),right=side(forward);
  const place=(offset:readonly[number,number,number],camera:boolean)=>{
    let x=anchor.x+forward.x*offset[0]+right.x*offset[1],z=anchor.z+forward.y*offset[0]+right.y*offset[1];
    x=THREE.MathUtils.clamp(x,-halfSize+12,halfSize-12);z=THREE.MathUtils.clamp(z,-halfSize+12,halfSize-12);
    const terrain=heightAt(x,z),minimum=terrain<0?3.5:terrain+4.5;
    return new THREE.Vector3(x,Math.max(minimum,terrain+offset[2]),z);
  };
  const rough=curve(scene.cameraOffsets.map(offset=>place(offset,true)));
  const positions:THREE.Vector3[]=[],steps=120;
  let minimumTerrainClearance=Infinity,minimumObstacleClearance=Infinity,correctedSamples=0;
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=rough.getPointAt(t),ground=heightAt(p.x,p.z);let required=p.y,obstacleTop=ground;
    for(const tree of trees){const dx=p.x-tree.position.x,dz=p.z-tree.position.z;if(Math.abs(dx)>5.5||Math.abs(dz)>5.5)continue;const radius=2.15+tree.scale*.65;if(dx*dx+dz*dz<radius*radius){const top=tree.position.y+tree.scale*19+2;obstacleTop=Math.max(obstacleTop,top);}}
    for(const collider of colliders){const dx=Math.abs(p.x-collider.position.x),dz=Math.abs(p.z-collider.position.z);if(dx<collider.halfExtents.x+1.6&&dz<collider.halfExtents.z+1.6){const top=collider.position.y+collider.halfExtents.y+1.25;if(top>ground)obstacleTop=Math.max(obstacleTop,top);}}
    required=Math.max(required,ground<0?3.5:ground+4.5,obstacleTop+1.25);
    if(required>p.y+.01){p.y=required;correctedSamples++;}
    minimumTerrainClearance=Math.min(minimumTerrainClearance,p.y-(ground<0?0:ground));
    minimumObstacleClearance=Math.min(minimumObstacleClearance,p.y-obstacleTop);
    positions.push(p);
  }
  // Dense Catmull-Rom points retain the obstacle-aware height profile without a
  // per-frame terrain/tree query in the measured interval.
  const positionCurve=curve(positions),targetCurve=curve(scene.targetOffsets.map(offset=>place(offset,false))),length=positionCurve.getLength();
  return {positions:positionCurve,targets:targetCurve,length,speed:length/durationSeconds,minimumTerrainClearance,minimumObstacleClearance,correctedSamples};
}
