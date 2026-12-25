import * as THREE from 'three';

/**
 * Aiming surface of a tree: the drawn bark within reach of the player, without long branches. An aim ray then lands on the
 * trunk that is visible, and the weak-spot mark lies on the bark instead of on a wider invisible cylinder.
 */
export function trunkHitGeometry(trunk:THREE.BufferGeometry,maxHeight=4.5,maxRadius=.75):THREE.BufferGeometry{
  const position=trunk.getAttribute('position'),index=trunk.index,count=index?index.count:position.count,out:number[]=[];
  const at=(i:number)=>index?index.getX(i):i,inside=(i:number)=>position.getY(i)<=maxHeight&&Math.hypot(position.getX(i),position.getZ(i))<=maxRadius;
  // A long trunk segment starts below the limit and ends above it: keep a triangle when any corner is within reach and all are near the axis.
  const near=(i:number)=>Math.hypot(position.getX(i),position.getZ(i))<=maxRadius;
  for(let t=0;t+2<count;t+=3){const a=at(t),b=at(t+1),c=at(t+2);if((inside(a)||inside(b)||inside(c))&&near(a)&&near(b)&&near(c))for(const i of [a,b,c])out.push(position.getX(i),position.getY(i),position.getZ(i));}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(out,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();return geometry;
}
