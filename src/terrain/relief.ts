import {smoothstep,type Noise} from '../world/noise';

/**
 * Landforms of world revision 7, added to the generation 5 island: broken coast with coves and bluffs, knolls, narrow ridges,
 * dells and benches. Pure functions of the seed and the (unscaled) position, so a world always gets the same ground.
 */
/** Gradient noise around 0. The island's older value noise shows its square lattice once it shapes the ground this strongly. */
export function gradientNoise(n:Noise,x:number,z:number):number{
  const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,u=fx*fx*fx*(fx*(fx*6-15)+10),v=fz*fz*fz*(fz*(fz*6-15)+10);
  if(n!==slopesOf){slopesOf=n;slopeX.fill(NaN);}
  const a=slope(n,ix,iz),b=slope(n,ix+1,iz),c=slope(n,ix,iz+1),d=slope(n,ix+1,iz+1);
  const top=(slopeCos[a]!*fx+slopeSin[a]!*fz)*(1-u)+(slopeCos[b]!*(fx-1)+slopeSin[b]!*fz)*u,bottom=(slopeCos[c]!*fx+slopeSin[c]!*(fz-1))*(1-u)+(slopeCos[d]!*(fx-1)+slopeSin[d]!*(fz-1))*u;return (top*(1-v)+bottom*v)*1.45;
}
/**
 * Slopes of the lattice points used last. Neighbouring samples ask for the same points again and again, and the angle of each costs a
 * hash, a sine and a cosine; the numbers are exactly those computed afresh. The four corners of a cell never share a place.
 */
const SLOPES=1<<14,slopeX=new Float64Array(SLOPES).fill(NaN),slopeZ=new Float64Array(SLOPES),slopeCos=new Float64Array(SLOPES),slopeSin=new Float64Array(SLOPES);let slopesOf:Noise|null=null;
function slope(n:Noise,i:number,j:number):number{
  const at=(i&127)|(j&127)<<7;
  if(slopeX[at]!==i||slopeZ[at]!==j){const a=n.hash(i,j)*Math.PI*2;slopeX[at]=i;slopeZ[at]=j;slopeCos[at]=Math.cos(a);slopeSin[at]=Math.sin(a);}
  return at;
}
/** Octaves turned against each other; about -1..1, mostly within -.6...6. */
export function relief(n:Noise,x:number,z:number,metres:number,salt:number,octaves=3):number{
  let px=x/metres+salt*17.31,pz=z/metres-salt*9.17,sum=0,amplitude=1,total=0;
  for(let i=0;i<octaves;i++){sum+=gradientNoise(n,px,pz)*amplitude;total+=amplitude;amplitude*=.48;const rx=(px*.8-pz*.6)*2.03+11.7;pz=(px*.6+pz*.8)*2.03-5.3;px=rx;}
  return sum/total;
}
export function coastBreaks(n:Noise,x:number,z:number):number{return relief(n,x,z,120,1,4)*66;}
/** Metres to add. `edge` is the distance to the shore, positive inland. */
export function landRelief(n:Noise,x:number,z:number,edge:number,height:number):number{
  /* Bluffs start 8 m from the water, the rest farther in: the sea has none of it. */if(edge<=8)return 0;
  const inland=smoothstep(30,115,edge),low=1-smoothstep(34,62,height);
  // Stretches of the shore end in a short steep step instead of a beach.
  const bluff=smoothstep(.06,.26,relief(n,x,z,170,2))*smoothstep(8,19,edge)*(1-smoothstep(60,150,edge))*7;
  const knoll=Math.pow(smoothstep(.02,.62,relief(n,x,z,92,3)),1.2)*21;
  const rib=Math.pow(1-Math.min(1,Math.abs(relief(n,x,z,118,4,2))*1.9),5)*smoothstep(-.05,.3,relief(n,x,z,240,5,2))*7.5;
  const dell=smoothstep(.12,.5,relief(n,x,z,70,6,2))*4*smoothstep(8,15,height);
  const roll=relief(n,x,z,34,7,2)*2.6;
  return bluff+(knoll*low+rib-dell*low+roll)*inland;
}
/** Bends the borders between climates, which otherwise follow the noise lattice in straight lines. Returns an offset in metres. */
export function climateWarp(n:Noise,x:number,z:number):[number,number]{return [relief(n,x,z,210,8)*120,relief(n,x,z,210,9)*120];}
