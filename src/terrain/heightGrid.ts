/** Heights of the ground on a square grid. Plain numbers, so that a worker can be given a copy. */
export interface HeightGrid{heights:Float32Array;halfSize:number;step:number;resolution:number}
/** Height at a place, between the corners of the grid along the triangles that are drawn. */
export function gridHeight(g:HeightGrid,x:number,z:number):number {
  const n=g.resolution,u=(x+g.halfSize)/g.step,v=(z+g.halfSize)/g.step;
  if(u<0||v<0||u>=n||v>=n)return -10;
  const ix=Math.floor(u),iz=Math.floor(v),fx=u-ix,fz=v-iz,i=iz*(n+1)+ix;
  const a=g.heights[i]!,b=g.heights[i+1]!,c=g.heights[i+n+1]!,d=g.heights[i+n+2]!;
  return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);
}
