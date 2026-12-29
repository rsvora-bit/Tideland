import * as THREE from 'three';

interface Inside{_instanceInfo:{visible:boolean;active:boolean;geometryIndex:number}[];_geometryInfo:{start:number;count:number}[];_multiDrawStarts:Int32Array;_multiDrawCounts:Int32Array;_multiDrawCount:number;_indirectTexture:THREE.DataTexture;_visibilityChanged:boolean}
const view=new THREE.Matrix4(),place=new THREE.Matrix4(),frustum=new THREE.Frustum(),ball=new THREE.Sphere();
/**
 * three.js writes the list of drawn pieces into a texture and sends it to the graphics card at every draw, once for the picture and once
 * for the shadows. Here every piece keeps its own line for good and a piece out of view only draws nothing, so the texture stays as it is.
 */
class SteadyBatch extends THREE.BatchedMesh{
  override onBeforeRender(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.Camera,geometry:THREE.BufferGeometry,material:THREE.Material,group:THREE.Group):void{
    // Glass has to be drawn from the back to the front.
    if(material.transparent||(camera as THREE.ArrayCamera).isArrayCamera){super.onBeforeRender(renderer,scene,camera,geometry,material,group);return;}
    const own=this as unknown as Inside,index=geometry.getIndex(),bytes=index?index.array.BYTES_PER_ELEMENT:1,lines=own._indirectTexture.image.data as Uint32Array;let last=0,moved=false;
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.matrixWorld);frustum.setFromProjectionMatrix(view,camera.coordinateSystem);
    for(let i=0;i<own._instanceInfo.length;i++){
      const piece=own._instanceInfo[i]!;if(lines[i]!==i){lines[i]=i;moved=true;}own._multiDrawStarts[i]=0;own._multiDrawCounts[i]=0;if(!piece.visible||!piece.active)continue;
      this.getMatrixAt(i,place);if(!frustum.intersectsSphere(this.getBoundingSphereAt(piece.geometryIndex,ball)!.applyMatrix4(place)))continue;
      const shape=own._geometryInfo[piece.geometryIndex]!;own._multiDrawStarts[i]=shape.start*bytes;own._multiDrawCounts[i]=shape.count;last=i+1;
    }
    /* a batch of one piece is right from the start, but the graphics card has not seen it yet */if(moved||own._indirectTexture.version===0)own._indirectTexture.needsUpdate=true;own._multiDrawCount=last;own._visibilityChanged=false;
  }
}
/**
 * A batch whose pieces have no colours of their own. three.js 0.180 asks such a mesh for `colorTexture`, a field it never sets, takes the
 * missing answer for "colours were added" and works the shader out anew at every draw. Saying plainly that there is none stops that.
 */
export function batched(count:number,vertices:number,indices:number,material:THREE.Material):THREE.BatchedMesh{
  const mesh=new SteadyBatch(count,vertices,indices,material);(mesh as THREE.BatchedMesh as THREE.BatchedMesh&{colorTexture:null}).colorTexture=null;return mesh;
}
/** A batch whose pieces carry four numbers of their own, here the light at their place. They travel in the colour texture of three.js; `pieceLight` in rigMaterial.ts reads them. Call `lightPiece` for every piece. */
export function batchedLit(count:number,vertices:number,indices:number,material:THREE.Material):THREE.BatchedMesh{return new SteadyBatch(count,vertices,indices,material);}
const WHITE=new THREE.Color(1,1,1);
export function lightPiece(mesh:THREE.BatchedMesh,id:number,light:readonly [number,number,number,number]):void{mesh.setColorAt(id,WHITE);const data=(mesh as unknown as {_colorsTexture:THREE.DataTexture})._colorsTexture.image.data as Float32Array;data.set(light,id*4);}
