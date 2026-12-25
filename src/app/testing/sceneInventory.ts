import * as THREE from 'three';

export interface InventoryEntry{path:string;name:string;asset:string;material:string;type:string;color:string;maps:string[];uv:boolean;vertexColors:boolean;meshes:number;instances:number;triangles:number;visible:number;shaderMaps:number}
const texture=(slot:string,map:THREE.Texture):string=>{
  const data=map.source?.data as {currentSrc?:string;src?:string;width?:number;height?:number;tagName?:string}|undefined,url=data?.currentSrc||data?.src||map.name||String(map.userData.source??''),kind=(map as {isCompressedTexture?:boolean}).isCompressedTexture?'compressed':data?.tagName==='CANVAS'?'canvas':(map as {isDataTexture?:boolean}).isDataTexture?'data':'image';
  return`${slot}:${kind}:${data?.width??map.image?.width??0}:${url.replace(/^https?:\/\/[^/]+\//,'').replace(/^blob:.*/,'glb')}`;
};
/** What the scene really draws, one row per named object and material. QA only: compares every model and material with the art set it should use. */
export function sceneInventory(roots:readonly THREE.Object3D[]):InventoryEntry[]{
  const rows=new Map<string,InventoryEntry>();
  const walk=(object:THREE.Object3D,trail:readonly string[],shown:boolean)=>{
    const visible=shown&&object.visible,names=object.name?[...trail,object.name.replace(/[-_ ]?\d{2,}.*$/,'#')]:trail;
    const mesh=object as THREE.Mesh;
    if(mesh.isMesh||(object as THREE.Points).isPoints||(object as THREE.Line).isLine||(object as THREE.Sprite).isSprite)for(const material of [mesh.material].flat() as THREE.MeshStandardMaterial[]){
      const geometry=mesh.geometry,copies=(mesh as THREE.InstancedMesh).isInstancedMesh?(mesh as THREE.InstancedMesh).count:1,maps=Object.entries(material).flatMap(([slot,value])=>(value as THREE.Texture|null)?.isTexture?[texture(slot,value as THREE.Texture)]:[]).sort(),uniforms=(material as unknown as THREE.ShaderMaterial).uniforms??{};
      const asset=String(mesh.userData.generatedWorldAsset??mesh.userData.asset??''),key=[names.slice(-3).join('/'),asset,material.name,material.type,material.color?.getHexString(),maps.join()].join('|');
      const row=rows.get(key)??{path:names.slice(-3).join(' / '),name:object.name,asset,material:material.name,type:material.type,color:material.color?.getHexString()??'',maps,uv:!!geometry?.getAttribute('uv'),vertexColors:material.vertexColors,meshes:0,instances:0,triangles:0,visible:0,shaderMaps:Object.values(uniforms).filter(u=>(u?.value as THREE.Texture)?.isTexture).length};
      row.meshes++;row.instances+=copies;row.triangles+=Math.round((geometry?.index?.count??geometry?.getAttribute('position')?.count??0)/3*copies);if(visible&&material.visible&&copies)row.visible+=copies;rows.set(key,row);
    }
    for(const child of object.children)walk(child,names,visible);
  };
  for(const root of roots)walk(root,[],true);return[...rows.values()];
}
/** World positions of the first copies of every mesh with this name, so a before/after camera can stand at the same thing. */
export function scenePositions(root:THREE.Object3D,name:string,limit=60):{x:number;y:number;z:number;scale:number;asset:string;turn:[number,number,number]}[]{
  const found:ReturnType<typeof scenePositions>=[],matrix=new THREE.Matrix4();
  root.traverse(object=>{if(object.name!==name||found.length>=limit*8)return;const asset=String(object.userData.generatedWorldAsset??''),add=(m:THREE.Matrix4)=>{const e=m.elements;found.push({x:e[12]!,y:e[13]!,z:e[14]!,scale:Math.hypot(e[4]!,e[5]!,e[6]!),asset,turn:[object.rotation.x,object.rotation.y,object.rotation.z]});};
    if(object instanceof THREE.InstancedMesh)for(let i=0;i<Math.min(limit,object.instanceMatrix.count);i++){object.getMatrixAt(i,matrix);add(matrix.premultiply(object.matrixWorld));}else add(object.matrixWorld);});
  return found;
}
