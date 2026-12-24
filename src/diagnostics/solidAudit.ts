import * as THREE from 'three';

export interface SolidGap {name:string;objects:number;samples:number;open:number;/** Drawn points between knee and head with no solid near them. */places:{x:number;y:number;z:number;above:number;size:[number,number,number]}[]}
const SOFT=/ground|terrain|sea|water|sky|cloud|grass|meadow|foliage|leaf|leaves|crown|fern|flower|reed|seaweed|decal|puddle|pool|bird|critter|wildlife|rain|splash|particle|smoke|flame|fire|glow|shadow|impostor|canop|weak spot|mark/i;
/** Test only: compares what is drawn around a point with what the character can bump into. Samples triangles of opaque meshes at heights where a body would meet them. */
export function solidAudit(scene:THREE.Object3D,centre:THREE.Vector3,reach:number,heightAt:(x:number,z:number)=>number,distance:(p:THREE.Vector3)=>number,low=.3,high=1.6,near=.2):SolidGap[]{
  const found=new Map<string,SolidGap>(),matrix=new THREE.Matrix4(),sphere=new THREE.Sphere(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),box=new THREE.Box3(),size=new THREE.Vector3();
  const label=(object:THREE.Object3D)=>{const names:string[]=[];for(let o:THREE.Object3D|null=object;o&&o!==scene;o=o.parent)if(o.name)names.unshift(o.name);return names.slice(-3).join(' / ')||object.type;};
  scene.traverseVisible(object=>{
    if(!(object instanceof THREE.Mesh)||object instanceof THREE.SkinnedMesh)return;const material=(Array.isArray(object.material)?object.material[0]:object.material) as THREE.Material|undefined,geometry=object.geometry as THREE.BufferGeometry,position=geometry.getAttribute('position');
    if(!material||material.transparent||material.alphaTest>0||!position)return;const name=`${label(object)} · ${material.name||material.type}`;if(SOFT.test(name)||SOFT.test(material.name))return;if(!geometry.boundingSphere)geometry.computeBoundingSphere();
    const triangles=Math.floor((geometry.index?.count??position.count)/3),count=object instanceof THREE.InstancedMesh?object.count:1;
    for(let i=0;i<count;i++){
      matrix.copy(object.matrixWorld);if(object instanceof THREE.InstancedMesh){const own=new THREE.Matrix4();object.getMatrixAt(i,own);matrix.multiply(own);}
      sphere.copy(geometry.boundingSphere!).applyMatrix4(matrix);if(sphere.radius<.12||Math.hypot(sphere.center.x-centre.x,sphere.center.z-centre.z)>reach+sphere.radius)continue;
      const wanted=Math.min(triangles,Math.max(90,Math.min(1500,sphere.radius*90))),step=Math.max(1,Math.floor(triangles/wanted));let samples=0,open=0;box.makeEmpty();const misses:THREE.Vector3[]=[];
      for(let t=0;t<triangles;t+=step){const at=(k:number,out:THREE.Vector3)=>out.fromBufferAttribute(position,geometry.index?geometry.index.getX(t*3+k):t*3+k).applyMatrix4(matrix);at(0,a);at(1,b);at(2,c);a.add(b).add(c).multiplyScalar(1/3);
        if(Math.hypot(a.x-centre.x,a.z-centre.z)>reach)continue;const above=a.y-heightAt(a.x,a.z);if(above<low||above>high)continue;samples++;if(distance(a)>near){open++;misses.push(a.clone());}}
      if(samples<2)continue;let entry=found.get(name);if(!entry)found.set(name,entry={name,objects:0,samples:0,open:0,places:[]});entry.objects++;entry.samples+=samples;entry.open+=open;
      if(open&&entry.places.length<6){box.setFromPoints(misses).getSize(size);const p=misses[Math.floor(misses.length/2)]!;entry.places.push({x:p.x,y:p.y,z:p.z,above:p.y-heightAt(p.x,p.z),size:[size.x,size.y,size.z]});}
    }
  });
  return [...found.values()].sort((p,q)=>q.open-p.open);
}
