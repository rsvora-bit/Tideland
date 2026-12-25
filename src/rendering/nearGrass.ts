import * as THREE from 'three';

/** Metres around the camera in which tufts show their detailed model. Beyond it the difference is thinner than a few pixels. */
export const NEAR_GRASS_METRES=11;
export interface GrassSource {mesh:THREE.InstancedMesh;center:THREE.Vector3;detail?:string}

/**
 * Draws the tufts around the player with their detailed model and leaves the rest of the meadow on the light one. The meadow
 * keeps every matrix and colour; its shader only skips the tufts drawn here, so nothing is placed twice or moved.
 */
export class NearGrass {
  private readonly eye={value:new THREE.Vector2(1e6,1e6)};private readonly meshes=new Map<string,THREE.InstancedMesh>();
  private readonly last=new THREE.Vector3(Infinity,Infinity,Infinity);private signature=-1;private readonly matrix=new THREE.Matrix4();private readonly color=new THREE.Color();
  constructor(parent:THREE.Object3D,details:ReadonlyMap<string,THREE.BufferGeometry>,material:THREE.Material,receiveShadow:boolean,private readonly capacity=5000){
    for(const [name,geometry] of details){const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.name=`Drawn · near grass ${name}`;mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3);mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.receiveShadow=receiveShadow;parent.add(mesh);this.meshes.set(name,mesh);}
  }
  /** Give the light meadow material the same circle. Needs the instance wind response, which provides `windOrigin`. */
  skipNear(material:THREE.Material):void{
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
    material.onBeforeCompile=(shader,renderer)=>{compile.call(material,shader,renderer);shader.uniforms.nearGrassEye=this.eye;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 nearGrassEye;').replace('#include <project_vertex>',`#include <project_vertex>\nif(distance(windOrigin.xz,nearGrassEye)<${NEAR_GRASS_METRES.toFixed(1)})gl_Position=vec4(2.,2.,2.,1.);`);};
    material.customProgramCacheKey=()=>`${key.call(material)}|near-grass`;material.needsUpdate=true;
  }
  update(camera:THREE.Vector3,sources:readonly GrassSource[],enabled:boolean):void{
    // Buildings cover and uncover tufts, and quality changes their number: both must show here too.
    let signature=enabled?1:0;const reach=sources.filter(source=>source.detail&&source.mesh.count>0&&Math.hypot(source.center.x-camera.x,source.center.z-camera.z)<NEAR_GRASS_METRES+48);
    for(const source of reach)signature=(signature*31+source.mesh.count+source.mesh.instanceMatrix.version*7)%1_000_003;
    if(signature===this.signature&&this.last.distanceToSquared(camera)<2.25)return;this.signature=signature;this.last.copy(camera);
    const counts=new Map<string,number>();let full=false;
    if(enabled)for(const source of reach){const target=this.meshes.get(source.detail!);if(!target)continue;const array=source.mesh.instanceMatrix.array;
      for(let i=0;i<source.mesh.count;i++){if(Math.hypot(array[i*16+12]!-camera.x,array[i*16+14]!-camera.z)>=NEAR_GRASS_METRES)continue;const slot=counts.get(source.detail!)??0;if(slot>=this.capacity){full=true;break;}
        source.mesh.getMatrixAt(i,this.matrix);target.setMatrixAt(slot,this.matrix);if(source.mesh.instanceColor){source.mesh.getColorAt(i,this.color);target.setColorAt(slot,this.color);}counts.set(source.detail!,slot+1);}}
    // Never leave a hole: without room for every tuft the light meadow stays whole.
    const on=enabled&&!full;this.eye.value.set(on?camera.x:1e6,on?camera.z:1e6);
    for(const [name,mesh] of this.meshes){const count=on?counts.get(name)??0:0;mesh.count=count;mesh.visible=count>0;if(!count)continue;mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16);mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.clearUpdateRanges();mesh.instanceColor!.addUpdateRange(0,count*3);mesh.instanceColor!.needsUpdate=true;}
  }
}
