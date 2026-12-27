import {RAIL_STEP,sidingAt,type RailLine} from './transport';
import {COUPLER,LOAD_MASS,STOCK,VEHICLES,type VehicleKind} from './rollingStock';
import type {ItemId,Vec3} from '../core/types';
import {isItemId} from '../items/definitions';

export type Cargo=Partial<Record<ItemId,number>>;
/** One vehicle. `flip`: it looks against the way the line runs. `aside`: the passing track it stands on, -1 for the main line. */
export interface Car{id:number;kind:VehicleKind;flip:boolean;aside:number;/** Engines: cans in the tank, step of the power lever (-3 back to 3 ahead, as the driver sees it) and the lamps. */fuel?:number;notch?:number;lights?:boolean;/** Shut half doors of the cab: 1 the left one, 2 the right one. */doors?:number;cargo?:Cargo;/** Room that is not the one of the kind: the store of the freight terminal. */room?:number}
/** Coupled vehicles, the foremost along the line first. `at`: metres along the line of the middle of the first one. */
export interface Rake{at:number;/** Metres a second, forward along the line. */speed:number;cars:Car[]}
export interface RailState{version:2;next:number;rakes:Rake[];/** Points at both ends of every passing track: true leads to it. */points:[boolean,boolean][];/** Goods in the racks of the freight terminal. */store?:Cargo}
/** The one train of worlds saved during the development of revision 12. */
interface FirstTrain{version:1;at:number;speed:number;notch:number;fuel:number;points:[boolean,boolean];aside:[boolean,boolean]}
export const TRAIN={STEPS:3,/** One more step ahead, for long straight track. */FAST:4,/** Seconds an engine runs on after its driver has left the train. */ALONE:14,/** Lateral pull a curve allows, m/s². */LATERAL:2.1,/** Slowest approach that breaks nothing but still joins, metres a second. */JOIN:2.2,BRAKE:2.6,/** Share of real gravity on slopes: the island is steeper than a real railway. */GRAVITY:3.5,/** Two tracks nearer than this foul each other. */CLEAR:2.9,WHEEL:.38}as const;
const mod=(v:number,n:number)=>((v%n)+n)%n;
/** Signed way along the line from a to b, the shorter one. */
export const along=(line:RailLine,a:number,b:number):number=>mod(b-a+line.length/2,line.length)-line.length/2;
const span=(line:RailLine,k:number)=>mod(line.sidings[k]!.to-line.sidings[k]!.from,line.length);

// ---------------------------------------------------------------- vehicles
export const loadOf=(car:Car):number=>car.cargo?Object.values(car.cargo).reduce((a,b)=>a+(b??0),0):0;
/** 0 empty to 1 full. */
export const filled=(car:Car):number=>{const room=STOCK[car.kind].cargo?.room;return room?Math.min(1,loadOf(car)/room):0;};
export const massOf=(car:Car):number=>STOCK[car.kind].mass+filled(car)*LOAD_MASS*(STOCK[car.kind].engine?.3:1);
export const rakeMass=(rake:Rake):number=>rake.cars.reduce((sum,car)=>sum+massOf(car),0);
/** Metres from the middle of the first vehicle back to the middle of vehicle i. */
export function offset(rake:Rake,i:number):number{let d=0;for(let k=1;k<=i;k++)d+=STOCK[rake.cars[k-1]!.kind].half+STOCK[rake.cars[k]!.kind].half+COUPLER;return d;}
export const carAt=(rake:Rake,i:number):number=>rake.at-offset(rake,i);
const front=(rake:Rake)=>rake.at+STOCK[rake.cars[0]!.kind].half,rear=(rake:Rake)=>carAt(rake,rake.cars.length-1)-STOCK[rake.cars[rake.cars.length-1]!.kind].half;
export function findCar(state:RailState,id:number):{rake:Rake;i:number;car:Car}|null{for(const rake of state.rakes){const i=rake.cars.findIndex(c=>c.id===id);if(i>=0)return{rake,i,car:rake.cars[i]!};}return null;}
/** From the first bogie on the points to the last one off them. */
const within=(line:RailLine,k:number,at:number,bogie:number)=>mod(at-line.sidings[k]!.from+bogie,line.length)<=span(line,k)+bogie*2;

// ---------------------------------------------------------------- making, saving, loading
export function makeCar(state:{next:number},kind:VehicleKind,more:Partial<Car>={}):Car{const spec=STOCK[kind];return{id:state.next++,kind,flip:false,aside:-1,...(spec.engine?{fuel:Math.round(spec.engine.tank*.3),notch:0,lights:true}:{}),...(spec.cargo?{cargo:{}}:{}),...more};}
/** Trains of a new island: one on every passing track, the first with the open workcart. */
export function newRailway(line:RailLine):RailState{
  const state:RailState={version:2,next:1,rakes:[],/* the first set leaves over its points; the others keep the main line free until somebody throws theirs */points:line.sidings.map((_,k)=>k?[false,false]:[true,true])};
  const sets:readonly (readonly [VehicleKind,Cargo?][])[]=[[['open'],['flat',{wood:40}]],[['heavy'],['metalOre',{ore:60}],['service']],[['metro'],['loot',{scrap:18,rope:3,cannedFood:2}]],[['covered'],['fuelTank',{fuel:4}]]];
  // Where the second stop has no room for another track, the heavy set waits at the first one: both stand there one behind the other.
  line.sidings.forEach((siding,k)=>{const here=line.stock?line.stock[k]??[]:sets.filter((_,i)=>i===siding.stop||i===1&&siding.stop===0&&!line.sidings.some(s=>s.stop===1));if(!here.length||siding.stop<0&&!line.stock)return;
    const rakes=here.map((set):Rake=>({at:0,speed:0,cars:set.map(([kind,cargo])=>makeCar(state,kind,{aside:k,...(cargo?{cargo:{...cargo}}:{})}))})),long=(r:Rake)=>front(r)-rear(r),GAP=2.5;while(rakes.length>1&&rakes.reduce((sum,r)=>sum+long(r)+GAP,-GAP)>span(line,k)-28)rakes.pop();
    let head=siding.from+span(line,k)/2+rakes.reduce((sum,r)=>sum+long(r)+GAP,-GAP)/2;for(const rake of rakes){const l=long(rake);rake.at=mod(head-STOCK[rake.cars[0]!.kind].half,line.length);head-=l+GAP;state.rakes.push(rake);}});
  return state;
}
const num=(v:unknown,a:number,b:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b,pair=(v:unknown):boolean=>Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='boolean');
const validFirst=(t:FirstTrain):boolean=>num(t.at,0,1e5)&&num(t.speed,-30,30)&&num(t.notch,-3,5)&&num(t.fuel,0,10)&&pair(t.points)&&pair(t.aside);
/** Pieces the racks of the freight terminal hold. */
export const STORE_ROOM=2400;
/** Pieces of a saved load, or Infinity when it names something that is not an item or counts it wrongly. */
const goods=(v:unknown):number=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([item,n])=>isItemId(item)&&Number.isInteger(n)&&num(n,1,1e4))?Object.values(v as Record<string,number>).reduce((a,b)=>a+b,0):Infinity;
export function validTrain(value:unknown):value is RailState{
  if(!value||typeof value!=='object')return false;if((value as {version:unknown}).version===1)return validFirst(value as unknown as FirstTrain);const s=value as RailState;
  if(s.version!==2||!num(s.next,1,1e6)||!Array.isArray(s.rakes)||s.rakes.length>40||!Array.isArray(s.points)||s.points.length>12||!s.points.every(pair)||s.store!==undefined&&!(s.store&&goods(s.store)<=STORE_ROOM))return false;const seen=new Set<number>();
  return s.rakes.every(r=>!!r&&num(r.at,0,1e5)&&num(r.speed,-30,30)&&Array.isArray(r.cars)&&r.cars.length>0&&r.cars.length<=40&&r.cars.every(c=>{
    if(!c||!num(c.id,1,s.next-1)||seen.has(c.id)||!VEHICLES.includes(c.kind)||typeof c.flip!=='boolean'||!Number.isInteger(c.aside)||c.aside< -1||c.aside>=s.points.length)return false;seen.add(c.id);const spec=STOCK[c.kind];
    if(spec.engine&&!(num(c.fuel,0,spec.engine.tank)&&num(c.notch,-TRAIN.STEPS,TRAIN.FAST)&&Number.isInteger(c.notch)&&typeof c.lights==='boolean'&&(c.doors===undefined||Number.isInteger(c.doors)&&num(c.doors,0,3))))return false;
    return !spec.cargo||goods(c.cargo)<=spec.cargo.room;}));
}
/** A loaded railway stands: nobody holds a lever. Vehicles that would stand in each other are moved apart, never lost. */
export function restTrain(saved:RailState,line:RailLine):RailState{
  if((saved as unknown as FirstTrain).version===1){const old=saved as unknown as FirstTrain,state=newRailway(line),rake=state.rakes[0];if(rake){rake.at=mod(old.at,line.length);rake.cars.forEach((c,i)=>{c.aside=line.sidings.length&&old.aside[Math.min(1,i)]?0:-1;});rake.cars[0]!.fuel=Math.min(old.fuel,STOCK.open.engine!.tank);}if(state.points[0])state.points[0]=[...old.points];return state;}
  const state:RailState={version:2,next:saved.next,...(saved.store?{store:{...saved.store}}:{}),points:line.sidings.map((_,k)=>[...(saved.points[k]??[true,true])] as [boolean,boolean]),rakes:saved.rakes.map(r=>({at:mod(r.at,line.length),speed:0,cars:r.cars.map(c=>({...c,aside:c.aside<line.sidings.length?c.aside:-1,...(c.cargo?{cargo:{...c.cargo}}:{}),...(c.notch===undefined?{}:{notch:0})}))}))};
  for(let round=0;round<8;round++){let moved=false;for(const a of state.rakes)for(const b of state.rakes){if(a===b)continue;const d=along(line,front(b),rear(a));if(d<0&&d>-3&&Math.abs(trackOffset(line,rear(a),a.cars[a.cars.length-1]!.aside)-trackOffset(line,rear(a),b.cars[0]!.aside))<TRAIN.CLEAR){a.at=mod(a.at-d+.05,line.length);moved=true;}}if(!moved)break;}
  return state;
}

// ---------------------------------------------------------------- places on the line
/** Metres a track lies beside the main line, signed. */
export const trackOffset=(line:RailLine,metres:number,aside:number):number=>aside<0?0:sidingAt(line,mod(metres,line.length),aside);
export function pointAt(line:RailLine,metres:number,aside=-1):Vec3{
  const n=line.points.length,v=mod(metres,line.length)/RAIL_STEP,i=Math.floor(v)%n,t=v-Math.floor(v),a=line.points[i]!,b=line.points[(i+1)%n]!,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};
  if(aside<0)return p;const side=(k:number)=>{const q=line.points[mod(k-1,n)]!,r=line.points[mod(k+1,n)]!,l=Math.hypot(r.x-q.x,r.z-q.z)||1;return[-(r.z-q.z)/l,(r.x-q.x)/l];},s=side(i),u=side(i+1),da=sidingAt(line,i*RAIL_STEP,aside),db=sidingAt(line,mod((i+1)*RAIL_STEP,line.length),aside);
  p.x+=s[0]!*da*(1-t)+u[0]!*db*t;p.z+=s[1]!*da*(1-t)+u[1]!*db*t;return p;
}
export interface CarPose{x:number;y:number;z:number;yaw:number;pitch:number;/** Turn of the rear and the front bogie against the frame, as the vehicle looks. */bogies:[number,number]}
const turn=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v));
/** A vehicle rides on two bogies, so it cuts the corners a little like a real one. */
export function carPose(line:RailLine,rake:Rake,i:number):CarPose{
  const car=rake.cars[i]!,at=carAt(rake,i),h=STOCK[car.kind].bogie,way=(m:number)=>{const p=pointAt(line,m-.6,car.aside),q=pointAt(line,m+.6,car.aside);return{x:(p.x+q.x)/2,y:(p.y+q.y)/2,z:(p.z+q.z)/2,yaw:Math.atan2(q.x-p.x,q.z-p.z)};},a=way(at-h),b=way(at+h),yaw=Math.atan2(b.x-a.x,b.z-a.z),pitch=-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),s=car.flip?-1:1,back=turn(a.yaw-yaw),ahead=turn(b.yaw-yaw);
  return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,yaw:turn(yaw+(car.flip?Math.PI:0)),pitch:pitch*s,bogies:car.flip?[ahead,back]:[back,ahead]};
}
/** Highest safe speed of a place: slower in tight curves and over points. */
export function speedLimit(line:RailLine,at:number,top=24):number{
  const n=line.points.length,i=Math.round(at/RAIL_STEP),p=(k:number)=>line.points[mod(i+k,n)]!,a=p(-3),b=p(0),c=p(3),u=Math.atan2(b.x-a.x,b.z-a.z),v=Math.atan2(c.x-b.x,c.z-b.z),bend=Math.abs(turn(v-u)),radius=bend<1e-3?1e4:3*RAIL_STEP/bend;
  let limit=Math.min(top,Math.sqrt(TRAIN.LATERAL*radius));for(const s of line.sidings)for(const end of [s.from,s.to])if(Math.abs(along(line,at,end))<26)limit=Math.min(limit,6);return limit;
}

// ---------------------------------------------------------------- the drive
export interface Hands{/** Engine somebody stands in, by its number. */car:number|null;brake:boolean;/** Engines that run on without anybody at the lever; `stop` once the guard brings them to rest. */running?:ReadonlyMap<number,{stop:boolean}>}
export interface RailEvents{/** Metres every vehicle rolled, by its number. */moved:Map<number,number>;empty:boolean;/** Two sets have joined, or hit each other harder than that: where along the line, and how fast. */joined:{at:number;aside:number;speed:number}[];bumped:{at:number;aside:number;speed:number}[];/** The engine pulls, but the set is too heavy for this slope. */stalled:boolean}
/** One step of all sets. A set without a driver is held by its brakes, so no wagon ever runs away. */
export function stepRailway(line:RailLine,state:RailState,dt:number,hands:Hands):RailEvents{
  const out:RailEvents={moved:new Map(),empty:false,joined:[],bumped:[],stalled:false};
  for(const rake of [...state.rakes]){if(!state.rakes.includes(rake))continue;drive(line,state,rake,dt,hands,out);if(rake.speed)roll(line,state,rake,dt,out);}
  return out;
}
/** Tonnes that brakes hold: a load is carried, not braked, so a full set needs a longer way. */
export const brakeForce=(rake:Rake):number=>rake.cars.reduce((sum,car)=>sum+STOCK[car.kind].mass*(STOCK[car.kind].engine?.grip??1),0)*TRAIN.BRAKE;
function drive(line:RailLine,state:RailState,rake:Rake,dt:number,hands:Hands,out:RailEvents):void{
  const held=hands.car===null?-1:rake.cars.findIndex(c=>c.id===hands.car),i=held>=0?held:rake.cars.findIndex(c=>!!hands.running?.has(c.id)),car=rake.cars[i],engine=car&&STOCK[car.kind].engine,mass=rakeMass(rake);let v=rake.speed;for(const c of rake.cars)if(c!==car&&c.notch)c.notch=0;
  const stop=(rate:number)=>{const cut=rate*dt;v=Math.abs(v)<=cut?0:v-Math.sign(v)*cut;},brake=brakeForce(rake)/mass;
  if(!car||!engine){if(v)stop(brake*.6);rake.speed=v;return;}
  // Nobody at the lever: the guard brakes gently at the end, and in time before anything on the track.
  if(held<0){const free=obstacle(line,state,car.id,20+v*v);if(hands.running!.get(car.id)!.stop||free<8+v*v/(brake*1.1)){car.notch=0;stop(free<Infinity?brake:Math.min(brake,.9));rake.speed=v;return;}}
  const notch=car.fuel!>0?car.notch!:0,power=Math.abs(notch)/TRAIN.STEPS,fast=notch>TRAIN.STEPS,top=fast?engine.fast:engine.top,ahead=(notch<0?-1:1)*(car.flip?-1:1),want=notch===0?0:fast?ahead*top:ahead*power*(notch>0?top:engine.back),s=Math.sign(v),head=s<0?rear(rake):front(rake);
  let slope=0;rake.cars.forEach((c,k)=>{const at=carAt(rake,k),h=STOCK[c.kind].bogie;slope+=massOf(c)*(pointAt(line,at+h).y-pointAt(line,at-h).y)/(h*2);});slope*=TRAIN.GRAVITY/mass;
  const limit=Math.min(speedLimit(line,head),speedLimit(line,carAt(rake,rake.cars.length>>1)),speedLimit(line,head+s*14)+1,speedLimit(line,head+s*28)+2.4,braked(line,head,s,v)),goal=Math.abs(want)>limit?Math.sign(want)*limit:want;
  if(hands.brake)stop(brake);else if(Math.abs(v)>limit+.2)stop(Math.min(brake,1.3));else if(notch!==0&&v!==0&&Math.sign(v)!==ahead)stop(brake*.6);
  else if(notch===0){/* coasting: rolls on by its weight, but a standing set stays where it is */if(v){const next=v-slope*dt;v=next;stop(.17);}}
  else if(Math.abs(v)>Math.abs(goal))stop(Math.min(brake,.9));
  else{const pull=engine.force*power*Math.min(1.15,1.2-Math.abs(v)/(top*1.12))/mass-slope*ahead-.035;if(pull<=0&&Math.abs(v)<.05){v=0;out.stalled=true;}else if(pull<0)stop(-pull);else v+=ahead*Math.min(pull*dt,Math.abs(goal-v));}
  if(notch!==0){const had=car.fuel!;car.fuel=Math.max(0,had-dt*engine.burn*(.12+.88*power));if(had>0&&car.fuel===0){car.notch=0;out.empty=true;}}
  rake.speed=v;
}
/** Speed that still leaves room to slow down for the curves and points further ahead. */
function braked(line:RailLine,head:number,s:number,v:number):number{let best=Infinity;for(let d=42;d<v*v/2+14;d+=14){const l=speedLimit(line,head+s*d);best=Math.min(best,Math.sqrt(l*l+2*d));}return best;}
function roll(line:RailLine,state:RailState,rake:Rake,dt:number,out:RailEvents):void{
  const s=rake.speed>0?1:-1;let moved=rake.speed*dt;
  // What stands ahead: another set on the same track is joined or pushed, one that fouls the track stops the train.
  const lead=s>0?rake.cars[0]!:rake.cars[rake.cars.length-1]!,head=s>0?front(rake):rear(rake);
  for(const other of state.rakes){
    if(other===rake)continue;const near=s>0?rear(other):front(other),long=front(other)-rear(other),past=along(line,near,head+moved)*s;if(past< -COUPLER||past>long+COUPLER)continue;const end=s>0?other.cars[other.cars.length-1]!:other.cars[0]!;
    // Beside each other on two tracks: only the nearest vehicle counts for the clearance.
    const beside=other.cars.reduce((best,c,k)=>{const d=Math.abs(along(line,carAt(other,k),head));return d<best.d?{d,c}:best;},{d:Infinity,c:end}).c,gap=Math.abs(trackOffset(line,head,lead.aside)-trackOffset(line,head,beside.aside));if(gap>=TRAIN.CLEAR)continue;
    const closing=(rake.speed-other.speed)*s,same=gap<.4&&past<1.2;if(!same){if(past>=-.1){if(Math.abs(rake.speed)>.3)out.bumped.push({at:head,aside:lead.aside,speed:Math.abs(rake.speed)});rake.speed=0;moved=0;}continue;}if(closing<=0)continue;
    const a=rakeMass(rake),b=rakeMass(other),v=(rake.speed*a+other.speed*b)/(a+b);
    if(closing<=TRAIN.JOIN){out.joined.push({at:near,aside:end.aside,speed:closing});for(const c of rake.cars)out.moved.set(c.id,moved);if(s>0){rake.cars=[...other.cars,...rake.cars];rake.at=other.at;}else rake.cars=[...rake.cars,...other.cars];if(s<0)rake.at=mod(rake.at-(past+COUPLER)*s+moved,line.length);rake.speed=v;state.rakes.splice(state.rakes.indexOf(other),1);return;}
    out.bumped.push({at:near,aside:end.aside,speed:closing});rake.speed=v-s*closing*.15*b/(a+b);other.speed=v+s*closing*.15*a/(a+b);moved=-s*Math.max(0,past+COUPLER);
  }
  rake.cars.forEach((car,i)=>{out.moved.set(car.id,moved);if(!moved)return;const bogie=STOCK[car.kind].bogie,from=mod(carAt(rake,i),line.length),to=mod(from+moved,line.length);
    line.sidings.forEach((_,k)=>{const was=within(line,k,from,bogie),is=within(line,k,to,bogie);if(was===is)return;const end=(moved>0)===is?0:1;if(is)car.aside=state.points[k]![end]?k:-1;else{/* running through the points from behind throws them */state.points[k]![end]=car.aside===k;car.aside=-1;}});});
  rake.at=mod(rake.at+moved,line.length);
}
/** Releases the coupling behind vehicle i of a set; both halves keep their speed. */
export function uncouple(line:RailLine,state:RailState,rake:Rake,i:number):Rake|null{
  if(i<0||i>=rake.cars.length-1)return null;const at=mod(carAt(rake,i+1),line.length),cars=rake.cars.splice(i+1),made:Rake={at,speed:rake.speed,cars};state.rakes.push(made);return made;
}
/** Track that lies ahead of a vehicle at a place, by the points as they are set. */
function trackAt(line:RailLine,state:RailState,car:Car,metres:number,s:1|-1):number{for(let k=0;k<line.sidings.length;k++)if(within(line,k,metres,0))return car.aside===k?k:state.points[k]![s>0?0:1]&&car.aside<0?k:-1;return -1;}
/** Metres to the next vehicle on the way of an engine, up to `far`; Infinity when the way is free. */
export function obstacle(line:RailLine,state:RailState,id:number,far=90):number{
  const found=findCar(state,id);if(!found)return Infinity;const {rake,car}=found,s=(rake.speed?Math.sign(rake.speed):((car.notch??0)<0?-1:1)*(car.flip?-1:1)) as 1|-1,head=s>0?front(rake):rear(rake),lead=s>0?rake.cars[0]!:rake.cars[rake.cars.length-1]!;let best=Infinity;
  for(const other of state.rakes){if(other===rake)continue;other.cars.forEach((c,k)=>{const h=STOCK[c.kind].half,near=carAt(other,k)-s*h,d=along(line,head,near)*s;if(d< -h*2||d>far||d>=best)return;const at=mod(near,line.length),mine=trackAt(line,state,lead,at,s);if(Math.abs(trackOffset(line,at,mine)-trackOffset(line,at,c.aside))<TRAIN.CLEAR)best=Math.max(0,d);});}
  return best;
}
/** Points may not be thrown under a vehicle, nor between two that belong together. */
export function pointsFree(line:RailLine,state:RailState,k:number,end:0|1):boolean{const s=line.sidings[k];if(!s)return false;const at=end?s.to:s.from;return state.rakes.every(r=>{const a=along(line,at,front(r)),long=front(r)-rear(r);return a< -3||a>long+3;});}
export interface PointsAhead{siding:number;end:0|1;/** Metres to the blades. */metres:number;/** On which hand the passing track lies, for somebody who looks where the train goes. */aside:'left'|'right';/** Points lead to the passing track now. */open:boolean;/** Nothing stands on them or reaches into them. */free:boolean}
/** Way the engine goes, or would go by its lever: +1 forward along the line. */
export function heading(rake:Rake,car:Car):1|-1{return rake.speed?(Math.sign(rake.speed) as 1|-1):((car.notch??0)<0)===car.flip?1:-1;}
/** The next points where the track in front of an engine divides, or null. */
export function pointsAhead(line:RailLine,state:RailState,id:number,far=260):PointsAhead|null{
  const found=findCar(state,id);if(!found)return null;const {rake,car}=found,s=heading(rake,car),head=s>0?front(rake):rear(rake);let best:PointsAhead|null=null;
  line.sidings.forEach((siding,k)=>{const end=s>0?0:1,at=end?siding.to:siding.from,metres=along(line,head,at)*s;if(metres<-2||metres>far||best&&metres>=best.metres)return;const side=sidingAt(line,mod(siding.from+span(line,k)/2,line.length),k)*s;best={siding:k,end,metres:Math.max(0,metres),aside:side>0?'right':'left',open:state.points[k]![end],free:pointsFree(line,state,k,end)};});return best;
}
export type Aspect='red'|'amber'|'green';
/** Aspect of every signal, in order along the line: red while a vehicle is on the main line of the section behind it, amber one before. */
export function aspects(line:RailLine,signals:readonly number[],state:RailState):Aspect[]{
  const k=signals.length,order=signals.map((_,i)=>i).sort((a,b)=>signals[a]!-signals[b]!),out:Aspect[]=signals.map(()=>'green');if(!k)return out;
  const taken=state.rakes.flatMap(r=>r.cars.flatMap((c,i)=>c.aside>=0?[]:[-1,1].map(e=>mod(carAt(r,i)+e*STOCK[c.kind].half,line.length)))),inside=(i:number,m:number)=>{const from=signals[order[i]!]!,to=signals[order[(i+1)%k]!]!,long=mod(to-from,line.length)||line.length;return mod(m-from,line.length)<long;},red=order.map((_,i)=>taken.some(m=>inside(i,m)));
  order.forEach((s,i)=>{out[s]=red[i]?'red':red[(i+1)%k]?'amber':'green';});return out;
}
/** Free metres behind the last wagon before a crossing opens again. */
const CLEAR=9;
/** A level crossing closes when a train comes near, from either side, and opens once its last wagon is well past. */
export function crossingShut(line:RailLine,state:RailState,at:number):boolean{
  return state.rakes.some(r=>{const ahead=along(line,front(r),at),long=front(r)-rear(r);const moving=Math.abs(r.speed)>=.2,forth=r.speed>=0;if(ahead<=2+(moving&&!forth?CLEAR:0)&&ahead>=-long-2-(moving&&forth?CLEAR:0))return true;if(!moving)return false;const d=r.speed>0?ahead:-long-ahead;return d>0&&d<Math.max(34,Math.abs(r.speed)*9);});
}

// ---------------------------------------------------------------- freight
/** How many of an item still fit; 0 when the wagon is not made for it. */
export function roomFor(car:Car,item:ItemId):number{const spec=STOCK[car.kind].cargo;return !spec||spec.items&&!spec.items.includes(item)?0:Math.max(0,(car.room??spec.room)-loadOf(car));}
/** Puts up to `count` in and says how many it took: the caller takes exactly that many from the player. */
export function putIn(car:Car,item:ItemId,count:number):number{const n=Math.min(Math.max(0,Math.floor(count)),roomFor(car,item));if(n&&car.cargo)car.cargo[item]=(car.cargo[item]??0)+n;return n;}
/** Takes up to `count` out and says how many came. */
export function takeOut(car:Car,item:ItemId,count:number):number{const had=car.cargo?.[item]??0,n=Math.min(Math.max(0,Math.floor(count)),had);if(n&&car.cargo){if(n===had)delete car.cargo[item];else car.cargo[item]=had-n;}return n;}
