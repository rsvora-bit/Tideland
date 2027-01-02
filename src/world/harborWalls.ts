import {boxWalls,type LitWall} from '../rendering/lightPools';

/** Containers of the yard as built by tools/world-art/build_harbor_v22.py: x, z in the frame of the harbor, and how many stand on each other. */
export const YARD_STACKS=[[-6.6,-1,2],[-4.2,-1,1],[-6.6,5.2,1],[3.2,-1.2,3],[5.6,-1.2,2],[3.2,5,2],[12.4,-1,1],[14.8,-1,2],[17.2,-1,1],[14.8,5.2,1]] as const;
/** Outer walls that the lamps of the yard light up. The gates of the warehouse and the door of the customs house stay out of it. */
export function harborWalls():LitWall[]{
  const out:LitWall[]=YARD_STACKS.flatMap(([x,z,n])=>boxWalls(x,z,2.14,4.7,.1,.06+n*2.32));
  const front=-8+.32,gates:readonly (readonly [number,number,number,number])[]=[[-31,-28.8,.05,5.6],[-28.8,-24.6,4.3,5.6],[-24.6,-19.4,.05,5.6],[-19.4,-15.2,4.3,5.6],[-15.2,-13,.05,5.6]];
  for(const [a,b,y0,y1] of gates)out.push({ax:a,az:front,bx:b,bz:front,y0,y1});out.push({ax:-12.9,az:-8,bx:-12.9,bz:-23,y0:.05,y1:5.6});
  const house=-13+.24;for(const [a,b,y0,y1] of [[19,20.6,.16,3.2],[20.6,21.7,2.3,3.2],[21.7,31,.16,3.2]] as const)out.push({ax:a,az:house,bx:b,bz:house,y0,y1});out.push({ax:18.82,az:-22,bx:18.82,bz:-13,y0:.16,y1:3.2});return out;
}
