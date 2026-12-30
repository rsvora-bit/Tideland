/** Trial of the flight of a hot air balloon. It is no part of the game: see docs/v0.22/BALLOON.md. Rules only, like bicycle.ts and horse.ts; heights, water and obstacles are asked for. */
export interface Balloon{x:number;y:number;z:number;vx:number;vy:number;vz:number;/** Warmth of the envelope above the air, 0 cold .. 1 the most it bears. */heat:number;/** Seconds of the burner left. */fuel:number;down:boolean}
export interface BalloonAir{/** Metres a second at a height; the wind turns with height, so a pilot steers by climbing and sinking. */wind(y:number):{x:number;z:number};floor(x:number,z:number):number;water(x:number,z:number):number;/** Is there anything solid in the way of basket or envelope? */blocked(x:number,y:number,z:number):boolean;/** Half the edge of the sky one may fly in. */half:number;storm:boolean}
export const BALLOON={HOVER:.55,LIFT:9,DRAG:1.15,COOL:.022,VENT:.16,BURN:.11,CEILING:150,SOFT:2.2,TANK:300,FOLLOW:.35} as const;
export const newBalloon=(x:number,y:number,z:number,fuel:number=BALLOON.TANK):Balloon=>({x,y,z,vx:0,vy:0,vz:0,heat:0,fuel,down:true});
export function stepBalloon(b:Balloon,input:{burn:boolean;vent:boolean},air:BalloonAir,dt:number):{/** Speed of a hard landing. */hit:number;bump:boolean}{
  // Nobody takes off into a storm, and one in the air is brought down by it. An empty tank only means that the envelope cools.
  const burns=input.burn&&b.fuel>0&&!(air.storm&&b.down);if(burns){b.fuel=Math.max(0,b.fuel-dt);b.heat=Math.min(1,b.heat+BALLOON.BURN*dt);}b.heat=Math.max(0,b.heat-(BALLOON.COOL+(input.vent?BALLOON.VENT:0)+(air.storm?.05:0))*dt);
  const thin=Math.max(0,b.y-BALLOON.CEILING)*.02,lift=(b.heat-BALLOON.HOVER-thin)*BALLOON.LIFT;let hit=0,bump=false;if(b.down&&lift<=0){b.vx=b.vy=b.vz=0;return{hit,bump};}
  b.vy+=(lift-BALLOON.DRAG*b.vy)*dt;const w=air.wind(b.y),k=1-Math.exp(-BALLOON.FOLLOW*dt);b.vx+=(w.x-b.vx)*k;b.vz+=(w.z-b.vz)*k;
  const x=b.x+b.vx*dt,z=b.z+b.vz*dt,y=b.y+b.vy*dt;if(Math.abs(x)>air.half||Math.abs(z)>air.half||air.blocked(x,Math.max(y,b.y),z)){b.vx*=-.2;b.vz*=-.2;bump=true;}else{b.x=x;b.z=z;}
  const ground=Math.max(air.floor(b.x,b.z),air.water(b.x,b.z));if(y<=ground){hit=-b.vy>BALLOON.SOFT?-b.vy:0;b.y=ground;b.vy=0;b.vx=b.vz=0;b.down=true;}else{b.y=y;b.down=false;}return{hit,bump};
}
