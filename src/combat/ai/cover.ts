import type {Vec3} from '../../core/types';
import {bodyWay,type Senses} from './steering';

export interface Cover {/** Hidden from the threat. */hide:Vec3;/** One step aside, from where the threat is seen. */peek:Vec3}
/** Heights of the hips and of the head: both must be hidden. */
const BODY=[.85,1.6] as const,/* as high as the game looks from */EYES=1.25;
/** Rings and directions that are looked at. */
export const COVER={RINGS:[1.6,3,4.6,6.4,8.4],TURNS:14,/** Nobody hides nearer to the threat than this. */NEAREST:5} as const;
export const hidden=(at:Vec3,threat:Vec3,senses:Senses):boolean=>BODY.every(h=>!senses.open(threat,{x:at.x,y:at.y+h,z:at.z}));
/** Where somebody may stand: `floor` keeps to the deck by moving the point; a point that had to be moved is no place. */
export function footing(x:number,z:number,y:number,floor:(p:Vec3)=>number,tall=1.1):Vec3|null{const p={x,y,z},h=floor(p);if(Math.hypot(p.x-x,p.z-z)>.05||!Number.isFinite(h)||Math.abs(h-y)>tall)return null;return{x,y:h+.05,z};}
/** The nearest place hidden from `threat` (its eyes) that can be reached straight on and has a spot beside it to look out from. */
export function findCover(at:Vec3,threat:Vec3,radius:number,reach:number,floor:(p:Vec3)=>number,senses:Senses):Cover|null{
  let best:Cover|null=null,score=Infinity;const away=Math.atan2(at.z-threat.z,at.x-threat.x);
  for(const ring of COVER.RINGS){if(ring>reach||best&&ring>score+2)break;
    for(let i=0;i<COVER.TURNS;i++){/* from straight away to towards the threat, by turns to both sides */const a=away+(i%2?-1:1)*Math.ceil(i/2)*Math.PI*2/COVER.TURNS,dx=Math.cos(a),dz=Math.sin(a),p=footing(at.x+dx*ring,at.z+dz*ring,at.y-.05,floor);if(!p)continue;
      const far=Math.hypot(p.x-threat.x,p.z-threat.z);if(far<COVER.NEAREST||!hidden(p,threat,senses)||bodyWay(at,dx,dz,radius,ring,senses)<ring-.05)continue;
      const peek=peekFrom(p,threat,radius,floor,senses);if(!peek)continue;const s=ring+Math.max(0,9-far)*.4;if(s<score){score=s;best={hide:p,peek};}}}
  return best;
}
/** Does a shot from the shoulder reach the chest, past the edge of the own cover as well? */
export function lane(at:Vec3,threat:Vec3,senses:Senses):boolean{const x=threat.x-at.x,z=threat.z-at.z,l=Math.hypot(x,z)||1,sx=x/l,sz=z/l,y=at.y+1.33;/* the chest, or the head over something low */return [.32,.04].some(low=>[-.18,.1].every(o=>senses.open({x:at.x+sx*.4-sz*o,y,z:at.z+sz*.4+sx*o},{x:threat.x,y:threat.y-low,z:threat.z})));}
/** A step to the side of the hiding place from which the threat can be seen. */
export function peekFrom(hide:Vec3,threat:Vec3,radius:number,floor:(p:Vec3)=>number,senses:Senses):Vec3|null{
  const x=threat.x-hide.x,z=threat.z-hide.z,l=Math.hypot(x,z)||1,sx=-z/l,sz=x/l;
  for(const d of [.8,1.3,1.9,2.6])for(const s of [1,-1]){const p=footing(hide.x+sx*s*d,hide.z+sz*s*d,hide.y-.05,floor);if(p&&senses.open(threat,{x:p.x,y:p.y+EYES,z:p.z})&&lane(p,threat,senses)&&bodyWay(hide,sx*s,sz*s,radius,d,senses)>=d-.05)return p;}
  return null;
}
