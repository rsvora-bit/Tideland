/** Height of the drawn sea at a point. The same waves as the vertex shader of the ocean in atmosphere.ts: change both together. */
export const SEA_LEVEL=-.12;
export interface SeaState {clock:number;weather:number;storm:number;revision6:number}
export function seaHeightAt(x:number,z:number,sea:SeaState):number{
  const t=sea.clock,sin=Math.sin;let y=SEA_LEVEL+sin(x*.095+z*.043+t*.55)*.10+sin(z*.077-x*.023+t*.38)*.11+sin(x*.037-z*.12-t*.46)*.07;
  y+=sea.weather*sin(x*.06+z*.04+t)*.18+sea.storm*sin(x*.014-z*.021+t*.28)*.30;
  if(sea.revision6)y+=sea.revision6*(sin(x*.024+z*.017+t*.21)*.13+sin(z*.018-x*.009-t*.17)*.08+sin(x*.032+z*.009+t*.18)*.55+sin(z*.019-x*.014-t*.13)*.32);
  return y;
}
