import * as THREE from 'three';
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js';

/** Weak-spot cross and strike scuffs that lie on the struck surface itself: cut out of its triangles, so no angle can float, clip or hide a part of them. */
export function surfaceMarkMaterial(color:number,kind:'cross'|'blaze'|'scuff'):THREE.ShaderMaterial{
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8,toneMapped:false,side:THREE.DoubleSide,
    uniforms:{tint:{value:new THREE.Color(color)},opacity:{value:1},pulse:{value:0}},
    vertexShader:'varying vec2 vMark;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main(){vMark=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader:`varying vec2 vMark;uniform vec3 tint;uniform float opacity;uniform float pulse;
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
vec2 p=vec2(vMark.x+vMark.y,vMark.x-vMark.y)*.7071;float r=length(p);
${kind!=='scuff'?`${kind==='blaze'?'// A slim blaze on bark: a narrow cross inside a broken ring.\nfloat ring=max(abs(length(vMark*vec2(1.2,.86))-.8)-.055,.16-min(abs(vMark.x),abs(vMark.y)));p*=1.45;':'float ring=9.;'}
// Four tapered chisel strokes around a clear centre, with a dark rim that keeps them readable on pale stone and snow.
float d=min(max(abs(p.x)-mix(.115,.035,clamp(abs(p.y)/.86,0.,1.)),abs(p.y)-.86),max(abs(p.y)-mix(.115,.035,clamp(abs(p.x)/.86,0.,1.)),abs(p.x)-.86));d=min(max(d,.1-r),ring);
float w=max(fwidth(d),.004),line=1.-smoothstep(-w,w,d),rim=1.-smoothstep(.0,.075,d),glow=exp(-max(d,0.)*9.)*(.3+.3*pulse);
vec3 c=mix(vec3(.09,.008,.004),mix(tint,vec3(1.,.42,.3),.25*pulse),line);float a=max(line,max(rim*.7,glow));if(glow>rim*.7&&line<.5)c=tint;`
  :`// Short scuff strokes, uneven and quickly gone.
float a=0.;vec3 c=tint;float t=atan(p.y,p.x),k=floor((t+3.1416)*1.43),s=fract(sin(k*91.7)*43758.5);a=smoothstep(.34,.1,abs(fract((t+3.1416)*1.43)-.5))*step(.16,r)*smoothstep(.45+s*.5,.2,r);`}
a*=opacity*smoothstep(1.35,1.2,r);if(a<.01)discard;gl_FragColor=vec4(c,a);
#include <colorspace_fragment>
}`});
}
const depthOf=(size:number)=>size*1.1;
/** World-space geometry of a mark of `size` metres at a hit. Falls back to a flat quad when the surface is not a plain mesh. */
export function surfaceMarkGeometry(point:THREE.Vector3,normal:THREE.Vector3,size:number,surface?:THREE.Object3D|null):THREE.BufferGeometry{
  const helper=new THREE.Object3D();helper.up.set(0,Math.abs(normal.y)>.96?0:1,Math.abs(normal.y)>.96?1:0);helper.position.copy(point);helper.lookAt(point.clone().add(normal));
  const mesh=markSurface(surface);
  if(mesh){mesh.updateWorldMatrix(true,false);const decal=new DecalGeometry(mesh,point,helper.rotation,new THREE.Vector3(size,size,depthOf(size)));dropBackFaces(decal,normal);if(decal.getAttribute('position')?.count)return decal;decal.dispose();}
  const quad=new THREE.PlaneGeometry(size,size);helper.updateMatrix();quad.applyMatrix4(helper.matrix);quad.translate(normal.x*.006,normal.y*.006,normal.z*.006);return quad;
}
/** The visible mesh a mark can be cut from. */
export function markSurface(surface?:THREE.Object3D|null):THREE.Mesh|null{
  let found:THREE.Mesh|null=null;surface?.traverseVisible(object=>{if(!found&&object instanceof THREE.Mesh&&!(object instanceof THREE.InstancedMesh)&&object.geometry.getAttribute('normal'))found=object;});return found;
}
/** Nearest point of the surface along the mark's own direction, for a mark that moved or whose rock has just lost a piece. */
export function projectToSurface(point:THREE.Vector3,normal:THREE.Vector3,surface?:THREE.Object3D|null,reach=.7):{point:THREE.Vector3;normal:THREE.Vector3}|null{
  const mesh=markSurface(surface);if(!mesh)return null;mesh.updateWorldMatrix(true,false);
  const hit=new THREE.Raycaster(point.clone().addScaledVector(normal,.35),normal.clone().negate(),0,.35+reach).intersectObject(mesh,false)[0];if(!hit?.face)return null;
  const turned=hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)).normalize();return {point:hit.point.clone(),normal:turned.dot(normal)<0?turned.negate():turned};
}
/** Faces on the far side of a thin edge also fall into the projection box; they would show a mirrored piece of the mark. */
function dropBackFaces(geometry:THREE.BufferGeometry,normal:THREE.Vector3):void{
  const p=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');if(!p||!uv)return;const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),keep:number[]=[],keepUv:number[]=[];
  for(let i=0;i+2<p.count;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);if(b.cross(c).dot(normal)<=0)continue;for(let k=0;k<3;k++){keep.push(p.getX(i+k),p.getY(i+k),p.getZ(i+k));keepUv.push(uv.getX(i+k),uv.getY(i+k));}}
  geometry.deleteAttribute('normal');geometry.setAttribute('position',new THREE.Float32BufferAttribute(keep,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(keepUv,2));geometry.computeBoundingSphere();
}
