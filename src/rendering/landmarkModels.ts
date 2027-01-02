import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ConvexGeometry} from 'three/addons/geometries/ConvexGeometry.js';
import type {V4SurfaceLibrary} from './envArt/v4SurfaceLibrary';
import {isDeepWreck} from '../world/wreckPlan';
import {siteMatrix,siteSolids,SUNKEN_BOAT,TRADING_POST,type LandmarkSite} from '../world/landmarkSites';
import {seaMaterial} from './sea/seaLight';

/** Metres at which a site drops to its middle and to its far model. */
export const SITE_LOD:Readonly<Record<'low'|'medium'|'high'|'ultra',readonly [number,number]>>={low:[22,58],medium:[34,85],high:[50,125],ultra:[80,190]};
/** Average colour of each surface, for the far model that is one draw without textures. */
const FAR:Readonly<Record<string,readonly [number,number,number]>>={wood:[.20,.15,.10],planks:[.26,.19,.12],bark:[.12,.09,.065],steel:[.17,.175,.17],enamel:[.44,.44,.43],sheet:[.20,.12,.085],rust:[.19,.095,.055],canvas:[.38,.35,.27],concrete:[.28,.27,.25],plaster:[.42,.41,.38],brick:[.30,.28,.26],slab:[.36,.355,.34],stone:[.24,.24,.23],plastic:[.03,.03,.032],glow:[1.4,.9,.4],gravel:[.2,.18,.15],glass:[.16,.20,.21]};

/** The weathered textures are dark; large sunlit walls need more light than small props. */
const WRECK_SEEN=130;
const GAIN:Readonly<Record<string,number>>={wood:1.75,planks:1.25,bark:1.4,steel:1.5,sheet:2,rust:1.75,stone:1.35,concrete:1.15};

/** Meshopt files interleave padded attributes; plain float arrays keep merging and transforming simple. */
function plain(source:THREE.BufferGeometry):THREE.BufferGeometry{
  const out=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(source.attributes)){const n=attribute.itemSize,data=new Float32Array(attribute.count*n);for(let i=0;i<attribute.count;i++)for(let c=0;c<n;c++)data[i*n+c]=attribute.getComponent(i,c);out.setAttribute(name,new THREE.BufferAttribute(data,n));}
  if(source.index)out.setIndex(source.index.clone());return out;
}
/** Rust seen across a whole wall is browner and greyer than on a small prop. */
function mute(material:THREE.Material|undefined):void{
  if(!material)return;const previous=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(previous,this,[shader,renderer]);shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n{float grey=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.12,1.,.86)*grey,.58);}');};
  material.customProgramCacheKey=()=>`${key.call(material)}|muted`;material.needsUpdate=true;
}
export class LandmarkModels{
  readonly root=new THREE.Group();private readonly lods:THREE.LOD[]=[];private readonly far=new THREE.MeshStandardMaterial({name:'landmark far',vertexColors:true,roughness:.9});private materials=new Map<string,THREE.Material>();
  private constructor(readonly sites:readonly LandmarkSite[]){this.root.name='Landmark sites';}
  /** Without the files the solid pieces are drawn themselves, so nothing invisible ever blocks the player. */
  static plain(sites:readonly LandmarkSite[]):LandmarkModels{
    const models=new LandmarkModels(sites);models.far.vertexColors=false;models.far.color.set(0x7a7264);for(const site of sites){const parts=siteSolids(site).map(solid=>{const points=solid.hulls![0]!;return new ConvexGeometry(Array.from({length:points.length/3},(_,i)=>new THREE.Vector3().fromArray(points,i*3)));}),geometry=mergeGeometries(parts,false)!;parts.forEach(part=>part.dispose());const mesh=new THREE.Mesh(geometry,models.far);mesh.name=`Landmark ${site.kind} plain`;mesh.castShadow=mesh.receiveShadow=true;models.root.add(mesh);}return models;
  }
  static async load(sites:readonly LandmarkSite[],library:V4SurfaceLibrary,wetness:{value:number},quality:keyof typeof SITE_LOD):Promise<LandmarkModels>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const models=new LandmarkModels(sites);
    const loaded=await Promise.all(sites.map(site=>loader.loadAsync(new URL(`assets/world-art/${site.kind>=TRADING_POST?'models-v22':'models-v5'}/site_${site.kind}.glb`,document.baseURI).toString())));
    try{models.materials=await library.apply(loaded.map(gltf=>gltf.scene),'prop',wetness);for(const slot of ['sheet','rust'])mute(models.materials.get(slot));
      sites.forEach((site,index)=>{const scene=loaded[index]!.scene;scene.updateMatrixWorld(true);const groups=[new THREE.Group(),new THREE.Group()],far:THREE.BufferGeometry[]=[];
        for(const object of [...scene.children])object.traverse(mesh=>{if(!(mesh instanceof THREE.Mesh))return;const [,lod,slot]=mesh.name.split('__'),geometry=plain(mesh.geometry as THREE.BufferGeometry).applyMatrix4(mesh.matrixWorld);(mesh.geometry as THREE.BufferGeometry).dispose();
          if(lod==='lod2'){const tint=FAR[slot??'']??[.2,.2,.2],color=geometry.getAttribute('color'),rgb=new Float32Array(color.count*3);for(let i=0;i<color.count;i++)for(let c=0;c<3;c++)rgb[i*3+c]=color.getComponent(i,c)*2*tint[c]!;geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));geometry.deleteAttribute('uv');far.push(geometry);return;}
          const part=new THREE.Mesh(geometry,site.kind===SUNKEN_BOAT||isDeepWreck(site.kind)?models.sunk(mesh.material as THREE.Material):mesh.material as THREE.Material);const gain=GAIN[slot??''];if(gain){const color=geometry.getAttribute('color').array as Float32Array;for(let i=0;i<color.length;i++)if(i%4!==3)color[i]!*=gain;}part.name=`Landmark ${site.kind} ${slot}`;part.castShadow=slot!=='glass'&&slot!=='glow';part.receiveShadow=true;groups[lod==='lod0'?0:1]!.add(part);});
        const merged=mergeGeometries(far,false);far.forEach(part=>part.dispose());if(!merged)throw new Error(`Landmark ${site.kind} far model is inconsistent`);const distant=new THREE.Mesh(merged,models.far);distant.name=`Landmark ${site.kind} far`;distant.castShadow=true;distant.receiveShadow=true;
        const lod=new THREE.LOD();lod.name=site.id;siteMatrix(site,lod.matrix);lod.matrix.decompose(lod.position,lod.quaternion,lod.scale);[groups[0]!,groups[1]!,distant].forEach(level=>lod.addLevel(level,0,.04));/* the water has long hidden a wreck at this distance */if(isDeepWreck(site.kind))lod.addLevel(new THREE.Group(),WRECK_SEEN,.04);models.lods.push(lod);models.root.add(lod);});
      models.setQuality(quality);models.root.updateMatrixWorld(true);models.root.traverse(object=>{object.matrixAutoUpdate=false;});return models;
    }catch(error){models.dispose();throw error;}
  }
  /** Hulls on the bed carry the nets of light of the sea; the same surface on land knows nothing about it. */
  private sunk(m:THREE.Material):THREE.Material{const key=`sunk ${m.uuid}`;let own=this.materials.get(key);if(!own){own=m.clone();own.onBeforeCompile=m.onBeforeCompile;own.customProgramCacheKey=m.customProgramCacheKey;seaMaterial(own,'sunk',true);this.materials.set(key,own);}return own;}
  setQuality(quality:keyof typeof SITE_LOD):void{const [near,middle]=SITE_LOD[quality];for(const lod of this.lods){lod.levels[1]!.distance=near;lod.levels[2]!.distance=middle;}}
  get levels():Record<string,number>{return Object.fromEntries(this.lods.map(lod=>[lod.name,lod.getCurrentLevel()]));}
  dispose():void{this.root.removeFromParent();this.root.traverse(object=>{if(object instanceof THREE.Mesh)(object.geometry as THREE.BufferGeometry).dispose();});for(const material of this.materials.values())material.dispose();this.far.dispose();}
}
