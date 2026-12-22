import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {woodRandom} from './woodVisuals';

/** Clusters of small berries that hang from the leaves of a bush on thin stalks. Every cluster starts at a real leaf, so none floats. */
export function berryClusterGeometry(plant:THREE.BufferGeometry,seed:number,clusters=34,detailed=true):THREE.BufferGeometry{
  const rand=woodRandom(seed),position=plant.getAttribute('position'),box=new THREE.Box3().setFromBufferAttribute(position as THREE.BufferAttribute),centre=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),parts:THREE.BufferGeometry[]=[],v=new THREE.Vector3(),point=new THREE.Vector3(),faces=Math.floor((plant.index?.count??position.count)/3),taken:THREE.Vector3[]=[];
  const ripe=new THREE.Color(0x8f0f16),dark=new THREE.Color(0x4a0610),young=new THREE.Color(0xb4581f),stalk=new THREE.Color(0x4a5a26),tone=new THREE.Color();
  const paint=(geometry:THREE.BufferGeometry,color:THREE.Color,crown?:THREE.Vector3,radius=1)=>{const p=geometry.getAttribute('position'),out=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){let k=1;if(crown){k=.72+.36*THREE.MathUtils.clamp((p.getY(i)-crown.y)/radius*.5+.5,0,1);if(p.getY(i)<crown.y-radius*.88)k=.25;}out[i*3]=color.r*k;out[i*3+1]=color.g*k;out[i*3+2]=color.b*k;}geometry.setAttribute('color',new THREE.BufferAttribute(out,3));geometry.deleteAttribute('uv');parts.push(geometry);};
  for(let tries=0;taken.length<clusters&&tries<clusters*40;tries++){
    const corner=Math.floor(rand()*faces)*3;v.set(0,0,0);for(let k=0;k<3;k++)v.add(point.fromBufferAttribute(position,plant.index?plant.index.getX(corner+k):corner+k));v.divideScalar(3);const out=Math.hypot((v.x-centre.x)/size.x,(v.z-centre.z)/size.z)*2,high=(v.y-box.min.y)/size.y;
    // Card corners are transparent: use the middle of a leaf card. Fruit sits on the outer, lit part of the bush, never at the soil and not on the very tips.
    if(high<.3||high>.93||out<.42&&high<.7||taken.some(t=>t.distanceTo(v)<.085))continue;const root=v.clone().lerp(centre,-.03);taken.push(root);
    const count=2+Math.floor(rand()*4),ripeness=rand();
    for(let i=0;i<count;i++){
      const radius=.0155+rand()*.0075,angle=i/count*6.28+rand(),spread=count>2?.026+rand()*.012:.014,drop=.035+rand()*.04,at=root.clone().add(new THREE.Vector3(Math.cos(angle)*spread,-drop,Math.sin(angle)*spread));
      const berry=detailed?new THREE.SphereGeometry(radius,8,6):new THREE.OctahedronGeometry(radius,0);const flat=berry.index?berry:berry;flat.scale(1,1.08,1);flat.translate(at.x,at.y,at.z);tone.copy(ripeness>.86?young:ripe).lerp(dark,rand()*.6);paint(flat.index?flat.toNonIndexed():flat,tone,at,radius);
      if(detailed){const length=root.distanceTo(at),stem=new THREE.CylinderGeometry(.0016,.0016,length,3,1,true);stem.translate(0,length/2,0);stem.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),root.clone().sub(at).normalize()));stem.translate(at.x,at.y,at.z);paint(stem.toNonIndexed(),stalk);}
    }
  }
  const merged=mergeGeometries(parts,false);parts.forEach(part=>part.dispose());if(!merged)throw new Error('Berries could not be merged');merged.computeBoundingBox();merged.computeBoundingSphere();return merged;
}
/** A fuller bush from the authored one: two smaller, turned copies fill its middle and foot, so the ground does not show through. */
export function fullerBush(source:THREE.BufferGeometry):THREE.BufferGeometry{
  const copies=[[0,1,0,0],[2.1,.82,.09,.05],[4.3,.7,-.1,-.06]].map(([turn,scale,x,z])=>{const copy=source.clone();copy.scale(scale!,scale!,scale!);copy.rotateY(turn!);copy.translate(x!,0,z!);return copy;}),merged=mergeGeometries(copies,false);copies.forEach(copy=>copy.dispose());if(!merged)throw new Error('Bush copies could not be merged');merged.computeBoundingBox();merged.computeBoundingSphere();return merged;
}
export function berryMaterial():THREE.MeshPhysicalMaterial{return new THREE.MeshPhysicalMaterial({name:'Berries',vertexColors:true,roughness:.34,clearcoat:.55,clearcoatRoughness:.22});}
