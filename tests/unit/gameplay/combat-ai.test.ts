import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {bodyWay,keepApart,steer,type Senses} from '../../../src/combat/ai/steering';
import {findCover,hidden,lane} from '../../../src/combat/ai/cover';
import {FLANK,alongArc,flankPoint,roles} from '../../../src/combat/ai/flanking';
import {TACTICS,Tactics,type Signal} from '../../../src/combat/ai/tactics';
import {leaveSolid,WildlifeSystem,createRaider,type ScavengerArchetype,type WildlifeActor} from '../../../src/combat/wildlife';
import {keepOnDeck,rigLayout,rigLocal,rigWorld,type Rig} from '../../../src/world/rigPlan';
import {alertScavengersToNoise} from '../../../src/combat/noise';
import type {Vec3} from '../../../src/core/types';

/** Upright boxes: x0, x1, z0, z1, height. */
type Box=readonly [number,number,number,number,number];
function cast(boxes:readonly Box[],from:Vec3,d:Vec3,max:number):number{let best=max;for(const [x0,x1,z0,z1,h] of boxes){let a=0,b=best;for(const [o,v,lo,hi] of [[from.x,d.x,x0,x1],[from.z,d.z,z0,z1],[from.y,d.y,-1,h]] as const){if(Math.abs(v)<1e-9){if(o<lo||o>hi){a=1;b=0;}continue;}const p=(lo-o)/v,q=(hi-o)/v;a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));}if(a<=b)best=Math.min(best,a);}return best;}
const senses=(boxes:readonly Box[]):Senses=>({way:(from,dx,dz,max)=>cast(boxes,from,{x:dx,y:0,z:dz},max),open:(a,b)=>{const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,l=Math.hypot(x,y,z)||1;return cast(boxes,a,{x:x/l,y:y/l,z:z/l},l)>=l;}});
const inside=(boxes:readonly Box[],p:Vec3,r=0)=>boxes.some(([x0,x1,z0,z1])=>p.x>x0-r&&p.x<x1+r&&p.z>z0-r&&p.z<z1+r),flat=()=>0;

/** The real system with people only, on flat ground or a deck. */
function fight(boxes:readonly Box[],people:readonly {kind:ScavengerArchetype;at:Vec3;health?:number;floor?:(p:Vec3)=>number;seed?:number}[],tactical=true){
  const signals:{id:string;what:Signal;at:number}[]=[],shots:{id:string;at:number}[]=[],system=new WildlifeSystem(new THREE.Scene(),{seed:1,generation:1,spawn:{x:0,y:0,z:0},halfSize:10,heightAt:()=>-5,biomeAt:()=>'sea'});for(const a of system.actors)a.state='dead';
  let now=0;const s=senses(boxes);if(tactical)system.tactics=new Tactics(s,(a,what)=>signals.push({id:a.id,what,at:now}));
  const actors=people.map((p,i)=>{const a=createRaider(`p${i}`,p.kind,{...p.at},0,p.seed??77+i*13);if(p.health)a.health=p.health;a.floor=p.floor;a.raid=undefined;system.add(a);return a;});let hurt=0;
  return{system,actors,signals,shots,get hurt(){return hurt;},get now(){return now;},run(seconds:number,player:Vec3,each?:(a:readonly WildlifeActor[])=>void){for(let t=0;t<seconds;t+=1/30){now+=1/30;system.update(1/30,player,flat,n=>{hurt+=n;},a=>s.open({x:a.position.x,y:a.position.y+1.25,z:a.position.z},{x:player.x,y:player.y+1.6,z:player.z}),undefined,undefined,a=>shots.push({id:a.id,at:now}));each?.(actors);}}};
}

describe('steering',()=>{
  const wall:Box[]=[[-2,2,4,5,3]];
  it('walks straight on when nothing is in the way',()=>{expect(steer({x:0,y:0,z:-5},{x:0,z:-4.9},.4,0,senses(wall))).toEqual({x:0,z:-4.9,side:0});});
  it('goes round a container and never into it',()=>{
    const s=senses(wall),p={x:.1,y:0,z:0};let side:-1|0|1=0,steps=0;while(Math.hypot(p.x,p.z-9)>.3&&steps++<600){const l=Math.hypot(p.x,9-p.z),n=steer(p,{x:p.x-p.x/l*.08,z:p.z+(9-p.z)/l*.08},.4,side,s);p.x=n.x;p.z=n.z;side=n.side;expect(inside(wall,p)).toBe(false);}
    expect(steps).toBeLessThan(400);
  });
  it('does not turn away from a wall behind the place it goes to',()=>{const n=steer({x:0,y:0,z:3},{x:0,z:3.05},.4,0,senses(wall),.3);expect(n.z).toBeCloseTo(3.05);expect(n.side).toBe(0);});
  it('feels a post with a shoulder',()=>{expect(bodyWay({x:0,y:0,z:0},0,1,.4,5,senses([[.2,.4,2,2.2,3]]))).toBeCloseTo(2);});
  it('keeps people apart, but only on one floor and nobody from himself',()=>{const own={x:0,y:0,z:0};expect(keepApart(own,[{position:own}],1.5,.05)).toEqual({x:0,z:0});const push=keepApart({x:0,y:0,z:0},[{position:{x:.5,y:0,z:0}}],1.5,.05);expect(push.x).toBeLessThan(0);expect(Math.hypot(push.x,push.z)).toBeLessThanOrEqual(.0501);expect(keepApart({x:0,y:0,z:0},[{position:{x:.5,y:4,z:0}}],1.5,.05)).toEqual({x:0,z:0});});
});

describe('cover',()=>{
  const box:Box[]=[[2,4,-1.5,1.5,2.4]],eyes={x:14,y:1.6,z:0};
  it('is hidden, reachable and has a place to look out from',()=>{const s=senses(box),c=findCover({x:1,y:0,z:3},eyes,.4,8,flat,s)!;expect(c).not.toBeNull();expect(hidden(c.hide,eyes,s)).toBe(true);expect(s.open(eyes,{...c.peek,y:c.peek.y+1.25})).toBe(true);expect(inside(box,c.hide)).toBe(false);});
  it('is not found on open ground nor behind something low',()=>{expect(findCover({x:1,y:0,z:3},eyes,.4,8,flat,senses([]))).toBeNull();expect(findCover({x:1,y:0,z:3},eyes,.4,8,flat,senses([[2,4,-1.5,1.5,.8]]))).toBeNull();});
  it('is never beside the deck',()=>{const deck=(p:Vec3)=>{p.z=Math.max(2,p.z);return 0;};const c=findCover({x:1,y:0,z:3},eyes,.4,8,deck,senses(box));if(c)for(const p of [c.hide,c.peek])expect(p.z).toBeGreaterThanOrEqual(2);});
});

describe('flanking',()=>{
  const at=(x:number,z:number)=>({x,y:0,z}),men=[{id:'b',position:at(-12,1),ranged:false,sees:true},{id:'a',position:at(-15,0),ranged:true,sees:true},{id:'c',position:at(-14,-2),ranged:true,sees:true}];
  it('gives one the angle and sends the others to both sides',()=>{const r=roles(men,at(0,0)),flank=[...r.values()].filter(v=>v.kind==='flank');expect([...r.values()].filter(v=>v.kind==='hold')).toHaveLength(1);expect(r.get('b')!.kind).toBe('flank');expect(new Set(flank.map(v=>v.kind==='flank'&&v.side)).size).toBe(2);expect(roles([...men].reverse(),at(0,0))).toEqual(r);});
  it('finds a place at the side, or none where the floor ends',()=>{const p=flankPoint(at(-15,0),at(0,0),{side:1,turn:FLANK.TURN},13,0,flat)!;expect(Math.hypot(p.x,p.z)).toBeCloseTo(13);const turn=Math.acos(-p.x/13);expect(turn).toBeCloseTo(FLANK.TURN);expect(flankPoint(at(-15,0),at(0,0),{side:1,turn:FLANK.TURN},13,0,p2=>{p2.x=-15;return 0;})).toBeNull();});
  it('walks an arc and does not cut across the target',()=>{const p=at(-13,0),to=at(13,.5);let near=99;for(let i=0;i<900;i++){const n=alongArc(p,to,at(0,0)),l=Math.hypot(n.x-p.x,n.z-p.z);if(l<.1)break;p.x+=(n.x-p.x)/l*.1;p.z+=(n.z-p.z)/l*.1;near=Math.min(near,Math.hypot(p.x,p.z));}expect(near).toBeGreaterThan(11);expect(Math.hypot(p.x-13,p.z-.5)).toBeLessThan(.3);});
});

describe('people in a fight',()=>{
  const player={x:0,y:0,z:0};
  it('takes aim before each shot and does not shoot more often than before',()=>{
    const f=fight([],[{kind:'guard',at:{x:0,y:0,z:15}}]),old=fight([],[{kind:'guard',at:{x:0,y:0,z:15}}],false);for(const x of [f,old]){x.actors[0]!.yaw=Math.PI;x.run(60,player);}
    expect(f.shots.length).toBeGreaterThan(12);expect(f.shots.length).toBeLessThanOrEqual(old.shots.length);expect(f.hurt).toBeLessThanOrEqual(old.hurt+14);
    const aims=f.signals.filter(s=>s.what==='aim');for(const shot of f.shots)expect(aims.some(a=>shot.at-a.at>=TACTICS.AIM-.07&&shot.at-a.at<TACTICS.AIM+.2),`shot at ${shot.at.toFixed(2)}`).toBe(true);
  });
  it('bandages himself once behind cover and gains 25 to 35',()=>{
    const box:Box[]=[[-1.5,1.5,11,13,2.4]],f=fight(box,[{kind:'guard',at:{x:3,y:0,z:15},health:60}]);f.actors[0]!.yaw=Math.PI;f.run(40,player);
    const heals=f.signals.filter(s=>s.what==='healed');expect(heals).toHaveLength(1);const gain=f.actors[0]!.health-60;expect(gain).toBeGreaterThanOrEqual(25);expect(gain).toBeLessThanOrEqual(35);expect(f.shots.length).toBeGreaterThan(3);
  });
  it('a hit interrupts the bandage',()=>{
    const f=fight([[-1.5,1.5,11,13,2.4]],[{kind:'guard',at:{x:3,y:0,z:15},health:60}]),a=f.actors[0]!;a.yaw=Math.PI;let hit=false;f.run(12,player,()=>{if(!hit&&f.system.tactics!.mode(a.id)==='heal'){hit=true;a.takeDamage({amount:5,type:'projectile',sourceId:'player'});}});
    expect(hit).toBe(true);expect(f.signals.some(s=>s.what==='interrupted')).toBe(true);expect(f.signals.some(s=>s.what==='healed'&&s.at<6)).toBe(false);
  });
  it('comes out of cover again and shoots',()=>{
    const f=fight([[-1.5,1.5,11,13,2.4]],[{kind:'guard',at:{x:2.4,y:0,z:15}}]);f.actors[0]!.yaw=Math.PI;let hid=0;f.run(60,player,()=>{if(f.system.tactics!.mode('p0')==='hide')hid++;});expect(hid).toBeGreaterThan(10);expect(f.shots.filter(s=>s.at>30).length).toBeGreaterThan(3);
  });
  it('several do not run to one point and one goes round',()=>{
    const f=fight([],[{kind:'guard',at:{x:-1,y:0,z:18}},{kind:'guard',at:{x:1,y:0,z:18}},{kind:'scavenger',at:{x:0,y:0,z:19}}]);for(const a of f.actors)a.yaw=Math.PI;let near=99;f.run(14,player,a=>{if(f.now>3)near=Math.min(near,Math.hypot(a[0]!.position.x-a[1]!.position.x,a[0]!.position.z-a[1]!.position.z));});
    expect(near).toBeGreaterThan(1.2);expect(f.signals.some(s=>s.what==='flank')).toBe(true);const turn=(a:WildlifeActor)=>Math.atan2(a.position.x,a.position.z);expect(Math.abs(turn(f.actors[0]!)-turn(f.actors[1]!))).toBeGreaterThan(.6);
  });
  it('a guard with his back to a wall shoots from near instead of standing there',()=>{
    const f=fight([[-8,8,6,7,3],[-8,-7,-8,7,3],[7,8,-8,7,3]],[{kind:'guard',at:{x:0,y:0,z:5}}]);f.actors[0]!.yaw=Math.PI;f.run(25,player);expect(f.shots.length).toBeGreaterThan(1);
  });
  it('a crowd at the edge of its distance still shoots',()=>{
    for(const tactical of [true,false]){const f=fight([],[0,1,2,3,4,5].map(i=>({kind:'guard' as const,at:{x:Math.sin(i-2.5)*9.6,y:0,z:Math.cos(i-2.5)*9.6},floor:(p:Vec3)=>{const l=Math.hypot(p.x,p.z);if(l>10.3){p.x*=10.3/l;p.z*=10.3/l;}return 0;}})),tactical);for(const a of f.actors)a.yaw=Math.atan2(-a.position.x,-a.position.z);f.run(30,player);if(tactical){expect(f.shots.length).toBeGreaterThan(24);/* and nobody faster than his weapon allows */for(const a of f.actors){const at=f.shots.filter(s=>s.id===a.id).map(s=>s.at);for(let i=1;i<at.length;i++)expect(at[i]!-at[i-1]!).toBeGreaterThan(2.5);}}}
  });
  it('who was put inside a wall stands beside it, and who stands free is left alone',()=>{
    const f=fight([],[{kind:'lookout',at:{x:0,y:2,z:0}}]),a=f.actors[0]!,wall=(x:number,z:number)=>Math.abs(x)<3&&Math.abs(z)<2;expect(leaveSolid(a,()=>2,wall)).toBe(true);expect(wall(a.position.x,a.position.z)).toBe(false);expect(Math.hypot(a.position.x,a.position.z)).toBeLessThan(4);expect(a.home).toMatchObject({x:a.position.x,z:a.position.z});
    const at={...a.position};expect(leaveSolid(a,()=>2,wall)).toBe(false);expect(a.position).toEqual(at);
  });
  it('is not blinded by the shots of a player he sees',()=>{
    const f=fight([],[{kind:'guard',at:{x:0,y:0,z:15}}]);f.actors[0]!.yaw=Math.PI;let k=0;f.run(20,player,a=>{if(k++%4===0)alertScavengersToNoise(a,player,60,5);});expect(f.shots.length).toBeGreaterThan(4);expect(Math.hypot(f.actors[0]!.position.x,f.actors[0]!.position.z)).toBeGreaterThan(9);
  });
  it('looks for a clear shot before he fires at something that is in the way',()=>{
    const post:Box[]=[[-.35,.35,7,7.7,1.45]],f=fight(post,[{kind:'guard',at:{x:0,y:0,z:14}}]);f.actors[0]!.yaw=Math.PI;const lanes:boolean[]=[];let seen=0;f.run(30,player,([a])=>{if(f.shots.length>seen){seen=f.shots.length;lanes.push(lane(a!.position,{x:0,y:1.6,z:0},senses(post)));}});expect(lanes.length).toBeGreaterThan(4);expect(lanes.filter(Boolean).length/lanes.length).toBeGreaterThan(.8);
  });
  it('nobody leaves the deck of the large rig or walks into what stands there',()=>{
    const r:Rig={id:'rig-1',x:400,z:-300,yaw:.6,bed:[-30,-28],size:'large'},level=5,l=rigLayout(r),w=l.walk[level]!,y=l.decks[level]!.y,mid=[(w.x0+w.x1)/2,(w.z0+w.z1)/2] as const,floor=(p:Vec3)=>keepOnDeck(r,level,p),at=(x:number,z:number)=>rigWorld(r,x,y,z);
    const f=fight([],[0,1,2].map(i=>({kind:'guard' as const,at:at(w.x0+1+i*1.5,w.z0+1),floor,health:i?undefined:60})));
    for(let i=0;i<8;i++){const q=at(mid[0]+Math.cos(i*2.4)*(w.x1-w.x0)*.4,mid[1]+Math.sin(i*2.4)*(w.z1-w.z0)*.4);f.run(8,q,a=>{for(const m of a){const p=rigLocal(r,m.position);expect(p.x).toBeGreaterThanOrEqual(w.x0-.02);expect(p.x).toBeLessThanOrEqual(w.x1+.02);expect(p.z).toBeGreaterThanOrEqual(w.z0-.02);expect(p.z).toBeLessThanOrEqual(w.z1+.02);expect(m.position.y).toBeCloseTo(y+.05);}});}
  });
  it('leaves those alone who break into a base or are led along a way',()=>{
    const f=fight([[-3,3,8,9,3]],[{kind:'guard',at:{x:0,y:0,z:15}},{kind:'guard',at:{x:4,y:0,z:15}}]);f.actors[0]!.raid={goal:{id:'wall',position:{x:0,y:0,z:8.5}}};f.actors[1]!.busy=true;for(const a of f.actors)a.health=40;f.run(5,{x:0,y:0,z:-20});expect(f.signals).toHaveLength(0);expect(f.actors[0]!.position.x).toBeCloseTo(0);
  });
});
