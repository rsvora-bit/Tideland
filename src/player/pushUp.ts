import {normPose,type HandPose} from '../rendering/viewmodel/swimStroke';

/** Both palms on the ground while the survivor pushes up. The palms stay on their spot of ground; the eye moves over them. */
export interface PushUpView {/** 0 to 1, from WakeUp.rise. */rise:number;/** Eye over the ground, metres. */height:number;pitch:number;/** Eye ahead of the feet, metres. */forward:number;/** Ground under each palm compared to the feet: right, left. */ground:readonly [number,number];/** Hand camera compared with the world camera, tan(half fov) of both. */lens:number}
const smooth=(t:number)=>{const v=Math.max(0,Math.min(1,t));return v*v*(3-2*v);};
/** Palms ahead of the feet and to the side, metres; the right one stays longer and gives the last push. */
export const PALMS={AHEAD:.36,SIDE:.25,WRIST:.045,DOWN:[.1,.3],LIFT:[.62,.55],AWAY:.2} as const;
/** 0 out of the picture, 1 palm flat on the ground. */
export const planted=(rise:number,side:1|-1)=>{const lift=PALMS.LIFT[side>0?0:1]!;return smooth((rise-PALMS.DOWN[0])/(PALMS.DOWN[1]-PALMS.DOWN[0]))*(1-smooth((rise-lift)/PALMS.AWAY));};
export function pushUpPose(side:1|-1,v:PushUpView):HandPose{
  const on=planted(v.rise,side),late=v.rise>.45,c=Math.cos(v.pitch),s=Math.sin(v.pitch),turn=(y:number,z:number):[number,number]=>[y*c+z*s,-y*s+z*c];
  const [y,z]=turn(v.ground[side>0?0:1]+PALMS.WRIST-v.height,-(PALMS.AHEAD+(side>0?0:.05)-v.forward)),finger=turn(-.04,-1),palm=turn(-1,0);
  // Off the ground the hand hangs low beside the body: it comes from there and goes back there.
  const away={x:late?.34:.3,y:-.62,z:-.42};
  const mix=(a:number,b:number)=>a+(b-a)*on;
  return normPose({x:mix(away.x,PALMS.SIDE*v.lens),y:mix(away.y,y*v.lens),z:mix(away.z,z),fx:mix(-.1,-.2),fy:mix(-.35,finger[0]),fz:mix(-.94,finger[1]),px:mix(-.3,0),py:mix(-.9,palm[0]),pz:mix(.3,palm[1]),curl:.32-.28*on});
}
