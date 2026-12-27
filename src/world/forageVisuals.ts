import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {woodRandom} from '../rendering/woodVisuals';

/** Original low-poly plants to gather: a clump of brown forest mushrooms and a tuft of white yarrow. One mesh each, coloured by vertex. */
const paint=(geometry:THREE.BufferGeometry,low:THREE.Color,high:THREE.Color):THREE.BufferGeometry=>{const flat=geometry.index?geometry.toNonIndexed():geometry;if(flat!==geometry)geometry.dispose();flat.computeBoundingBox();const box=flat.boundingBox!,p=flat.getAttribute('position'),out=new Float32Array(p.count*3),tone=new THREE.Color();for(let i=0;i<p.count;i++){tone.copy(low).lerp(high,(p.getY(i)-box.min.y)/Math.max(1e-4,box.max.y-box.min.y));out.set([tone.r,tone.g,tone.b],i*3);}flat.setAttribute('color',new THREE.BufferAttribute(out,3));flat.deleteAttribute('uv');return flat;};
const merge=(parts:THREE.BufferGeometry[]):THREE.BufferGeometry=>{const merged=mergeGeometries(parts,false);parts.forEach(part=>part.dispose());if(!merged)throw new Error('Forage plant could not be merged');merged.computeBoundingBox();merged.computeBoundingSphere();return merged;};
export function mushroomClumpGeometry(seed=11):THREE.BufferGeometry{
  const rand=woodRandom(seed),parts:THREE.BufferGeometry[]=[],stemLow=new THREE.Color(0x8d7a5e),stemHigh=new THREE.Color(0xd9cbb0),under=new THREE.Color(0xb79f77);
  for(let i=0;i<6;i++){
    const size=i===0?1:.45+rand()*.45,angle=i*2.4+rand()*.5,reach=i===0?0:.09+rand()*.09,height=.15*size,lean=new THREE.Euler((rand()-.5)*.35,rand()*6,(rand()-.5)*.35),at=new THREE.Vector3(Math.cos(angle)*reach,-.015,Math.sin(angle)*reach);
    const stem=new THREE.CylinderGeometry(.018*size,.027*size,height,9,2,true);stem.translate(0,height/2,0);
    const r=.078*size,cap=new THREE.LatheGeometry([[.001,.052],[.028,.05],[.055,.037],[.072,.014],[.078,-.004],[.07,-.012]].map(([x,y])=>new THREE.Vector2(x!*size,y!*size)).reverse(),14),gills=new THREE.LatheGeometry([[.07,-.012],[.04,-.002],[.016,.003]].map(([x,y])=>new THREE.Vector2(x!*size,y!*size)).reverse(),14);
    cap.translate(0,height+r*.1,0);gills.translate(0,height+r*.1,0);const brown=new THREE.Color().setHSL(.065+rand()*.02,.5,.2+rand()*.07);
    for(const part of [paint(stem,stemLow,stemHigh),paint(cap,brown.clone().lerp(under,.35),brown),paint(gills,under,under.clone().multiplyScalar(.7))]){part.applyQuaternion(new THREE.Quaternion().setFromEuler(lean));part.translate(at.x,at.y,at.z);parts.push(part);}
  }
  return merge(parts);
}
export function yarrowGeometry(seed=5):THREE.BufferGeometry{
  const rand=woodRandom(seed),parts:THREE.BufferGeometry[]=[],dark=new THREE.Color(0x3f5128),green=new THREE.Color(0x7b8f4c),shade=new THREE.Color(0xb9b59c),white=new THREE.Color(0xf3f0e2);
  for(let i=0;i<8;i++){
    const angle=i*2.4,reach=.03+rand()*.12,height=.36+rand()*.22,foot=new THREE.Vector3(Math.cos(angle)*reach,-.02,Math.sin(angle)*reach),top=foot.clone().add(new THREE.Vector3(Math.cos(angle)*height*.22,height,Math.sin(angle)*height*.22)),turn=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),top.clone().sub(foot).normalize());
    const stem=new THREE.CylinderGeometry(.0035,.006,height,5,1,true);stem.translate(0,height/2,0);stem.applyQuaternion(turn);stem.translate(foot.x,foot.y,foot.z);parts.push(paint(stem,dark,green));
    for(let k=0;k<5;k++){const t=.12+k*.15,length=.13*(1-t*.6),leaf=new THREE.BufferGeometry();leaf.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, length*.55,.03,.016, length,.012,0, 0,0,0, length,.012,0, length*.55,.03,-.016],3));leaf.computeVertexNormals();leaf.rotateY(rand()*6.28);const p=foot.clone().lerp(top,t);leaf.translate(p.x,p.y,p.z);parts.push(paint(leaf,dark,green));}
    for(let k=0;k<11;k++){const a=k*2.4,d=.0165*Math.sqrt(k),flower=new THREE.IcosahedronGeometry(.011+rand()*.004,0);flower.scale(1,.55,1);flower.translate(top.x+Math.cos(a)*d,top.y+.008-d*.12+rand()*.004,top.z+Math.sin(a)*d);parts.push(paint(flower,shade,white));}
  }
  return merge(parts);
}
/** A few loose stones or pieces of ore of different size, half sunk into the ground. */
export function looseStonesGeometry(seed:number,ore=false):THREE.BufferGeometry{
  const rand=woodRandom(seed),parts:THREE.BufferGeometry[]=[],n=ore?4:5;
  for(let i=0;i<n;i++){
    const size=(i===0?.115:.045+rand()*.05)*(ore?.9:1),stone=new THREE.IcosahedronGeometry(size,1),p=stone.getAttribute('position'),wave=[rand()*6,rand()*6,rand()*6],v=new THREE.Vector3();
    for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k);const d=v.clone().normalize(),bump=1+.13*Math.sin(d.x*4+wave[0]!)+.12*Math.sin(d.y*5+wave[1]!)+.1*Math.sin(d.z*5+wave[2]!);p.setXYZ(k,v.x*bump*1.15,v.y*bump*.72,v.z*bump);}
    stone.computeVertexNormals();stone.rotateY(rand()*6.28);const a=i*2.3+rand(),reach=i===0?0:.13+rand()*.13;stone.translate(Math.cos(a)*reach,size*.38,Math.sin(a)*reach);
    const tone=new THREE.Color().setHSL(ore?.045+rand()*.02:.09,ore?.42:.07,(ore?.27:.42)+rand()*.13,THREE.SRGBColorSpace);parts.push(paint(stone,tone.clone().multiplyScalar(.62),tone));
    if(ore)for(let k=0;k<2;k++){const vein=new THREE.IcosahedronGeometry(size*.34,0),b=rand()*6.28;vein.scale(1,.5,.7);vein.translate(Math.cos(a)*reach+Math.cos(b)*size*.7,size*(.55+rand()*.25),Math.sin(a)*reach+Math.sin(b)*size*.62);const rust=new THREE.Color(0xb9713f);parts.push(paint(vein,rust.clone().multiplyScalar(.7),rust));}
  }
  return merge(parts);
}
/** Dry branches that fell from a tree: bent, forked and broken at the ends. */
export function branchesGeometry(seed:number):THREE.BufferGeometry{
  const rand=woodRandom(seed),parts:THREE.BufferGeometry[]=[];
  const limb=(from:THREE.Vector3,turn:number,length:number,thick:number)=>{
    const points=[0,.35,.7,1].map((t,i)=>from.clone().add(new THREE.Vector3(Math.cos(turn)*length*t+(i%3?(rand()-.5)*.07:0),i%3?rand()*.035:0,Math.sin(turn)*length*t+(i%3?(rand()-.5)*.07:0)))),tube=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),6,thick,6,false),p=tube.getAttribute('position'),v=new THREE.Vector3(),c=new THREE.Vector3();
    for(let ring=0;ring<=6;ring++){c.set(0,0,0);for(let k=0;k<6;k++)c.add(v.fromBufferAttribute(p,ring*7+k));c.multiplyScalar(1/6);const slim=1-ring/6*.5;for(let k=0;k<=6;k++){v.fromBufferAttribute(p,ring*7+k).sub(c).multiplyScalar(slim).add(c);p.setXYZ(ring*7+k,v.x,v.y,v.z);}}
    tube.computeVertexNormals();const bark=new THREE.Color().setHSL(.075+rand()*.02,.28,.3+rand()*.1,THREE.SRGBColorSpace);parts.push(paint(tube,bark.clone().multiplyScalar(.6),bark));return points[2]!;
  };
  for(let i=0;i<4;i++){const a=i*.55+rand()*.4+(i%2?Math.PI:0),length=.7+rand()*.45,start=new THREE.Vector3(-Math.cos(a)*length*.5+(rand()-.5)*.16,.022+i*.012,-Math.sin(a)*length*.5+(rand()-.5)*.16),fork=limb(start,a,length,.021+rand()*.01);limb(fork,a+(rand()<.5?.7:-.7),length*.38,.009);}
  return merge(parts);
}
/** Water mint of the banks: leafy upright stems with small lilac heads. */
export function mintGeometry(seed=9):THREE.BufferGeometry{
  const rand=woodRandom(seed),parts:THREE.BufferGeometry[]=[],dark=new THREE.Color(0x2f4a2a),green=new THREE.Color(0x6f9a52),lilac=new THREE.Color(0xa98cc4),pale=new THREE.Color(0xd2c0e2);
  for(let i=0;i<11;i++){
    const angle=i*2.4,reach=.03+rand()*.17,height=.24+rand()*.18,foot=new THREE.Vector3(Math.cos(angle)*reach,-.02,Math.sin(angle)*reach),top=foot.clone().add(new THREE.Vector3(Math.cos(angle)*height*.16,height,Math.sin(angle)*height*.16)),turn=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),top.clone().sub(foot).normalize());
    const stem=new THREE.CylinderGeometry(.004,.006,height,5,1,true);stem.translate(0,height/2,0);stem.applyQuaternion(turn);stem.translate(foot.x,foot.y,foot.z);parts.push(paint(stem,dark,green));
    for(let k=0;k<5;k++){const t=.2+k*.17,size=.085*(1.15-t*.55),p=foot.clone().lerp(top,t);for(const side of [0,Math.PI]){const leaf=new THREE.BufferGeometry();leaf.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, size*.5,.016,size*.34, size*.5,.008,-size*.34, size*.5,.016,size*.34, size*1.05,-.006,0, size*.5,.008,-size*.34],3));leaf.computeVertexNormals();leaf.rotateY(side+k*Math.PI/2+angle);leaf.translate(p.x,p.y,p.z);parts.push(paint(leaf,dark.clone().lerp(green,.35),green));}}
    if(i%2===0){const head=new THREE.IcosahedronGeometry(.02,1);head.scale(1,1.15,1);head.translate(top.x,top.y+.012,top.z);parts.push(paint(head,lilac,pale));}
  }
  return merge(parts);
}
export const forageMaterial=():THREE.MeshStandardMaterial=>new THREE.MeshStandardMaterial({name:'Forage plants',vertexColors:true,roughness:.82,side:THREE.DoubleSide});
