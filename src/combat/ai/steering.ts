import type {Vec3} from '../../core/types';

/** What people know of the solids around them. Given by the running game; without it they walk as they always did. */
export interface Senses {
  /** Free metres from a point in a level direction, up to `max`. The ground itself does not count. */
  way(from:Vec3,dx:number,dz:number,max:number):number;
  /** Is the straight line between two points free of solids? */
  open(from:Vec3,to:Vec3):boolean;
}
/** Height above the feet at which an obstacle stops a walk; lower things are stepped over. */
export const WAIST=.72;
const TURNS=[28,52,78,106,138].map(d=>d*Math.PI/180);
/** Free metres for a body of this radius: the shorter of the ways of both shoulders. */
export function bodyWay(at:Vec3,dx:number,dz:number,radius:number,max:number,senses:Senses):number{
  const y=at.y+WAIST,s=radius*.62;return Math.min(senses.way({x:at.x-dz*s,y,z:at.z+dx*s},dx,dz,max),senses.way({x:at.x+dz*s,y,z:at.z-dx*s},dx,dz,max));
}
export interface Step {x:number;z:number;/** Side of the obstacle on which somebody goes round it: -1, 1, or 0 when the way was free. */side:-1|0|1}
/** Where a step from `from` towards `to` really ends: straight on when the way is free, else along the smallest free turn; the side once chosen is kept. */
export function steer(from:Vec3,to:{x:number;z:number},radius:number,side:-1|0|1,senses:Senses,/** Metres to the place where the walk ends: what lies behind it is not in the way. */left=Infinity):Step{
  const x=to.x-from.x,z=to.z-from.z,l=Math.hypot(x,z);if(l<1e-5)return{x:to.x,z:to.z,side};const dx=x/l,dz=z/l,look=Math.min(radius+.65,Math.max(l,left)),ahead=bodyWay(from,dx,dz,radius,look,senses);if(ahead>=look)return{x:to.x,z:to.z,side:0};
  let best=ahead,bx=dx,bz=dz,chosen:-1|0|1=side;const sides:readonly (-1|1)[]=side?[side,side>0?-1:1]:[1,-1],turned=(a:number)=>({x:dx*Math.cos(a)-dz*Math.sin(a),z:dx*Math.sin(a)+dz*Math.cos(a)});
  /* with a side chosen all its turns are tried before the other one: nobody dithers before a pillar */
  const tries:readonly (readonly [number,-1|1])[]=side?sides.flatMap(s=>TURNS.map(t=>[t,s] as const)):TURNS.flatMap(t=>sides.map(s=>[t,s] as const));
  for(const [t,s] of tries){const d=turned(t*s),free=bodyWay(from,d.x,d.z,radius,look,senses);if(free>=look)return{x:from.x+d.x*l,z:from.z+d.z*l,side:s};if(free>best+.08){best=free;bx=d.x;bz=d.z;chosen=s;}}
  /* inside a solid nothing is free: let him walk out rather than stand there for ever */if(best<.02)return{x:to.x,z:to.z,side};
  const step=Math.min(l,Math.max(0,best-radius*.7));return{x:from.x+bx*step,z:from.z+bz*step,side:chosen};
}
/** Pushes somebody gently away from those who stand too close. */
export function keepApart(at:Vec3,others:readonly {position:Vec3;state?:string}[],space:number,most:number):{x:number;z:number}{
  let x=0,z=0;for(const o of others){if(o.position===at||o.state==='dead')continue;const dx=at.x-o.position.x,dz=at.z-o.position.z,d=Math.hypot(dx,dz);if(d>=space||Math.abs(at.y-o.position.y)>1.6)continue;const k=(space-d)/space,a=d<.01?at.x*7.3:Math.atan2(dz,dx);x+=Math.cos(a)*k;z+=Math.sin(a)*k;}
  const l=Math.hypot(x,z);return l<1e-6?{x:0,z:0}:{x:x/l*Math.min(most,l*most*2),z:z/l*Math.min(most,l*most*2)};
}
