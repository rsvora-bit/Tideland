import {randomSource} from './noise';
import {onFoot,type OutpostGround} from './outposts';
import {SHIP,shipWorld,type ShipBerth} from './shipLane';
import {HARBOR} from './harborFrame';
export {HARBOR};

export interface HarborPlan{x:number;z:number;/** +Z looks out to sea. */yaw:number;berth:ShipBerth}
const at=(p:{x:number;z:number;yaw:number},lx:number,lz:number)=>({x:p.x+lx*Math.cos(p.yaw)+lz*Math.sin(p.yaw),z:p.z-lx*Math.sin(p.yaw)+lz*Math.cos(p.yaw)});
/** The freighter at the pier: bow along the shore, its starboard gangway at the head. */
export const harborBerth=(p:{x:number;z:number;yaw:number}):ShipBerth=>{const c=at(p,0,HARBOR.SHIP),s=at(p,0,4);return{x:c.x,z:c.z,yaw:Math.atan2(Math.cos(p.yaw),-Math.sin(p.yaw)),shore:{x:s.x,y:HARBOR.LEVEL,z:s.z}};};
/** One harbour on a shore with deep water close by and a free way along it. Null where the island has no such shore: the freighter then anchors off the coast as before. Only for worlds of revision 15 and newer. */
export function planHarbor(ground:OutpostGround,taken:readonly {x:number;z:number}[],spawn:{x:number;z:number},seed:number,sea:number):HarborPlan|null{
  const rand=randomSource(seed+240241),h=(x:number,z:number)=>ground.heightAt(x,z),span=ground.halfSize*.98,step=14,reach=onFoot(ground,spawn),found:{plan:HarborPlan;score:number}[]=[];
  for(let gz=-span;gz<=span;gz+=step)for(let gx=-span;gx<=span;gx+=step){
    const x=gx+(rand()-.5)*step*.7,z=gz+(rand()-.5)*step*.7,turn=rand()*Math.PI/12,luck=rand(),y=h(x,z);if(y<.9||y>11)continue;if(Math.hypot(x-spawn.x,z-spawn.z)<HARBOR.FROM_START||taken.some(p=>Math.hypot(p.x-x,p.z-z)<HARBOR.FROM_PLACES)||ground.wet?.(x,z,44))continue;
    for(let k=0;k<24;k++){const p={x,z,yaw:turn+k*Math.PI/12},H=(lx:number,lz:number)=>{const q=at(p,lx,lz);return h(q.x,q.z);};if(H(0,HARBOR.SHIP)>-HARBOR.DEEP||H(0,-22)<1||H(0,34)>-.2)continue;
      // The yard: dry behind, not under a cliff, and not a spit of sand.
      let rough=0,ok=true;for(const lx of [-30,-15,0,15,30])for(const lz of [-34,-22,-8,6]){const v=H(lx,lz);if(v>12||lz<-10&&v<.2){ok=false;break;}rough+=Math.abs(v-HARBOR.LEVEL);}if(!ok)continue;
      const berth=harborBerth(p);for(let s=-SHIP.HALF-2;ok&&s<=SHIP.HALF+2;s+=8)for(const w of [-SHIP.WIDE,0,SHIP.WIDE]){const q=shipWorld(berth,w,s);if(h(q.x,q.z)>-HARBOR.DEEP){ok=false;break;}}
      for(let s=-SHIP.RUN-SHIP.HALF;ok&&s<=SHIP.RUN+SHIP.HALF;s+=16)for(const w of [-12,12]){const q=shipWorld(berth,w,s);if(Math.abs(q.x)<sea&&Math.abs(q.z)<sea&&h(q.x,q.z)>-HARBOR.LANE){ok=false;break;}}
      if(ok)found.push({plan:{...p,berth},score:-rough/20*1.2+luck-Math.hypot(x-spawn.x,z-spawn.z)/900});}
  }
  found.sort((a,b)=>b.score-a.score);for(const f of found){const g=at(f.plan,0,HARBOR.GATE-8);if(reach(g.x,g.z))return f.plan;}return null;
}
