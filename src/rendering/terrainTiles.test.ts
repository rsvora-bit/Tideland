import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {createTerrainTiles,terrainTileCellsFromSearch,terrainTilesFor} from './terrainTiles';

function grid(n:number){
  const g=new THREE.PlaneGeometry(n,n,n,n);g.rotateX(-Math.PI/2);
  const p=g.getAttribute('position');
  for(let i=0;i<p.count;i++)p.setY(i,Math.sin(p.getX(i))*Math.cos(p.getZ(i)));
  g.computeVertexNormals();
  for(const [name,size] of [['color',3],['surfaceWeights',3],['surfaceClimate',4]] as const){
    const values=Float32Array.from({length:p.count*size},(_,i)=>i/17);
    g.setAttribute(name,new THREE.BufferAttribute(values,size));
  }
  return g;
}
function triangles(g:THREE.BufferGeometry){
  const index=g.getIndex()!,names=Object.keys(g.attributes).sort();
  const result:string[]=[];
  for(let i=0;i<index.count;i+=3){
    const values:number[]=[];
    for(let j=0;j<3;j++)for(const name of names){
      const attr=g.getAttribute(name),vertex=index.getX(i+j);
      for(let k=0;k<attr.itemSize;k++)values.push(attr.getComponent(vertex,k));
    }
    result.push(JSON.stringify(values));
  }
  return result.sort();
}
describe('render-only terrain tiles',()=>{
  it('accepts only explicit development cell-size choices and preserves the 64-cell flag',()=>{
    expect(terrainTileCellsFromSearch('?qa-terrain-tiles=1',true)).toBe(64);
    expect(terrainTileCellsFromSearch('?qa-terrain-tiles=64',true)).toBe(64);
    expect(terrainTileCellsFromSearch('?qa-terrain-tiles=128',true)).toBe(128);
    expect(terrainTileCellsFromSearch('?qa-terrain-tiles=256',true)).toBe(256);
    expect(terrainTileCellsFromSearch('?qa-terrain-tiles=512',true)).toBeNull();
    expect(terrainTileCellsFromSearch('?qa-terrain-tiles=128',false)).toBeNull();
    expect(terrainTileCellsFromSearch('',true)).toBeNull();
  });
  it('are part of the game, and only a QA build can draw the island as one mesh',()=>{
    expect(terrainTilesFor('',false)).toBe(64);expect(terrainTilesFor('?qa-terrain-tiles=off',true)).toBeNull();expect(terrainTilesFor('?qa-terrain-tiles=off',false)).toBe(64);expect(terrainTilesFor('?qa-terrain-tiles=128',true)).toBe(128);
  });
  it('preserves every oriented triangle and every attribute even on partial edge tiles',()=>{
    const source=grid(5),tiles=createTerrainTiles(source,5,2);
    expect(tiles).toHaveLength(9);
    expect(tiles.flatMap(triangles).sort()).toEqual(triangles(source));
    expect(tiles.reduce((sum,tile)=>sum+tile.getIndex()!.count,0)).toBe(source.getIndex()!.count);
    expect(tiles.every(tile=>tile.boundingBox&&tile.boundingSphere)).toBe(true);
    source.dispose();tiles.forEach(tile=>tile.dispose());
  });
  it('keeps terrain triangles and attributes identical across finer and coarser tile partitions',()=>{
    const source=grid(16),expected=triangles(source);
    for(const cells of [4,8,16]){
      const tiles=createTerrainTiles(source,16,cells);
      expect(tiles.flatMap(triangles).sort()).toEqual(expected);
      expect(tiles).toHaveLength((16/cells)**2);
      expect(tiles.reduce((sum,tile)=>sum+tile.getIndex()!.count,0)).toBe(source.getIndex()!.count);
      tiles.forEach(tile=>tile.dispose());
    }
    source.dispose();
  });
  it('keeps boundary positions, original normals and all weights bit-identical',()=>{
    const source=grid(4),tiles=createTerrainTiles(source,4,2);
    for(const name of Object.keys(source.attributes)){
      const a=tiles[0]!.getAttribute(name),b=tiles[1]!.getAttribute(name);
      for(let row=0;row<3;row++)for(let k=0;k<a.itemSize;k++)
        expect(a.getComponent(row*3+2,k)).toBe(b.getComponent(row*3,k));
    }
    source.dispose();tiles.forEach(tile=>tile.dispose());
  });
  it('has tighter bounding spheres and allows a camera to reject off-screen tiles',()=>{
    const source=grid(16);source.computeBoundingSphere();
    const tiles=createTerrainTiles(source,16,4);
    const camera=new THREE.PerspectiveCamera(35,1,.1,10);
    camera.position.set(-6,4,-6);camera.lookAt(-6,0,-6);camera.updateMatrixWorld(true);
    const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    expect(frustum.intersectsSphere(source.boundingSphere!)).toBe(true);
    const visible=tiles.filter(tile=>frustum.intersectsSphere(tile.boundingSphere!));
    expect(visible.length).toBeGreaterThan(0);expect(visible.length).toBeLessThan(tiles.length);
    expect(tiles.every(tile=>tile.boundingSphere!.radius<source.boundingSphere!.radius)).toBe(true);
    source.dispose();tiles.forEach(tile=>tile.dispose());
  });
  it('rejects incompatible resolution and invalid tile size',()=>{
    const source=grid(4);
    expect(()=>createTerrainTiles(source,3,2)).toThrow('grid');
    expect(()=>createTerrainTiles(source,4,0)).toThrow('dimensions');
    source.dispose();
  });
});
