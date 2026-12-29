import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Strength of every muzzle flash: 1, or less for players who asked for fewer flashes. */
export const flashes={gain:1};
export const REDUCED_FLASH=.3;
let star:THREE.DataTexture|null=null;
/** Hot middle with uneven rays, computed here; no picture is loaded. */
function starTexture():THREE.DataTexture{
  if(star)return star;const n=64,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.5)/n*2-1,v=(y+.5)/n*2-1,r=Math.hypot(u,v),t=Math.atan2(v,u),ray=Math.pow(Math.abs(Math.cos(t*2.5+.4)),7)*(.62+.38*Math.sin(t*3+1.3)),edge=Math.max(0,1-r),a=Math.min(1,Math.exp(-r*r*13)*1.25+ray*edge*edge*1.1),i=(y*n+x)*4;
    data[i]=255;data[i+1]=Math.round(255*Math.min(1,.55+a*.5));data[i+2]=Math.round(255*Math.min(1,.18+a*a*.75));data[i+3]=Math.round(255*a);
  }
  star=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);star.colorSpace=THREE.SRGBColorSpace;star.minFilter=star.magFilter=THREE.LinearFilter;star.needsUpdate=true;return star;
}
/** A flash at the origin with the bore along +Y: a star towards the shooter and two flames along the bore. Additive, no light. */
export function flashMesh(name:string,width:number,length:number):THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>{
  const face=new THREE.PlaneGeometry(width*2.6,width*2.6);face.rotateX(Math.PI/2);face.translate(0,length*.16,0);
  const flames=[0,Math.PI/2].map(turn=>{const g=new THREE.PlaneGeometry(width*1.3,length*1.5);g.translate(0,length*.42,0);g.rotateY(turn);return g;}),geometry=mergeGeometries([face,...flames],false)!;for(const g of [face,...flames])g.dispose();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:starTexture(),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  mesh.name=name;mesh.renderOrder=104;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.visible=false;return mesh;
}
