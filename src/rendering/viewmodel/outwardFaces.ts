import * as THREE from 'three';

/** Signed volume of a closed mesh: negative when its triangles are wound inwards. */
export function signedVolume(geometry:THREE.BufferGeometry):number{
  const position=geometry.getAttribute('position'),index=geometry.index,count=index?.count??position.count,at=(i:number)=>index?index.getX(i):i,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();let volume=0;
  for(let i=0;i<count;i+=3){a.fromBufferAttribute(position,at(i));b.fromBufferAttribute(position,at(i+1));c.fromBufferAttribute(position,at(i+2));volume+=a.dot(b.cross(c))/6;}
  return volume;
}

/** Turn a closed mesh that was exported inside out the right way round. Returns whether it had to. */
export function faceOutwards(geometry:THREE.BufferGeometry):boolean{
  if(signedVolume(geometry)>=0||!geometry.index)return false;
  const index=geometry.index,normal=geometry.getAttribute('normal');
  for(let i=0;i<index.count;i+=3){const second=index.getX(i+1);index.setX(i+1,index.getX(i+2));index.setX(i+2,second);}
  for(let i=0;i<(normal?.count??0);i++)normal.setXYZ(i,-normal.getX(i),-normal.getY(i),-normal.getZ(i));
  index.needsUpdate=true;if(normal)normal.needsUpdate=true;return true;
}
