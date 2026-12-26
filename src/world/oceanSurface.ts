/** Height of the drawn sea. The ocean of atmosphere.ts and the mouths of rivers use `SEA_WAVES`, the same sum: change both together. */
export const SEA_LEVEL=-.12;
export interface SeaState {clock:number;weather:number;storm:number;revision6:number}
export function seaHeightAt(x:number,z:number,sea:SeaState):number{
  const t=sea.clock,sin=Math.sin;let y=SEA_LEVEL+sin(x*.095+z*.043+t*.55)*.10+sin(z*.077-x*.023+t*.38)*.11+sin(x*.037-z*.12-t*.46)*.07;
  y+=sea.weather*sin(x*.06+z*.04+t)*.18+sea.storm*sin(x*.014-z*.021+t*.28)*.30;
  if(sea.revision6)y+=sea.revision6*(sin(x*.024+z*.017+t*.21)*.13+sin(z*.018-x*.009-t*.17)*.08+sin(x*.032+z*.009+t*.18)*.55+sin(z*.019-x*.014-t*.13)*.32);
  return y;
}
/** Squares along one side of the ocean mesh. The waves are bent only at its corners, 25 m apart, and are flat between them. */
export const OCEAN_SQUARES=176;
export const oceanSizeFor=(terrainSize:number):number=>terrainSize>720?4400:2600;
/** The sea as it is drawn: the flat triangles between the corners of the ocean mesh. Swimming, drinking and the view under water follow this. */
export function drawnSeaAt(x:number,z:number,size:number,sea:SeaState):number{
  const step=size/OCEAN_SQUARES,u=(x+size/2)/step,v=(z+size/2)/step,ix=Math.floor(u),iz=Math.floor(v),fx=u-ix,fz=v-iz,at=(i:number,k:number)=>seaHeightAt(i*step-size/2,k*step-size/2,sea),b=at(ix+1,iz),c=at(ix,iz+1);
  if(fx+fz<=1){const a=at(ix,iz);return a+(b-a)*fx+(c-a)*fz;}const d=at(ix+1,iz+1);return d+(c-d)*(1-fx)+(b-d)*(1-fz);
}
