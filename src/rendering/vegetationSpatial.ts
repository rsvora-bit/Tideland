import * as THREE from 'three';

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

/** Ordinary-world authored tree LOD boundaries in metres; lower presets shed detail sooner. */
export function worldTreeLodThresholds(modelQuality:'low'|'medium'|'high'|'ultra',fov:number):number[] {
  const base=modelQuality==='low'?[34,88]:modelQuality==='medium'?[46,118]:modelQuality==='high'?[60,154]:[110,260];
  if(!Number.isFinite(fov)||fov<=0)throw new RangeError('Camera FOV must be positive');
  const fovScale=90/Math.max(45,Math.min(120,fov));
  return base.map(threshold=>threshold*fovScale);
}

/** Conservative AABB of a rotated rectangular footprint against a regular grass chunk.
 * Individual blade centres still use the original exact rotated-rectangle test.
 */
export function grassChunkMayOverlap(center:XZ,position:XZ,chunkSize:number,width:number,depth:number,cos:number,sin:number):boolean {
  const half=chunkSize/2,extentX=(Math.abs(cos)*width+Math.abs(sin)*depth)/2,extentZ=(Math.abs(sin)*width+Math.abs(cos)*depth)/2;
  return Math.abs(center.x-position.x)<=half+extentX&&Math.abs(center.z-position.z)<=half+extentZ;
}

export type VegetationPoint<T>={x:number;y?:number;z:number;value:T};
export type VegetationCell<T>={x:number;z:number;minY:number;maxY:number;items:T[]};

/** Build a deterministic spatial index without changing source IDs or transforms. */
export function buildVegetationCellIndex<T>(points:readonly VegetationPoint<T>[],cellSize:number):Map<string,VegetationCell<T>> {
  if(!Number.isFinite(cellSize)||cellSize<=0)throw new RangeError('Vegetation cell size must be positive');
  const cells=new Map<string,VegetationCell<T>>();
  for(const point of points){
    if(!Number.isFinite(point.x)||!Number.isFinite(point.z)||(point.y!==undefined&&!Number.isFinite(point.y)))throw new TypeError('Vegetation positions must be finite');
    const x=Math.floor(point.x/cellSize),z=Math.floor(point.z/cellSize),key=`${x}:${z}`;
    let cell=cells.get(key);if(!cell){cell={x,z,minY:Number.POSITIVE_INFINITY,maxY:Number.NEGATIVE_INFINITY,items:[]};cells.set(key,cell);}
    const y=point.y??0;cell.minY=Math.min(cell.minY,y);cell.maxY=Math.max(cell.maxY,y);cell.items.push(point.value);
  }
  return cells;
}

/** Check whether a spatial vegetation cell intersects a horizontal circle around (x, z). */
export function cellIntersectsHorizontalRadius<T>(cell:VegetationCell<T>,x:number,z:number,radius:number,cellSize:number):boolean {
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||!Number.isFinite(cellSize)||cellSize<=0)throw new RangeError('Invalid vegetation radius query');
  if(radius<=0)return false;
  const left=cell.x*cellSize,right=left+cellSize,top=cell.z*cellSize,bottom=top+cellSize;
  const dx=Math.max(left-x,0,x-right),dz=Math.max(top-z,0,z-bottom);
  return dx*dx+dz*dz<=radius*radius;
}

/** Return deterministic cell contents intersecting a horizontal radius. */
export function queryVegetationCells<T>(cells:ReadonlyMap<string,VegetationCell<T>>,x:number,z:number,radius:number,cellSize:number,includeCell?:(cell:VegetationCell<T>)=>boolean):T[] {
  if(![x,z,radius,cellSize].every(Number.isFinite)||radius<0||cellSize<=0)throw new RangeError('Invalid vegetation cell query');
  const result:T[]=[];
  const minCellX=Math.floor((x-radius)/cellSize),maxCellX=Math.floor((x+radius)/cellSize),minCellZ=Math.floor((z-radius)/cellSize),maxCellZ=Math.floor((z+radius)/cellSize);
  for(let cellX=minCellX;cellX<=maxCellX;cellX++)for(let cellZ=minCellZ;cellZ<=maxCellZ;cellZ++){
    const cell=cells.get(`${cellX}:${cellZ}`);if(!cell)continue;
    if(cellIntersectsHorizontalRadius(cell,x,z,radius,cellSize)&&(!includeCell||includeCell(cell)))result.push(...cell.items);
  }
  return result;
}

/** Invalidate the vegetation cull timer immediately after rapid camera turns or teleports. */
export function cameraNeedsVegetationRecull(
  cameraPosition:THREE.Vector3,
  cameraDirection:THREE.Vector3,
  cameraFov:number,
  lastPosition:THREE.Vector3,
  lastDirection:THREE.Vector3,
  lastFov:number,
  maxDistanceMeters=4,
  minDirectionDot=.99,
):boolean {
  if(!Number.isFinite(lastPosition.x))return true;
  if(cameraPosition.distanceToSquared(lastPosition)>maxDistanceMeters*maxDistanceMeters)return true;
  if(cameraDirection.dot(lastDirection)<minDirectionDot)return true;
  if(Math.abs(cameraFov-lastFov)>.5)return true;
  return false;
}

/** Conservative 360-degree near keep radius preserving nearby off-screen shadow casters and instant turn responsiveness. */
export function nearbyShadowKeepRadius(treeDistance:number,shadowHalfExtent:number,shadowsEnabled:boolean):number {
  const safeTreeDistance=Math.max(0,treeDistance);
  if(!shadowsEnabled)return Math.min(safeTreeDistance,28);
  const keep=Math.max(68,Math.abs(shadowHalfExtent)+8);
  return Math.min(safeTreeDistance,keep);
}

/** Visibility policy during tree cull: falling trees stay rendered throughout their animation; nearby trees keep shadows alive. */
export function shouldRenderTreeInCull(
  distanceSq:number,
  treeDistanceSq:number,
  nearKeepRadiusSq:number,
  inFrustum:boolean,
  active:boolean,
  falling:boolean,
):boolean {
  if(falling)return true;
  if(!active||distanceSq>=treeDistanceSq)return false;
  return distanceSq<=nearKeepRadiusSq||inFrustum;
}

/** Conservative frustum test for a vegetation cell. The vertical bounds include
 * an explicit canopy allowance so elevated crowns and slope-facing edges remain visible.
 */
export function vegetationCellIntersectsFrustum<T>(cell:VegetationCell<T>,frustum:THREE.Frustum,cellSize:number,canopyPadding=32):boolean {
  if(!Number.isFinite(cellSize)||cellSize<=0||!Number.isFinite(canopyPadding)||canopyPadding<0)throw new RangeError('Invalid vegetation frustum bounds');
  const minX=cell.x*cellSize,maxX=minX+cellSize,minZ=cell.z*cellSize,maxZ=minZ+cellSize,minY=cell.minY-canopyPadding,maxY=cell.maxY+canopyPadding;
  for(const plane of frustum.planes){
    const x=plane.normal.x>=0?maxX:minX,y=plane.normal.y>=0?maxY:minY,z=plane.normal.z>=0?maxZ:minZ;
    if(plane.normal.x*x+plane.normal.y*y+plane.normal.z*z+plane.constant<0)return false;
  }
  return true;
}
