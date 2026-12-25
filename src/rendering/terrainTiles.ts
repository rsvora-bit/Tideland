import * as THREE from 'three';

/** Reads the opt-in development terrain experiment. `1` remains the original 64-cell pilot. */
export function terrainTileCellsFromSearch(search:string,isDevelopment:boolean):64|128|256|null{
  if(!isDevelopment)return null;
  const value=new URLSearchParams(search).get('qa-terrain-tiles');
  if(value==='1'||value==='64')return 64;
  if(value==='128')return 128;
  if(value==='256')return 256;
  return null;
}

/** Cells along one side of a drawn ground tile. One mesh of the whole island cannot be drawn from front to back, so hills behind hills were painted as well. */
export const TERRAIN_TILE_CELLS=64;
/** Ground tiles of the game. A QA build can compare other sizes, and `qa-terrain-tiles=off` draws the island as one mesh again. */
export function terrainTilesFor(search:string,isDevelopment:boolean):64|128|256|null{
  if(isDevelopment&&new URLSearchParams(search).get('qa-terrain-tiles')==='off')return null;
  return terrainTileCellsFromSearch(search,isDevelopment)??TERRAIN_TILE_CELLS;
}

/**
 * Render-only partition of the row-major indexed PlaneGeometry from IslandTerrain.
 * Copy the original attributes and triangles, including shared boundary normals,
 * UVs and climate weights. Do not recalculate normals or move tile origins:
 * the terrain shader consumes the original local-space world coordinates.
 */
export function createTerrainTiles(source:THREE.BufferGeometry,resolution:number,tileCells=64):THREE.BufferGeometry[]{
  if(!Number.isInteger(resolution)||resolution<1||!Number.isInteger(tileCells)||tileCells<1)throw new Error('Invalid terrain tile dimensions');
  const stride=resolution+1,index=source.getIndex(),attributes=Object.entries(source.attributes);
  if(!index||index.count!==resolution*resolution*6||source.getAttribute('position')?.count!==stride*stride||
    source.groups.length||Object.keys(source.morphAttributes).length||source.drawRange.start!==0||source.drawRange.count<index.count)
    throw new Error('Expected complete indexed terrain grid');
  const floatAttributes=attributes.map(([name,attribute])=>{
    if(!(attribute instanceof THREE.BufferAttribute)||!(attribute.array instanceof Float32Array)||attribute.count!==stride*stride)
      throw new Error('Unsupported terrain attribute: '+name);
    return {name,attribute,array:attribute.array};
  });
  const result:THREE.BufferGeometry[]=[];
  try{
    for(let z=0;z<resolution;z+=tileCells)for(let x=0;x<resolution;x+=tileCells){
      const width=Math.min(tileCells,resolution-x),height=Math.min(tileCells,resolution-z),localStride=width+1;
      const tile=new THREE.BufferGeometry();result.push(tile);
      for(const {name,attribute,array} of floatAttributes){
        const size=attribute.itemSize,values=new Float32Array(localStride*(height+1)*size);
        for(let row=0;row<=height;row++){
          const start=((z+row)*stride+x)*size;
          values.set(array.subarray(start,start+localStride*size),row*localStride*size);
        }
        tile.setAttribute(name,new THREE.BufferAttribute(values,size,attribute.normalized));
      }
      const indices:number[]=[];
      for(let row=0;row<height;row++)for(let col=0;col<width;col++){
        const offset=((z+row)*resolution+x+col)*6;
        for(let i=0;i<6;i++){
          const global=index.getX(offset+i),localZ=Math.floor(global/stride)-z,localX=global%stride-x;
          if(localZ<row||localZ>row+1||localX<col||localX>col+1)throw new Error('Unexpected terrain index ordering');
          indices.push(localZ*localStride+localX);
        }
      }
      tile.setIndex(indices);tile.computeBoundingBox();tile.computeBoundingSphere();
    }
    return result;
  }catch(error){for(const tile of result)tile.dispose();throw error;}
}
