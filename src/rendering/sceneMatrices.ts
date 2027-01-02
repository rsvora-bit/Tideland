import * as THREE from 'three';

type Tracked=THREE.Object3D&{still?:Float64Array};
const plain=THREE.Object3D.prototype.updateMatrixWorld;
/** Has the object moved since its matrix was made? Remembers where it is now. */
function moved(o:Tracked):boolean{
  const {position:p,quaternion:q,scale:s,matrix:{elements:e}}=o;let c=o.still;if(!c)c=o.still=new Float64Array(10).fill(NaN);
  if(c[0]===p.x&&c[1]===p.y&&c[2]===p.z&&c[3]===q.x&&c[4]===q.y&&c[5]===q.z&&c[6]===q.w&&c[7]===s.x&&c[8]===s.y&&c[9]===s.z&&/* nobody else has written the matrix */e[12]===p.x&&e[13]===p.y&&e[14]===p.z)return false;
  c[0]=p.x;c[1]=p.y;c[2]=p.z;c[3]=q.x;c[4]=q.y;c[5]=q.z;c[6]=q.w;c[7]=s.x;c[8]=s.y;c[9]=s.z;return true;
}
/** Hidden things take turns: each of them is looked at once in this many frames, so whoever asks for its place is never far off. */
const TURN=16;
let frame=0;
/** Is this a single mesh the picture never shows: a box that catches the look of the player? It takes turns as well. */
function unseen(o:THREE.Object3D):boolean{const m=o as THREE.Mesh;return m.isMesh&&!m.children.length&&!Array.isArray(m.material)&&!m.material.visible;}
function update(o:Tracked,force:boolean,all:boolean):void{
  // Kinds with work of their own, such as skinned meshes and cameras, do it as they always did.
  if(o.updateMatrixWorld!==plain){o.updateMatrixWorld(force);return;}
  if(o.matrixAutoUpdate&&moved(o))o.updateMatrix();
  if(o.matrixWorldNeedsUpdate||force){if(o.matrixWorldAutoUpdate){if(o.parent)o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);else o.matrixWorld.copy(o.matrix);}o.matrixWorldNeedsUpdate=false;force=true;}
  const children=o.children;
  for(let i=0;i<children.length;i++){const child=children[i]! as Tracked;
    if(all||child.visible&&!unseen(child))update(child,force,all);
    else if(!child.still||(frame+child.id)%TURN===0){child.still??=new Float64Array(10).fill(NaN);update(child,force,true);}
    else if(force)child.matrixWorldNeedsUpdate=true;
  }
}
/**
 * The matrices of a large scene, each frame only where something is seen and has moved. Most objects of an island stand still, and most of the
 * rest are hidden: animals out of sight, insides of cabs, samples. Asking for the whole scene by force still does all of it at once.
 */
export function thriftyMatrices(scene:THREE.Scene):void{
  const thrifty=(force=false):void=>{scene.updateMatrixWorld=plain;try{if(force)scene.updateMatrixWorld(true);else{frame++;update(scene,false,false);}}finally{scene.updateMatrixWorld=thrifty;}};
  scene.updateMatrixWorld=thrifty;
}
