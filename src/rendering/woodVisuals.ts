import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {surfaceMaterial,type PackedPair} from './envArt/worldArtMaterials';

/**
 * Loose wood of the island: pickups, stranded branches and fallen logs. Built in code: crooked, tapering limbs with ridges, knots and branch
 * stubs; broken ends splinter and show pale heartwood with growth rings drawn by the shader. COLOR_0 follows the V4 half-range convention.
 */
export type WoodEnd='broken'|'worn'|'taper';
export interface WoodDetail {rings:number;sides:number}
interface Limb {points:THREE.Vector3[];from:number;to:number;tone:number;start?:WoodEnd;end?:WoodEnd;knots?:number}
export const woodRandom=(seed:number)=>{let state=(seed*2654435761)>>>0||1;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};};

/** Repeats of the bark pattern per metre: thin wood shows finer plates than a standing trunk. */
const GRAIN=2.1;
function limb(shape:Limb,detail:WoodDetail,rand:()=>number,length=0):THREE.BufferGeometry{
  const curve=new THREE.CatmullRomCurve3(shape.points),total=length||curve.getLength(),{rings,sides}=detail,frames=curve.computeFrenetFrames(rings,false);
  const position:number[]=[],uv:number[]=[],color:number[]=[],cut:number[]=[],face:number[]=[],index:number[]=[],p=new THREE.Vector3(),n=new THREE.Vector3();
  const phase=[rand()*6.28,rand()*6.28,rand()*6.28],twist=(rand()-.5)*1.6,knots=Array.from({length:shape.knots??0},()=>({t:.12+rand()*.76,a:rand()*6.28,size:.55+rand()*.5}));
  const radius=(t:number)=>THREE.MathUtils.lerp(shape.from,shape.to,t**.85);
  const outline=(t:number,a:number)=>{let r=1+.09*Math.sin(a*2+phase[0]!+t*2.1)+.055*Math.sin(a*3+phase[1]!-t*3.7)+.03*Math.sin(a*7+phase[2]!+t*9)+.05*Math.sin(t*11+phase[1]!)*Math.sin(a+phase[0]!);for(const knot of knots){const base=radius(knot.t),dt=(t-knot.t)*total/(base*knot.size),da=Math.atan2(Math.sin(a-knot.a),Math.cos(a-knot.a))/knot.size;r+=.34*Math.exp(-(dt*dt+da*da)*2.2)-.16*Math.exp(-(dt*dt+da*da)*14);}return r;};
  const push=(at:THREE.Vector3,u:number,v:number,shade:number,isCut:number,x=0,y=0)=>{position.push(at.x,at.y,at.z);uv.push(u,v);color.push(shade,shade,shade);cut.push(isCut);face.push(x,y);};
  for(let i=0;i<=rings;i++){
    const t=i/rings;curve.getPointAt(t,p);const base=radius(t);
    for(let j=0;j<=sides;j++){const a=(j%sides)/sides*Math.PI*2+t*twist,r=base*outline(t,a),at=n.copy(frames.normals[i]!).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i]!,Math.sin(a));
      let near=9;for(const knot of knots){const dt=(t-knot.t)*total/radius(knot.t),da=Math.atan2(Math.sin(a-knot.a),Math.cos(a-knot.a));near=Math.min(near,Math.hypot(dt,da)/knot.size);}
      const under=THREE.MathUtils.clamp(at.y*.5+.5,0,1),shade=shape.tone*(.62+.38*under)*(near<.42?.5:1);push(at.clone().multiplyScalar(r).add(p),j/sides*Math.max(1,Math.round(shape.from*6.28*GRAIN)),t*total*GRAIN,shade,0);}
  }
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;index.push(a,a+1,b,b,a+1,b+1);}
  for(const [at,kind] of [[0,shape.start??'worn'],[rings,shape.end??'worn']] as const){
    // End faces: rim, two inner rings and a pith. A broken end pulls splinters out of the plane, a worn one is only a little uneven.
    const sign=at?1:-1,t=at/rings,base=radius(t),tangent=frames.tangents[at]!,jag=kind==='broken'?1.25:kind==='worn'?.16:.05,lean=rand()*6.28,rows=[1,.74,.4];curve.getPointAt(t,p);const first=position.length/3;
    const splinter=Array.from({length:sides},(_,j)=>rand()*.7+.5*Math.max(0,Math.cos(j/sides*6.28-lean)));
    rows.forEach((row,k)=>{for(let j=0;j<=sides;j++){const m=j%sides,a=m/sides*Math.PI*2+t*twist,r=base*outline(t,a)*row,lift=base*jag*splinter[(m*(k+1)+k*3)%sides]!*(k===0?.55:k===1?1:.75);const out=n.copy(frames.normals[at]!).multiplyScalar(Math.cos(a)*r).addScaledVector(frames.binormals[at]!,Math.sin(a)*r);
      push(out.add(p).addScaledVector(tangent,sign*(lift-(k===0?.004:0))),j/sides,row,k===0?.42:.52+rand()*.08,k===0?.6:1,Math.cos(a)*r,Math.sin(a)*r);}});
    // Meet the bark: its last ring follows the rim, so there is no slit between bark and break.
    for(let j=0;j<=sides;j++){const from=(first+j)*3,to=(at*(sides+1)+j)*3;for(let c=0;c<3;c++)position[to+c]=position[from+c]!;}
    const centre=position.length/3;push(p.clone().addScaledVector(tangent,sign*base*jag*.6),.5,.5,.5,1);
    const tri=(a:number,b:number,c:number)=>sign>0?index.push(a,b,c):index.push(a,c,b);
    for(let k=0;k<rows.length-1;k++)for(let j=0;j<sides;j++){const a=first+k*(sides+1)+j,b=a+sides+1;tri(a,a+1,b);tri(b,a+1,b+1);}
    const last=first+(rows.length-1)*(sides+1);for(let j=0;j<sides;j++)tri(last+j,last+j+1,centre);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));geometry.setAttribute('cut',new THREE.Float32BufferAttribute(cut,1));geometry.setAttribute('face',new THREE.Float32BufferAttribute(face,2));geometry.setIndex(index);geometry.computeVertexNormals();
  // The first and last column share a place: give them one normal, otherwise a seam runs along the whole log.
  const normal=geometry.getAttribute('normal');for(let i=0;i<=rings;i++){const a=i*(sides+1),b=a+sides;n.set(normal.getX(a)+normal.getX(b),normal.getY(a)+normal.getY(b),normal.getZ(a)+normal.getZ(b)).normalize();normal.setXYZ(a,n.x,n.y,n.z);normal.setXYZ(b,n.x,n.y,n.z);}
  return geometry;
}
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
function build(limbs:readonly Limb[],detail:WoodDetail,seed:number):THREE.BufferGeometry{
  // Side branches need fewer rings than the trunk; every limb has its own random row, so all details share one shape.
  const parts=limbs.map((shape,i)=>{const share=Math.max(.34,Math.min(1,shape.from/limbs[0]!.from));return limb(shape,{rings:Math.max(3,Math.round(detail.rings*(i?.3+share*.4:1))),sides:Math.max(5,Math.round(detail.sides*(i?.45+share*.4:1)))},woodRandom(seed*37+i*11+3));});
  const merged=mergeGeometries(parts,false);parts.forEach(part=>part.dispose());if(!merged)throw new Error('Wood parts could not be merged');merged.computeBoundingBox();merged.computeBoundingSphere();return merged;
}
export const WOOD_NEAR:WoodDetail={rings:26,sides:18},WOOD_MIDDLE:WoodDetail={rings:10,sides:9},WOOD_FAR:WoodDetail={rings:4,sides:6};
export const DRIFTWOOD_VARIANTS=3;
/** A pickup worth 60 wood: a snapped piece of trunk or thick bough with a few loose branches. Fits the old 1.5 m pile. */
export function driftwoodGeometry(variant:number,detail:WoodDetail=WOOD_MIDDLE):THREE.BufferGeometry{
  const rand=woodRandom(variant*31+7),bow=(rand()-.5)*.16;
  const shapes:Limb[][]=[
    [{points:[V(-.74,.105,.03),V(-.28,.125,bow),V(.26,.115,bow*.8),V(.76,.12,-.04)],from:.142,to:.108,tone:.56,start:'broken',end:'worn',knots:4},
      {points:[V(.18,.2,.02),V(.26,.32,.09),V(.29,.41,.13)],from:.042,to:.026,tone:.52,end:'broken'},
      {points:[V(-.66,.045,.33),V(-.08,.07,.27),V(.54,.045,.37)],from:.052,to:.026,tone:.6,start:'broken',end:'taper',knots:2},
      {points:[V(-.36,.26,-.24),V(.03,.265,.02),V(.42,.09,.29)],from:.036,to:.014,tone:.62,end:'taper',knots:1}],
    [{points:[V(-.78,.085,-.1),V(-.3,.13,.02),V(.2,.10,.03),V(.72,.13,-.12)],from:.115,to:.082,tone:.58,start:'worn',end:'broken',knots:3},
      {points:[V(-.7,.075,.2),V(-.1,.085,.25),V(.62,.07,.2)],from:.085,to:.062,tone:.54,start:'broken',end:'worn',knots:3},
      {points:[V(-.42,.23,.12),V(.1,.225,.08),V(.66,.21,.02)],from:.064,to:.034,tone:.6,start:'worn',end:'broken',knots:2},
      {points:[V(-.1,.03,-.34),V(.3,.045,-.28),V(.7,.025,-.33)],from:.03,to:.01,tone:.6,end:'taper'}],
    [{points:[V(-.7,.10,-.04),V(-.22,.115,.05),V(.24,.14,.02),V(.62,.2,-.1)],from:.132,to:.074,tone:.55,start:'worn',end:'broken',knots:3},
      {points:[V(.2,.15,.03),V(.46,.19,.16),V(.72,.17,.33)],from:.066,to:.03,tone:.55,end:'broken',knots:1},
      {points:[V(-.5,.18,-.06),V(-.6,.28,-.16),V(-.63,.35,-.23)],from:.034,to:.02,tone:.5,end:'broken'},
      {points:[V(-.56,.035,.36),V(.02,.055,.32),V(.44,.03,.44)],from:.042,to:.017,tone:.62,start:'broken',end:'taper',knots:2}],
  ];
  return build(shapes[variant%3]!,detail,variant+1);
}
/** One stranded branch, 1.9 m along X, bleached and worn, with a fork. */
export function strandedBranchGeometry(detail:WoodDetail):THREE.BufferGeometry{
  return build([{points:[V(-.95,.05,.05),V(-.4,.075,-.05),V(.2,.06,.04),V(.93,.085,-.06)],from:.092,to:.04,tone:.66,start:'broken',end:'worn',knots:3},{points:[V(-.12,.08,0),V(.16,.13,.18),V(.4,.11,.36)],from:.046,to:.014,tone:.66,end:'taper',knots:1},{points:[V(.34,.08,0),V(.46,.17,-.1),V(.52,.22,-.18)],from:.028,to:.014,tone:.62,end:'broken'}],detail,17);
}
/** A log fallen long ago, 2.45 m along Z like the shape it replaces, with a splintered butt and broken branch stubs. */
export function fallenTrunkGeometry(detail:WoodDetail):THREE.BufferGeometry{
  return build([{points:[V(.02,0,-1.2),V(-.05,.02,-.4),V(.05,0,.4),V(-.02,.03,1.2)],from:.195,to:.13,tone:.5,start:'broken',end:'worn',knots:5},{points:[V(.05,.1,-.4),V(.2,.22,-.33),V(.29,.33,-.24)],from:.058,to:.032,tone:.5,end:'broken'},{points:[V(-.06,.08,.42),V(-.2,.17,.52),V(-.27,.29,.56)],from:.046,to:.024,tone:.5,end:'broken'}],detail,29);
}
/** Bark or bleached wood with pale, ringed breaks. */
export function looseWoodMaterial(name:string,pair:PackedPair,wetness:{value:number},look:{tint?:number;heart?:number;normal?:number;light?:number}={}):THREE.MeshStandardMaterial{
  const material=surfaceMaterial(name,pair,{gain:2,normal:look.normal??1.25,wet:wetness}),previous=material.onBeforeCompile,key=material.customProgramCacheKey;if(look.tint!==undefined)material.color.multiply(new THREE.Color(look.tint)).multiplyScalar(look.light??1);
  material.onBeforeCompile=function(shader,renderer){
    Reflect.apply(previous,this,[shader,renderer]);shader.uniforms.wdHeart={value:new THREE.Color(look.heart??0xb98d58)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float cut;attribute vec2 face;varying float vCut;varying vec2 vFace;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCut=cut;vFace=face;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vCut;varying vec2 vFace;uniform vec3 wdHeart;')
      .replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
if(vCut>.01){float wdR=length(vFace+vec2(.006,-.004)),wdA=atan(vFace.y,vFace.x),wdRing=.5+.5*sin((wdR+.0016*sin(wdA*3.+wdR*90.)+.0009*sin(wdA*8.))*760.);float wdFine=1.-smoothstep(.35,1.1,fwidth(wdR)*760./3.14);
float wdCrack=smoothstep(.965,1.,sin(wdA*5.+sin(wdA*2.)*2.))*smoothstep(.008,.03,wdR);vec3 wdTone=wdHeart*(.8+.32*mix(.5,wdRing,wdFine))*mix(1.12,.78,smoothstep(.015,.11,wdR))*(1.-wdCrack*.6)*(.75+.5*dot(diffuseColor.rgb,vec3(.33)));
diffuseColor.rgb=mix(diffuseColor.rgb,wdTone*vColor.rgb*2.,smoothstep(.62,.9,vCut));}`);
  };
  material.customProgramCacheKey=()=>`${key.call(material)}|loose-wood`;return material;
}
