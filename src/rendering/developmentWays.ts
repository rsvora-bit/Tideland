import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {DEVELOPMENT_FINGERPOSTS,developmentWalkLines,developmentZone} from '../world/developmentIsland';
import {addWeatherSurfaceResponse} from './materials';

/** A walkway steeper than this gets steps of round timber. */
export const STEP_GRADE=.33;
/** Places of the timber steps: one for every `rise` metres of height where a way is steep. */
export function walkwaySteps(heightAt:(x:number,z:number)=>number,rise=.32):{x:number;y:number;z:number;yaw:number;slope:number}[]{
  const out:{x:number;y:number;z:number;yaw:number;slope:number}[]=[];
  for(const path of developmentWalkLines()){let climbed=0;for(let i=1;i<path.length;i++){const a=path[i-1]!,b=path[i]!,o=path[Math.max(0,i-2)]!,c=path[Math.min(path.length-1,i+1)]!,dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),n=Math.max(1,Math.round(l/.25));for(let k=0;k<n;k++){const t=(k+.5)/n,x=a.x+dx*t,z=a.z+dz*t,s=.8/l,slope=(heightAt(x+dx*s,z+dz*s)-heightAt(x-dx*s,z-dz*s))/1.6;if(Math.abs(slope)<STEP_GRADE)continue;climbed+=Math.abs(slope)*l/n;if(climbed<rise)continue;climbed=0;out.push({x,y:heightAt(x,z),z,yaw:Math.atan2(c.x-o.x,c.z-o.z),slope});}}}
  return out;
}
/** Timber steps on steep walkways and finger posts where ways part. */
export function buildDevelopmentWays(host:{heightAt(x:number,z:number):number;wetness:{value:number};own<T extends THREE.BufferGeometry>(g:T):T;keep(m:THREE.Material):void}):THREE.Group{
  const root=new THREE.Group();root.name='Development Island ways';const wood=new THREE.MeshStandardMaterial({name:'Development Island step timber',color:0x76603f,roughness:.95});addWeatherSurfaceResponse(wood,host.wetness,.6,.36);host.keep(wood);
  const steps=walkwaySteps(host.heightAt),log=new THREE.InstancedMesh(host.own(new THREE.CylinderGeometry(.08,.09,1.7,9).rotateZ(Math.PI/2)),wood,steps.length);log.name='Walkway steps';log.castShadow=log.receiveShadow=true;const o=new THREE.Object3D();
  steps.forEach((s,i)=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw),across=(host.heightAt(s.x+c*.8,s.z-n*.8)-host.heightAt(s.x-c*.8,s.z+n*.8))/1.6;o.position.set(s.x,s.y-.035,s.z);o.rotation.set(0,s.yaw+Math.sin(i*5.7)*.06,Math.atan(across),'YXZ');o.updateMatrix();log.setMatrixAt(i,o.matrix);});log.computeBoundingSphere();root.add(log);
  // All boards share one picture: a row for every arm.
  const arms=DEVELOPMENT_FINGERPOSTS.flatMap(post=>post.arms.map((arm,i)=>({post,arm,i}))),W=512,H=72,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H*arms.length;const c=canvas.getContext('2d'),posts:THREE.BufferGeometry[]=[],boards:THREE.BufferGeometry[]=[];
  arms.forEach(({post,arm,i},row)=>{const zone=developmentZone(arm[0])!,y0=row*H;
    if(c){c.fillStyle='#4a3e2c';c.fillRect(0,y0,W,H);for(let y=0;y<H;y+=3){c.fillStyle=`rgba(${y%9?20:160},${y%9?16:134},${y%9?10:96},.12)`;c.fillRect(0,y0+y,W,1.6);}c.textBaseline='middle';c.fillStyle='#d98f62';c.fillRect(10,y0+9,54,54);c.fillStyle='#2a2218';c.textAlign='center';c.font="700 50px 'Barlow Condensed',sans-serif";c.fillText(zone.letter,37,y0+38);c.textAlign='left';c.fillStyle='#efeddf';c.font="700 40px 'Barlow Condensed',sans-serif";c.fillText(zone.name.cs.toUpperCase(),78,y0+27,370);c.fillStyle='#cbbf9f';c.font="500 22px 'Barlow Condensed',sans-serif";c.fillText(zone.name.en,78,y0+57,370);}
    // The board runs from the post along the way; the point is at its far end. Both sides carry the text, never mirrored.
    const long=1.25,high=.176,tip=.1,yaw=Math.atan2(arm[1]-post.x,arm[2]-post.z),top=host.heightAt(post.x,post.z)+2.5-i*.2,v0=1-(row+1)/arms.length,v1=1-row/arms.length;
    for(const side of [1,-1]){const at=(z:number,y:number)=>[side*.018,y,z],p=[at(.05,-high/2),at(.05+long-tip,-high/2),at(.05+long,0),at(.05+long-tip,high/2),at(.05,high/2)],u=(z:number)=>side>0?1-(z-.05)/long:(z-.05)/long,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3));g.setAttribute('normal',new THREE.Float32BufferAttribute(p.flatMap(()=>[side,0,0]),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(p.flatMap(q=>[u(q[2]!),v0+(q[1]!/high+.5)*(v1-v0)]),2));const f=[0,1,2,0,2,3,0,3,4];g.setIndex(side>0?f.flatMap((_,k)=>k%3?[]:[f[k]!,f[k+2]!,f[k+1]!]):f);g.rotateY(yaw);g.translate(post.x,top,post.z);boards.push(g);}
    if(!i)posts.push(new THREE.CylinderGeometry(.055,.075,3,9).translate(post.x,host.heightAt(post.x,post.z)+1.2,post.z));});
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;const face=new THREE.MeshStandardMaterial({name:'Development Island finger boards',map,roughness:.88,side:THREE.DoubleSide});host.keep(face);face.addEventListener('dispose',()=>map.dispose());
  for(const [name,list,material] of [['Finger posts',posts,wood],['Finger boards',boards,face]] as const){const merged=host.own(mergeGeometries(list)),mesh=new THREE.Mesh(merged,material);list.forEach(g=>g.dispose());mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
  return root;
}
