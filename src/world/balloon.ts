/** Flight of a hot air balloon. Rules only, like bicycle.ts and horse.ts; heights, water and obstacles are asked for. Design: docs/v0.22/BALLOON.md. */
export interface Balloon{x:number;y:number;z:number;vx:number;vy:number;vz:number;/** Warmth of the envelope above the air, 0 cold .. 1 the most it bears. */heat:number;/** Seconds of the burner left. */fuel:number;down:boolean}
export interface BalloonAir{/** Metres a second at a height; the wind turns with height, so a pilot steers by climbing and sinking. */wind(y:number):{x:number;z:number};floor(x:number,z:number):number;water(x:number,z:number):number;/** Is there anything solid in the way of basket or envelope? */blocked(x:number,y:number,z:number):boolean;/** Half the edge of the sky one may fly in. */half:number;storm:boolean;/** The way out of a crown that holds basket or envelope. */push?(x:number,y:number,z:number):{x:number;z:number}|null}
export const BALLOON={HOVER:.55,LIFT:9,DRAG:1.15,COOL:.022,VENT:.16,BURN:.11,CEILING:150,SOFT:2.2,TANK:300,FOLLOW:.35,/** Seconds of the burner in one can of fuel. */CAN:75,MOST:3,/** Of the envelope from the floor of the basket. */TOP:14.2,WIDE:4.6,BELLY:9.4,/** Upright from this warmth on. */FULL:.40} as const;
export const newBalloon=(x:number,y:number,z:number,fuel:number=BALLOON.TANK):Balloon=>({x,y,z,vx:0,vy:0,vz:0,heat:0,fuel,down:true});
export function stepBalloon(b:Balloon,input:{burn:boolean;vent:boolean},air:BalloonAir,dt:number):{/** Speed of a hard landing. */hit:number;bump:boolean}{
  // Nobody takes off into a storm, and one in the air is brought down by it. An empty tank only means that the envelope cools.
  const burns=input.burn&&b.fuel>0&&!(air.storm&&b.down);if(burns){b.fuel=Math.max(0,b.fuel-dt);b.heat=Math.min(1,b.heat+BALLOON.BURN*dt);}b.heat=Math.max(0,b.heat-(BALLOON.COOL+(input.vent?BALLOON.VENT:0)+(air.storm?.05:0))*dt);
  const thin=Math.max(0,b.y-BALLOON.CEILING)*.02,lift=(b.heat-BALLOON.HOVER-thin)*BALLOON.LIFT;let hit=0,bump=false;if(b.down&&lift<=0){b.vx=b.vy=b.vz=0;return{hit,bump};}
  b.vy+=(lift-BALLOON.DRAG*b.vy)*dt;const w=air.wind(b.y),k=1-Math.exp(-BALLOON.FOLLOW*dt);b.vx+=(w.x-b.vx)*k;b.vz+=(w.z-b.vz)*k;const out=air.push?.(b.x,b.y,b.z);if(out){b.vx+=(out.x*2.2-b.vx)*Math.min(1,dt*2);b.vz+=(out.z*2.2-b.vz)*Math.min(1,dt*2);if(b.vy<-.4)b.vy=-.4;}
  const x=b.x+b.vx*dt,z=b.z+b.vz*dt,y=b.y+b.vy*dt;if(Math.abs(x)>air.half||Math.abs(z)>air.half||air.blocked(x,Math.max(y,b.y),z)){b.vx*=-.2;b.vz*=-.2;bump=true;if(b.vy>0&&air.blocked(b.x,y+.05,b.z))b.vy=0;}else{b.x=x;b.z=z;}
  const ground=Math.max(air.floor(b.x,b.z),air.water(b.x,b.z)),next=b.y+b.vy*dt;if(next<=ground){hit=-b.vy>BALLOON.SOFT?-b.vy:0;b.y=ground;b.vy=0;b.vx=b.vz=0;b.down=true;}else{b.y=next;b.down=false;}return{hit,bump};
}
/** Wind for flying: along the wind of the weather at the ground, turned more and more to the right with height, and stronger there. The base turns slowly by itself so that every direction comes. */
export function balloonWind(y:number,time:number,strength:number,along:{x:number;z:number}):{x:number;z:number}{
  const a=Math.atan2(along.x,along.z)+Math.sin(time/520)*.9+Math.max(0,y)*.024,v=1.1+Math.min(1.4,strength)*2.4+Math.min(140,Math.max(0,y))*.024;return{x:Math.sin(a)*v,z:Math.cos(a)*v};
}
/** Damage to the pilot of a hard landing. */
export const balloonHurt=(hit:number):number=>hit>BALLOON.SOFT+.8?Math.min(45,Math.round((hit-BALLOON.SOFT)*7)):0;
/** How far a crown reaches into basket or envelope at a place: the way out, or null. */
export function crownPush(x:number,y:number,z:number,trees:readonly {x:number;y:number;z:number;top:number}[]):{x:number;z:number}|null{
  let ox=0,oz=0;for(const t of trees){const top=t.y+t.top,r=Math.max(1.2,t.top*.17);if(y>top||y+BALLOON.TOP<t.y+t.top*.3)continue;const dx=x-t.x,dz=z-t.z,d=Math.hypot(dx,dz)||.01,wide=y+4<top?BALLOON.WIDE*.85:.8,deep=wide+r-d;if(deep>0){ox+=dx/d*deep;oz+=dz/d*deep;}}const l=Math.hypot(ox,oz);return l>.05?{x:ox/l,z:oz/l}:null;
}
export interface StoredBalloon extends Balloon{id:string;yaw:number}
export interface BalloonMemory{version:1;list:StoredBalloon[];next:number;ride?:string}
export const newBalloonMemory=():BalloonMemory=>({version:1,list:[],next:1});
export function addBalloon(m:BalloonMemory,at:{x:number;y:number;z:number;yaw:number;fuel:number}):StoredBalloon|null{if(m.list.length>=BALLOON.MOST)return null;const b:StoredBalloon={...newBalloon(at.x,at.y,at.z,at.fuel),id:`balloon-${m.next++}`,yaw:at.yaw};m.list.push(b);return b;}
export function validBalloons(value:unknown):value is BalloonMemory{
  const m=value as BalloonMemory|null,num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<1e6;if(!m||typeof m!=='object'||m.version!==1||!Array.isArray(m.list)||m.list.length>BALLOON.MOST||!num(m.next))return false;const ids=new Set<string>();
  for(const b of m.list){if(!b||typeof b.id!=='string'||b.id.length>24||ids.has(b.id)||![b.x,b.y,b.z,b.vx,b.vy,b.vz,b.yaw].every(num)||!num(b.heat)||b.heat<0||b.heat>1||!num(b.fuel)||b.fuel<0||b.fuel>BALLOON.TANK||typeof b.down!=='boolean')return false;ids.add(b.id);}return m.ride===undefined||ids.has(m.ride);
}
