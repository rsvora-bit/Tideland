import {randomSource} from './noise';
import type {ShipBerth} from './shipLane';
import {SHIP,shipLocal} from './shipLane';

/** The large wrecks of revision 15, each a place kind of its own (tools/world-art/build_wrecks_v22.py). `deep` and `shallow` are heights of the bed: the tallest part stays under water, and the light still reaches the deck. */
export const WRECK_PLACES=[{kind:25,shallow:-9.4,deep:-15,radius:14},{kind:27,shallow:-7.6,deep:-14,radius:12},{kind:26,shallow:-5.4,deep:-9.5,radius:10}] as const;
export const isDeepWreck=(kind:number):boolean=>kind>=25&&kind<=27;
export const WRECKS={/** Metres to dry land at most. */SHORE:170,APART:240,FROM_PLACES:75,LANE:34} as const;
export interface WreckSpot{kind:number;x:number;y:number;z:number;yaw:number}
export interface WreckSea{half:number;heightAt(x:number,z:number):number}
/** One wreck of every kind on the flattest bed of its depth within a swim of the shore. A kind for which the sea has no such bed is left out. */
export function planWrecks(sea:WreckSea,taken:readonly {x:number;z:number}[],berth:ShipBerth|null,seed:number):WreckSpot[]{
  const rand=randomSource(seed+650317),out:WreckSpot[]=[],h=sea.heightAt;
  for(const {kind,shallow,deep,radius} of WRECK_PLACES){let best:WreckSpot|null=null,most=-Infinity;
    for(let i=0;i<7000;i++){const x=(rand()*2-1)*sea.half,z=(rand()*2-1)*sea.half,luck=rand(),yaw=rand()*Math.PI*2,y=h(x,z);if(y>shallow||y<deep||taken.some(p=>Math.hypot(p.x-x,p.z-z)<WRECKS.FROM_PLACES)||out.some(p=>Math.hypot(p.x-x,p.z-z)<WRECKS.APART))continue;
      if(berth){const l=shipLocal(berth,{x,z});if(Math.abs(l.x)<WRECKS.LANE&&Math.abs(l.z)<SHIP.RUN+SHIP.HALF)continue;}
      let low=y,high=y;for(let k=0;k<16;k++){const c=Math.cos(k*Math.PI/8),s=Math.sin(k*Math.PI/8);for(const d of [radius*.35,radius*.7,radius]){const v=h(x+c*d,z+s*d);low=Math.min(low,v);high=Math.max(high,v);}}if(high-low>2.4||high>shallow+.4)continue;
      let shore=999;for(let d=30;d<=WRECKS.SHORE&&shore===999;d+=20)for(let k=0;k<20;k++)if(h(x+Math.cos(k*.314)*d,z+Math.sin(k*.314)*d)>.3){shore=d;break;}if(shore===999)continue;
      const score=luck*.8-(high-low)*1.5-shore*.004;if(score>most){most=score;best={kind,x,y,z,yaw};}}
    if(best)out.push(best);}
  return out;
}
