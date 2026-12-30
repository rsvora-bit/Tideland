import {randomSource} from './noise';
import {onFoot,type OutpostGround} from './outposts';
import {TRADING_POST} from './landmarkSites';

/** What the walls of the trading post enclose, and how far around it nobody may build. */
export const POST={HALF_X:26,HALF_Z:21,/** Radius of the levelled ground and of the slope around it. */LEVEL:36,SLOPE:66,/** Metres from the middle to the end of the road, in the gate. */GATE:23,NO_BUILD:40} as const;
export interface TradingPost{id:string;name:string;position:{x:number;y:number;z:number};kind:number}
const FROM_START=[300,240,170] as const;
/**
 * One settlement on the most level open ground of the island: far from the landing, away from every other place, dry and reachable on foot.
 * Exists only in worlds of revision 15 and newer, so it can never come up under a base.
 */
export function planTradingPost(ground:OutpostGround,taken:readonly {x:number;z:number}[],spawn:{x:number;z:number},seed:number):TradingPost|null{
  const rand=randomSource(seed+150022),span=ground.halfSize*.86,step=22,reach=onFoot(ground,spawn),spots:{x:number;y:number;z:number;away:number;clear:number;score:number}[]=[];
  for(let gz=-span;gz<=span;gz+=step)for(let gx=-span;gx<=span;gx+=step){
    const x=gx+(rand()-.5)*step*.7,z=gz+(rand()-.5)*step*.7,luck=rand(),y=ground.heightAt(x,z),away=Math.hypot(x-spawn.x,z-spawn.z);if(y<3.2||y>44||away<FROM_START[2]||ground.slopeAt(x,z)>.3||ground.wet?.(x,z,50))continue;
    const clear=Math.min(999,...taken.map(p=>Math.hypot(p.x-x,p.z-z)));if(clear<125)continue;
    let low=y,high=y,sum=0,outer=0;for(let i=0;i<12;i++){const c=Math.cos(i*Math.PI/6),s=Math.sin(i*Math.PI/6);for(const d of [13,25,35]){const h=ground.heightAt(x+c*d,z+s*d);low=Math.min(low,h);high=Math.max(high,h);sum+=Math.abs(h-y);}const far=ground.heightAt(x+c*62,z+s*62);if(far<1)outer=99;outer=Math.max(outer,Math.abs(far-y));}
    if(outer>=17||low<1.6||high-low>13)continue;spots.push({x,y,z,away,clear,score:-(high-low)*.8-sum/36*1.4-Math.max(0,outer-6)*.35+Math.min(60,clear-125)*.015+luck});}
  for(const least of FROM_START){let best:typeof spots[number]|null=null;for(const s of spots)if(s.away>=least&&(!best||s.score>best.score)&&reach(s.x,s.z))best=s;if(best&&(best.score>-14||least===FROM_START[2]))return{id:`outpost-${TRADING_POST}`,name:'Harbour Blue Outpost',position:{x:best.x,y:best.y,z:best.z},kind:TRADING_POST};}
  return null;
}
/** Place of a point in the frame of a site: x to its right, z out of its gate. */
export function inSite(site:{x:number;z:number;yaw:number},p:{x:number;z:number}):{x:number;z:number}{const dx=p.x-site.x,dz=p.z-site.z,s=Math.sin(site.yaw),c=Math.cos(site.yaw);return{x:dx*c-dz*s,z:dx*s+dz*c};}
/** Within the walls, or within `margin` metres of them. */
export function insidePost(site:{x:number;z:number;yaw:number},p:{x:number;z:number},margin=0):boolean{const q=inSite(site,p);return Math.abs(q.x)<POST.HALF_X+margin&&Math.abs(q.z)<POST.HALF_Z+margin;}
