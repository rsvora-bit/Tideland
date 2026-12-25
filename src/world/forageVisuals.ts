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
export const forageMaterial=():THREE.MeshStandardMaterial=>new THREE.MeshStandardMaterial({name:'Forage plants',vertexColors:true,roughness:.82,side:THREE.DoubleSide});
