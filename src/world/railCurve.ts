import type {Vec3} from '../core/types';

/**
 * The rails between the planned points, which stand four metres apart. The points stay what saves, buildings and the map know; the rails
 * and the trains follow a cubic B-spline of them, so that neither the direction nor the bend of the way ever jumps. In the tightest
 * curve it leaves a point by about six centimetres.
 */
export function railPoint(points:readonly Vec3[],at:number):Vec3{
  const n=points.length,v=((at%n)+n)%n,i=Math.floor(v)%n,t=v-Math.floor(v),a=points[(i+n-1)%n]!,b=points[i]!,c=points[(i+1)%n]!,d=points[(i+2)%n]!,t2=t*t,t3=t2*t;
  const p=(1-3*t+3*t2-t3)/6,q=(4-6*t2+3*t3)/6,r=(1+3*t+3*t2-3*t3)/6,s=t3/6;
  return{x:a.x*p+b.x*q+c.x*r+d.x*s,y:a.y*p+b.y*q+c.y*r+d.y*s,z:a.z*p+b.z*q+c.z*r+d.z*s};
}
/** Direction of the way at a place, not normalised: metres for each step between two points. */
export function railWay(points:readonly Vec3[],at:number):Vec3{
  const n=points.length,v=((at%n)+n)%n,i=Math.floor(v)%n,t=v-Math.floor(v),a=points[(i+n-1)%n]!,b=points[i]!,c=points[(i+1)%n]!,d=points[(i+2)%n]!,t2=t*t;
  const p=-(1-t)*(1-t)/2,q=(-4*t+3*t2)/2,r=(1+2*t-3*t2)/2,s=t2/2;
  return{x:a.x*p+b.x*q+c.x*r+d.x*s,y:a.y*p+b.y*q+c.y*r+d.y*s,z:a.z*p+b.z*q+c.z*r+d.z*s};
}
/** Into how many pieces the way after point `i` is drawn: one on straight track, up to four in a curve. */
export function railPieces(points:readonly Vec3[],i:number):number{
  const a=railWay(points,i),b=railWay(points,i+1),bend=Math.abs(Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z));return bend<.006?1:bend<.03?2:bend<.06?3:4;
}
