import * as THREE from 'three';

/**
 * The shadow pass has shaders of its own, and `renderer.compile` does not prepare them. One hair-thin caster
 * of each kind that is missing during the loading keeps the first coloured group, animal or two-sided thing
 * from stopping a frame of the game.
 */
export function shadowWarmup():{root:THREE.Group;dispose():void}{
  const root=new THREE.Group();root.name='Shadow warm-up';const geometry=new THREE.PlaneGeometry(1e-4,1e-4),n=geometry.attributes.position!.count;
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(new Uint16Array(n*4),4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(Array.from({length:n*4},(_,i)=>i%4?0:1),4));
  const material=(side:THREE.Side)=>new THREE.MeshBasicMaterial({side,colorWrite:false,depthWrite:false}),front=material(THREE.FrontSide),both=material(THREE.DoubleSide);
  const coloured=new THREE.InstancedMesh(geometry,front,1);coloured.setMatrixAt(0,new THREE.Matrix4());coloured.setColorAt(0,new THREE.Color(1,1,1));
  const picture=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);picture.needsUpdate=true;const printed=material(THREE.DoubleSide);printed.map=picture;const crates=new THREE.InstancedMesh(geometry,printed,1);crates.setMatrixAt(0,new THREE.Matrix4());
  const skinned=new THREE.SkinnedMesh(geometry,front),bone=new THREE.Bone();skinned.add(bone);skinned.bind(new THREE.Skeleton([bone]));
  const cut=material(THREE.FrontSide);cut.map=picture;cut.alphaTest=.5;const leaf=cut.clone();leaf.side=THREE.DoubleSide;
  for(const mesh of [coloured,crates,skinned,new THREE.Mesh(geometry,both),new THREE.Mesh(geometry,printed),new THREE.Mesh(geometry,cut),new THREE.Mesh(geometry,leaf)]){mesh.castShadow=true;mesh.frustumCulled=false;root.add(mesh);}
  return{root,dispose(){root.removeFromParent();coloured.dispose();crates.dispose();picture.dispose();printed.dispose();cut.dispose();leaf.dispose();skinned.skeleton.dispose();geometry.dispose();front.dispose();both.dispose();}};
}
