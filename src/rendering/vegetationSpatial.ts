/** Spatial helpers for rendering-only vegetation updates. */
type XZ = {x:number;z:number};

export function treeFallDirection(position:XZ,source:XZ):XZ {
  const dx=position.x-source.x,dz=position.z-source.z,length=Math.hypot(dx,dz)||1;
  return {x:dx/length,z:dz/length};
}

/** Hysteretic LOD selection prevents vegetation meshes flickering at boundaries. */
export function vegetationLodForDistance(distance:number,currentLod:number,thresholds:readonly number[],hysteresis=.1):number {
  if(!Number.isFinite(distance)||distance<0||!Number.isInteger(currentLod)||currentLod<0||currentLod>thresholds.length||!Number.isFinite(hysteresis)||hysteresis<0||hysteresis>=1)throw new RangeError('Invalid vegetation LOD query');
  if(thresholds.some((threshold,index)=>!Number.isFinite(threshold)||threshold<=0||(index>0&&threshold<=thresholds[index-1]!)))throw new RangeError('Vegetation LOD thresholds must increase');
  let lod=currentLod;
  while(lod<thresholds.length&&distance>thresholds[lod]!*(1+hysteresis))lod++;
  while(lod>0&&distance<thresholds[lod-1]!*(1-hysteresis))lod--;
  return lod;
}

export function vegetationLodThresholds(modelQuality:'low'|'medium'|'high'|'ultra',fov:number,base:readonly number[]=[12,24,38]):number[] {
  if(!Number.isFinite(fov)||fov<=0)throw new RangeError('Camera FOV must be positive');
  const qualityScale=modelQuality==='low'?.8:modelQuality==='medium'?.9:modelQuality==='high'?1:1.15,fovScale=90/Math.max(45,Math.min(120,fov));
  return base.map(threshold=>threshold*qualityScale*fovScale);
}

/** Conservative AABB of a rotated rectangular footprint against a regular grass chunk.
 * Individual blade centres still use the original exact rotated-rectangle test.
 */
export function grassChunkMayOverlap(center:XZ,position:XZ,chunkSize:number,width:number,depth:number,cos:number,sin:number):boolean {
  const half=chunkSize/2,extentX=(Math.abs(cos)*width+Math.abs(sin)*depth)/2,extentZ=(Math.abs(sin)*width+Math.abs(cos)*depth)/2;
  return Math.abs(center.x-position.x)<=half+extentX&&Math.abs(center.z-position.z)<=half+extentZ;
}

export type VegetationPoint<T>={x:number;z:number;value:T};
export type VegetationCell<T>={x:number;z:number;items:T[]};

/** Build a deterministic spatial index without changing source IDs or transforms. */
export function buildVegetationCellIndex<T>(points:readonly VegetationPoint<T>[],cellSize:number):Map<string,VegetationCell<T>> {
  if(!Number.isFinite(cellSize)||cellSize<=0)throw new RangeError('Vegetation cell size must be positive');
  const cells=new Map<string,VegetationCell<T>>();
  for(const point of points){
    if(!Number.isFinite(point.x)||!Number.isFinite(point.z))throw new TypeError('Vegetation positions must be finite');
    const x=Math.floor(point.x/cellSize),z=Math.floor(point.z/cellSize),key=`${x}:${z}`;
    let cell=cells.get(key);if(!cell){cell={x,z,items:[]};cells.set(key,cell);}cell.items.push(point.value);
  }
  return cells;
}

/** Return deterministic cell contents intersecting a horizontal radius. */
export function queryVegetationCells<T>(cells:ReadonlyMap<string,VegetationCell<T>>,x:number,z:number,radius:number,cellSize:number):T[] {
  if(![x,z,radius,cellSize].every(Number.isFinite)||radius<0||cellSize<=0)throw new RangeError('Invalid vegetation cell query');
  const result:T[]=[],radiusSq=radius*radius;
  const minCellX=Math.floor((x-radius)/cellSize),maxCellX=Math.floor((x+radius)/cellSize),minCellZ=Math.floor((z-radius)/cellSize),maxCellZ=Math.floor((z+radius)/cellSize);
  for(let cellX=minCellX;cellX<=maxCellX;cellX++)for(let cellZ=minCellZ;cellZ<=maxCellZ;cellZ++){
    const cell=cells.get(`${cellX}:${cellZ}`);if(!cell)continue;
    const left=cell.x*cellSize,right=left+cellSize,top=cell.z*cellSize,bottom=top+cellSize;
    const dx=Math.max(left-x,0,x-right),dz=Math.max(top-z,0,z-bottom);
    if(dx*dx+dz*dz<=radiusSq)result.push(...cell.items);
  }
  return result;
}
