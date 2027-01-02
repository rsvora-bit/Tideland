import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {planContainers} from '../../../src/survival/containers';
import {IslandTerrain} from '../../../src/terrain/island';
import {siteAnchor,siteSolids,type LandmarkSite} from '../../../src/world/landmarkSites';
import raw from '../../../src/world/landmarkSites.json';
import {planWrecks,WRECK_PLACES,WRECKS} from '../../../src/world/wreckPlan';

describe('the large wrecks',()=>{
  it.each([42,731942,314159,900913])('island %i has one of each on a level bed under enough water',seed=>{
    const t=new IslandTerrain(seed,5,15),h=(x:number,z:number)=>t.heightAt(x,z),list=planWrecks({half:t.halfSize,heightAt:h},[],null,seed);expect(list.map(w=>w.kind)).toEqual(WRECK_PLACES.map(w=>w.kind));expect(planWrecks({half:t.halfSize,heightAt:h},[],null,seed)).toEqual(list);
    for(const w of list){const place=WRECK_PLACES.find(p=>p.kind===w.kind)!;expect(w.y).toBeLessThanOrEqual(place.shallow);expect(list.every(o=>o===w||Math.hypot(o.x-w.x,o.z-w.z)>=WRECKS.APART)).toBe(true);
      const top=Math.max(...siteSolids({id:'w',kind:w.kind,x:0,y:w.y,z:0,yaw:0}).map(b=>b.position.y+b.halfExtents.y));if(w.kind!==25)expect(top).toBeLessThan(-.4);}
  });
  /** Water a diver of .38 m can fill, in steps of .2 m, from far outside. */
  const swim=(kind:number)=>{
    const boxes=(raw as unknown as Record<string,{solids:{c:number[];h:number[];q:number[]}[]}>)[kind]!.solids.map(s=>({c:new THREE.Vector3().fromArray(s.c),h:s.h,q:new THREE.Quaternion().fromArray(s.q).normalize().invert()})),R=.38,D=.2,N=[80,45,90],v=new THREE.Vector3(),seen=new Uint8Array(N[0]!*N[1]!*N[2]!*4),at=(i:number,j:number,k:number)=>(i*N[1]!+j)*N[2]!*2+k;
    const near=boxes.map(b=>({...b,r:Math.hypot(...b.h as [number,number,number])+R})),free=(x:number,y:number,z:number)=>{if(y<R)return false;for(const b of near){if(Math.abs(b.c.x-x)>b.r||Math.abs(b.c.y-y)>b.r||Math.abs(b.c.z-z)>b.r)continue;v.set(x-b.c.x,y-b.c.y,z-b.c.z).applyQuaternion(b.q);const dx=Math.max(0,Math.abs(v.x)-b.h[0]!),dy=Math.max(0,Math.abs(v.y)-b.h[1]!),dz=Math.max(0,Math.abs(v.z)-b.h[2]!);if(dx*dx+dy*dy+dz*dz<R*R)return false;}return true;};
    // Coordinates: x -8..8, y 0..9, z -18..18.
    const queue=[[0,N[1]!-1,0]],W=2*N[2]!;seen[at(0,N[1]!-1,0)]=1;for(let n=0;n<queue.length;n++){const [i,j,k]=queue[n]!;for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const){const p=i!+a,q=j!+b,s=k!+c;if(p<0||q<0||s<0||p>=N[0]!||q>=N[1]!||s>=W||seen[at(p,q,s)])continue;if(!free(p*D-8,q*D,s*D-18))continue;seen[at(p,q,s)]=1;queue.push([p,q,s]);}}
    return(x:number,y:number,z:number)=>!!seen[at(Math.round((x+8)/D),Math.round(y/D),Math.round((z+18)/D))];};
  it.each([25,26,27])('wreck %i lets a diver reach its chest and come up again',kind=>{
    const site:LandmarkSite={id:'w',kind,x:0,y:0,z:0,yaw:0},a=siteAnchor(site,'safe')!,reach=swim(kind);let free=0;for(let x=-1.2;x<=1.2;x+=.2)for(let z=-1.2;z<=1.2;z+=.2)for(const y of [.5,.8,1.1])if(reach(a.x+x,a.lift+y,a.z+z))free++;expect(free).toBeGreaterThan(20);
  });
  it('puts its chest in the place of a loose one',()=>{
    const ground=(inside:boolean)=>({seed:7,heightAt:(x:number)=>Math.abs(x)%400<200?1:-4,free:()=>false,sites:[],trails:[],more:{half:1500,start:{x:0,z:0},seaFree:()=>true,...(inside?{inside:[{id:'wreck-25-chest',kind:'sunkenChest' as const,x:-300,y:-9,z:0,yaw:0,floor:true}]}:{})}});
    const count=(inside:boolean)=>planContainers(ground(inside)).filter(s=>s.kind==='sunkenChest').length;expect(count(true)).toBe(count(false));
  });
});
