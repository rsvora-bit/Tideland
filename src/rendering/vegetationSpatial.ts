/** Spatial helpers for rendering-only vegetation updates. */
type XZ = {x:number;z:number};

export function treeFallDirection(position:XZ,source:XZ):XZ {
  const dx=position.x-source.x,dz=position.z-source.z,length=Math.hypot(dx,dz)||1;
  return {x:dx/length,z:dz/length};
}

/** Conservative AABB of a rotated rectangular footprint against a regular grass chunk.
 * Individual blade centres still use the original exact rotated-rectangle test.
 */
export function grassChunkMayOverlap(center:XZ,position:XZ,chunkSize:number,width:number,depth:number,cos:number,sin:number):boolean {
  const half=chunkSize/2,extentX=(Math.abs(cos)*width+Math.abs(sin)*depth)/2,extentZ=(Math.abs(sin)*width+Math.abs(cos)*depth)/2;
  return Math.abs(center.x-position.x)<=half+extentX&&Math.abs(center.z-position.z)<=half+extentZ;
}
