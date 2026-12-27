import type {ItemId} from '../core/types';
import {randomSource} from './noise';

/** Boats and the submarine. A craft looks along -Z of its own frame, as the player does; its origin lies on its design waterline. */
export type CraftKind='kayak'|'motorBoat'|'speedBoat'|'submarine';
export const CRAFT_KINDS:readonly CraftKind[]=['kayak','motorBoat','speedBoat','submarine'];
export interface CraftSpec{half:number;width:number;/** Hull below the waterline, and height above it. */draft:number;high:number;/** Metres a second and metres a second squared. */top:number;push:number;back:number;/** Radians a second at speed, and what is left of it at rest. */turn:number;pivot:number;/** How quickly a slide to the side dies out. */grip:number;/** Fuel: cans in the tank, seconds one can lasts at full power; 0 without a motor. */tank:number;burn:number;/** Pieces of goods. */room:number;/** Eyes of the pilot. */eye:readonly [number,number,number];/** Lift of the bow at speed and lean in a turn, in radians. */bow:number;lean:number;solids:readonly {p:readonly [number,number,number];half:readonly [number,number,number]}[];/** Dry hull: no sea is drawn inside this half width and half length. */dry:readonly [number,number]|null}
const box=(x:number,y:number,z:number,hx:number,hy:number,hz:number)=>({p:[x,y,z] as const,half:[hx,hy,hz] as const});
export const CRAFT:Readonly<Record<CraftKind,CraftSpec>>={
  kayak:{half:1.85,width:.37,draft:.13,high:.24,top:3.1,push:1.5,back:.6,turn:.85,pivot:.7,grip:2.2,tank:0,burn:0,room:60,eye:[0,.86,.28],bow:0,lean:.05,solids:[box(0,.03,0,.34,.15,1.7)],dry:null},
  motorBoat:{half:2.5,width:.95,draft:.34,high:.62,top:7.6,push:2.3,back:.4,turn:.62,pivot:.10,grip:1.7,tank:10,burn:95,room:600,eye:[0,1.34,1.05],bow:.075,lean:.05,solids:[box(0,-.12,0,.88,.18,2.35),box(-.88,.3,.1,.07,.28,2.2),box(.88,.3,.1,.07,.28,2.2),box(0,.3,-2.05,.6,.28,.25),box(0,.3,2.35,.85,.28,.08)],dry:[.84,2.35]},
  speedBoat:{half:3.1,width:1.05,draft:.38,high:.72,top:14.5,push:3.9,back:.3,turn:.72,pivot:.05,grip:1.15,tank:12,burn:42,room:200,eye:[.36,1.36,.35],bow:.10,lean:.17,solids:[box(0,-.12,.2,.98,.2,2.8),box(-.98,.3,.4,.07,.32,2.6),box(.98,.3,.4,.07,.32,2.6),box(0,.4,-1.7,.8,.34,1),box(0,.3,3,.95,.32,.1)],dry:[.93,2.9]},
  submarine:{half:1.42,width:1,draft:.945,high:1.02,top:3.6,push:1.1,back:.55,turn:.6,pivot:.55,grip:1.6,tank:10,burn:150,room:160,eye:[0,.42,-.26],bow:0,lean:.03,solids:[box(0,.1,-.05,.62,.70,1.2),box(0,-.42,.06,.95,.40,.92)],dry:[.70,1.2]},
};
export const CRAFT_NAME:Readonly<Record<CraftKind,readonly [cs:string,en:string]>>={kayak:['Kajak','Kayak'],motorBoat:['Motorový člun','Motor boat'],speedBoat:['Rychlý člun','Fast boat'],submarine:['Ponorka','Submarine']};
/** Metres below the surface; the submarine levels off by itself before. */
export const DEEPEST=42;
export const HULL_FULL=100;
/** What is kept in the save. `spot` is the landing it came from; `last` the time of play somebody last sat in it. */
export interface Craft{id:string;kind:CraftKind;x:number;y:number;z:number;yaw:number;fuel:number;hull:number;cargo:Partial<Record<ItemId,number>>;spot?:number;last?:number;/** Laboratory in whose pool a submarine lies. */dock?:string;lights?:boolean;/** Somebody sat in it, so the map shows where it lies. */used?:boolean}
export interface CraftMotion{vx:number;vz:number;vy:number;spin:number;pitch:number;roll:number;/** Power the motor really gives, for sounds and the propeller. */power:number}
export const still=():CraftMotion=>({vx:0,vz:0,vy:0,spin:0,pitch:0,roll:0,power:0});
export interface CraftInput{/** Ahead and astern, -1 to 1. */drive:number;/** 1 turns to the right. */steer:number;/** Submarine: 1 up, -1 down. */rise:number;/** Kayak: a real paddle and not only the hands. */paddle?:boolean}
export const REST:CraftInput={drive:0,steer:0,rise:0};
export interface CraftWater{/** Height of the local water, or a very low number where there is none. */level(x:number,z:number,y:number):number;bed(x:number,z:number):number;/** Does anything solid but the ground stand in the way of the hull? */blocked(c:Craft,x:number,y:number,z:number,yaw:number):boolean}
export interface CraftStep{/** Speed at which it ran into something. */bump:number;empty:boolean;/** The bed holds the hull. */aground:boolean;afloat:boolean}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v)),ease=(rate:number,dt:number)=>1-Math.exp(-rate*dt);
export const ahead=(yaw:number)=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});
export const craftSpeed=(c:Pick<Craft,'yaw'>,m:CraftMotion):number=>{const f=ahead(c.yaw);return m.vx*f.x+m.vz*f.z;};
export const cargoShare=(c:Craft):number=>Math.min(1,Object.values(c.cargo).reduce((n,v)=>n+(v??0),0)/CRAFT[c.kind].room);
/** Lowest distance of the keel from the bed under bow, middle and stern. */
export function keelRoom(c:Pick<Craft,'kind'>,w:Pick<CraftWater,'bed'>,x:number,y:number,z:number,yaw:number):number{const s=CRAFT[c.kind],f=ahead(yaw);let low=Infinity;for(const k of [-.82,-.4,0,.4,.82])low=Math.min(low,y-s.draft-w.bed(x+f.x*s.half*k,z+f.z*s.half*k));return low;}
/** One step of 1/60 s. Changes the craft and its motion. */
export function stepCraft(c:Craft,m:CraftMotion,input:CraftInput,w:CraftWater,dt:number):CraftStep{
  const s=CRAFT[c.kind],out:CraftStep={bump:0,empty:false,aground:false,afloat:true},sub=c.kind==='submarine',f=ahead(c.yaw),r={x:-f.z,z:f.x},load=cargoShare(c);
  // Height and slope of the water under the hull.
  const at=(a:number,b:number)=>w.level(c.x+f.x*a+r.x*b,c.z+f.z*a+r.z*b,c.y),bow=at(s.half*.8,0),stern=at(-s.half*.8,0),right=at(0,s.width),left=at(0,-s.width),wet=[bow,stern,right,left].filter(v=>v>-500);out.afloat=wet.length>1;
  const level=out.afloat?wet.reduce((n,v)=>n+v,0)/wet.length:-Infinity,float=level-s.draft*.32*load,/* close to the surface the waves carry it, unless somebody steers it down or up */under=sub&&c.y<float-(input.rise?.25:.8);
  // Along and across the hull.
  let v=m.vx*f.x+m.vz*f.z,slide=m.vx*r.x+m.vz*r.z;const motor=s.tank>0,runs=!motor||c.fuel>0,strength=c.kind==='kayak'&&!input.paddle?.38:1,wish=out.afloat&&runs?clamp(input.drive,-s.back,1)*(motor?.55+.45*Math.min(1,c.hull/40):strength):0;
  m.power+=(Math.abs(wish)-m.power)*ease(motor?1.8:4,dt);const power=motor?Math.sign(wish)*Math.min(Math.abs(wish),m.power+.05):wish,top=s.top*(under?.82:1),heavy=1+.7*load;
  v+=(s.push*power-s.push*(.25*v/top+.75*v*Math.abs(v)/(top*top)))/heavy*dt;v*=Math.exp(-(out.afloat?input.drive?0:.07:6)*dt);
  if(motor&&Math.abs(input.drive)+Math.abs(input.rise)>.01&&c.fuel>0){c.fuel=Math.max(0,c.fuel-dt/s.burn*(.12+.88*Math.max(Math.abs(wish),Math.abs(input.rise)*.5)));if(!c.fuel)out.empty=true;}
  // A rudder needs water running past it; paddles and side screws turn on the spot. Going astern steers the other way round.
  const flow=clamp(Math.abs(v)/(s.top*.3),0,1),way=motor&&!sub&&v<-.15?-1:1,rate=out.afloat&&runs?-input.steer*s.turn*(s.pivot*strength+(1-s.pivot)*flow)*way*(1-.35*clamp(Math.abs(v)/s.top-.5,0,.5)*2):0;m.spin+=(rate-m.spin)*ease(2.6,dt);if(Math.abs(m.spin)<1e-5)m.spin=0;
  slide*=Math.exp(-s.grip*(1+.12*Math.abs(slide))*dt);if(!input.drive&&Math.abs(v)<.02&&Math.abs(slide)<.02){v=0;slide=0;}
  m.vx=f.x*v+r.x*slide;m.vz=f.z*v+r.z*slide;
  // Up and down.
  const ground=(x:number,z:number,yaw:number)=>keelRoom(c,w,x,c.y,z,yaw);let y=c.y;
  if(sub&&out.afloat){
    const rise=runs?input.rise*1.35:under?.5:0,surface=float;let to=m.vy;
    if(under||rise<0){to=rise;if(!input.rise&&runs)to=0;if(level-c.y>DEEPEST&&to<0)to=0;m.vy+=(to-m.vy)*ease(1.8,dt);}else m.vy+=((surface-y)*14-m.vy*6.5)*dt;
    y+=m.vy*dt;if(y>surface&&under)y=Math.max(c.y,surface);
  }else if(out.afloat){m.vy+=y>float+.35?-9.8*dt:((float-y)*26-m.vy*9)*dt;y+=m.vy*dt;}
  else{m.vy-=9.8*dt;y+=m.vy*dt;}
  const lift=c.y-ground(c.x,c.z,c.yaw);/* height of the origin at which the keel touches */
  if(y<lift){y=lift;if(sub&&m.vy<-.6)out.bump=Math.max(out.bump,-m.vy);m.vy=Math.max(0,m.vy);out.aground=true;}
  if(sub&&y!==c.y&&!w.blocked(c,c.x,c.y,c.z,c.yaw)&&w.blocked(c,c.x,y,c.z,c.yaw)){out.bump=Math.max(out.bump,Math.abs(m.vy)>.6?Math.abs(m.vy):0);m.vy=0;y=c.y;}
  c.y=y;
  // Over the ground: it slides along what is in the way, and a hull that already touches may always leave.
  const room=ground(c.x,c.z,c.yaw),stuck=(m.spin!==0||m.vx!==0||m.vz!==0)&&w.blocked(c,c.x,c.y,c.z,c.yaw),free=(x:number,z:number,yaw:number)=>{const q=ground(x,z,yaw);return(q>=0||q>=room-1e-5)&&(stuck||!w.blocked(c,x,c.y,z,yaw));};
  const yaw=c.yaw+m.spin*dt;if(m.spin&&free(c.x,c.z,yaw)){c.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));}else if(m.spin)m.spin=0;
  const dx=m.vx*dt,dz=m.vz*dt;if(dx||dz){if(free(c.x+dx,c.z+dz,c.yaw)){c.x+=dx;c.z+=dz;}else{const speed=Math.hypot(m.vx,m.vz);out.aground||=ground(c.x+dx,c.z+dz,c.yaw)<0;if(free(c.x+dx,c.z,c.yaw)){c.x+=dx;out.bump=Math.max(out.bump,Math.abs(m.vz));m.vz=0;m.vx*=.96;}else if(free(c.x,c.z+dz,c.yaw)){c.z+=dz;out.bump=Math.max(out.bump,Math.abs(m.vx));m.vx=0;m.vz*=.96;}else{out.bump=Math.max(out.bump,speed);m.vx=m.vz=0;}}}
  // Attitude follows the water, the trim of the motor and the turn.
  const fast=clamp(v/s.top,0,1),slope=out.afloat&&!under&&bow>-500&&stern>-500?Math.atan((bow-stern)/(s.half*1.6)):0,tilt=out.afloat&&!under&&right>-500&&left>-500?Math.atan((right-left)/(2*s.width)):0;
  const pitch=slope+s.bow*(4*fast*(1-fast)*.6+fast*.45)*Math.max(0,power)+(under?clamp(m.vy*.10,-.14,.14):0),roll=tilt-m.spin*clamp(Math.abs(v)/s.top*1.6,0,1)*s.lean/s.turn*-1;m.pitch+=(pitch-m.pitch)*ease(3.2,dt);m.roll+=(roll-m.roll)*ease(3.6,dt);
  return out;
}
/** Points of the hull a collision takes; a gentle touch at a jetty costs nothing. */
export const bumpWear=(speed:number):number=>speed<2.2?0:Math.min(30,(speed-2.2)*2.4);

export interface CraftSpot{id:number;kind:CraftKind;x:number;z:number;yaw:number}
export interface CraftGround{seed:number;half:number;heightAt(x:number,z:number):number;/** Lakes, rivers and their mouths. */fresh(x:number,z:number):boolean;/** Bridges, wrecks, laboratories and other things to keep away from. */busy:readonly {x:number;z:number;r:number}[];/** Piers, boat sheds and other places with supplies. */landings:readonly {x:number;z:number}[];start:{x:number;z:number}}
export const CRAFT_SPOTS:Readonly<Record<CraftKind,number>>={kayak:4,motorBoat:3,speedBoat:2,submarine:2};
/** Most craft of a world, so that nobody fills the sea with them. */
export const CRAFT_MOST=18;
const DEPTH:Readonly<Record<CraftKind,readonly [number,number]>>={kayak:[.8,2.4],motorBoat:[1.5,4.5],speedBoat:[1.7,5.5],submarine:[7,16]};
/** Landings of an island, always the same ones for a seed: calm water close to the shore with an open way to the deep sea. */
export function planCraft(g:CraftGround):CraftSpot[]{
  const rand=randomSource((g.seed*13+918273)|0),out:CraftSpot[]=[],reach=g.half-70,order:CraftKind[]=[];for(let i=0;i<4;i++)for(const k of CRAFT_KINDS)if(i<CRAFT_SPOTS[k])order.push(k);
  // Candidates lie on rays from the middle of the island outwards, so every coast gets its turn.
  const good=(kind:CraftKind,x:number,z:number):{yaw:number;score:number}|null=>{
    if(Math.abs(x)>reach||Math.abs(z)>reach||g.fresh(x,z))return null;const s=CRAFT[kind],[least,most]=DEPTH[kind],h=g.heightAt(x,z);if(-h<least||-h>most)return null;
    if(g.busy.some(b=>Math.hypot(b.x-x,b.z-z)<b.r+s.half+5)||out.some(o=>Math.hypot(o.x-x,o.z-z)<90))return null;
    for(let a=0;a<12;a++){const q=a/12*Math.PI*2,r=s.half+1.2;if(-g.heightAt(x+Math.cos(q)*r,z+Math.sin(q)*r)<s.draft+.25)return null;}
    let land=0,best=-1,yaw=0;for(let a=0;a<16;a++){const q=a/16*Math.PI*2,dx=-Math.sin(q),dz=-Math.cos(q);let near=false,open=true,deep=0;for(let r=6;r<=150;r+=8){const y=g.heightAt(x+dx*r,z+dz*r);if(y>.4&&r<=(kind==='submarine'?150:70))near=true;if(-y<s.draft+.5)open=false;else if(open)deep=Math.max(deep,-y);}if(near)land++;if(open&&deep>6&&deep>best){best=deep;yaw=q;}}
    if(best<0||land<2)return null;const landing=g.landings.reduce((d,l)=>Math.min(d,Math.hypot(l.x-x,l.z-z)),1e9);
    return{yaw,score:Math.min(land,9)*.5+(kind!=='kayak'&&landing<110?6-landing/30:0)+rand()*2};};
  for(const kind of order){let pick:(CraftSpot&{score:number})|null=null;
    for(let i=0;i<260;i++){const first=kind==='kayak'&&!out.some(o=>o.kind==='kayak'),angle=first&&i<130?Math.atan2(g.start.z,g.start.x)+(rand()-.5)*.9:rand()*Math.PI*2,sector=out.some(o=>o.kind===kind&&Math.abs(Math.atan2(Math.sin(Math.atan2(o.z,o.x)-angle),Math.cos(Math.atan2(o.z,o.x)-angle)))<.7);if(sector)continue;
      const cx=Math.cos(angle),cz=Math.sin(angle),[least,most]=DEPTH[kind];for(let r=reach*1.4;r>40;r-=5){const h=-g.heightAt(cx*r,cz*r);if(h<least)break;if(h>most)continue;const ok=good(kind,cx*r,cz*r);if(ok){const near=first?Math.hypot(cx*r-g.start.x,cz*r-g.start.z):0,score=ok.score-near/40;if(!pick||score>pick.score)pick={id:out.length,kind,x:cx*r,z:cz*r,yaw:ok.yaw,score};}break;}
      if(pick&&i>90&&!first)break;}
    if(pick){const {score,...spot}=pick;void score;out.push({...spot,id:out.length});}}
  return out;
}
/** Seconds of play after which a landing whose craft was taken away gets another one, and how far away the player must be. */
export const RENEW={SECONDS:5400,AWAY:140} as const;
/** An idle hull wears only after hours of play, slowly, and never below half. */
export const IDLE={AFTER:10800,PER_HOUR:4,LEAST:50} as const;
export interface CraftMemory{version:1;list:Craft[];next:number;/** When each landing was last filled. */filled:Record<string,number>;/** Craft somebody sits in. */helm?:string}
export const newCraftMemory=():CraftMemory=>({version:1,list:[],next:1,filled:{}});
export function spawnCraft(memory:CraftMemory,kind:CraftKind,at:{x:number;y:number;z:number;yaw:number},now:number,spot?:CraftSpot):Craft|null{
  if(memory.list.length>=CRAFT_MOST)return null;const s=CRAFT[kind],roll=randomSource(((spot?.id??7)*7919+memory.next*104729)|0),c:Craft={id:`craft-${memory.next++}`,kind,...at,fuel:s.tank&&spot?Math.round(s.tank*(.25+roll()*.3)*10)/10:0,hull:spot?Math.round(70+roll()*25):HULL_FULL,cargo:{},last:now,...(spot?{spot:spot.id}:{})};memory.list.push(c);if(spot)memory.filled[spot.id]=now;return c;
}
/** Fills empty landings: at once in a new world, later only long after the craft was taken away and far from the player. */
export function renewCraft(memory:CraftMemory,spots:readonly CraftSpot[],now:number,player:{x:number;z:number},level:number):Craft[]{
  const made:Craft[]=[];for(const s of spots){const filled=memory.filled[s.id];if(filled!==undefined){if(memory.list.some(c=>Math.hypot(c.x-s.x,c.z-s.z)<45)){memory.filled[s.id]=now;continue;}if(now-filled<RENEW.SECONDS||Math.hypot(player.x-s.x,player.z-s.z)<RENEW.AWAY||memory.list.filter(c=>c.kind===s.kind).length>=CRAFT_SPOTS[s.kind]*2)continue;}
    const c=spawnCraft(memory,s.kind,{x:s.x,y:level,z:s.z,yaw:s.yaw},now,s);if(c)made.push(c);}return made;
}
export function validCraft(value:unknown,item:(id:string)=>boolean):value is CraftMemory{
  const num=(v:unknown,a:number,b:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b,m=value as CraftMemory|null;if(!m||typeof m!=='object'||m.version!==1||!Array.isArray(m.list)||m.list.length>CRAFT_MOST||!Number.isInteger(m.next)||m.next<1||!m.filled||typeof m.filled!=='object'||Object.keys(m.filled).length>40||Object.values(m.filled).some(v=>!num(v,0,1e10)))return false;
  if(m.helm!==undefined&&!m.list.some(c=>c?.id===m.helm))return false;
  return new Set(m.list.map(c=>c?.id)).size===m.list.length&&m.list.every(c=>!!c&&typeof c==='object'&&/^craft-\d{1,9}$/.test(c.id)&&CRAFT_KINDS.includes(c.kind)&&num(c.x,-4e3,4e3)&&num(c.y,-300,300)&&num(c.z,-4e3,4e3)&&num(c.yaw,-10,10)&&num(c.fuel,0,CRAFT[c.kind].tank)&&num(c.hull,0,HULL_FULL)&&!!c.cargo&&typeof c.cargo==='object'&&!Array.isArray(c.cargo)&&Object.entries(c.cargo).every(([id,n])=>item(id)&&Number.isInteger(n)&&num(n,1,CRAFT[c.kind].room))&&Object.values(c.cargo).reduce((a,n)=>a+(n??0),0)<=CRAFT[c.kind].room&&(c.spot===undefined||num(c.spot,0,99))&&(c.last===undefined||num(c.last,0,1e10))&&(c.dock===undefined||/^lab-\d+-\d+$/.test(c.dock))&&(c.lights===undefined||typeof c.lights==='boolean')&&(c.used===undefined||typeof c.used==='boolean'));
}
