import {freshLevelAt,freshWaterDistance,lakeEdge,type FreshWaterPlan,type LakePlan,type StreamPlan} from './freshWater';
import {randomSource} from './noise';

/**
 * Lakes and rivers of islands of revision 10 and newer. Water follows the shape of the land: the lowest way from every spot to the sea is found first,
 * lakes lie on it where the ground is level, and a river leaves each of them for the sea. Only the seed and the terrain decide.
 */
export interface FreshLand{readonly halfSize:number;readonly spawn:{x:number;z:number};heightAt(x:number,z:number):number}
type P={x:number;z:number;level:number;half:number};
const STEP=6.656,LAKES=3,/** Metres between the start and the nearest water. */NEAR=85,FAR_FIRST=430,LAKE_APART=300,RIVER_DEEP=.45;
/** The deepest cut a river may make into the land beside it. */
const MAX_CUT=4.6;

/** For every cell the next one on the lowest way to the sea, how much land drains through it and how far the sea is. */
function drainage(land:FreshLand){
  const n=Math.floor(land.halfSize*2/STEP)+1,at=(i:number)=>i*STEP-land.halfSize,h=new Float32Array(n*n),filled=new Float32Array(n*n),next=new Int32Array(n*n).fill(-1),seen=new Uint8Array(n*n),order:number[]=[];
  for(let j=0,i=0;j<n;j++)for(let k=0;k<n;k++,i++)h[i]=land.heightAt(Math.min(at(k),land.halfSize-.01),Math.min(at(j),land.halfSize-.01));
  const heap:number[]=[],less=(a:number,b:number)=>filled[a]!<filled[b]!||filled[a]===filled[b]&&a<b;
  const push=(id:number)=>{let i=heap.length;heap.push(id);while(i){const p=(i-1)>>1;if(!less(id,heap[p]!))break;heap[i]=heap[p]!;i=p;}heap[i]=id;};
  const pop=()=>{const first=heap[0]!,last=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&less(heap[c+1]!,heap[c]!))c++;if(!less(heap[c]!,last))break;heap[i]=heap[c]!;i=c;}heap[i]=last;}return first;};
  const start=(i:number)=>{if(!seen[i]){seen[i]=1;filled[i]=h[i]!;push(i);}};for(let k=0;k<n;k++){start(k);start((n-1)*n+k);start(k*n);start(k*n+n-1);}
  const around=(id:number,visit:(other:number,far:number)=>void)=>{const x=id%n,z=Math.floor(id/n);for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)if((dx||dz)&&x+dx>=0&&z+dz>=0&&x+dx<n&&z+dz<n)visit(id+dz*n+dx,Math.hypot(dx,dz)*STEP);};
  while(heap.length){const id=pop();order.push(id);around(id,other=>{if(seen[other])return;seen[other]=1;filled[other]=Math.max(h[other]!,filled[id]!+.004);next[other]=id;push(other);});}
  // The steepest way down reads more like a valley than the order in which the flood arrived.
  const drains=new Float32Array(n*n).fill(1),sea=new Float32Array(n*n);
  for(const id of order){if(filled[id]!<=0){sea[id]=0;continue;}let best=0;around(id,(other,far)=>{const fall=(filled[id]!-filled[other]!)/far;if(fall>best){best=fall;next[id]=other;}});}
  for(let i=order.length-1;i>=0;i--){const id=order[i]!,to=next[id]!;if(to>=0&&filled[id]!>0)drains[to]!+=drains[id]!;}
  for(const id of order)if(filled[id]!>0&&next[id]!>=0)sea[id]=sea[next[id]!]!+STEP;
  return{n,at,h,filled,next,drains,sea,around};
}
/** Rounds a way over the grid and gives it slow bends. */
function bend(points:readonly {x:number;z:number}[],seed:number):{x:number;z:number}[]{
  let list=points.filter((_,i)=>i%2===0||i===points.length-1).map(p=>({x:p.x,z:p.z}));
  for(let pass=0;pass<5;pass++)list=list.map((p,i)=>i===0||i===list.length-1?p:{x:(list[i-1]!.x+2*p.x+list[i+1]!.x)/4,z:(list[i-1]!.z+2*p.z+list[i+1]!.z)/4});
  return list.map((p,i)=>{if(i<2||i>list.length-3)return p;const a=list[i-1]!,b=list[i+1]!,l=Math.hypot(b.x-a.x,b.z-a.z)||1,w=(Math.sin(i*.83+seed)+Math.sin(i*.37+seed*1.7))*1.3;return{x:p.x-(b.z-a.z)/l*w,z:p.z+(b.x-a.x)/l*w};});
}
/** Level of a river along its way: always falling, a little below the lowest ground beside it. `null` when it would have to cut too deep. */
function levels(land:FreshLand,way:readonly {x:number;z:number}[],from:number,half:(t:number)=>number,floor=-Infinity,even=false):P[]|null{
  const out:P[]=[],highs:number[]=[];let level=from;
  for(let i=0;i<way.length;i++){const p=way[i]!,a=way[Math.max(0,i-1)]!,b=way[Math.min(way.length-1,i+1)]!,l=Math.hypot(b.x-a.x,b.z-a.z)||1,w=half(i/(way.length-1)),nx=-(b.z-a.z)/l,nz=(b.x-a.x)/l;
    let low=Infinity,high=-Infinity;for(const side of [-1,-.5,0,.5,1]){const g=land.heightAt(p.x+nx*side*(w+3),p.z+nz*side*(w+3));low=Math.min(low,g);high=Math.max(high,g);}
    level=Math.max(floor,Math.min(level,Math.max(-.45,low-RIVER_DEEP)));if(high-level>MAX_CUT)return null;out.push({x:p.x,z:p.z,level,half:w});highs.push(high);}
  // A high step becomes a longer rapid: the river cuts in earlier, as gently as the ground and its spring allow.
  if(even)for(const steep of [.07,.1,.14,.2,.3]){
    const next=out.map(p=>p.level);for(let i=out.length-2;i>=0;i--)next[i]=Math.min(next[i]!,next[i+1]!+steep*Math.hypot(out[i]!.x-out[i+1]!.x,out[i]!.z-out[i+1]!.z));
    if(Number.isFinite(from)&&next[0]!<out[0]!.level-.02||next.some((v,i)=>highs[i]!-v>MAX_CUT))continue;
    next.forEach((v,i)=>{out[i]!.level=v;});break;
  }
  return out;
}
export function planFreshWater(land:FreshLand,seed:number,even=false):FreshWaterPlan{
  const rand=randomSource(seed+60493),flow=drainage(land),{n,at,h,filled,next,drains,sea,around}=flow,plan:{lakes:LakePlan[];streams:StreamPlan[];even?:boolean}=even?{lakes:[],streams:[],even}:{lakes:[],streams:[]};
  const spots:{id:number;x:number;z:number;rx:number;rz:number;level:number;score:number;home:number}[]=[];
  for(let j=4;j<n-4;j+=2)for(let k=4;k<n-4;k+=2){
    const id=j*n+k,luck=rand(),size=rand(),shape=rand(),x=at(k),z=at(j);if(filled[id]!<5||filled[id]!>34||drains[id]!<24||sea[id]!<120||sea[id]!>900)continue;const home=Math.hypot(x-land.spawn.x,z-land.spawn.z);if(home<NEAR+36)continue;
    const r=19+size*13,rx=r*(1+shape*.3),rz=r*(1.3-shape*.3);let low=Infinity,high=-Infinity;for(let i=0;i<20;i++){const c=Math.cos(i*Math.PI/10),s=Math.sin(i*Math.PI/10);for(const f of [.55,1.02,1.25]){const g=land.heightAt(x+c*(rx*f+2),z+s*(rz*f+2));if(f>1)low=Math.min(low,g);high=Math.max(high,g);}}
    if(low<3.2||high-low>8.5)continue;spots.push({id,x,z,rx,rz,level:low-.3,home,score:Math.log2(drains[id]!)*.8-(high-low)*.75+(filled[id]!-h[id]!)*.9+luck*1.2+r*.05});}
  spots.sort((a,b)=>b.score-a.score);
  const place=(s:typeof spots[number]):boolean=>{
    if(plan.lakes.some(l=>Math.hypot(l.x-s.x,l.z-s.z)<LAKE_APART)||plan.streams.length&&freshWaterDistance(plan,s.x,s.z)<60)return false;
    const lake:LakePlan={x:s.x,z:s.z,rx:s.rx,rz:s.rz,level:s.level,deep:2.1+rand()*.9},down:{x:number;z:number}[]=[];let joined=false;
    for(let id=s.id;id>=0;id=next[id]!){const p={x:at(id%n),z:at(Math.floor(id/n))};if(lakeEdge(lake,p.x,p.z)<-STEP*1.5)continue;down.push(p);if(plan.lakes.length&&freshWaterDistance(plan,p.x,p.z)<=0){joined=true;break;}if(h[id]!<-1.4&&filled[id]!<=0)break;}
    if(down.length<8)return false;const width=2.9+rand()*.9,mouth=levels(land,bend(down,seed+s.id),lake.level,t=>width+t*1.3,-Infinity,even);if(!mouth)return false;
    if(mouth.some((p,i)=>i>2&&lakeEdge(lake,p.x,p.z)<-2)||mouth.some(p=>Math.hypot(p.x-land.spawn.x,p.z-land.spawn.z)<NEAR))return false;
    if(joined){const last=mouth.at(-1)!,into=freshLevelAt(plan,last.x,last.z);if(into===null||last.level<into-.05)return false;last.level=into;}else if(mouth.at(-1)!.level>-.3)return false;
    // The river widens over its last metres before the sea.
    if(even&&!joined){let left=0;for(let i=mouth.length-1;i>=0&&left<46;i--){const p=mouth[i]!,b=mouth[i+1];if(b)left+=Math.hypot(p.x-b.x,p.z-b.z);p.half+=4.5*Math.max(0,1-left/46)**2;}}
    // Upstream along the strongest feeder to a spring.
    const up:{x:number;z:number}[]=[];let id=s.id;for(let i=0;i<64;i++){let best=-1;around(id,other=>{if(next[other]===id&&h[other]!<56&&(best<0||drains[other]!>drains[best]!))best=other;});if(best<0||drains[best]!<5)break;id=best;const p={x:at(id%n),z:at(Math.floor(id/n))};if(lakeEdge(lake,p.x,p.z)>-STEP*1.5)up.push(p);}
    plan.lakes.push(lake);plan.streams.push(mouth);
    if(up.length>=8){const way=bend(up.reverse(),seed+s.id*3),top=levels(land,way,Infinity,t=>2.5+t*.6,lake.level,even);if(top&&!top.some((p,i)=>i<top.length-3&&(lakeEdge(lake,p.x,p.z)<0||Math.hypot(p.x-land.spawn.x,p.z-land.spawn.z)<NEAR))&&!top.some(p=>plan.lakes.slice(0,-1).some(l=>lakeEdge(l,p.x,p.z)<25)))plan.streams.push(top);}
    return true;
  };
  // The first lake lies within an easy walk of the start.
  for(const near of [true,false])for(const s of spots){if(plan.lakes.length>=(near?1:LAKES))break;if(near&&s.home>FAR_FIRST)continue;place(s);}
  return plan;
}
