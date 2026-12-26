import {solidBoxes} from '../building/shapes';
import type {Structure} from '../core/types';
import type {Station} from './stations';
const UNDER=.35;
/** Height of the ground or of the highest built surface under a point, not above `from`. */
function surfaceUnder(x:number,z:number,from:number,structures:readonly Structure[],heightAt:(x:number,z:number)=>number):number{
  let best=heightAt(x,z);
  for(const s of structures){
    const dx=x-s.position.x,dz=z-s.position.z;if(Math.abs(dx)>2.2||Math.abs(dz)>2.2)continue;const c=Math.cos(s.rotation),n=Math.sin(s.rotation),lx=dx*c-dz*n,lz=dx*n+dz*c;
    for(const [bx,by,bz,w,h,d] of solidBoxes(s.pieceType)){const top=s.position.y+by+h/2;if(top<=from+UNDER&&top>best&&Math.abs(lx-bx)<=w/2+.02&&Math.abs(lz-bz)<=d/2+.02)best=top;}
  }
  return best;
}
/** Stations around pieces that were taken away come down with everything inside them. Returns the ids of those that moved. */
export function settleStations(stations:Station[],gone:readonly Structure[],structures:readonly Structure[],heightAt:(x:number,z:number)=>number):string[]{
  const moved:string[]=[];
  for(const s of stations){
    if(!gone.some(p=>Math.abs(p.position.x-s.position.x)<2.3&&Math.abs(p.position.z-s.position.z)<2.3&&s.position.y>p.position.y-.1&&s.position.y<p.position.y+3.2))continue;
    // A wall lamp hangs: it stays as long as a wall is still beside it.
    if(s.kind==='wallLamp'&&structures.some(p=>solidBoxes(p.pieceType).some(([bx,by,bz,w,h,d])=>{const dx=s.position.x-p.position.x,dz=s.position.z-p.position.z,c=Math.cos(p.rotation),n=Math.sin(p.rotation);return Math.abs(dx*c-dz*n-bx)<w/2+.1&&Math.abs(dx*n+dz*c-bz)<d/2+.1&&Math.abs(s.position.y-p.position.y-by)<h/2+.1;})))continue;
    const y=surfaceUnder(s.position.x,s.position.z,s.position.y,structures,heightAt);if(Number.isFinite(y)&&s.position.y-y>.12){s.position={...s.position,y};moved.push(s.id);}
  }
  return moved;
}
