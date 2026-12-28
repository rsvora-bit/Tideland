import * as THREE from 'three';
import {randomSource} from '../../world/noise';
import {ROAD_HALF,type Road,type TransportPlan} from '../../world/transport';
import {Kit,beside,frame,stations,within,type Station} from './kit';
import {appliance,car,heap,pallets,tyres} from './junk';

export interface RoadSide{heightAt(x:number,z:number):number;slopeAt(x:number,z:number):number;/** Nothing stands, flows or drives within `room` metres. */free(x:number,z:number,room:number):boolean;water(x:number,z:number):number|null}
export interface RoadWorks{signs:{place:string;metres:number;m:THREE.Matrix4;left:boolean}[];/** Ends of pairs of points: hanging wires. */wires:number[];counts:Record<string,number>;/** One place of every kind, for pictures and checks. */samples:Record<string,{x:number;y:number;z:number}[]>}
const SIGN_Y=2.35;

/** Bridges, culverts, guard rails, signs, poles with wires and what people left behind. Same island, same things. */
export function buildRoadWorks(kit:Kit,plan:TransportPlan,land:RoadSide,seed:number):RoadWorks{
  const out:RoadWorks={signs:[],wires:[],counts:{bridges:0,footbridges:0,culverts:0,guards:0,poles:0,wrecks:0,heaps:0,litter:0},samples:{}},add=(k:string,p?:{x:number;y:number;z:number})=>{out.counts[k]=(out.counts[k]??0)+1;if(p)(out.samples[k]??=[]).push({x:p.x,y:p.y,z:p.z});};
  plan.roads.forEach((road,r)=>{const way=stations(road.points),rand=randomSource((seed+r*8117+641)|0);
    for(const b of road.bridges){bridge(kit,road,way,b.from,b.to,land);add(road.kind!=='track'?'bridges':'footbridges',road.points[Math.round((b.from+b.to)/2)]);}
    if(road.kind!=='track'){culverts(kit,road,way,land,p=>add('culverts',p));guards(kit,road,way,land,p=>add('guards',p));litter(kit,road,way,land,rand,add);}
  });
  poles(kit,plan,land,seed,out,()=>add('poles'));signs(kit,plan,land,out);return out;
}
const onBridge=(road:Road,i:number,room=0)=>road.bridges.some(b=>i>=b.from-room&&i<=b.to+room);

/** Level of a bridge against its road: a little above the painted ground, and just under it where the bridge begins and ends, so neither shows through the other. */
export const bridgeRise=(road:Road,from:number,to:number,i:number):number=>i<=Math.max(0,from-1)||i>=Math.min(road.points.length-1,to+1)?-.05:.05;
function bridge(kit:Kit,road:Road,way:readonly Station[],from:number,to:number,land:RoadSide):void{
  const heavy=road.kind!=='track',half=ROAD_HALF[road.kind]+(heavy?.45:.15),a=Math.max(0,from-1),b=Math.min(way.length-1,to+1),deck=way.slice(a,b+1),thick=heavy?.55:.12;
  const up=(i:number)=>bridgeRise(road,from,to,a+i);
  if(heavy){kit.loft('concrete',deck.map((s,i)=>[beside(s,-half,up(i)),beside(s,half,up(i)),beside(s,half,up(i)-thick),beside(s,-half,up(i)-thick)].map((p,k)=>k<2?p.setY(p.y-.02):p)),true,[.72,.71,.68]);/* girders under the slab, seen from the bank */kit.within(150,()=>{for(const u of [-.62,0,.62])kit.loft('concrete',deck.map((s,i)=>[beside(s,u*half-.22,up(i)-thick+.02),beside(s,u*half+.22,up(i)-thick+.02),beside(s,u*half+.17,up(i)-thick-.42),beside(s,u*half-.17,up(i)-thick-.42)]),true,[.62,.61,.58]);});
    /* steel joints where the slab rests on its ends */for(const i of [1,deck.length-2]){const s=deck[i]!;kit.box('steel',frame(s.p.x,s.p.y+up(i)+.004,s.p.z,s.yaw),[ROAD_HALF[road.kind]*2+.4,.02,.16],[.42,.41,.40]);}
    for(const side of [-1,1]){kit.loft('concrete',deck.map((s,i)=>[beside(s,side*(half-.22),up(i)-.02),beside(s,side*(half-.22),up(i)+.24),beside(s,side*(half+.06),up(i)+.24),beside(s,side*(half+.06),up(i)-thick-.1)]).map(p=>side>0?p.reverse():p).reverse(),false,[.86,.85,.80]);}}
  else for(let i=1;i<deck.length;i++){const p=deck[i-1]!,q=deck[i]!;for(let k=0;k<11;k++){const t=(k+.5)/11,x=p.p.x+(q.p.x-p.p.x)*t,z=p.p.z+(q.p.z-p.p.z)*t,y=p.p.y+up(i-1)+(q.p.y+up(i)-p.p.y-up(i-1))*t,m=frame(x,y-.035,z,p.yaw,-Math.atan2(q.p.y-p.p.y,3));kit.box('planks',m,[half*2+(k%3)*.05,.07,.255],[.78+((k*7+i*3)%5)*.05,.76+((k*7+i*3)%5)*.05,.72]);}
    for(const side of [-.62,0,.62]){const c=p.p,d=q.p,m=frame((c.x+d.x)/2+p.sx*side*half,(c.y+d.y)/2-.20,(c.z+d.z)/2+p.sz*side*half,p.yaw,-Math.atan2(d.y-c.y,3));kit.box('wood',m,[.22,.26,3.1],[.6,.58,.55]);}}
  const post=heavy?'steel':'wood';for(const side of [-1,1])for(let i=0;i<deck.length;i++){const s=deck[i]!,at=beside(s,side*(half-.06),up(i)+(heavy?.22:0));kit.box(post,frame(at.x,at.y+.42,at.z,s.yaw),[heavy?.08:.12,.88,heavy?.08:.12],heavy?[.5,.5,.5]:[.7,.68,.64]);
    if(!i)continue;const o=beside(deck[i-1]!,side*(half-.06),up(i-1)+(heavy?.22:0)),l=o.distanceTo(at),m=frame((o.x+at.x)/2,(o.y+at.y)/2,(o.z+at.z)/2,Math.atan2(at.x-o.x,at.z-o.z),-Math.asin((at.y-o.y)/l));for(const h of [.44,.84])kit.box(post,within(m,0,h,0),[heavy?.06:.07,heavy?.09:.12,l],heavy?[.55,.5,.45]:[.72,.7,.66]);kit.solid(within(m,0,.5,0),[.14,1,l+.05]);}
  for(let i=1;i<deck.length;i++){const p=deck[i-1]!,q=deck[i]!;kit.hull([beside(p,-half,up(i-1)),beside(p,half,up(i-1)),beside(q,-half,up(i)),beside(q,half,up(i)),beside(p,-half,up(i-1)-.5),beside(p,half,up(i-1)-.5),beside(q,-half,up(i)-.5),beside(q,half,up(i)-.5)]);}
  // Abutments under both ends and, on a long bridge, piers on the bed.
  for(const s of [deck[1]!,deck.at(-2)!]){const low=Math.min(...[-half,0,half].map(d=>land.heightAt(s.p.x+s.sx*d,s.p.z+s.sz*d))),h=Math.max(.6,s.p.y-low+.6);kit.box(heavy?'concrete':'stone',frame(s.p.x,s.p.y-thick-h/2+.02,s.p.z,s.yaw),[half*2+.3,h,.9],[.66,.65,.62]);kit.solid(frame(s.p.x,s.p.y-thick-h/2,s.p.z,s.yaw),[half*2+.3,h,.9]);}
  for(let i=4;i<deck.length-4;i+=4){const s=deck[i]!;for(const side of heavy?[-.6,.6]:[-.8,.8]){const p=beside(s,side*half,0),low=land.heightAt(p.x,p.z)-1,h=s.p.y-low-thick;kit.tube(heavy?'concrete':'wood',frame(p.x,low,p.z),heavy?.42:.14,heavy?.38:.13,h,12,[.62,.61,.58]);kit.solid(frame(p.x,low+h/2,p.z),[heavy?.7:.26,h,heavy?.7:.26]);}}
}
function culverts(kit:Kit,road:Road,way:readonly Station[],land:RoadSide,made:(p:THREE.Vector3)=>void):void{
  const half=ROAD_HALF[road.kind];let last=-60;for(let i=6;i<way.length-6;i++){if(i-last<42||onBridge(road,i,5))continue;const s=way[i]!,drop=(k:number,d:number)=>way[k]!.p.y-land.heightAt(way[k]!.p.x+way[k]!.sx*d,way[k]!.p.z+way[k]!.sz*d),l=drop(i,-half-6),r=drop(i,half+6);
    // A dip that the road crosses on a bank: lower ground on both sides and the road at its lowest.
    if(Math.min(l,r)<.45||Math.max(l,r)<.8||way[i-5]!.p.y<s.p.y+.05||way[i+5]!.p.y<s.p.y+.05)continue;last=i;made(beside(s,half+2.4,0));
    for(const side of [-1,1]){const d=half+1.9,p=beside(s,side*d,0),g=land.heightAt(p.x,p.z),m=frame(p.x,g,p.z,s.yaw+side*Math.PI/2);kit.box('concrete',within(m,-.86,.1,0),[.72,1.2,.24],[.8,.78,.72]);kit.box('concrete',within(m,.86,.1,0),[.72,1.2,.24],[.8,.78,.72]);kit.box('concrete',within(m,0,.62,0),[2.44,.26,.28],[.8,.78,.72]);kit.tube('concrete',within(m,0,-.02,-1.2,0,Math.PI/2),.52,.52,1.36,14,[.5,.49,.46],false);kit.tube('plastic',within(m,0,-.02,-.25,0,Math.PI/2),.50,.50,.02,14,[.02,.02,.02]);/* before the mouth of the pipe, on the side away from the road */for(const x of [-.75,-.3,.25,.7])kit.box('stone',within(m,x,-.05,-1.45-Math.abs(x)*.4,x*3,.2,.3),[.42,.3,.36]);kit.solid(within(m,0,.15,0),[2.44,1.2,.3]);}
  }
}
function guards(kit:Kit,road:Road,way:readonly Station[],land:RoadSide,made:(p:THREE.Vector3)=>void):void{
  const half=ROAD_HALF[road.kind];for(const side of [-1,1]){const risky=way.map((s,i)=>{if(i<4||i>way.length-5||/* on the deck stands the railing; a guard rail would follow the river bed below it */road.bridges.some(b=>i>=b.from&&i<=b.to))return false;const at=(d:number)=>land.heightAt(s.p.x+s.sx*side*d,s.p.z+s.sz*side*d);return s.p.y-at(half+7)>2.5||at(half+9)<.6&&s.p.y>1.6||road.bridges.some(b=>i>=b.from-3&&i<=b.to+3);});
    for(let i=0;i<risky.length;i++)if(!risky[i]){let k=i;while(k<risky.length&&!risky[k])k++;if(i>0&&k<risky.length&&k-i<4)for(let q=i;q<k;q++)if(!road.bridges.some(b=>q>=b.from&&q<=b.to))risky[q]=true;i=k;}
    for(let i=0;i<risky.length;i++){if(!risky[i])continue;let to=i;while(to+1<risky.length&&risky[to+1])to++;if(to-i>=1&&(to-i>=4||onBridge(road,i,3))){const run=way.slice(i,to+1),d=side*(half+.45);made(beside(run[run.length>>1]!,d,0));/* beside a bridge the bank falls away: the rail stays with the road and joins the railing */const atBridge=(k:number)=>road.bridges.some(b=>i+k===b.from-1||i+k===b.to+1),y=(k:number)=>{const s=run[k]!,p=beside(s,d,0),g=land.heightAt(p.x,p.z);return atBridge(k)?Math.max(g,s.p.y-.02):g;};
        const beam=(k:number)=>{const s=run[k]!,end=(k===0||k===run.length-1)&&!atBridge(k)?-.28:0,p=beside(s,d,0),base=y(k)+end,o=-side;return [[0,.44],[.05,.50],[.05,.55],[0,.60],[.05,.65],[.05,.70],[0,.76]].map(([x,h])=>new THREE.Vector3(p.x+s.sx*o*x!,base+h!,p.z+s.sz*o*x!));};
        const rings=run.map((_,k)=>beam(k));kit.loft('steel',side>0?[...rings].reverse():rings,false,[.8,.78,.74]);kit.loft('steel',side>0?rings:[...rings].reverse(),false,[.5,.45,.4]);
        run.forEach((s,k)=>{const p=beside(s,d+side*.09,0);kit.box('steel',frame(p.x,y(k)+.32,p.z,s.yaw),[.09,.9,.11],[.55,.52,.5]);if(!k)return;const o=beside(run[k-1]!,d,0),q=beside(s,d,0),yo=y(k-1),yq=y(k),l=Math.hypot(q.x-o.x,q.z-o.z)||1;kit.solid(frame((o.x+q.x)/2,(yo+yq)/2+.4,(o.z+q.z)/2,Math.atan2(q.x-o.x,q.z-o.z),-Math.atan2(yq-yo,l)),[.12,.8,l+.05]);});}
      i=to;}
  }
}
function litter(kit:Kit,road:Road,way:readonly Station[],land:RoadSide,rand:()=>number,add:(k:string,p?:THREE.Vector3)=>void):void{
  const half=ROAD_HALF[road.kind];let next=12+rand()*20,turn=Math.floor(rand()*5);for(let i=8;i<way.length-8;i++){if(i<next||onBridge(road,i,4))continue;const kind=turn%5,room=kind===0?2.6:kind===3?1.7:1.4;let placed=false;
    for(let t=0;t<16&&!placed;t++){const s=way[Math.min(way.length-1,i+Math.floor(rand()*6))]!,side=rand()<.5?-1:1,p=beside(s,side*(half+room+.5+rand()*2.2),0);if(!land.free(p.x,p.z,room)||land.slopeAt(p.x,p.z)>.3)continue;
      const yaw=s.yaw+(rand()-.5)*(kind===0?.9:3),e=1,gx=(land.heightAt(p.x+Math.cos(yaw)*e,p.z-Math.sin(yaw)*e)-land.heightAt(p.x-Math.cos(yaw)*e,p.z+Math.sin(yaw)*e))/2,gz=(land.heightAt(p.x+Math.sin(yaw)*e,p.z+Math.cos(yaw)*e)-land.heightAt(p.x-Math.sin(yaw)*e,p.z-Math.cos(yaw)*e))/2,m=frame(p.x,land.heightAt(p.x,p.z)-.03,p.z,yaw,-Math.atan(gz),Math.atan(gx));
      if(kind===0){const k=rand();car(kit,m,rand,k<.5?'saloon':k<.75?'van':'pickup');add('wrecks',p);}else if(kind===3){heap(kit,m,rand);add('heaps',p);}else{(kind===1?tyres:kind===2?pallets:appliance)(kit,m,rand);add('litter',p);}placed=true;}
    turn++;next=i+(placed?26+rand()*30:8);}
}
/** A line of poles along the main roads. Here and there one leans or has lost its wires. */
function poles(kit:Kit,plan:TransportPlan,land:RoadSide,seed:number,out:RoadWorks,made:()=>void):void{
  plan.roads.forEach((road,r)=>{if(road.kind!=='main')return;const way=stations(road.points),rand=randomSource((seed+r*3301+99)|0),side=1;let last:THREE.Vector3[]|null=null,lastAt=-99;
    for(let i=5;i<way.length-3;i++){if(i-lastAt<11)continue;let spot:THREE.Vector3|null=null;for(const d of [5.2,6.2,7.4,8.8]){const p=beside(way[i]!,side*(ROAD_HALF.main+d-3.3),0);if(land.free(p.x,p.z,.7)&&land.heightAt(p.x,p.z)>1.2){spot=p;break;}}
      if(!spot){if(i-lastAt>17)last=null;continue;}
      const s=way[i]!,g=land.heightAt(spot.x,spot.z),lean=rand()<.16?(rand()-.5)*.22:(rand()-.5)*.03,m=frame(spot.x,g-.6,spot.z,s.yaw,(rand()-.5)*.03,lean),h=8.6;made();
      kit.tube('wood',m,.17,.12,h+.6,9,[.62,.57,.50]);kit.box('wood',within(m,0,h+.1,.13),[1.9,.12,.11],[.6,.56,.5]);kit.box('steel',within(m,-.42,h-.2,.13,0,0,.75),[.04,.85,.03],[.5,.5,.5]);kit.box('steel',within(m,.42,h-.2,.13,0,0,-.75),[.04,.85,.03],[.5,.5,.5]);
      const tips=[-.82,0,.82].map(x=>{const y=h+(x?.16:.62);kit.tube('steel',within(m,x,y-.03,x?.13:0),.018,.018,.12,5,[.5,.5,.5],false);kit.tube('plastic',within(m,x,y+.07,x?.13:0),.055,.075,.05,9,[1.9,1.85,1.7]);kit.tube('plastic',within(m,x,y+.12,x?.13:0),.075,.04,.07,9,[1.9,1.85,1.7]);return new THREE.Vector3(x,y+.17,x?.13:0).applyMatrix4(m);});
      kit.solid(within(m,0,h/2+.3,0),[.32,h+.6,.32]);if(out.counts.poles!%6===3){/* transformer */kit.tube('enamel',within(m,.42,h-2.3,0),.27,.27,.85,14,[.30,.33,.32]);kit.box('steel',within(m,.2,h-1.6,0),[.4,.06,.2]);kit.box('steel',within(m,.2,h-2.2,0),[.4,.06,.2]);for(const x of [.32,.52])kit.tube('plastic',within(m,x,h-1.45,0),.04,.025,.22,7,[1.8,1.75,1.6]);}
      if(last&&rand()>.07)tips.forEach((tip,k)=>{const from=last![k]!,l=from.distanceTo(tip),sag=.5+l*.022,p=(t:number)=>from.clone().lerp(tip,t).setY(from.y+(tip.y-from.y)*t-sag*4*t*(1-t));for(let q=0;q<10;q++){const u=p(q/10),v=p((q+1)/10);out.wires.push(u.x,u.y,u.z,v.x,v.y,v.z);}});
      last=tips;lastAt=i;}
  });
}
/** At every fork a post with one board for each road, naming the nearest place that way. */
function signs(kit:Kit,plan:TransportPlan,land:RoadSide,out:RoadWorks):void{
  const at=new Map<string,Road[]>();for(const road of plan.roads)for(const end of road.ends){const list=at.get(end);if(list)list.push(road);else at.set(end,[road]);}
  const long=(r:Road)=>(r.points.length-1)*3,nearest=(start:string,first:Road):{place:string;metres:number}|null=>{const best=new Map<string,number>([[start,0]]),open:[number,string][]=[[long(first),first.ends[first.ends[0]===start?1:0]!]];while(open.length){open.sort((p,q)=>p[0]-q[0]);const [d,id]=open.shift()!;if(best.has(id))continue;best.set(id,d);if(!id.startsWith('node-'))return{place:id,metres:d};for(const r of at.get(id)??[])open.push([d+long(r),r.ends[r.ends[0]===id?1:0]!]);}return null;};
  for(const j of plan.junctions){const roads=(at.get(j.id)??[]).filter(r=>r.kind!=='track'||(at.get(j.id)??[]).length<3);if(roads.length<2)continue;const dirs=roads.map(r=>{const p=r.ends[0]===j.id?r.points[Math.min(4,r.points.length-1)]!:r.points[Math.max(0,r.points.length-5)]!;return Math.atan2(p.x-j.x,p.z-j.z);}),sorted=[...dirs].sort((p,q)=>p-q);let gap=0,mid=0;sorted.forEach((d,i)=>{const e=sorted[(i+1)%sorted.length]!+(i===sorted.length-1?Math.PI*2:0);if(e-d>gap){gap=e-d;mid=(d+e)/2;}});
    let x=0,z=0,ok=false;for(const d of [6.6,7.6,8.8,10.2]){x=j.x+Math.sin(mid)*d;z=j.z+Math.cos(mid)*d;if(land.free(x,z,.4)){ok=true;break;}}if(!ok)continue;const g=land.heightAt(x,z),face=mid+Math.PI;
    kit.tube('steel',frame(x,g-.3,z),.045,.045,SIGN_Y+roads.length*.17+.75,8,[.62,.6,.56]);kit.solid(frame(x,g+1.3,z),[.12,2.6,.12]);
    (out.samples.signs??=[]).push({x,y:g+1.9,z});roads.forEach((road,i)=>{const to=nearest(j.id,road);if(!to)return;const turn=Math.atan2(Math.sin(dirs[i]!-mid),Math.cos(dirs[i]!-mid)),left=turn>0,m=frame(x,g+SIGN_Y+i*.36,z,face+(left?-.12:.12)).multiply(frame(left?-.5:.5,0,.06));out.signs.push({...to,m,left});kit.box('steel',within(m,0,0,-.016),[1.44,.33,.025],[.5,.5,.48]);});
  }
}
