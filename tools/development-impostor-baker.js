import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const assetPath='/assets/development-island/vegetation/tree-small-02/tree_small_02_lods.gltf';
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
const state=document.querySelector('#status'),viewRoot=document.querySelector('#views');

function renderAtlas(root,box,kind){
  const cellWidth=256,cellHeight=512,paddingPixels=4,contentWidth=cellWidth-paddingPixels*2,contentHeight=cellHeight-paddingPixels*2,columns=4,rows=2,atlas=document.createElement('canvas');atlas.width=cellWidth*columns;atlas.height=cellHeight*rows;const context=atlas.getContext('2d',{alpha:true});if(!context)throw new Error('2D atlas context unavailable');
  const contentCanvas=document.createElement('canvas');contentCanvas.width=contentWidth;contentCanvas.height=contentHeight;const contentContext=contentCanvas.getContext('2d',{alpha:true});if(!contentContext)throw new Error('Atlas tile canvas unavailable');
  const heading=document.createElement('h2');heading.textContent=`${kind} · eight azimuth views`;viewRoot.append(heading);
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});renderer.setPixelRatio(1);renderer.setSize(contentWidth,contentHeight,false);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.autoClear=false;
  const scene=new THREE.Scene(),model=root.clone(true),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),height=Math.max(size.y,.01),halfHeight=height*.56,halfWidth=halfHeight*contentWidth/contentHeight,radius=Math.max(size.x,size.z)*4+2,camera=new THREE.OrthographicCamera(-halfWidth,halfWidth,halfHeight,-halfHeight,.01,radius*3);
  // The selected LOD is nested under the source glTF scene. Preserve that parent
  // transform when detaching it for atlas capture, while keeping child mesh transforms.
  model.matrix.copy(root.matrixWorld);model.matrixAutoUpdate=false;model.traverse(object=>{if(!(object instanceof THREE.Mesh))return;object.frustumCulled=false;object.castShadow=false;object.receiveShadow=false;const source=Array.isArray(object.material)?object.material:[object.material];const makeMaterial=material=>{
    const map=material instanceof THREE.MeshStandardMaterial?material.map:null,alphaMap=material instanceof THREE.MeshStandardMaterial?material.alphaMap:null,alphaTest=Math.max(.35,material.alphaTest??0),side=THREE.DoubleSide,color=material.color??new THREE.Color(0xffffff);
    if(kind==='normal'||kind==='depth'){
      // Albedo RGB must never tint data atlases. Sample source alpha only so
      // GLTF MASK foliage retains identical cutouts in every render pass.
      map?.updateMatrix();alphaMap?.updateMatrix();
      return new THREE.ShaderMaterial({
        uniforms:{uAlbedo:{value:map},uAlphaMap:{value:alphaMap},uHasAlbedo:{value:Boolean(map)},uHasAlphaMap:{value:Boolean(alphaMap)},uAlbedoTransform:{value:map?.matrix??new THREE.Matrix3()},uAlphaTransform:{value:alphaMap?.matrix??new THREE.Matrix3()},uAlphaTest:{value:alphaTest}},
        vertexShader:'varying vec3 vViewNormal; varying vec2 vUv; void main(){ vUv=uv; vViewNormal=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader:kind==='normal'?
          'uniform sampler2D uAlbedo; uniform sampler2D uAlphaMap; uniform bool uHasAlbedo; uniform bool uHasAlphaMap; uniform mat3 uAlbedoTransform; uniform mat3 uAlphaTransform; uniform float uAlphaTest; varying vec3 vViewNormal; varying vec2 vUv; void main(){ float alpha=1.0; if(uHasAlbedo) alpha*=texture2D(uAlbedo,(uAlbedoTransform*vec3(vUv,1.0)).xy).a; if(uHasAlphaMap) alpha*=texture2D(uAlphaMap,(uAlphaTransform*vec3(vUv,1.0)).xy).g; if(alpha<uAlphaTest) discard; vec3 n=normalize(vViewNormal); gl_FragColor=vec4(n*0.5+0.5,1.0); }':
          'uniform sampler2D uAlbedo; uniform sampler2D uAlphaMap; uniform bool uHasAlbedo; uniform bool uHasAlphaMap; uniform mat3 uAlbedoTransform; uniform mat3 uAlphaTransform; uniform float uAlphaTest; varying vec2 vUv; void main(){ float alpha=1.0; if(uHasAlbedo) alpha*=texture2D(uAlbedo,(uAlbedoTransform*vec3(vUv,1.0)).xy).a; if(uHasAlphaMap) alpha*=texture2D(uAlphaMap,(uAlphaTransform*vec3(vUv,1.0)).xy).g; if(alpha<uAlphaTest) discard; float depth=gl_FragCoord.z; gl_FragColor=vec4(vec3(depth),1.0); }',
        side,transparent:false,depthTest:true,depthWrite:true,toneMapped:false
      });
    }
    return new THREE.MeshBasicMaterial({map,alphaMap,alphaTest,side,transparent:false,color});
  };object.material=Array.isArray(object.material)?source.map(makeMaterial):makeMaterial(source[0]);});
  scene.add(model);scene.add(new THREE.AmbientLight(0xffffff,1.8));const key=new THREE.DirectionalLight(0xffffff,2.4);key.position.set(-5,9,7);scene.add(key);
  const angles=Array.from({length:8},(_,index)=>index*Math.PI/4);
  for(let index=0;index<angles.length;index++){
    const angle=angles[index];camera.position.set(center.x+Math.sin(angle)*radius,center.y+Math.max(1,height*.06),center.z+Math.cos(angle)*radius);camera.lookAt(center);camera.updateProjectionMatrix();renderer.setViewport(0,0,contentWidth,contentHeight);renderer.setScissorTest(false);renderer.setClearColor(0x000000,0);renderer.clear(true,true,true);renderer.render(scene,camera);contentContext.clearRect(0,0,contentWidth,contentHeight);contentContext.drawImage(renderer.domElement,0,0,contentWidth,contentHeight);const x=index%columns*cellWidth,y=Math.floor(index/columns)*cellHeight;context.drawImage(contentCanvas,x+paddingPixels,y+paddingPixels);context.imageSmoothingEnabled=false;context.drawImage(contentCanvas,0,0,1,contentHeight,x,y+paddingPixels,paddingPixels,contentHeight);context.drawImage(contentCanvas,contentWidth-1,0,1,contentHeight,x+cellWidth-paddingPixels,y+paddingPixels,paddingPixels,contentHeight);context.drawImage(contentCanvas,0,0,contentWidth,1,x+paddingPixels,y,contentWidth,paddingPixels);context.drawImage(contentCanvas,0,contentHeight-1,contentWidth,1,x+paddingPixels,y+cellHeight-paddingPixels,contentWidth,paddingPixels);context.drawImage(contentCanvas,0,0,1,1,x,y,paddingPixels,paddingPixels);context.drawImage(contentCanvas,contentWidth-1,0,1,1,x+cellWidth-paddingPixels,y,paddingPixels,paddingPixels);context.drawImage(contentCanvas,0,contentHeight-1,1,1,x,y+cellHeight-paddingPixels,paddingPixels,paddingPixels);context.drawImage(contentCanvas,contentWidth-1,contentHeight-1,1,1,x+cellWidth-paddingPixels,y+cellHeight-paddingPixels,paddingPixels,paddingPixels);context.imageSmoothingEnabled=true;
    const preview=document.createElement('canvas');preview.width=cellWidth;preview.height=cellHeight;preview.getContext('2d').drawImage(atlas,index%columns*cellWidth,Math.floor(index/columns)*cellHeight,cellWidth,cellHeight,0,0,cellWidth,cellHeight);const card=document.createElement('div');card.className='view';card.innerHTML=`<div>${index} · ${(angle*180/Math.PI).toFixed(0)}°</div>`;card.append(preview);viewRoot.append(card);
  }
  window.__BAKE_RENDER_STATS__??=[];window.__BAKE_RENDER_STATS__.push({kind,drawCallsLastView:renderer.info.render.calls,trianglesLastView:renderer.info.render.triangles});renderer.dispose();return{dataUrl:atlas.toDataURL('image/png'),paddingPixels,contentWidth,contentHeight};
}

window.__BAKE_TREE_IMPOSTOR__=async()=>{
  const requestedLod=Number(new URLSearchParams(location.search).get('lod')??3);if(!Number.isInteger(requestedLod)||requestedLod<0||requestedLod>3)throw new Error(`Unsupported LOD ${requestedLod}; expected 0–3`);
  const gltf=await loader.loadAsync(assetPath),root=gltf.scene.getObjectByName(`LOD${requestedLod}`);if(!root)throw new Error(`Approved source is missing LOD${requestedLod}`);root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root);if(box.isEmpty())throw new Error(`LOD${requestedLod} has empty bounds`);let triangles=0,meshes=0;root.traverse(object=>{if(object instanceof THREE.Mesh){meshes++;triangles+=(object.geometry.index?.count??object.geometry.getAttribute('position').count)/3;}});const bounds={min:box.min.toArray(),max:box.max.toArray(),size:box.getSize(new THREE.Vector3()).toArray()};
  const rendered={albedoAlpha:renderAtlas(root,box,'albedo'),normal:renderAtlas(root,box,'normal'),depth:renderAtlas(root,box,'depth')},atlases=Object.fromEntries(Object.entries(rendered).map(([name,value])=>[name,value.dataUrl]));state.textContent=`Ready · LOD${requestedLod} ${Math.round(triangles).toLocaleString()} source triangles · ${meshes} meshes · 8 views · ${JSON.stringify(bounds)}`;return{asset:'tree_small_02',lod:requestedLod,triangles:Math.round(triangles),meshes,bounds,atlasWidth:1024,atlasHeight:1024,cellWidth:256,cellHeight:512,paddingPixels:4,contentWidth:248,contentHeight:504,anglesDegrees:[0,45,90,135,180,225,270,315],renderStats:window.__BAKE_RENDER_STATS__,atlases};
};
