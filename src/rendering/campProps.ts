import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {propMaterial,type PackedPair} from './envArt/worldArtMaterials';

/** Driftwood pickups and rain collectors of the ordinary world. Built in code, dressed with the texture pairs the V4 stations already use. */
type Shade=(position:THREE.Vector3,part:number)=>number;
const random=(seed:number)=>{let state=(seed*2654435761)>>>0||1;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};};
/** COLOR_0 follows the V4 convention: half range, .5 is the unchanged surface. */
function shade(geometry:THREE.BufferGeometry,value:Shade,part=0):THREE.BufferGeometry{
  const flat=geometry.index?geometry.toNonIndexed():geometry;if(flat!==geometry)geometry.dispose();const p=flat.getAttribute('position'),color=new Float32Array(p.count*3),v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){const c=value(v.fromBufferAttribute(p,i),part);color[i*3]=color[i*3+1]=color[i*3+2]=c;}
  flat.setAttribute('color',new THREE.BufferAttribute(color,3));return flat;
}
function join(parts:THREE.BufferGeometry[]):THREE.BufferGeometry{const merged=mergeGeometries(parts,false);parts.forEach(part=>part.dispose());if(!merged)throw new Error('Prop parts could not be merged');merged.computeBoundingBox();merged.computeBoundingSphere();return merged;}

/** A bent, tapering branch with a splintered end: rings along a curve, UVs in metres. */
function limb(points:THREE.Vector3[],radius:(t:number)=>number,rings:number,sides:number,rand:()=>number):THREE.BufferGeometry{
  const curve=new THREE.CatmullRomCurve3(points),length=curve.getLength(),frames=curve.computeFrenetFrames(rings,false),position:number[]=[],uv:number[]=[],index:number[]=[],lobes=Array.from({length:sides},()=>.86+rand()*.28),p=new THREE.Vector3(),n=new THREE.Vector3();
  for(let i=0;i<=rings;i++){
    const t=i/rings;curve.getPointAt(t,p);const swell=.93+rand()*.14;
    for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2,r=radius(t)*swell*lobes[j%sides]!,tip=i===rings||i===0?(lobes[(j*3+i)%sides]!-1)*radius(t)*1.6:0;n.copy(frames.normals[i]!).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i]!,Math.sin(a));position.push(p.x+n.x*r+frames.tangents[i]!.x*tip,p.y+n.y*r+frames.tangents[i]!.y*tip,p.z+n.z*r+frames.tangents[i]!.z*tip);uv.push(j/sides*Math.max(.25,radius(.3)*6.28),t*length);}
  }
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;index.push(a,a+1,b,b,a+1,b+1);}
  for(const end of [0,rings]){curve.getPointAt(end/rings,p);const centre=position.length/3,start=end*(sides+1);position.push(p.x,p.y,p.z);uv.push(.1,.1);for(let j=0;j<sides;j++)index.push(...(end?[start+j,start+j+1,centre]:[start+j+1,start+j,centre]));}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(index);geometry.computeVertexNormals();return geometry;
}
export const DRIFTWOOD_VARIANTS=3;
/** Washed-up wood: one heavy bent log with a forked root end and two loose branches resting on it. Fits the old 1.5 m pile. */
export function driftwoodGeometry(variant:number):THREE.BufferGeometry{
  const rand=random(variant*31+7),bow=(rand()-.5)*.22,V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z),parts:THREE.BufferGeometry[]=[];
  const wood=(points:THREE.Vector3[],from:number,to:number,rings:number,sides:number,tone:number)=>parts.push(shade(limb(points,t=>THREE.MathUtils.lerp(from,to,t**.8),rings,sides,rand),v=>tone*(.72+.28*THREE.MathUtils.smoothstep(v.y,-.02,.16))));
  wood([V(-.78,.10,.02),V(-.3,.13,bow),V(.25,.12,bow*.8),V(.8,.16,-.05)],.135,.075,9,9,.62);
  wood([V(-.6,.12,.02),V(-.86,.22,.12),V(-.98,.36,.17)],.075,.022,4,6,.6);
  wood([V(-.62,.09,-.02),V(-.84,.09,-.17),V(-.99,.05,-.24)],.07,.02,4,6,.57);
  wood([V(.2,.15,bow*.8),V(.33,.27,.13),V(.37,.4,.19)],.036,.012,3,5,.6);
  wood([V(-.55,.05,.31+rand()*.05),V(0,.075,.25),V(.62,.06,.37+rand()*.06)],.062,.03,7,7,.7);
  wood([V(-.42,.29,-.2),V(.02,.265,.03),V(.5,.07,.3)],.045,.018,6,6,.75);
  return join(parts);
}

const HEIGHT=.88,RADIUS=.43,LEVEL=.74;
/** Stave radius at a height: a cooper's belly that stays inside the unchanged collision box. */
const belly=(y:number)=>.365+.055*Math.sin(Math.PI*THREE.MathUtils.clamp(y/HEIGHT,0,1));
/** Coopered rain barrel: separate worn staves, iron hoops with rivets, stones at the foot and an open, dark inside. */
export function rainCollectorGeometry():{wood:THREE.BufferGeometry;iron:THREE.BufferGeometry;stone:THREE.BufferGeometry;water:THREE.BufferGeometry}{
  const rand=random(91),wood:THREE.BufferGeometry[]=[],iron:THREE.BufferGeometry[]=[],stone:THREE.BufferGeometry[]=[],staves=18,rows=6;
  for(let s=0;s<staves;s++){
    const a0=(s+.025)/staves*Math.PI*2,a1=(s+.975)/staves*Math.PI*2,top=HEIGHT-rand()*.035,out=(rand()-.5)*.008,tone=.42+rand()*.2,position:number[]=[],uv:number[]=[],index:number[]=[],shift=rand()*3;
    const point=(a:number,r:number,y:number,u:number)=>{position.push(Math.cos(a)*r,y,Math.sin(a)*r);uv.push(u+shift,y+shift);};
    // Cross-section of a stave: outer left, rounded middle, outer right, inner right, inner left.
    for(let i=0;i<=rows;i++){const y=top*i/rows,r=belly(y)+out,m=(a0+a1)/2;point(a0,r-.006,y,0);point(m,r+.004,y,.07);point(a1,r-.006,y,.14);point(a1,r-.034,y,.17);point(a0,r-.034,y,.31);}
    for(let i=0;i<rows;i++)for(let j=0;j<5;j++){const a=i*5+j,b=i*5+(j+1)%5,c=a+5,d=b+5;index.push(a,c,b,b,c,d);}
    const e=rows*5;index.push(e,e+4,e+1,e+1,e+4,e+3,e+1,e+3,e+2);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(index);
    // Damp and algae-dark near the ground, dark inside below the rim, bleached at the top.
    const flat=shade(geometry,v=>{const r=Math.hypot(v.x,v.z),inside=r<belly(v.y)-.02;return tone*(inside?.5:1)*(.55+.45*THREE.MathUtils.smoothstep(v.y,0,.3))*(1+.18*THREE.MathUtils.smoothstep(v.y,.7,.88));});flat.computeVertexNormals();wood.push(flat);
  }
  const floor=new THREE.CircleGeometry(.35,18);floor.rotateX(-Math.PI/2);floor.translate(0,.3,0);wood.push(shade(floor,()=>.12));
  for(const [y,width] of [[.1,.05],[.27,.04],[.62,.04],[.79,.05]] as const){
    const hoop=new THREE.CylinderGeometry(belly(y+width/2)+.009,belly(y-width/2)+.009,width,28,1,true),tone=.4+rand()*.14;hoop.translate(0,y,0);const h=hoop.getAttribute('uv');for(let i=0;i<h.count;i++)h.setXY(i,h.getX(i)*2.6,h.getY(i)*width+y);iron.push(shade(hoop,v=>tone*(.86+.14*Math.sin(v.x*41+v.z*29))));
    const lip=new THREE.TorusGeometry(belly(y)+.008,.005,4,28);lip.rotateX(Math.PI/2);lip.translate(0,y+width/2,0);iron.push(shade(lip,()=>tone*1.2));
    const a=rand()*6.28;for(const d of [-.035,.035]){const rivet=new THREE.SphereGeometry(.011,6,4);rivet.translate(Math.cos(a+d)*(belly(y)+.011),y,Math.sin(a+d)*(belly(y)+.011));iron.push(shade(rivet,()=>.62));}
  }
  for(let i=0;i<7;i++){const a=i/7*6.28+rand()*.5,size=.055+rand()*.055,rock=new THREE.IcosahedronGeometry(size,1),p=rock.getAttribute('position');for(let k=0;k<p.count;k++){const w=.86+.2*Math.sin(p.getX(k)*47+i)*Math.cos(p.getZ(k)*39+i*2);p.setXYZ(k,p.getX(k)*w*1.25,p.getY(k)*w*.75,p.getZ(k)*w);}rock.rotateY(rand()*6);rock.translate(Math.cos(a)*(RADIUS-.01),size*.28,Math.sin(a)*(RADIUS-.01));rock.computeVertexNormals();stone.push(shade(rock,v=>.34+.2*THREE.MathUtils.smoothstep(v.y,-.01,.08)));}
  const water=new THREE.CircleGeometry(belly(LEVEL)-.028,28);water.rotateX(-Math.PI/2);water.translate(0,LEVEL,0);
  return {wood:join(wood),iron:join(iron),stone:join(stone),water};
}
/** Still dark water that shows the bottom at the middle and the sky at the edge; small rings run over it, more of them in rain. */
export function barrelWaterMaterial(time:{value:number},wetness:{value:number}):THREE.MeshStandardMaterial{
  const material=new THREE.MeshStandardMaterial({name:'Rain collector water',color:0x24352f,roughness:.06,metalness:0,transparent:true,opacity:.9});
  material.onBeforeCompile=shader=>{
    shader.uniforms.bwTime=time;shader.uniforms.bwWet=wetness;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBarrel;varying float vBarrelSeed;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBarrel=position;vBarrelSeed=modelMatrix[3].x*.37+modelMatrix[3].z*.71;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vBarrel;varying float vBarrelSeed;uniform float bwTime;uniform float bwWet;
vec2 bwRing(float k){float c=bwTime*(.32+.05*k)+k*.37+vBarrelSeed,n=floor(c),f=fract(c);vec2 o=(fract(sin(vec2(n*12.98+k*7.3,n*78.23+k*3.1))*43758.5)-.5)*.5;vec2 d=vBarrel.xz-o;float r=length(d),w=(r-f*.42)*70.;return d/max(r,.001)*cos(w)*exp(-w*w*.045)*(1.-f)*.16*mix(k<1.?.35:0.,1.,bwWet);}`)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nvec2 bwTilt=bwRing(0.)+bwRing(1.)+bwRing(2.)+vec2(sin(vBarrel.x*23.+bwTime*1.3+vBarrelSeed),cos(vBarrel.z*19.-bwTime*1.1))*.012;normal=normalize(normal+(viewMatrix*vec4(bwTilt.x,0.,bwTilt.y,0.)).xyz);')
      .replace('#include <opaque_fragment>','float bwEdge=smoothstep(.27,.385,length(vBarrel.xz));outgoingLight*=mix(1.,.62,bwEdge);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey=()=>'tideland-barrel-water';return material;
}
/** The few stones around a barrel wear the world's own rock surface; a texture pair of their own would cost 2.7 MB. */
export type CampPairs=Record<'wood'|'steel',PackedPair>&{stone:THREE.Material};
export function rainCollector(pairs:CampPairs,time:{value:number},wetness:{value:number}):()=>THREE.Group{
  const shape=rainCollectorGeometry(),wood=propMaterial('wood',pairs.wood,wetness),iron=propMaterial('steel',pairs.steel,wetness),stone=pairs.stone,water=barrelWaterMaterial(time,wetness);iron.color.multiply(new THREE.Color(.62,.5,.42));
  return()=>{const group=new THREE.Group();for(const [name,geometry,material] of [['staves',shape.wood,wood],['hoops',shape.iron,iron],['stones',shape.stone,stone],['water',shape.water,water]] as const){const mesh=new THREE.Mesh(geometry,material);mesh.name=`Rain collector ${name}`;mesh.castShadow=name==='staves';mesh.receiveShadow=true;group.add(mesh);}return group;};
}
