import {runAll,type Steps} from '../core/steps';
import type {SeaTile} from '../world/seaFloor';
import {branchesGeometry,looseStonesGeometry,mintGeometry,forageMaterial,mushroomClumpGeometry,yarrowGeometry} from '../world/forageVisuals';
import * as THREE from 'three';
import {shadowReach,trunkPasses,type TrunkPasses} from './trunkPasses';
import {createTerrainTiles} from './terrainTiles';
import {buildVegetationCellIndex,cameraNeedsVegetationRecull,cellIntersectsHorizontalRadius,nearbyShadowKeepRadius,queryVegetationCells,shouldRenderTreeInCull,vegetationCellIntersectsFrustum,treeFallDirection,vegetationLodForDistance,vegetationLodThresholds,worldTreeLodThresholds,type VegetationCell} from './vegetationSpatial';
import {TreeImpostorLayer,resolveImpostorHysteresis,type TreeImpostorPlacement} from './impostorBillboard';
import {WorldDiversityLayer,buildDiversityScatterPlan,type DiversityFloraId,type DiversityLandmarkId,type WorldDiversityStats} from './worldDiversity';
import {GrassCoverage} from './grassCoverage';
import {IslandLandforms} from './nature/islandLandforms';
import {OreSeams,seamsBeside} from './nature/oreSeams';
import {GroundCover,COVER_PLANTS} from './nature/groundCover';
import {loadNatureParts,loadPlantParts,natureMaterials,type NatureTextures} from './nature/natureAssets';
import {landformCollider,landformMatrix,planLandforms,type Landform,type LandformHulls} from '../world/landforms';
import {LEAFY_TREES,TREE,TREE_KINDS,WOODS_ASSETS,plantUndergrowth,plantWoods,type PlantedShrub,type WoodsWorld} from '../world/woods';
import {HARBOR_PLACE,BOAT_SHED,COAST_STATION,PIER,placeLandmarkSites,siteCovers,type LandmarkSite} from '../world/landmarkSites';
import landformHulls from '../world/landformHulls.json';
import {EVERYWHERE,PlantLevels,VEGETATION_REACH,fadeVegetation,fadedCopy,plantView,type PlantView,type VegetationDistance} from './vegetationDistance';
import {DistanceInstances} from './distanceInstances';
import {NEAR_GRASS_BAND,NearGrass} from './nearGrass';
import {GRASS_VARIANTS,UNDERSTORY_BATCHES,grassVariantForBiome,keepAuthoredNormals,understoryGeometry,understoryMaterial} from './envArt/v4Understory';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {WORLD} from '../config/balance';
import {OUTPOSTS,planOutposts} from '../world/outposts';
import {HARBOR,planHarbor,type HarborPlan} from '../world/harborPlan';
import {SHIP,shipWorld} from '../world/shipLane';
import {isDeepWreck,planWrecks} from '../world/wreckPlan';
import {planTradingPost} from '../world/outpostPlan';
import {GATHERING} from '../config/gameplay';
import {freshLevelAt,freshWaterDistance} from '../world/freshWater';
import {generateWorldLayout,type WorldLayout} from '../survival/WorldSurvival';
import {grassSurfaceCover,palmShore,palmSuitability,rainPuddleOpacity,rainPuddleSuitability,surfaceClimate,vegetationCover} from '../world/climate';
import type {ClimateSample} from '../terrain/island';
import type {ResourceNode,Vec3,Structure,WorldGeneration,WorldRevision} from '../core/types';
import {IslandTerrain} from '../terrain/island';
import {Atmosphere} from '../world/atmosphere';
import {addInstanceWindResponse,addWeatherSurfaceResponse,disposeMaterialTextures,instanceWindDepthMaterial,materialWithSurfaceFamily,retainWoodSurfaceMaps,treeBarkMaterial,woodMaterial,woodSurfaceMaps} from './materials';
import {disposeInstancedMeshes} from './disposeInstancedMeshes';
import {Clearance,hullOf,OBSTACLE_FROM,placePieces,solidOf,woodPieces} from '../world/solids';
import type {CollisionBox} from '../physics/PhysicsWorld';
import {collisionBoundsFromGeometries,collisionBoundsFromGeometry,collisionBoundsFromObject,fallenLogCollision,treeAssetCollision,treeTrunkCollision,v4TreeCollision} from '../physics/collisionBounds';
import {randomSource,smoothstep} from '../world/noise';
import {barkTexture,pineTexture,palmTexture,leavesTexture,leafMassTexture as makeLeafMassTexture,liftFoliageBaseColor,stoneMaterial,rockMaterialStyle,rockInstanceTint,terrainMaterial,setTerrainCandidateLayers,groundDecalTexture,groundTexture,type TerrainCandidateLayer} from '../world/materials';
import {pineGeometry,pineMassGeometry,broadleafGeometry,palmGeometry,palmTrunkGeometry,trunkGeometry,rockGeometry,surfaceAlignedQuaternion,rockSeatDrop,rockRimGap,terrainContactOffset,bushGeometry,grassGeometry,fiberGeometry,berryGeometry,fernGeometry,forestShrubGeometry,twigGeometry,fallenLogGeometry,seaweedGeometry,reedGeometry,marshPoolGeometry} from '../world/models';
import {DEVELOPMENT_BOULDERS,DEVELOPMENT_BOULDER_ZONES,DEVELOPMENT_ORES,developmentWalkLines,DEVELOPMENT_PLANTS,DEVELOPMENT_TREES,developmentSpotFree,DEVELOPMENT_EXHIBITS,DEVELOPMENT_FORAGE,DEVELOPMENT_FERN_SHOWCASE,DEVELOPMENT_ISLAND,DEVELOPMENT_MATERIAL_SURFACES,DEVELOPMENT_ZONES,developmentCraftSpots,developmentLab,isInsideDevelopmentFernShowcase} from '../world/developmentIsland';
import {buildDevelopmentWays} from './developmentWays';
import {buildDevelopmentYards} from './developmentYards';
import {gatherDevelopmentPieces,type Gathered} from './developmentGather';
import {sampleLabel} from './materialSamples';
import {DEVELOPMENT_MATERIAL_VARIANTS,type ApprovedDevelopmentMaterial} from './developmentMaterialVariants';
import {trunkHitGeometry} from './trunkHitGeometry';
import {thinNearEye} from './nearEye';
import {placedHulls,trunkSolid} from '../physics/trunkHulls';
import {berryClusterGeometry,berryMaterial,fullerBush} from './berryVisuals';
import {DRIFTWOOD_VARIANTS,driftwoodGeometry,fallenTrunkGeometry,looseWoodMaterial,strandedBranchGeometry,WOOD_FAR,WOOD_MIDDLE,WOOD_NEAR} from './woodVisuals';
import {matte,propMaterial,trunkBark,type PackedPair} from './envArt/worldArtMaterials';
import {triplanar} from './envArt/environmentArtOverhaul';
import {addPoolDepth,detailGeometry,marshPoolMaterial,ROCK_DATA,rockPlacementTint,stoneInBounds,useRockData} from './nature/sceneryDetail';
import {minedGeometry,ORE_STAGES,oreLevels,oreMaterial,oreStage,visibleBounds,type OreKind} from './oreVisuals';
import {createAlphaCoverageDataTexture} from './alphaCoverageMipmaps';
import {beginSpan,endSpan,measureSync} from '../benchmark/startupTrace';
import {landscapeGroundMaterial,loadGroundTextures,type GroundMaterialHandle,type GroundTextures,roadField,transportField,type RoadField} from './envArt/landscape/landscapeGround';
import {roomBox} from './transport/metroRooms';
import {IslandTransport} from './transport/IslandTransport';
import type {V4SurfaceLibrary} from './envArt/v4SurfaceLibrary';
import {LAB,labClear,planLabs,type Lab} from '../world/labPlan';
import {planLargeRig,planRig,RIG_EDITION,type Rig,type RigEdition} from '../world/rigPlan';
import {DEEP_METRO_REVISION,OUTPOST_REVISION,RIG_REVISION} from '../core/types';
import {deepRailSteps} from '../world/deepRail';
import {CAMP_RADIUS,characterOf,planIslandCamps,plantIslands} from '../world/islandCamps';
import type {FishSpace} from '../world/fishLife';
import {rockTop} from '../world/seaLife';
import {planCraft,type CraftSpot} from '../world/craft';
import {DEVELOPMENT_ALL_PLACES,planDevelopmentTransport} from '../world/developmentTransport';
import {transportSteps,shapeGround,ROAD_HALF,RAIL_STEP,STOP_FLAT,type TransportPlan} from '../world/transport';
import {Underground,groundHoles,groundRim,openGround} from '../world/underground';
import {caveAprons,caveHole,planCaves,type Cave} from '../world/caves';
import {IslandCaves} from './caves/IslandCaves';
import {caveSkins} from './caves/caveSkins';
import type {CaveSkin} from './caves/caveShape';
import {createHorizon,type HorizonHandle} from './envArt/landscape/landscapeHorizon';
import {envArtAssetUrl} from './envArt/envArtAssetPath';

type InstanceRef={mesh:THREE.InstancedMesh;index:number;matrix:THREE.Matrix4};
type NaturalCollider={position:Vec3;halfExtents:Vec3;rotation?:number;nodeId?:string;rainSurface?:boolean};
type TreeRenderInstance={id:string;species:number;x:number;y:number;z:number;scale:number;sourceIndex:number;matrix:THREE.Matrix4;crownMatrix:THREE.Matrix4;active:boolean;visible:boolean;lod:number;renderIndex:number;trunkColor:THREE.Color;crownColor:THREE.Color;collision:NaturalCollider;/** Size of a tree that is growing back; missing for a full one. */growth?:number;full?:{matrix:THREE.Matrix4;crownMatrix:THREE.Matrix4}};
type TreeLodMeshes={passes?:TrunkPasses;trunks:THREE.InstancedMesh;crowns:THREE.InstancedMesh;masses?:THREE.InstancedMesh};
/** Metres a solid rock keeps above the ground at its centre; the character steps over 0.56 m. */
const SOLID_ROCK_HEIGHT=1.15;
/** Half the diagonal of a chunk of the meadow. */
const GRASS_CHUNK_RADIUS=46;
type TreeRenderBatch={trunks:THREE.InstancedMesh;crowns:THREE.InstancedMesh;masses?:THREE.InstancedMesh;species:number;fullCount:number;generatedLods?:{trunk:THREE.BufferGeometry;foliage:THREE.BufferGeometry}[];lodMeshes?:TreeLodMeshes[];instances:TreeRenderInstance[];cells:Map<string,VegetationCell<TreeRenderInstance>>;visibleInstances:Set<TreeRenderInstance>};
const TREE_RENDER_CELL_SIZE=128;
const HIT_AXIS=new THREE.Vector3(0,0,1);
function fitGeometryToBounds(geometry:THREE.BufferGeometry,reference:THREE.BufferGeometry):void{
  geometry.computeBoundingBox();reference.computeBoundingBox();const source=geometry.boundingBox,target=reference.boundingBox;if(!source||!target)return;
  const sourceSize=source.getSize(new THREE.Vector3()),targetSize=target.getSize(new THREE.Vector3()),sourceCenter=source.getCenter(new THREE.Vector3()),targetCenter=target.getCenter(new THREE.Vector3());
  geometry.translate(-sourceCenter.x,-sourceCenter.y,-sourceCenter.z);geometry.scale(targetSize.x/Math.max(sourceSize.x,1e-5),targetSize.y/Math.max(sourceSize.y,1e-5),targetSize.z/Math.max(sourceSize.z,1e-5));geometry.translate(targetCenter.x,targetCenter.y,targetCenter.z);geometry.computeBoundingBox();geometry.computeBoundingSphere();
}
function terrainCandidateLayerFor(id:ApprovedDevelopmentMaterial,material:THREE.Material):TerrainCandidateLayer|null{
  const showcaseBlend=material.userData.coastShowcaseBlend as TerrainCandidateLayer['blend']|undefined;
  const profile=DEVELOPMENT_MATERIAL_VARIANTS[id];if(profile?.surface!=='terrain'||!(material instanceof THREE.MeshStandardMaterial)||!material.map)return null;
  const blend:TerrainCandidateLayer['blend']=id.includes('snow')||id.includes('ice')?'snow':id.includes('coast')||id.includes('sand')||id.includes('beach')||id.includes('ground-056')||id.includes('ground-061')?'coast':id.includes('mud')?'mud':id==='gravel-ground-01'||id==='aerial-grass-rock'||id.includes('rock')?'rock':id.includes('forest')||id.includes('forrest')?'forest':'grass';
  return{id,blend:showcaseBlend??blend,albedo:material.map,normal:material.normalMap,roughness:material.roughnessMap,ao:material.aoMap,tileWidthMeters:profile.tileWidthMeters,tileHeightMeters:profile.tileHeightMeters??profile.tileWidthMeters};
}
type GrassChunk={/** Authored plant whose detailed model is drawn around the player. */detail?:string;mesh:THREE.InstancedMesh;center:THREE.Vector3;fullCount:number};
type TreeFall={elapsed:number;duration:number;hold:number;fade:number;axis:THREE.Vector3;refs:InstanceRef[];node:ResourceNode};

export function treeDensityForBiome(biome:string,forest:number):number{return biome==='TEMPERATE FOREST'?.88:biome==='TEMPERATE GRASSLAND'?.28:biome==='ARID'?.12:biome==='SNOW / ALPINE'?.20:biome==='COAST'?.08:.05+smoothstep(.32,.68,forest)*.79;}
export function scaledFoliageDistance(base:number,scale:number):number{return base*THREE.MathUtils.clamp(scale,.5,1.5);}
/** Revision-6 grass stays lit by the world/ground response without sampling the shadow map for every blade. */
export function grassReceivesShadows(worldRevision:number):boolean{return worldRevision<6;}
export function revisionTreeCover(cover:number,forest:number,revision:number):number{
  // Rev 6 gives its fixed tree budget to actual groves. Older saved worlds keep
  // their exact distribution, while open biomes become readable and forests
  // gain enough clustered canopy to feel intentional.
  if(revision<6)return cover;
  return Math.min(.98,cover*(revision>=7?(forest>.50?1.55:forest>.40?.8:.42):forest>.52?1.3:.42));
}
/** Stable per-tree foliage tones widen Rev6 forest variation without changing legacy palettes. */
/** Tree kinds with broad leaves; conifers and palms keep theirs. */
const LEAFY=LEAFY_TREES;
export function treeCrownTint(species:number,hueRoll:number,brightnessRoll:number,revision:number):THREE.Color {
  if(species===5)return new THREE.Color().setHSL(.25+(hueRoll-.5)*.05,.24,.70+brightnessRoll*.12);
  if(LEAFY.has(species))return new THREE.Color().setHSL(.275+(hueRoll-.5)*(revision>=6?.10:.045),revision>=6?.23:.18,(revision>=6?.65:.58)+brightnessRoll*(revision>=6?.20:.13));
  return new THREE.Color().setHSL(.29+(hueRoll-.5)*(revision>=6?.075:.035),revision>=6?.27:.22,(revision>=6?.61:.62)+brightnessRoll*(revision>=6?.21:.14));
}
/** Revision-6 wetland reeds form fuller, tighter stands while keeping the total instance budget fixed. */
export function marshReedClumpSize(roll:number):number{return 5+Math.floor(Math.max(0,Math.min(.999999,roll))*4);}
/** Deterministically selects authored Rev6 silhouettes within compatible climate bands. */
export function climateTreeAssetVariant(species:number,biome:string,temperature:number,moisture:number,elevation:number,roll:number):number{
  if(species===5)return species;
  const deciduous=species===1||species===4||species===7||species===8||species===9;
  if((biome==='SNOW / ALPINE'||biome==='ROCKY MOUNTAIN'||elevation>42)&&![5,6].includes(species)&&roll<.58)return 6;
  if(biome==='WETLAND / MARSH'&&deciduous&&moisture>.57&&roll<.72)return 7;
  const maritimeLowland=['COAST','TEMPERATE GRASSLAND','TEMPERATE FOREST'].includes(biome)&&elevation<13&&moisture>.40;
  if(maritimeLowland&&temperature>.48&&roll<.42)return 8;
  if(biome==='TEMPERATE FOREST'&&deciduous&&roll<.27)return 9;
  return species;
}
export function treeSpeciesForBiome(biome:string,forest:number,palmRoll:number,broadRoll:number,variant:boolean,climate?:ClimateSample,elevation=0):number{if(climate){const suitability=palmSuitability(climate,elevation,biome);if(palmRoll<suitability*.68)return 5;if(climate.temperature<.42||elevation>40||biome==='SNOW / ALPINE')return variant?0:2;return broadRoll<(.20+smoothstep(.45,.68,climate.moisture)*.48)?(variant?1:4):(forest>.5?(variant?0:2):3);}const palm=(biome==='ARID'||biome==='COAST')&&palmRoll<.68,broad=!palm&&broadRoll<(.27+(biome==='COAST'?.18:0));return palm?5:broad?(variant?1:4):(biome==='SNOW / ALPINE'||forest>.5?(variant?0:2):3);}
/** Revision-6 rock batches use climate-appropriate authored variants without consuming extra seeded randomness. */
export function climateRockAssetVariant(biome:string,temperature:number,elevation:number,roll:number,revision6=true):number{
  const base=Math.floor(THREE.MathUtils.clamp(roll,0,.999999)*3);if(!revision6)return base;
  if(biome==='COAST'&&temperature>=.25&&elevation<9&&roll<.72)return 3;
  if((biome==='SNOW / ALPINE'||biome==='ROCKY MOUNTAIN'||elevation>31)&&(temperature<.68||elevation>31)&&roll<.68)return 4;
  return base;
}

type TreeAssetParts={trunk:THREE.BufferGeometry[];foliage:THREE.BufferGeometry[]};
/** Split authored GLB material groups before merging so bark and canopy never inherit the first GLB material by accident. */
export function splitTreeAssetMesh(mesh:THREE.Mesh,relative:THREE.Matrix4,authoredBark=false):TreeAssetParts{
  const source=mesh.geometry,indexed=source.index!==null,flat=indexed?null:source.clone(),parts:TreeAssetParts={trunk:[],foliage:[]};
  const groups=source.groups.length?source.groups:[{start:0,count:source.index?.count??source.getAttribute('position').count,materialIndex:0}];
  for(const group of groups){if(group.count<=0)continue;const material=Array.isArray(mesh.material)?mesh.material[group.materialIndex??0]:mesh.material;if(!material)continue;
    const count=Math.min(group.count,(source.index?.count??source.getAttribute('position').count)-group.start);if(count<=0)continue;let geometry:THREE.BufferGeometry;
    if(indexed){geometry=source.clone();const index=source.index!;geometry.setIndex(new THREE.BufferAttribute(index.array.slice(group.start,group.start+count) as THREE.TypedArray,1,index.normalized));geometry.clearGroups();}
    else{geometry=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(flat!.attributes)){const first=group.start*attribute.itemSize,last=(group.start+count)*attribute.itemSize;geometry.setAttribute(name,new THREE.BufferAttribute(attribute.array.slice(first,last) as THREE.TypedArray,attribute.itemSize,attribute.normalized));}}
    geometry.applyMatrix4(relative);
    const base=material instanceof THREE.MeshStandardMaterial||material instanceof THREE.MeshLambertMaterial||material instanceof THREE.MeshBasicMaterial?material.color:new THREE.Color(0xffffff),isTrunk=/bark|timber|wood/i.test(material.name),tint=base.clone();
    if(isTrunk){const barkReference=new THREE.Color().setRGB(.2,.15,.095,THREE.SRGBColorSpace);tint.setRGB(Math.min(1.35,tint.r/barkReference.r),Math.min(1.35,tint.g/barkReference.g),Math.min(1.35,tint.b/barkReference.b));}
    else{tint.copy(liftFoliageBaseColor(tint));if(/needle/i.test(material.name))tint.setRGB(tint.r*.9,tint.g*.94,tint.b*.66);}
    // Generated tree foliage has no sampled texture; its material uses only
    // base color, vertex color and position for wind. Keep UVs on bark only.
    if(isTrunk&&authoredBark)tint.setScalar(1);
    const atlasFoliage=!isTrunk&&material.userData.foliageAtlas===true;if(atlasFoliage)tint.setScalar(2); // V4 COLOR_0 is half range and the atlas carries the hue.
    if(!isTrunk&&!atlasFoliage)geometry.deleteAttribute('uv');
    const existing=geometry.getAttribute('color'),vertexCount=geometry.getAttribute('position').count,colors=new Float32Array(vertexCount*3);for(let i=0;i<vertexCount;i++){const r=existing?.getX(i)??1,g=existing?.getY(i)??1,b=existing?.getZ(i)??1;colors[i*3]=r*tint.r;colors[i*3+1]=g*tint.g;colors[i*3+2]=b*tint.b;}
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));(isTrunk?parts.trunk:parts.foliage).push(geometry);
  }
  flat?.dispose();return parts;
}

/** The render adapter for deterministic island data; gameplay mutations arrive through syncNodes. */
type DevelopmentPlantId='shrub_01'|'shrub_02'|'celandine_01'|'searsia_lucida'|'grass_medium_01'|'tree_small_02'|'island_tree_01'|'fir_tree_01';
type DevelopmentLeafAtlasId='LeafSet005'|'LeafSet023'|'periwinkle_plant';
export type DevelopmentStaticPropId='barrel_03'|'wooden_crate_01'|'old_military_crate'|'plastic_crate_01'|'metal_jerrycan'|'sand_rocks_small_01';
type DevelopmentPlantPreview={original:THREE.Group;lods:THREE.InstancedMesh[][];center:THREE.Vector3;mode:'original'|'candidate';currentLod:number;triangleCounts:number[];placements:TreeImpostorPlacement[];impostorActive:boolean};

/** Share of a landform's height that counts as its foot when its contact with the ground is measured. */
const LANDFORM_FOOT=.3;
/** A copy with one texture tile per two metres, every triangle seen from its flattest side. Vertex colours there are masks, not a colour. */
export function boxUnwrapped(source:THREE.BufferGeometry):THREE.BufferGeometry{
  const out=source.index?source.toNonIndexed():source.clone(),p=out.getAttribute('position'),uv=new Float32Array(p.count*2),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  for(let i=0;i+2<p.count;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);b.cross(c);const x=Math.abs(b.x),y=Math.abs(b.y),z=Math.abs(b.z);
    for(let k=i;k<i+3;k++){uv[k*2]=(x>y&&x>z?p.getZ(k):p.getX(k))/2;uv[k*2+1]=(y>=x&&y>=z?p.getZ(k):p.getY(k))/2;}}
  out.setAttribute('uv',new THREE.BufferAttribute(uv,2));out.setAttribute('color',new THREE.BufferAttribute(new Float32Array(p.count*3).fill(1),3));return out;
}
/** Same answer as `Math.hypot(dx,dz)<reach`, asked first of each side alone: nearly every pair is far apart. */
interface RoadPoint extends Vec3{/** How much farther from its middle a wide road reaches than an old path. */wide?:number}
/** One number for a cell of 16 m; a text key costs more than the lookup. */
const cellKey=(cx:number,cz:number)=>(cx+4096)*8192+cz+4096;
const closer=(dx:number,dz:number,reach:number)=>Math.abs(dx)<reach&&Math.abs(dz)<reach&&Math.hypot(dx,dz)<reach;
export class Environment {
  /* What `buildSteps` fills in has no `readonly`: the work is done in pieces after the constructor. */
  readonly root=new THREE.Group();
  readonly nodes:ResourceNode[]=[];
  private readonly nodesById=new Map<string,ResourceNode>();
  readonly nodeObjects=new Map<string,THREE.Object3D>();
  readonly colliders:NaturalCollider[]=[];
  terrainGeometry!:THREE.BufferGeometry;
  /** Bed that shows through the surface near the shore, one mesh; under water the whole bed stands in for it. */
  private shallows:THREE.Mesh|null=null;private seaGrowing:Generator<SeaTile,void>|null=null;
  private seaTile(tile:SeaTile):THREE.BufferGeometry{
    const g=new THREE.BufferGeometry(),n=tile.positions.length/3,uv=new Float32Array(n*2);for(let i=0;i<n;i++){uv[i*2]=tile.positions[i*3]!/this.terrain.size+.5;uv[i*2+1]=.5-tile.positions[i*3+2]!/this.terrain.size;}
    for(const [name,values,size] of [['position',tile.positions,3],['normal',tile.normals,3],['uv',uv,2],['color',tile.colors,3],['surfaceWeights',tile.weights,3],['surfaceClimate',tile.climate,4]] as const)g.setAttribute(name,new THREE.BufferAttribute(values,size));g.setIndex(new THREE.BufferAttribute(tile.index,1));return g;
  }
  private seaGround(g:THREE.BufferGeometry,name:string):THREE.Mesh{const ground=new THREE.Mesh(g,this.groundMeshes[0]!.material);ground.name=name;ground.receiveShadow=true;ground.visible=false;this.root.add(ground);this.groundMeshes.push(ground);this.geometries.add(g);return ground;}
  /** The bed of the open sea grows a little in every frame; the first look under water takes the rest at once. */
  finishSeaForTest():void{this.growSea(Infinity);}
  private growSea(ms:number):void{const until=performance.now()+ms;while(this.seaGrowing){const next=this.seaGrowing.next();if(next.done){this.seaGrowing=null;break;}this.seaFloorMeshes.push(this.seaGround(this.seaTile(next.value),'Sea floor'));if(performance.now()>=until)break;}}
  private readonly groundMeshes:THREE.Mesh[]=[];/** Bed of the open sea. Nobody sees it through the surface, so it is drawn only for an eye under water. */readonly seaFloorMeshes:THREE.Mesh[]=[];
  private landscapeGroundTextures?:GroundTextures;
  private landscapeGroundActive=false;
  private landscapeHorizon?:HorizonHandle;
  terrainTileCells!:number|null;
  terrainRenderSnapshot(camera:THREE.Camera):{tileCells:number|null;meshes:number;frustumIntersections:number;totalTriangles:number;intersectingTriangles:number}{
    camera.updateWorldMatrix(true,false);
    const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let frustumIntersections=0,totalTriangles=0,intersectingTriangles=0;
    for(const mesh of this.groundMeshes){mesh.updateWorldMatrix(true,false);const triangles=(mesh.geometry.getIndex()?.count??mesh.geometry.getAttribute('position').count)/3;totalTriangles+=triangles;if(frustum.intersectsObject(mesh)){frustumIntersections++;intersectingTriangles+=triangles;}}
    return{tileCells:this.terrainTileCells,meshes:this.groundMeshes.length,frustumIntersections,totalTriangles,intersectingTriangles};
  }
  spawn!:Vec3;
  terrain!:IslandTerrain;
  atmosphere!:Atmosphere;
  private readonly instances=new Map<string,InstanceRef[]>();
  private readonly resources:THREE.Object3D[]=[];
  private readonly grassChunks:GrassChunk[]=[];private nearGrass?:NearGrass;
  private readonly reedLocations:Vec3[]=[];
  private readonly marshPoolLocations:Vec3[]=[];
  private readonly rainPuddleLocations:Vec3[]=[];
  private rainPuddleMaterial?:THREE.MeshStandardMaterial;
  private readonly treeBatches:TreeRenderBatch[]=[];
  private readonly outcropBatches:{mesh:THREE.InstancedMesh;variant:number;collisionRefs:(NaturalCollider|undefined)[];baseGeometry?:THREE.BufferGeometry;generatedLods?:THREE.BufferGeometry[]}[]=[];
  private readonly distanceInstances:DistanceInstances[]=[];private readonly authoredUnderstory=new Set<string>();private distanceDetail=false;
  private readonly cliffBatches:{mesh:THREE.InstancedMesh;variant:number;collisionRefs:NaturalCollider[];baseGeometry?:THREE.BufferGeometry;generatedLods?:THREE.BufferGeometry[]}[]=[];
  private readonly shorePebbleBatches:{mesh:THREE.InstancedMesh;variant:number;baseGeometry?:THREE.BufferGeometry;generatedLods?:THREE.BufferGeometry[]}[]=[];
  private brokenStoneDebris:{mesh:THREE.InstancedMesh;originalMesh?:THREE.InstancedMesh;generatedLods:THREE.BufferGeometry[];positions:Vec3[]}|undefined;
  private readonly brokenStonePositions:Vec3[]=[];
  private readonly resourceRockMeshes:{mesh:THREE.Mesh;originalMeshes:THREE.Mesh[];nodeId:string;variant:number;generatedLods:THREE.BufferGeometry[]}[]=[];
  private shoreDriftwoodBatch?:{mesh:THREE.InstancedMesh;generatedLods?:THREE.BufferGeometry[]};
  private readonly treeInstancesById=new Map<string,TreeRenderInstance>();
  private readonly grassMaterials:THREE.MeshLambertMaterial[]=[];
  private surfaceWetness!:{value:number};
  /** Shared weather wetness uniform for surfaces owned by other systems. */
  get wetness():{value:number}{return this.surfaceWetness;}
  private readonly detailMeshes:{mesh:THREE.InstancedMesh;fullCount:number;minimum:'low'|'medium'|'high';/** Has colliders, so every instance is drawn in every quality. */solid?:true}[]=[];
  private readonly decalMeshes:THREE.InstancedMesh[]=[];
  private readonly materials=new Set<THREE.Material>();
  private readonly developmentPreviewMeshes=new Map<string,{original:THREE.Mesh;candidate:THREE.Mesh}>();
  private readonly developmentPreviewHomePositions=new Map<string,THREE.Vector3>();
  private readonly developmentOriginalMaterials=new Map<THREE.Mesh|THREE.InstancedMesh,THREE.Material|THREE.Material[]>();
  private developmentGroundPatch?:THREE.Mesh;
  private testWorldTerrain?:THREE.Mesh;
  private testWorldTerrainOriginal?:THREE.Material;
  private developmentCandidate?:{id:ApprovedDevelopmentMaterial;material:THREE.Material};
  private readonly developmentPreviewMaterials=new Set<THREE.Material>();
  private readonly developmentPreviewTextures=new Set<THREE.Texture>();
  private developmentFern?:{original:THREE.InstancedMesh;lods:THREE.InstancedMesh[][];center:THREE.Vector3;mode:'original'|'candidate';currentLod:number;triangleCounts:number[]};
  private readonly developmentPlants=new Map<DevelopmentPlantId,DevelopmentPlantPreview>();
  private developmentTreeSmallImpostor?:TreeImpostorLayer;
  private developmentTreeSmallImpostorEnabled=false;
  private developmentDiversity?:WorldDiversityLayer;
  private readonly developmentLeafAtlases=new Map<DevelopmentLeafAtlasId,THREE.Mesh>();
  private readonly developmentStaticProps=new Map<DevelopmentStaticPropId,{group:THREE.Object3D;triangles:number}>();
  private developmentStaticPropsVisible=false;
  private readonly developmentAlphaCoverageTextures=new WeakMap<THREE.Texture,THREE.DataTexture>();
  private readonly geometries=new Set<THREE.BufferGeometry>();
  windStrength=1;
  private readonly windUniform={value:0};
  private readonly windStrengthUniform={value:.12};
  /** QA/DEV coast showcase: share the vegetation wind clock with showcase dressing. */
  /** How strongly plants lean now, 0.12 in calm air to about 0.4 in a storm. */
  get windNow():number{return this.windStrengthUniform.value;}
  windUniformsForShowcase(){return{time:this.windUniform,strength:this.windStrengthUniform};}
  private generatedBarkMaps?:ReturnType<typeof woodSurfaceMaps>;
  private generatedTreeBarkMaterial?:THREE.MeshStandardMaterial;
  private generatedTreeFoliageMaterial?:THREE.MeshStandardMaterial;
  private readonly cameraUniform={value:new THREE.Vector3()};
  private readonly grassDistanceUniform={value:110};
  private readonly hits=new Map<string,{elapsed:number;intensity:number;rest?:THREE.Quaternion}>();private readonly hitTurn=new THREE.Quaternion();
  private readonly fallingTrees=new Map<string,TreeFall>();
  private populated=false;
  private disposed=false;
  get isDisposed():boolean{return this.disposed;}
  private developmentGeometryMode:'original'|'candidate'='candidate';
  private legacyRockLibraryLoaded=false;
  private readonly grassCoverage=new GrassCoverage();
  private readonly showcaseUnderstoryCoverage=new GrassCoverage();
  private readonly undergrowthCoverage=new GrassCoverage();private readonly undergrowthMeshes:{mesh:THREE.InstancedMesh;fullCount:number;center:{x:number;z:number}}[]=[];
  private foundationGrassIds=new Set<string>();
  private readonly weatherResponsiveFoliage:THREE.Material[]=[];
  private readonly windResponsiveFoliage:THREE.Material[]=[];
  private readonly matrixDummy=new THREE.Object3D();
  private readonly vegetationFrustum=new THREE.Frustum();
  private readonly vegetationProjection=new THREE.Matrix4();
  private readonly vegetationTreeBounds=new THREE.Sphere();
  private readonly hiddenMatrix=new THREE.Matrix4().makeScale(0,0,0);
  private readonly hitRotation=new THREE.Matrix4();
  private readonly fallRotation=new THREE.Quaternion();
  private leaves!:THREE.MeshLambertMaterial;
  private leafMass!:THREE.MeshLambertMaterial;
  private pineMass!:THREE.MeshLambertMaterial;
  private pine!:THREE.MeshLambertMaterial;
  private palm!:THREE.MeshLambertMaterial;
  layout?:WorldLayout;
  /** Roads, railway and metro of revision 12; null on every older island. */
  transport:TransportPlan|null=null;/** Knows the tunnels and stations of this island. */readonly underground:Underground|null=null;transportWorks:IslandTransport|null=null;/** Caves and old mines of this island. */readonly caves:readonly Cave[]=[];caveWorks:IslandCaves|null=null;/** Floor under a rock that stands in a cave, by its id. */private readonly caveFloors=new Map<string,number>();
  /** Authored landmark sites of revision 7; earlier worlds keep the simple landmarks of WorldSurvival. */
  sites:readonly LandmarkSite[]=[];
  /** Test equipment of the Development Island that stops the player; empty in every other world. */
  readonly yardSolids:CollisionBox[]=[];
  /** Solid landforms of revision 7; earlier worlds have none. */
  landforms:readonly Landform[]=[];private readonly landformCells=new Map<number,Landform[]>();private islandLandforms?:IslandLandforms;oreSeams:OreSeams|null=null;private groundCover?:GroundCover;private roads?:RoadField;private readonly footprints=new Map<string,{x:number;z:number;width:number;depth:number;c:number;s:number}>();
  developmentIsland!:boolean;
  private readonly landformFrustum=new THREE.Frustum();private readonly landformProjection=new THREE.Matrix4();private readonly landformDirection=new THREE.Vector3();
  private readonly roadCells=new Map<number,RoadPoint[]>();
  private bark!:THREE.MeshStandardMaterial;
  private shoreWood!:THREE.MeshStandardMaterial;
  private stone!:THREE.MeshStandardMaterial;
  private outcrop!:THREE.MeshStandardMaterial;/** Stone for the rocks of the sea bed. */get stoneOfSea():THREE.Material{return this.outcrop;}
  private metal!:THREE.MeshStandardMaterial;
  private sulfur!:THREE.MeshStandardMaterial;
  private hqmetal!:THREE.MeshStandardMaterial;
  private fiber!:THREE.MeshStandardMaterial;
  private berries!:THREE.MeshStandardMaterial;
  private readonly invisible=new THREE.MeshBasicMaterial({visible:false});
  private cullClock=0;
  private readonly lastCullPosition=new THREE.Vector3(Number.NaN,0,0);
  private readonly lastCullDirection=new THREE.Vector3(0,0,-1);
  private readonly cullCameraDirection=new THREE.Vector3();
  private lastCullFov=-1;
  private lastVegetationCandidateCount=0;
  private lastVegetationCullCpuMs=0;
  private quality:'low'|'medium'|'high'|'ultra'='high';private renderQuality:'low'|'medium'|'high'|'ultra'='high';
  private foliageDensity=.72;
  private foliageDistance=1;private vegetationDistance:VegetationDistance='high';
  /** Eye of the player on the ground plane and the distances the plants of the picture reach. */
  private readonly vegetationEye={value:new THREE.Vector2(1e6,1e6)};private readonly meadowReach={value:VEGETATION_REACH.high.meadow};private readonly shrubReach={value:VEGETATION_REACH.high.shrubs};private readonly meadowBand={value:EVERYWHERE()};private readonly plantLevels:PlantLevels[]=[];private readonly vegetationView:PlantView={quarters:[true,true,true,true]};
  get renderedTreeCount():number{return this.treeBatches.reduce((n,b)=>n+b.instances.filter(t=>t.visible).length,0);}
  get renderedTreeInstanceCount():number{return this.treeBatches.reduce((n,b)=>n+(b.lodMeshes?b.lodMeshes.reduce((sum,lod)=>sum+lod.trunks.count,0):b.trunks.count),0);}
  generatedTreeLodForTest(id:string):number|null {for(const batch of this.treeBatches){const tree=batch.instances.find(instance=>instance.id===id);if(tree)return tree.visible?tree.lod:null;}return null;}
  get vegetationSpatialStats():{cellSizeMeters:number;cells:number;indexedTrees:number;visibleTrees:number;candidatesLastCull:number;cullCpuMs:number}{return{cellSizeMeters:TREE_RENDER_CELL_SIZE,cells:this.treeBatches.reduce((sum,batch)=>sum+batch.cells.size,0),indexedTrees:this.treeBatches.reduce((sum,batch)=>sum+batch.instances.length,0),visibleTrees:this.renderedTreeCount,candidatesLastCull:this.lastVegetationCandidateCount,cullCpuMs:this.lastVegetationCullCpuMs};}
  vegetationCellSizeEvaluation(cellSize:number,x:number,z:number):{cellSizeMeters:number;cells:number;indexedTrees:number;nearbyCandidates:number;indexAndQueryCpuMs:number}{const start=performance.now();let cells=0,indexedTrees=0,nearbyCandidates=0;const radius=scaledFoliageDistance(this.quality==='low'?250:this.quality==='medium'?360:this.quality==='high'?520:720,this.foliageDistance);for(const batch of this.treeBatches){const index=buildVegetationCellIndex(batch.instances.map(tree=>({x:tree.x,z:tree.z,value:tree})),cellSize);cells+=index.size;indexedTrees+=batch.instances.length;const candidates=new Set(queryVegetationCells(index,x,z,radius,cellSize));for(const tree of batch.visibleInstances)candidates.add(tree);nearbyCandidates+=candidates.size;}return{cellSizeMeters:cellSize,cells,indexedTrees,nearbyCandidates,indexAndQueryCpuMs:performance.now()-start};}
  get generatedTreeModelStats():{trees:number;batches:number;meshes:number;triangles:number;lod:number;lodDistribution:number[];assets:string[]}{const batches=this.treeBatches.filter(batch=>batch.lodMeshes?.length),meshes=batches.flatMap(batch=>batch.lodMeshes!.flatMap(lod=>[lod.trunks,lod.crowns])),assets=[...new Set(batches.map(batch=>String(batch.trunks.userData.generatedWorldAsset)))].sort(),lodDistribution=[0,0,0];for(const batch of batches)for(const tree of batch.instances)if(tree.visible)lodDistribution[tree.lod]++;return{trees:batches.reduce((sum,batch)=>sum+batch.instances.filter(tree=>tree.visible).length,0),batches:assets.length,meshes:meshes.length,triangles:meshes.reduce((sum,mesh)=>sum+(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3*mesh.count,0),lod:this.quality==='ultra'?0:this.quality==='high'?1:2,lodDistribution,assets};}
  nearbyAssetDebug(camera:THREE.Vector3):{name:string;distance:number}|null{
    let nearestSq=120*120,name:string|null=null;
    const generated:Record<number,string>={0:'conifer_a',1:'broadleaf_a',2:'conifer_b',3:'conifer_c',4:'broadleaf_c',5:'palm_tree_a',6:'alpine_conifer',7:'marsh_tree',8:'coastal_tree',9:'broadleaf_b',...WOODS_ASSETS};
    for(const batch of this.treeBatches)for(const tree of batch.instances){if(!tree.active)continue;const dx=tree.x-camera.x,dz=tree.z-camera.z,distanceSq=dx*dx+dz*dz;if(distanceSq<nearestSq){nearestSq=distanceSq;name=generated[batch.species]??`tree-species-${batch.species}`;}}
    const matrix=new THREE.Matrix4(),position=new THREE.Vector3();for(const batch of [...this.outcropBatches,...this.cliffBatches]){const asset=batch.mesh.userData.generatedWorldAsset as string|undefined;if(!asset)continue;for(let index=0;index<batch.mesh.count;index++){batch.mesh.getMatrixAt(index,matrix);position.setFromMatrixPosition(matrix);const dx=position.x-camera.x,dz=position.z-camera.z,distanceSq=dx*dx+dz*dz;if(distanceSq<nearestSq){nearestSq=distanceSq;name=asset;}}}
    return name?{name,distance:Math.sqrt(nearestSq)}:null;
  }
  get generatedRockModelStats():{instances:number;batches:number;triangles:number;lod:number;assets:string[]}{const batches=this.outcropBatches.filter(batch=>batch.mesh.userData.generatedWorldAsset),meshes=batches.map(batch=>batch.mesh);return{instances:meshes.reduce((sum,mesh)=>sum+mesh.count,0),batches:meshes.length,triangles:meshes.reduce((sum,mesh)=>sum+(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3*mesh.count,0),lod:this.quality==='low'?2:this.quality==='medium'?1:0,assets:[...new Set(batches.map(batch=>batch.mesh.userData.generatedWorldAsset as string))].sort()};}
  /** Snapshot only when requested by world-art QA; runtime colliders remain independent from the selected render LOD. */
  get generatedRockColliderBounds():{position:Vec3;halfExtents:Vec3;rotation:number;asset:string}[]{const assets=['large_boulder_a','large_boulder_b','large_boulder_c','coastal_rock','alpine_rock'];return this.outcropBatches.flatMap(batch=>batch.collisionRefs.flatMap(collider=>collider?[{position:{...collider.position},halfExtents:{...collider.halfExtents},rotation:collider.rotation??0,asset:assets[batch.variant]!}]:[]));}
  get generatedCliffModelStats():{instances:number;batches:number;triangles:number;lod:number;assets:string[]}{const meshes=this.cliffBatches.filter(batch=>batch.mesh.userData.generatedWorldAsset).map(batch=>batch.mesh);return{instances:meshes.reduce((sum,mesh)=>sum+mesh.count,0),batches:meshes.length,triangles:meshes.reduce((sum,mesh)=>sum+(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3*mesh.count,0),lod:this.quality==='low'?2:this.quality==='medium'?1:0,assets:[...new Set(meshes.map(mesh=>mesh.userData.generatedWorldAsset as string))].sort()};}
  get cliffInstances():{position:Vec3;scale:Vec3;up:Vec3;asset:string}[]{const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);return this.cliffBatches.flatMap(batch=>Array.from({length:batch.mesh.count},(_,index)=>{batch.mesh.getMatrixAt(index,matrix);matrix.decompose(position,rotation,scale);up.set(0,1,0).applyQuaternion(rotation);return{position:{x:position.x,y:position.y,z:position.z},scale:{x:scale.x,y:scale.y,z:scale.z},up:{x:up.x,y:up.y,z:up.z},asset:['cliff_slab_a','cliff_slab_b'][batch.variant]!};}));}
  get generatedCliffColliderBounds():{position:Vec3;halfExtents:Vec3;rotation:number;asset:string}[]{return this.cliffBatches.flatMap(batch=>batch.collisionRefs.map(collider=>({position:{...collider.position},halfExtents:{...collider.halfExtents},rotation:collider.rotation??0,asset:['cliff_slab_a','cliff_slab_b'][batch.variant]!})));}
  /** Rock-resource proxies exposed only through the explicit Testing Mode snapshot. */
  get resourceRockColliderBounds():{position:Vec3;halfExtents:Vec3;rotation:number;asset:string;nodeId:string}[]{const kinds=new Map(this.nodes.map(node=>[node.id,node.kind]));return this.colliders.flatMap(collider=>{const kind=collider.nodeId?kinds.get(collider.nodeId):undefined;return collider.nodeId&&(kind==='stone'||kind==='metal'||kind==='sulfur'||kind==='hqmetal')?[{position:{...collider.position},halfExtents:{...collider.halfExtents},rotation:collider.rotation??0,asset:kind,nodeId:collider.nodeId}]:[];});}
  get treeColliderBounds():{position:Vec3;halfExtents:Vec3;rotation:number;nodeId:string}[]{const treeIds=new Set(this.nodes.filter(node=>node.kind==='tree').map(node=>node.id));return this.colliders.flatMap(collider=>collider.nodeId&&treeIds.has(collider.nodeId)?[{position:{...collider.position},halfExtents:{...collider.halfExtents},rotation:collider.rotation??0,nodeId:collider.nodeId}]:[]);}
  get generatedShoreModelStats():{instances:number;triangles:number;lod:number;asset:string|null}{const batch=this.shoreDriftwoodBatch,mesh=batch?.mesh;return{instances:mesh?.count??0,triangles:mesh?((mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3)*mesh.count:0,lod:this.quality==='low'?2:this.quality==='medium'?1:0,asset:mesh?.userData.generatedWorldAsset??mesh?.userData.builtAsset??null};}
  get generatedShorePebbleStats():{instances:number;batches:number;triangles:number;lod:number;assets:string[]}{const batches=this.shorePebbleBatches.filter(batch=>batch.mesh.userData.generatedWorldAsset);return{instances:batches.reduce((sum,batch)=>sum+batch.mesh.count,0),batches:batches.length,triangles:batches.reduce((sum,batch)=>sum+(batch.mesh.geometry.index?.count??batch.mesh.geometry.getAttribute('position').count)/3*batch.mesh.count,0),lod:this.quality==='low'?2:this.quality==='medium'?1:0,assets:[...new Set(batches.map(batch=>batch.mesh.userData.generatedWorldAsset as string))].sort()};}
  get generatedResourceRockStats():{instances:number;visibleInstances:number;batches:number;triangles:number;lod:number;assets:string[]}{const meshes=this.resourceRockMeshes.filter(batch=>batch.mesh.userData.generatedWorldAsset);return{instances:meshes.length,visibleInstances:meshes.filter(batch=>batch.mesh.visible).length,batches:new Set(meshes.map(batch=>batch.mesh.userData.generatedWorldAsset)).size,triangles:meshes.reduce((sum,batch)=>sum+(batch.mesh.geometry.index?.count??batch.mesh.geometry.getAttribute('position').count)/3,0),lod:this.quality==='low'?2:this.quality==='medium'?1:0,assets:[...new Set(meshes.map(batch=>batch.mesh.userData.generatedWorldAsset as string))].sort()};}
  get developmentGeometryDiagnostics():{library:'legacy-v0.16'|'procedural'|'cp28-island';enabled:boolean;mode:'original'|'candidate';candidateApplied:boolean;lod:number;originalInstances:number;originalTriangles:number;candidateInstances:number;candidateTriangles:number;assets:string[];placements:{asset:string;position:Vec3;scale:Vec3}[];colliders:{rocks:unknown[];cliffs:unknown[];resources:unknown[]};contact:{sampleCount:number;maxAbsAdjustment:number;meanAbsAdjustment:number}}{
    const library=this.developmentIsland?'cp28-island':this.legacyRockLibraryLoaded?'legacy-v0.16':'procedural';
    if(!this.developmentIsland)return{library,enabled:false,mode:'original',candidateApplied:false,lod:this.quality==='low'?2:this.quality==='medium'?1:0,originalInstances:0,originalTriangles:0,candidateInstances:0,candidateTriangles:0,assets:[],placements:[],colliders:{rocks:this.generatedRockColliderBounds,cliffs:this.generatedCliffColliderBounds,resources:this.resourceRockColliderBounds},contact:{sampleCount:0,maxAbsAdjustment:0,meanAbsAdjustment:0}};
    const lod=this.quality==='low'?2:this.quality==='medium'?1:0,placements:{asset:string;position:Vec3;scale:Vec3}[]=[],assets=new Set<string>(),geometries:{asset:string;geometry:THREE.BufferGeometry;instances:number}[]=[],originalGeometries:{geometry:THREE.BufferGeometry;instances:number}[]=[],matrix=new THREE.Matrix4(),position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3();
    for(const batch of [...this.outcropBatches,...this.cliffBatches,...this.shorePebbleBatches]){const asset=String(batch.mesh.userData.generatedWorldAsset??'');if(!asset||!batch.generatedLods)continue;assets.add(asset);geometries.push({asset,geometry:batch.generatedLods[lod]!,instances:batch.mesh.count});if(batch.baseGeometry)originalGeometries.push({geometry:batch.baseGeometry,instances:batch.mesh.count});for(let i=0;i<batch.mesh.count;i++){batch.mesh.getMatrixAt(i,matrix);matrix.decompose(position,rotation,scale);placements.push({asset,position:{x:position.x,y:position.y,z:position.z},scale:{x:scale.x,y:scale.y,z:scale.z}});}}
    for(const batch of this.resourceRockMeshes){const asset=String(batch.mesh.userData.generatedWorldAsset);assets.add(asset);geometries.push({asset,geometry:batch.generatedLods[lod]!,instances:1});for(const original of batch.originalMeshes)originalGeometries.push({geometry:original.geometry,instances:1});batch.mesh.getWorldPosition(position);batch.mesh.getWorldScale(scale);placements.push({asset,position:{x:position.x,y:position.y,z:position.z},scale:{x:scale.x,y:scale.y,z:scale.z}});}
    if(this.brokenStoneDebris){geometries.push({asset:'broken_stone',geometry:this.brokenStoneDebris.generatedLods[lod]!,instances:this.brokenStoneDebris.mesh.count});if(this.brokenStoneDebris.originalMesh)originalGeometries.push({geometry:this.brokenStoneDebris.originalMesh.geometry,instances:this.brokenStoneDebris.originalMesh.count});}
    const candidateInstances=geometries.reduce((sum,batch)=>sum+batch.instances,0),candidateTriangles=geometries.reduce((sum,batch)=>sum+(batch.geometry.index?.count??batch.geometry.getAttribute('position').count)/3*batch.instances,0),originalInstances=originalGeometries.reduce((sum,batch)=>sum+batch.instances,0),originalTriangles=originalGeometries.reduce((sum,batch)=>sum+(batch.geometry.index?.count??batch.geometry.getAttribute('position').count)/3*batch.instances,0);let totalAdjustment=0,maxAbsAdjustment=0,sampleCount=0;
    for(const batch of [...this.outcropBatches,...this.cliffBatches]){const geometry=batch.generatedLods?.[lod];if(!geometry)continue;for(let i=0;i<batch.mesh.count;i++){batch.mesh.getMatrixAt(i,matrix);const adjustment=terrainContactOffset(geometry,matrix,(x,z)=>this.heightAt(x,z),.035),absolute=Math.abs(adjustment);totalAdjustment+=absolute;maxAbsAdjustment=Math.max(maxAbsAdjustment,absolute);sampleCount++;}}
    return{library,enabled:this.developmentIsland,mode:this.developmentGeometryMode,candidateApplied:this.developmentIsland&&this.developmentGeometryMode==='candidate',lod,originalInstances,originalTriangles:Math.round(originalTriangles),candidateInstances,candidateTriangles:Math.round(candidateTriangles),assets:[...assets].sort(),placements,colliders:{rocks:this.generatedRockColliderBounds,cliffs:this.generatedCliffColliderBounds,resources:this.resourceRockColliderBounds},contact:{sampleCount,maxAbsAdjustment,meanAbsAdjustment:sampleCount?totalAdjustment/sampleCount:0}};
  }
  get generatedBrokenStoneStats():{instances:number;triangles:number;lod:number;asset:string|null;positions:Vec3[]}{const batch=this.brokenStoneDebris;return{instances:batch?.mesh.count??0,triangles:batch?((batch.mesh.geometry.index?.count??batch.mesh.geometry.getAttribute('position').count)/3)*batch.mesh.count:0,lod:this.quality==='low'?2:this.quality==='medium'?1:0,asset:batch?.mesh.userData.generatedWorldAsset??null,positions:batch?.positions.map(position=>({...position}))??[]};}
  get treeCrownScales():[number,number,number][]{const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3();return this.treeBatches.flatMap(batch=>Array.from({length:batch.crowns.count},(_,index)=>{batch.crowns.getMatrixAt(index,matrix);matrix.decompose(position,rotation,scale);return[scale.x,scale.y,scale.z] as [number,number,number];}));}
  get renderedTreeIds():string[]{return this.treeBatches.flatMap(batch=>batch.instances.filter(tree=>tree.visible).map(tree=>tree.id));}
  get fallingTreeCount():number{return this.fallingTrees.size;}
  get fallingTreeDiagnostics():{fallingTrees:number;activeFalls:{id:string;elapsed:number;duration:number;hold:number;fade:number;total:number;remaining:number;visible:boolean;renderIndex:number}[]}{
    const activeFalls=[...this.fallingTrees.entries()].map(([id,fall])=>{
      const total=fall.duration+fall.hold+fall.fade,tree=this.treeInstancesById.get(id);
      return{id,elapsed:fall.elapsed,duration:fall.duration,hold:fall.hold,fade:fall.fade,total,remaining:Math.max(0,total-fall.elapsed),visible:tree?.visible??false,renderIndex:tree?.renderIndex??-1};
    });
    return{fallingTrees:this.fallingTrees.size,activeFalls};
  }
  /** How the places tried for the meadow ended: on a road, too bare for grass, grown. */
  readonly grassPlaces={road:0,bare:0,grown:0};
  get grassInstanceCount():number{return this.grassChunks.reduce((n,chunk)=>n+chunk.fullCount,0);}
  get grassChunkCount():number{return this.grassChunks.length;}
  get groundDecalStats():{name:string;instances:number;fullCount:number}[]{return this.decalMeshes.map(mesh=>({name:mesh.name,instances:mesh.count,fullCount:this.detailMeshes.find(detail=>detail.mesh===mesh)?.fullCount??mesh.count}));}
  get outcropInstances():{position:Vec3;scale:Vec3;asset:string;biome:string;temperature:number}[]{
    const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3(),assets=['large_boulder_a','large_boulder_b','large_boulder_c','coastal_rock','alpine_rock'],batches=this.outcropBatches.length?this.outcropBatches:this.root.children.filter((object):object is THREE.InstancedMesh=>object instanceof THREE.InstancedMesh&&object.name==='Weathered granite outcrops').map(mesh=>({mesh,variant:mesh.userData.rockVariant as number??0}));
    return batches.flatMap(batch=>Array.from({length:batch.mesh.count},(_,index)=>{batch.mesh.getMatrixAt(index,matrix);matrix.decompose(position,rotation,scale);return{position:{x:position.x,y:position.y,z:position.z},scale:{x:scale.x,y:scale.y,z:scale.z},asset:batch.mesh.userData.generatedWorldAsset as string??assets[batch.variant]??`procedural_rock_${batch.variant}`,biome:this.biomeAt(position.x,position.z),temperature:this.terrain.climateAt(position.x,position.z).temperature};}));
  }
  get reedInstanceCount():number{const reeds=this.root.getObjectByName('Marsh reeds');return reeds instanceof THREE.InstancedMesh?reeds.count:0;}
  get marshReedLocations():Vec3[]{return this.reedLocations;}
  get marshPoolCount():number{const pools=this.root.getObjectByName('Marsh pools');return pools instanceof THREE.InstancedMesh?pools.count:0;}
  get marshPoolPositions():Vec3[]{return this.marshPoolLocations;}
  get rainPuddleCount():number{const puddles=this.root.getObjectByName('Rain puddles');return puddles instanceof THREE.InstancedMesh?puddles.count:0;}
  get rainPuddlePositions():Vec3[]{return this.rainPuddleLocations.map(point=>({...point}));}
  get rainPuddleOpacity():number{return this.rainPuddleMaterial?.opacity??0;}
  get treeFoliageWeatherResponse():boolean{return this.generatedTreeFoliageMaterial?.userData.tidelandWeatherResponse===true;}
  get proceduralFoliageWeatherResponse():boolean{return this.worldRevision<6||this.weatherResponsiveFoliage.length>=8&&this.weatherResponsiveFoliage.every(material=>material.userData.tidelandWeatherResponse===true);}
  get proceduralFoliageWindResponse():boolean{return this.worldRevision<6||this.windResponsiveFoliage.length>=8&&this.windResponsiveFoliage.every(material=>material.userData.tidelandWindResponse===true);}
  get developmentRockSurfacePositions():Vec3[]{if(!this.developmentIsland)return[];const matrix=new THREE.Matrix4(),point=new THREE.Vector3();return this.outcropBatches.flatMap(batch=>Array.from({length:batch.mesh.count},(_,index)=>{batch.mesh.getMatrixAt(index,matrix);point.setFromMatrixPosition(matrix);return{x:point.x,y:point.y,z:point.z};}));}
  get developmentMaterialTargets():{material:ApprovedDevelopmentMaterial|null;rockMeshes:number;terrainPatch:boolean;worldTerrain:boolean;terrainCandidateLayers:{id:string;blend:string;hasAo:boolean;hasNormal:boolean}[];barkInstances:number;rockMaterialSignature:{uuid:string;name:string;map:string|null;normalMap:string|null;roughnessMap:string|null;vertexColors:boolean}|null;markersUseVertexColors:boolean;markerUsesInstancedShader:boolean;markerHasWorldDetailMaps:boolean}{
    const surface=this.developmentCandidate?DEVELOPMENT_MATERIAL_VARIANTS[this.developmentCandidate.id].surface:null,marker=this.root.children.find(object=>object.name==='Development Island marker · hub'),markerMaterial=marker instanceof THREE.Mesh?(Array.isArray(marker.material)?marker.material[0]:marker.material):null;
    const rockMesh=surface==='rock'?this.developmentOriginalMaterials.keys().next().value as THREE.Mesh|undefined:undefined,rockMaterial=rockMesh?(Array.isArray(rockMesh.material)?rockMesh.material[0]:rockMesh.material):null,textureId=(texture:THREE.Texture|null)=>texture?.uuid??null;
    const terrainCandidateLayers=((this.testWorldTerrainOriginal as THREE.MeshStandardMaterial|undefined)?.userData.terrainCandidateLayers as {id:string;blend:string;hasAo:boolean;hasNormal:boolean}[]|undefined)??[];
    return{material:this.developmentCandidate?.id??null,rockMeshes:surface==='rock'?this.developmentOriginalMaterials.size:0,terrainPatch:!!this.developmentGroundPatch?.visible,worldTerrain:!!this.testWorldTerrain,terrainCandidateLayers,barkInstances:surface==='bark'?this.treeBatches.reduce((count,batch)=>count+batch.fullCount,0):0,rockMaterialSignature:rockMaterial instanceof THREE.MeshStandardMaterial?{uuid:rockMaterial.uuid,name:rockMaterial.name,map:textureId(rockMaterial.map),normalMap:textureId(rockMaterial.normalMap),roughnessMap:textureId(rockMaterial.roughnessMap),vertexColors:rockMaterial.vertexColors}:null,markersUseVertexColors:markerMaterial?.vertexColors===true,markerUsesInstancedShader:!!markerMaterial&&markerMaterial.customProgramCacheKey()===this.stone.customProgramCacheKey(),markerHasWorldDetailMaps:!!markerMaterial&&(!!markerMaterial.map||!!markerMaterial.normalMap||!!markerMaterial.roughnessMap)};
  }
  get developmentTreePositions():Vec3[]{return this.developmentIsland?this.treeBatches.flatMap(batch=>batch.instances.filter(tree=>tree.visible).map(tree=>({x:tree.x,y:this.heightAt(tree.x,tree.z),z:tree.z}))):[];}
  get grassWeatherResponse():boolean{return this.grassMaterials.length>0&&this.grassMaterials.every(material=>material.userData.tidelandWeatherResponse===true);}
  get understoryLocations():{name:string;positions:Vec3[];visiblePositions:Vec3[]}[]{
    const matrix=new THREE.Matrix4(),position=new THREE.Vector3();
    const read=(mesh:THREE.InstancedMesh,count:number)=>Array.from({length:count},(_,i)=>{mesh.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);return{x:position.x,y:position.y,z:position.z};});
    return this.detailMeshes.filter(detail=>detail.mesh.name==='Forest fern understory'||detail.mesh.name==='Forest shrub understory'||detail.mesh.name==='Forest fallen logs'||detail.mesh.name==='Fallen twig litter'||detail.mesh.name==='Dry meadow tufts').map(detail=>({name:detail.mesh.name,positions:read(detail.mesh,detail.fullCount),visiblePositions:read(detail.mesh,detail.mesh.count)}));
  }

  constructor(readonly scene:THREE.Scene,readonly seed:number,worldGeneration:WorldGeneration=5,deferPopulation=false,readonly worldRevision:WorldRevision=5,developmentIsland=false,terrainTileCells:64|128|256|null=null,/** The caller runs `steps` itself; until they are done the island cannot be used. */later=false){
    this.steps=this.buildSteps(worldGeneration,deferPopulation,developmentIsland,terrainTileCells);if(!later)runAll(this.steps);
  }
  readonly steps:Steps;
  private*buildSteps(worldGeneration:WorldGeneration,deferPopulation:boolean,developmentIsland:boolean,terrainTileCells:64|128|256|null):Steps{
    const {scene,seed,worldRevision}=this;this.terrainTileCells=terrainTileCells;
    this.developmentIsland=developmentIsland;this.root.name=developmentIsland?'Tideland — Development Island':'Tideland — procedural island';scene.add(this.root);
    const sTerrain=beginSpan('env.terrain','world',{generation:worldGeneration,revision:worldRevision});this.terrain=new IslandTerrain(seed,worldGeneration,worldRevision,developmentIsland,true);yield*this.terrain.steps;endSpan(sTerrain);this.terrainGeometry=this.terrain.geometry;this.spawn={...this.terrain.spawn};
    const sLayout=beginSpan('env.layout','world');this.terrain.hold();
    if(!developmentIsland&&worldGeneration===5&&worldRevision>=2)this.layout=generateWorldLayout(this.terrain,this.spawn,[],seed,worldRevision);
    yield;if(this.layout)for(const trail of this.layout.trails)for(const p of trail){const key=cellKey(Math.floor(p.x/16),Math.floor(p.z/16));const cell=this.roadCells.get(key)??[];cell.push(p);this.roadCells.set(key,cell);}
    yield;if(this.layout&&worldRevision>=OUTPOST_REVISION){const post=measureSync('env.tradingPost','world',()=>planTradingPost({halfSize:this.terrain.halfSize,heightAt:(x,z)=>this.terrain.heightAt(x,z),slopeAt:(x,z)=>this.terrain.slopeAt(x,z),biomeAt:(x,z)=>this.terrain.biomeAt(x,z),wet:(x,z,margin)=>this.wet(x,z,margin)},this.layout!.pois.map(p=>p.position),this.spawn,seed));if(post)this.layout.pois.push(post);}
    yield;if(this.layout&&worldRevision>=8)this.layout.pois.push(...measureSync('env.outposts','world',()=>planOutposts({halfSize:this.terrain.halfSize,heightAt:(x,z)=>this.terrain.heightAt(x,z),slopeAt:(x,z)=>this.terrain.slopeAt(x,z),biomeAt:(x,z)=>this.terrain.biomeAt(x,z),revision:worldRevision,wet:(x,z,margin)=>this.wet(x,z,margin)},this.layout!.pois.map(p=>p.position),this.layout!.trails,this.spawn,seed)));
    // Last of all, so that every older place stands where it stood.
    yield;if(this.layout&&worldRevision>=OUTPOST_REVISION&&this.terrain.sea){const plan=measureSync('env.harbor','world',()=>planHarbor({halfSize:this.terrain.halfSize,heightAt:(x,z)=>this.terrain.heightAt(x,z),slopeAt:(x,z)=>this.terrain.slopeAt(x,z),biomeAt:(x,z)=>this.terrain.biomeAt(x,z),wet:(x,z,margin)=>this.wet(x,z,margin)},this.layout!.pois.map(p=>p.position),this.spawn,seed,this.terrain.seaHalf));if(plan){this.harbor=plan;this.layout.pois.push({id:`outpost-${HARBOR_PLACE}`,name:OUTPOSTS[HARBOR_PLACE]!.name[0],position:{x:plan.x,y:HARBOR.LEVEL,z:plan.z},kind:HARBOR_PLACE,yaw:plan.yaw});}}
    yield;if(this.layout&&worldRevision>=OUTPOST_REVISION&&this.terrain.sea)for(const w of measureSync('env.wrecks','world',()=>planWrecks({half:this.terrain.halfSize,heightAt:(x,z)=>this.terrain.heightAt(x,z)},this.layout!.pois.map(p=>p.position),this.harbor?.berth??null,seed)))this.layout.pois.push({id:`wreck-${w.kind}`,name:OUTPOSTS[w.kind]!.name[0],position:{x:w.x,y:w.y,z:w.z},kind:w.kind,yaw:w.yaw});
    // One planner and one way of digging for every island.
    const dig=(yards?:readonly {x:number;z:number}[])=>{const t=this.terrain;t.shape(shapeGround(this.transport!,{halfSize:t.halfSize,step:t.step,resolution:t.resolution,heights:t.heights,wet:(x,z)=>this.wet(x,z,.6)},yards).heights);};
    const markWays=(plan:TransportPlan)=>{const mark=(p:Vec3,wide:number)=>{const key=cellKey(Math.floor(p.x/16),Math.floor(p.z/16)),cell=this.roadCells.get(key),point={x:p.x,y:p.y,z:p.z,wide};if(cell)cell.push(point);else this.roadCells.set(key,[point]);};
      for(const road of plan.roads)for(const p of road.points)mark(p,ROAD_HALF[road.kind]-1.25);if(plan.rail)plan.rail.points.forEach((p,i)=>{/* and the first metres of a tunnel, where the ground is open */if([-3,-2,-1,0,1,2,3].some(k=>plan.rail!.bed[(i+k+plan.rail!.bed.length)%plan.rail!.bed.length]!=='tunnel'))mark(p,2.6);});
      // Yards of the stops: no trees, rocks or chests on a platform or beside the stairs.
      for(const stop of plan.rail?.stops??[]){const line=plan.rail!,n=line.points.length,e=stop.entrance;if(e)for(let x=-9;x<=9;x+=3)for(let z=-12;z<=12;z+=3)mark({x:e.x+x*Math.cos(e.yaw)+z*Math.sin(e.yaw),y:e.y,z:e.z-x*Math.sin(e.yaw)+z*Math.cos(e.yaw)},2.4);else for(let k=-STOP_FLAT;k<=STOP_FLAT;k++){const i=Math.round(stop.at/RAIL_STEP)+k,p=line.points[(i+n)%n]!,q=line.points[(i+1+n)%n]!,l=Math.hypot(q.x-p.x,q.z-p.z)||1;for(const d of [-6.5,6.5])mark({x:p.x-(q.z-p.z)/l*d,y:p.y,z:p.z+(q.x-p.x)/l*d},2.6);}}
      for(const {link,entrance:e} of plan.deep?.stops??[])if(e&&!link)for(let x=-9;x<=9;x+=3)for(let z=-15;z<=12;z+=3)mark({x:e.x+x*Math.cos(e.yaw)+z*Math.sin(e.yaw),y:e.y,z:e.z-x*Math.sin(e.yaw)+z*Math.cos(e.yaw)},2.4);
      for(const c of plan.camps??[])for(let x=-CAMP_RADIUS+1;x<CAMP_RADIUS;x+=2.6)for(let z=-CAMP_RADIUS+1;z<CAMP_RADIUS;z+=2.6)mark({x:c.x+x,y:c.y,z:c.z+z},1.4);
      for(const stop of plan.rail?.stops??[])if(stop.lot){const l=stop.lot;for(let x=-12;x<=12;x+=3)for(let z=-9;z<=9;z+=3)mark({x:l.x+x*Math.cos(l.yaw)+z*Math.sin(l.yaw),y:l.y,z:l.z-x*Math.sin(l.yaw)+z*Math.cos(l.yaw)},2.4);}
      for(const s of plan.rail?.sidings??[])if(s.stop<0){const line=plan.rail!,n=line.points.length;for(let i=s.from/RAIL_STEP;i!==s.to/RAIL_STEP;i=(i+1)%n){const p=line.points[i]!,q=line.points[(i+1)%n]!,l=Math.hypot(q.x-p.x,q.z-p.z)||1;for(const d of [3,6])mark({x:p.x-(q.z-p.z)/l*d*s.side,y:p.y,z:p.z+(q.x-p.x)/l*d*s.side},2.6);}}
    };
    if(developmentIsland){const t=this.terrain,plan=this.transport=planDevelopmentTransport({halfSize:t.halfSize,spawn:this.spawn,fresh:t.fresh,heightAt:(x,z)=>t.heightAt(x,z)});dig();markWays(plan);
      const pois=DEVELOPMENT_ALL_PLACES.map(place=>({id:place.id,kind:place.kind,name:place.id,position:{x:place.x,y:this.terrain.heightAt(place.x,place.z),z:place.z}}));
      this.sites=placeLandmarkSites(this.terrain,{pois,trails:[...pois.filter(poi=>poi.kind<19).map(poi=>[{...poi.position},{...poi.position,z:-157}]),...plan.roads.map(road=>road.points)]});this.terrain.levelSites([{x:70,z:38,y:this.terrain.heightAt(70,38),inner:22,outer:32}]);dig(this.transportYards());}
    if(this.layout&&worldRevision>=12){const t=this.terrain,plan=this.transport=yield*transportSteps({halfSize:t.halfSize,spawn:this.spawn,fresh:t.fresh,heightAt:(x,z)=>t.heightAt(x,z)},this.layout!.pois.filter(p=>!isDeepWreck(p.kind)).map(p=>p.kind===HARBOR_PLACE&&p.yaw!==undefined?{id:p.id,kind:p.kind,x:p.position.x+Math.sin(p.yaw)*(HARBOR.GATE-3),z:p.position.z+Math.cos(p.yaw)*(HARBOR.GATE-3),yard:{yaw:p.yaw,y:HARBOR.LEVEL}}:{id:p.id,kind:p.kind,x:p.position.x,z:p.position.z}));yield;
      // The deep metro joins the old one: a way to it opens at the foot of two of its stairs.
      if(worldRevision>=DEEP_METRO_REVISION){plan.deep=yield*deepRailSteps({halfSize:t.halfSize,spawn:this.spawn,fresh:t.fresh,heightAt:(x,z)=>t.heightAt(x,z)},plan.rail,t.satellites,this.harbor);for(const s of plan.rail?.stops??[])if(plan.deep?.stops.some(d=>d.link===s.id))s.joined=true;}
      yield;dig();
      if(plan.deep){for(const s of plan.deep.stops)if(s.entrance&&!s.link&&s.place!=='harbor')s.character=characterOf(t.biomeAt(s.entrance.x,s.entrance.z));plan.camps=planIslandCamps(plan.deep,{heightAt:(x,z)=>t.heightAt(x,z),biomeAt:(x,z)=>t.biomeAt(x,z),wet:(x,z,m)=>this.wet(x,z,m)},this.layout.pois.map(p=>p.position),seed);}
      // The roads take the place of the old paths, in the same order as in the plan.
      this.layout.trails.splice(0,Infinity,...plan.roads.map(road=>road.points.map(p=>({...p}))));this.roadCells.clear();markWays(plan);}
    yield;if(this.layout&&worldRevision>=7)this.sites=measureSync('env.sites','world',()=>placeLandmarkSites(this.terrain,this.layout!));
    yield;if(this.layout&&this.transport){dig(this.transportYards());this.placeCaves(this.transport);}
    yield;if(this.layout&&worldRevision>=7){this.landforms=measureSync('env.landforms','world',()=>planLandforms({heightAt:(x,z)=>this.heightAt(x,z),slopeAt:(x,z)=>this.terrain.slopeAt(x,z),biomeAt:()=>'',climateAt:this.coverClimate(),free:(x,z,r)=>Math.hypot(x-this.spawn.x,z-this.spawn.z)>30+r&&this.layout!.pois.every(p=>Math.hypot(x-p.position.x,z-p.position.z)>17+r)&&!this.sites.some(site=>siteCovers(site,x,z,r+3))&&!this.wet(x,z,r+2)&&this.roadClear(x,z,1.6+r)},this.terrain.halfSize,seed,landformHulls as LandformHulls));for(const form of this.landforms){const n=Math.ceil((form.radius+6)/16),cx=Math.floor(form.x/16),cz=Math.floor(form.z/16);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const key=cellKey(cx+i,cz+j),cell=this.landformCells.get(key);if(cell)cell.push(form);else this.landformCells.set(key,[form]);}}}
    yield;this.terrain.release();endSpan(sLayout);
    yield;const terrainMat=measureSync('env.terrainMaterial','world',()=>terrainMaterial(this.worldRevision));this.surfaceWetness=terrainMat.userData.surfaceWetness as {value:number};this.materials.add(terrainMat);this.geometries.add(this.terrainGeometry);
    yield;if(this.transport?.rail||this.transport?.deep||this.caves.length){(this as {underground:Underground|null}).underground=new Underground(this.transport?.rail??null,this.caves,this.transport?.deep??null);const t=this.terrain,holes=[...this.transport?.rail?groundHoles(this.transport.rail):[],...this.transport?.deep?groundHoles(this.transport.deep):[],...this.caves.map(caveHole)],taken:number[]=[],at=this.terrainGeometry.getAttribute('position');openGround(this.terrainGeometry.index!,at,t.halfSize,t.step,t.resolution,holes,taken);
      const rim=groundRim(taken,at,holes),g=new THREE.BufferGeometry();for(const [name,source] of Object.entries(this.terrainGeometry.attributes)){const size=source.itemSize,values=new Float32Array(rim.length*size);rim.forEach((p,i)=>{for(let k=0;k<size;k++)values[i*size+k]=p.share.reduce((sum,w,c)=>sum+w*source.getComponent(p.corner[c]!,k),0);});g.setAttribute(name,new THREE.BufferAttribute(values,size));}g.setIndex(Array.from({length:rim.length},(_,i)=>i));if(rim.length)this.groundEdge=g;}
    yield;measureSync('env.terrainTiles','world',()=>{
      const renderGeometries=terrainTileCells?createTerrainTiles(this.terrainGeometry,this.terrain.resolution,terrainTileCells):[this.terrainGeometry];
      renderGeometries.forEach((geometry,index)=>{const ground=new THREE.Mesh(geometry,terrainMat);ground.name=index===0?'Island ground':`Island ground tile ${index}`;ground.receiveShadow=true;ground.frustumCulled=true;this.root.add(ground);this.groundMeshes.push(ground);this.geometries.add(geometry);});
      if(this.groundEdge){const ground=new THREE.Mesh(this.groundEdge,terrainMat);ground.name='Island ground edge';ground.receiveShadow=true;this.root.add(ground);this.groundMeshes.push(ground);this.geometries.add(this.groundEdge);}
      if(this.terrain.sea){const parts=this.terrain.sea.shallows(-3.2);if(parts.length){const g=mergeGeometries(parts.map(t=>this.seaTile(t)));if(g){this.shallows=this.seaGround(g,'Sea floor by the shore');this.shallows.visible=true;}}this.seaGrowing=this.terrain.sea.grow();}
    });
    yield;this.atmosphere=measureSync('env.atmosphere','world',()=>new Atmosphere(scene,this.terrain.heightTexture,this.terrain.size,seed,this.worldRevision,developmentIsland));
    yield;const sFoliage=beginSpan('env.foliageAndBarkMaterials','world');
    this.generatedBarkMaps=woodSurfaceMaps(449);this.bark=treeBarkMaterial(barkTexture(this.worldRevision>=6),this.generatedBarkMaps);addWeatherSurfaceResponse(this.bark,this.surfaceWetness,.58,.58);this.shoreWood=woodMaterial('#696858');addWeatherSurfaceResponse(this.shoreWood,this.surfaceWetness,.48,.50);
    yield;this.leaves=this.foliageMaterial(leavesTexture(667,this.worldRevision>=6),this.worldRevision>=6?0xc7d09e:0xffffff,this.worldRevision>=6?.065:.095);this.leafMass=new THREE.MeshLambertMaterial({map:this.worldRevision>=6?makeLeafMassTexture():null,color:this.worldRevision>=6?0xffffff:0x788c46,emissive:this.worldRevision>=6?0x2a401b:0x0b1008,emissiveIntensity:this.worldRevision>=6?.55:.012});this.pineMass=new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x080d06,emissiveIntensity:.04,flatShading:true,vertexColors:true});this.pine=this.foliageMaterial(pineTexture(this.worldRevision>=6),0xffffff,.115);this.palm=this.foliageMaterial(palmTexture(),0xffffff,.095);
    this.addFoliageWeatherResponse(this.leafMass,.42);this.addFoliageWeatherResponse(this.pineMass,.42);this.addRevision6FoliageWindResponse(this.leafMass,.7,.12);this.addRevision6FoliageWindResponse(this.pineMass,.7,.12);
    endSpan(sFoliage);
    yield;const sRocks=beginSpan('env.rockMaterials','world');
    const rockStyle=rockMaterialStyle(this.worldRevision),rockWetness=this.worldRevision>=6?this.surfaceWetness:undefined;this.stone=stoneMaterial(rockStyle.resourceTint,rockStyle.vertexColors,rockWetness);this.outcrop=stoneMaterial(rockStyle.outcropTint,rockStyle.vertexColors,rockWetness);this.metal=stoneMaterial(0x8b7567,rockStyle.vertexColors,rockWetness);this.sulfur=stoneMaterial(0xb7a74a,rockStyle.vertexColors,rockWetness);this.hqmetal=stoneMaterial(0x65757d,rockStyle.vertexColors,rockWetness);
    endSpan(sRocks);
    this.fiber=new THREE.MeshStandardMaterial({color:0x5e753e,roughness:.85,side:THREE.DoubleSide});this.berries=new THREE.MeshStandardMaterial({color:0x98383c,roughness:.7});
    [this.bark,this.shoreWood,this.leaves,this.leafMass,this.pineMass,this.pine,this.palm,this.stone,this.outcrop,this.metal,this.sulfur,this.hqmetal,this.fiber,this.berries,this.invisible].forEach(m=>this.materials.add(m));
    if(developmentIsland){this.addDevelopmentZoneMarkers();this.addDevelopmentPaths();const yards=buildDevelopmentYards({heightAt:(x,z)=>this.heightAt(x,z),wetness:this.surfaceWetness,sites:this.sites,sign:(en,cs,letter)=>this.developmentSign(en,cs,letter),own:geometry=>this.own(geometry),keep:material=>{this.materials.add(material);}});this.root.add(yards.root,buildDevelopmentWays({heightAt:(x,z)=>this.heightAt(x,z),wetness:this.surfaceWetness,own:g=>this.own(g),keep:m=>{this.materials.add(m);}}));this.yardSolids.push(...yards.solids);this.addDevelopmentMaterialPreviews();this.addDevelopmentGroundPatch();}
    yield;if(!deferPopulation)this.populateNow();
  }
  private addDevelopmentMaterialPreviews():void {
    const centerX=this.spawn.x+10,centerZ=this.spawn.z+12,groundY=this.heightAt(centerX,centerZ)+.16,groundGeometry=this.own(new THREE.PlaneGeometry(3.2,3.2)),rockGeometry=this.own(new THREE.IcosahedronGeometry(1.25,2)),barkGeometry=this.own(new THREE.CylinderGeometry(.34,.48,3.2,16,8)),structureGeometry=this.own(new THREE.BoxGeometry(3.2,.9,.22));
    groundGeometry.rotateX(-Math.PI/2);groundGeometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(groundGeometry.getAttribute('position').count*3).fill(1),3));rockGeometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(rockGeometry.getAttribute('position').count*3).fill(1),3));barkGeometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(barkGeometry.getAttribute('position').count*3).fill(1),3));
    const originalGroundMap=groundTexture('dirt',DEVELOPMENT_ISLAND.seed),originalGround=new THREE.MeshStandardMaterial({name:'Development Island original soil sample',map:originalGroundMap,color:0xffffff,roughness:.96});this.developmentPreviewTextures.add(originalGroundMap);this.developmentPreviewMaterials.add(originalGround);
    const originalRock=this.stone.clone();originalRock.name='Development Island original rock sample';this.developmentPreviewMaterials.add(originalRock);const originalBark=this.bark.clone();originalBark.name='Development Island original bark sample';this.developmentPreviewMaterials.add(originalBark);const originalStructure=new THREE.MeshStandardMaterial({name:'Development Island original wooden structure sample',color:0x95836b,roughness:.94});this.developmentPreviewMaterials.add(originalStructure);
    const terrainIds=Object.values(DEVELOPMENT_MATERIAL_VARIANTS).filter(profile=>profile.surface==='terrain').map(profile=>profile.id),rockIds=Object.values(DEVELOPMENT_MATERIAL_VARIANTS).filter(profile=>profile.surface==='rock').map(profile=>profile.id),barkIds=Object.values(DEVELOPMENT_MATERIAL_VARIANTS).filter(profile=>profile.surface==='bark').map(profile=>profile.id),structureIds=Object.values(DEVELOPMENT_MATERIAL_VARIANTS).filter(profile=>profile.surface==='structure').map(profile=>profile.id),equipmentIds=Object.values(DEVELOPMENT_MATERIAL_VARIANTS).filter(profile=>profile.surface==='equipment').map(profile=>profile.id);
    for(const id of [...terrainIds,...rockIds,...barkIds,...structureIds,...equipmentIds]){
      const surface=DEVELOPMENT_MATERIAL_VARIANTS[id].surface,isGround=surface==='terrain',isBark=surface==='bark',isStructure=surface==='structure',isEquipment=surface==='equipment',index=isGround?terrainIds.indexOf(id):isBark?barkIds.indexOf(id):isStructure?structureIds.indexOf(id):isEquipment?equipmentIds.indexOf(id):rockIds.indexOf(id),x=isGround?centerX-7+index*3.5:isBark?centerX-7+index*3.8:isStructure?centerX-7+index*3.8:isEquipment?centerX-7+index*3.8:centerX-6+(index%5)*2.4,z=centerZ+(isGround?0:isBark?-5:isStructure?-10:isEquipment?-15:3.4+Math.floor(index/5)*2.4);
      const geometry=isGround?groundGeometry:isBark?barkGeometry:isStructure||isEquipment?structureGeometry:rockGeometry,originalMaterial=isGround?originalGround:isBark?originalBark:isStructure||isEquipment?originalStructure:originalRock,sampleLift=isGround?0:isBark?1.6:isStructure||isEquipment ? .45 : 1.25;
      const candidateMaterial=new THREE.MeshStandardMaterial({name:`${id} candidate sample`,color:0xffffff,roughness:1});this.developmentPreviewMaterials.add(candidateMaterial);
      const original=new THREE.Mesh(geometry,originalMaterial),candidate=new THREE.Mesh(geometry,candidateMaterial);
      original.name=`Development material ${id} original`;candidate.name=`Development material ${id} candidate`;
      original.position.set(x,groundY+sampleLift,z);candidate.position.copy(original.position);original.castShadow=candidate.castShadow=true;original.receiveShadow=candidate.receiveShadow=true;
      original.userData.materialSample={material:id,mode:'original'};candidate.userData.materialSample={material:id,mode:'candidate'};original.userData.developmentMaterialPreview={id,mode:'original'};candidate.userData.developmentMaterialPreview={id,mode:'candidate'};
      // A sample appears only while the tester compares that material. Left on, the soil samples ran as a row of brown squares over the meadow and out to sea.
      original.visible=candidate.visible=false;this.root.add(original,candidate);this.developmentPreviewMeshes.set(id,{original,candidate});
      this.developmentPreviewHomePositions.set(id,original.position.clone());
    }
  }
  private addDevelopmentGroundPatch():void {
    const center=DEVELOPMENT_MATERIAL_SURFACES.ground085,half=center.sizeMeters/2,segments=16,positions:number[]=[],uvs:number[]=[],alphas:number[]=[],indices:number[]=[];
    for(let z=0;z<=segments;z++)for(let x=0;x<=segments;x++){const u=x/segments,v=z/segments,px=center.x+(u*2-1)*half,pz=center.z+(v*2-1)*half,edge=Math.min(u,v,1-u,1-v),alpha=THREE.MathUtils.smoothstep(edge,0,.12);positions.push(px,this.heightAt(px,pz)+.28,pz);uvs.push(px/center.uvMetersPerRepeat,pz/center.uvMetersPerRepeat);alphas.push(1,1,1,alpha);if(x<segments&&z<segments){const a=z*(segments+1)+x,b=a+segments+1;indices.push(a,b,a+1,a+1,b,b+1);}}
    const geometry=this.own(new THREE.BufferGeometry());geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(alphas,4));geometry.setIndex(indices);geometry.computeVertexNormals();
    const material=new THREE.MeshStandardMaterial({name:'Development Island Ground085 conforming terrain candidate',color:0xffffff,roughness:1,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:THREE.DoubleSide});
    addWeatherSurfaceResponse(material,this.surfaceWetness,.72,.28);this.developmentPreviewMaterials.add(material);
    const mesh=new THREE.Mesh(geometry,material);mesh.name='Development Island Ground085 conforming terrain candidate';mesh.visible=false;mesh.receiveShadow=true;mesh.userData.developmentMaterialTarget='ground-085';this.root.add(mesh);this.developmentGroundPatch=mesh;
  }
  setDevelopmentMaterialPreview(id:ApprovedDevelopmentMaterial,mode:'original'|'candidate',candidate:THREE.Material|null):void {
    if(!this.developmentIsland||!this.developmentPreviewMeshes.has(id))return;
    for(const [key,meshes] of this.developmentPreviewMeshes){
      const active=key===id&&mode==='candidate'&&!!candidate;
      const previous=Array.isArray(meshes.candidate.material)?meshes.candidate.material[0]:meshes.candidate.material;
      // Inactive samples must not retain a material whose cache-owned maps have been released.
      const next=active?candidate!:previous?.userData.developmentTextureSet?new THREE.MeshStandardMaterial({name:`${key} unloaded candidate fallback`,color:0xffffff,roughness:1}):previous;
      if(next&&previous!==next){
        meshes.candidate.material=next;
        if(this.developmentGroundPatch?.material===previous)this.developmentGroundPatch.material=next;
        if(previous&&this.developmentPreviewMaterials.has(previous)){this.developmentPreviewMaterials.delete(previous);previous.dispose();}
        this.developmentPreviewMaterials.add(next);
      }
      meshes.original.visible=key===id&&mode==='original';meshes.candidate.visible=active;this.labelSamples(key,meshes);
    }
  }
  /** Names are drawn only for samples that were shown at least once. */
  private labelSamples(id:string,samples:{original:THREE.Mesh;candidate:THREE.Mesh}):void{
    for(const mode of ['original','candidate'] as const){const mesh=samples[mode];if(!mesh.visible||mesh.getObjectByName('Material sample label'))continue;const {sprite,material,map}=sampleLabel(id as ApprovedDevelopmentMaterial,mode);this.developmentPreviewMaterials.add(material);this.developmentPreviewTextures.add(map);mesh.geometry.computeBoundingBox();sprite.position.y=mesh.geometry.boundingBox!.max.y+.62;mesh.add(sprite);}
  }
  /** Everything on the Development Island that explains itself under the crosshair. */
  materialSamples():THREE.Object3D[]{const found:THREE.Object3D[]=[];this.root.traverse(object=>{if(object.userData.materialSample)found.push(object);});return found;}
  setDevelopmentMaterialReview(candidates:ReadonlyMap<string,THREE.Material>):string[]{
    if(!this.developmentIsland)return[];
    const centerX=this.spawn.x+10,centerZ=this.spawn.z+12;
    if(candidates.size){
      let index=0;
      const columns=6,rows=Math.ceil(candidates.size/columns),spacingX=3.6,spacingZ=3.8;
      for(const id of candidates.keys()){
        const samples=this.developmentPreviewMeshes.get(id);if(!samples)continue;
        const column=index%columns,row=Math.floor(index/columns),x=centerX+(column-(Math.min(columns,candidates.size)-1)/2)*spacingX,z=centerZ+(row-(rows-1)/2)*spacingZ;
        const surface=DEVELOPMENT_MATERIAL_VARIANTS[id as ApprovedDevelopmentMaterial]?.surface,y=this.heightAt(x,z)+.16,sampleLift=surface==='terrain'?0:surface==='bark'?1.6:surface==='rock'?1.25:.45;
        samples.original.position.set(x,y+sampleLift,z);samples.candidate.position.copy(samples.original.position);index++;
      }
    }else for(const [id,samples] of this.developmentPreviewMeshes){const home=this.developmentPreviewHomePositions.get(id);if(home){samples.original.position.copy(home);samples.candidate.position.copy(home);}}
    for(const [id,samples] of this.developmentPreviewMeshes){
      const active=candidates.get(id),previous=Array.isArray(samples.candidate.material)?samples.candidate.material[0]:samples.candidate.material;
      const fallback=previous?.userData.developmentTextureSet?new THREE.MeshStandardMaterial({name:`${id} unloaded candidate fallback`,color:0xffffff,roughness:1}):previous;
      const next=active??fallback;
      if(next&&previous!==next){samples.candidate.material=next;if(this.developmentGroundPatch?.material===previous)this.developmentGroundPatch.material=next;if(previous&&this.developmentPreviewMaterials.has(previous)){this.developmentPreviewMaterials.delete(previous);previous.dispose();}this.developmentPreviewMaterials.add(next);}
      samples.original.visible=false;samples.candidate.visible=!!active;this.labelSamples(id,samples);
    }
    if(this.developmentGroundPatch)this.developmentGroundPatch.visible=false;
    return [...candidates.keys()].filter(id=>this.developmentPreviewMeshes.has(id)).sort();
  }
  get developmentMaterialReviewStats(){const centerX=this.spawn.x+10,centerZ=this.spawn.z+12,cameraX=centerX+20,cameraZ=centerZ+58;return{active:this.developmentPreviewMeshes.size>0&&[...this.developmentPreviewMeshes.values()].some(samples=>samples.candidate.visible),visibleCandidates:[...this.developmentPreviewMeshes].filter(([,samples])=>samples.candidate.visible).map(([id])=>id).sort(),visibleOriginals:[...this.developmentPreviewMeshes].filter(([,samples])=>samples.original.visible).map(([id])=>id).sort(),gallery:this.developmentIsland?{center:{x:centerX,y:this.heightAt(centerX,centerZ),z:centerZ},camera:{x:cameraX,y:this.heightAt(cameraX,cameraZ)+28,z:cameraZ},focus:{x:centerX,y:this.heightAt(centerX,centerZ)+.7,z:centerZ}}:null};}
  private preserveDevelopmentAlphaCoverage(material:THREE.MeshStandardMaterial):void{
    if(material.alphaTest<.5||!material.map)return;
    const source=material.map;let coverageTexture=this.developmentAlphaCoverageTextures.get(source);
    if(!coverageTexture){coverageTexture=createAlphaCoverageDataTexture(source,material.alphaTest);coverageTexture.userData.tidelandSharedAlphaCoverage=true;this.developmentAlphaCoverageTextures.set(source,coverageTexture);this.developmentPreviewTextures.add(coverageTexture);}
    material.map=coverageTexture;material.needsUpdate=true;
  }
  useDevelopmentFernModel(asset:THREE.Object3D):number{
    if(!this.developmentIsland||this.developmentFern)return this.developmentFern?.triangleCounts[0]??0;
    const levels=['LOD0','LOD1','LOD2','LOD3'].map(name=>asset.getObjectByName(name));if(levels.some(level=>!level))return 0;asset.updateMatrixWorld(true);
    const source=this.detailMeshes.find(detail=>detail.mesh.name==='Forest fern understory')?.mesh;if(!source)return 0;
    const zone=DEVELOPMENT_ZONES.find(item=>item.id==='forest')!,placements=[-4,0,4].map((offset,index)=>({x:DEVELOPMENT_FERN_SHOWCASE.x+offset,y:0,z:DEVELOPMENT_FERN_SHOWCASE.z,rotation:index*Math.PI*.72,scale:1}));
    const original=new THREE.InstancedMesh(source.geometry,Array.isArray(source.material)?source.material[0]!:source.material,placements.length);original.name='Development fern procedural Original samples';original.castShadow=original.receiveShadow=true;
    placements.forEach((point,index)=>{this.matrixDummy.position.set(point.x,this.heightAt(point.x,point.z),point.z);this.matrixDummy.rotation.set(0,point.rotation,0);this.matrixDummy.scale.setScalar(point.scale);this.matrixDummy.updateMatrix();original.setMatrixAt(index,this.matrixDummy.matrix);});original.computeBoundingSphere();original.visible=false;/* the old plant is shown only when the comparison asks for it */this.root.add(original);
    const lodMeshes:THREE.InstancedMesh[][]=[],triangleCounts:number[]=[];
    for(const [lodIndex,level] of levels.entries()){
      level!.updateMatrixWorld(true);const inverse=level!.matrixWorld.clone().invert(),meshes:THREE.InstancedMesh[]=[];let triangles=0;
      level!.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const geometry=object.geometry.clone();geometry.applyMatrix4(inverse.clone().multiply(object.matrixWorld));geometry.computeBoundingSphere();const sourceMaterial=Array.isArray(object.material)?object.material[0]:object.material;if(!(sourceMaterial instanceof THREE.MeshStandardMaterial)){geometry.dispose();return;}const material=sourceMaterial.clone();material.side=THREE.DoubleSide;material.alphaTest=Math.max(.5,material.alphaTest);material.needsUpdate=true;this.preserveDevelopmentAlphaCoverage(material);addInstanceWindResponse(material,this.windUniform,this.windStrengthUniform,.13,.36);addWeatherSurfaceResponse(material,this.surfaceWetness,.52,.62);this.materials.add(material);this.geometries.add(geometry);const mesh=new THREE.InstancedMesh(geometry,material,placements.length);mesh.name=`Development fern_02 Candidate LOD${lodIndex} · ${object.name}`;mesh.castShadow=true;mesh.receiveShadow=true;this.bindWindDepth(mesh,material,.13,.36);mesh.visible=false;placements.forEach((point,index)=>{this.matrixDummy.position.set(point.x,this.heightAt(point.x,point.z),point.z);this.matrixDummy.rotation.set(0,point.rotation,0);this.matrixDummy.scale.setScalar(point.scale);this.matrixDummy.updateMatrix();mesh.setMatrixAt(index,this.matrixDummy.matrix);});mesh.computeBoundingSphere();this.root.add(mesh);meshes.push(mesh);triangles+=(geometry.index?.count??geometry.getAttribute('position').count)/3*placements.length;});
      if(!meshes.length){this.root.remove(original);return 0;}lodMeshes.push(meshes);triangleCounts.push(Math.round(triangles));
    }
    const center=new THREE.Vector3(zone.position.x,this.heightAt(zone.position.x,zone.position.z+7),zone.position.z+7);this.developmentFern={original,lods:lodMeshes,center,mode:'original',currentLod:0,triangleCounts};
    return triangleCounts[0]!;
  }
  setDevelopmentFernMode(mode:'original'|'candidate'):{mode:'original'|'candidate';lod:number;triangles:number;instances:number}{
    const fern=this.developmentFern;if(!this.developmentIsland||!fern)return{mode:'original',lod:0,triangles:0,instances:0};fern.mode=mode;fern.original.visible=mode==='original';fern.lods.forEach((meshes,lod)=>meshes.forEach(mesh=>mesh.visible=mode==='candidate'&&lod===fern.currentLod));return{mode,lod:fern.currentLod,triangles:mode==='candidate'?fern.triangleCounts[fern.currentLod]!:0,instances:mode==='candidate'?3:0};
  }
  developmentFernStats():{available:boolean;mode:'original'|'candidate';lod:number;triangleCounts:number[];instances:number;alphaTest:number;normalMap:boolean;wind:boolean;windShadow:boolean;visibleCandidateMeshes:number;albedoWidth:number;alphaMipCount:number;alphaCoverage:{base:number;levels:{width:number;height:number;coverage:number;error:number;alphaScale:number}[]}|null;showcaseClearanceMeters:number;showcaseClearance:{trees:number;groundCover:number;shrubs:number;total:number}}{
    const fern=this.developmentFern,material=fern?.lods[0]?.[0]?.material,map=material instanceof THREE.MeshStandardMaterial?material.map:null,alphaCoverage=map?.userData.tidelandAlphaCoverage as {base:number;levels:{width:number;height:number;coverage:number;error:number;alphaScale:number}[]} | undefined;
    let blockingTrees=0,blockingGroundCover=0,blockingShrubs=0;
    for(const batch of this.treeBatches)for(const instance of batch.instances)if(isInsideDevelopmentFernShowcase(instance.x,instance.z,2))blockingTrees++;
    const countInstances=(mesh:THREE.InstancedMesh)=>{let count=0;for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,this.matrixDummy.matrix);this.matrixDummy.matrix.decompose(this.matrixDummy.position,this.matrixDummy.quaternion,this.matrixDummy.scale);if(isInsideDevelopmentFernShowcase(this.matrixDummy.position.x,this.matrixDummy.position.z))count++;}return count;};
    for(const detail of this.detailMeshes){if(['Forest fern understory','Forest shrub understory','Dry meadow tufts'].includes(detail.mesh.name))blockingGroundCover+=countInstances(detail.mesh);}
    for(const chunk of this.grassChunks)blockingGroundCover+=countInstances(chunk.mesh);
    this.root.traverse(object=>{if(object instanceof THREE.InstancedMesh&&object.name==='Coastal shrubs')blockingShrubs+=countInstances(object);});
    const showcaseClearance={trees:blockingTrees,groundCover:blockingGroundCover,shrubs:blockingShrubs,total:blockingTrees+blockingGroundCover+blockingShrubs};
    return{available:!!fern,mode:fern?.mode??'original',lod:fern?.currentLod??0,triangleCounts:fern?.triangleCounts??[],instances:fern?.mode==='candidate'?3:0,alphaTest:material instanceof THREE.Material?material.alphaTest:0,normalMap:material instanceof THREE.MeshStandardMaterial?!!material.normalMap:false,wind:material instanceof THREE.Material?!!material.userData.tidelandWindResponse:false,windShadow:!!fern&&fern.lods.flat().every(mesh=>mesh.castShadow&&mesh.customDepthMaterial?.userData.tidelandWindDepthFor===(mesh.material as THREE.Material).uuid),visibleCandidateMeshes:fern?.lods[fern.currentLod]?.filter(mesh=>mesh.visible).length??0,albedoWidth:map?.image&&'width'in map.image?Number(map.image.width):0,alphaMipCount:map?.mipmaps.length??0,alphaCoverage:alphaCoverage??null,showcaseClearanceMeters:DEVELOPMENT_FERN_SHOWCASE.radiusMeters,showcaseClearance};
  }
  useDevelopmentPlantModel(id:DevelopmentPlantId,asset:THREE.Object3D):number{
    const existing=this.developmentPlants.get(id);if(!this.developmentIsland||existing)return existing?.triangleCounts[0]??0;
    const levels=['LOD0','LOD1','LOD2','LOD3'].map(name=>asset.getObjectByName(name));if(levels.some(level=>!level))return 0;asset.updateMatrixWorld(true);
    const shrub=id==='shrub_02',shortShrub=id==='shrub_01',searsia=id==='searsia_lucida',grass=id==='grass_medium_01',islandTree=id==='island_tree_01',firTree=id==='fir_tree_01',tree=id==='tree_small_02'||islandTree||firTree,source=this.detailMeshes.find(detail=>detail.mesh.name===(shrub||shortShrub||searsia?'Forest shrub understory':'Dry meadow tufts'))?.mesh;if(!source&&!tree)return 0;
    const offsets=islandTree||firTree?[0]:tree?[-5.5,0,5.5]:grass?[-4,0,4]:shrub?[-4.1,0,4.1]:shortShrub?[-6,0,6]:[-5,0,5],zOffset=firTree?72:islandTree?57:tree?42:shrub?8:shortShrub?11:searsia?23:grass?31:15,scale=tree?1:shrub ? 0.75 : searsia ? .68 : grass ? .35 : 2;
    const placements=offsets.map((offset,index)=>({x:DEVELOPMENT_FERN_SHOWCASE.x+offset,y:0,z:DEVELOPMENT_FERN_SHOWCASE.z+zOffset,rotation:index*Math.PI*(shrub||searsia ? .61 : .57),scale}));
    const original=new THREE.Group();original.name=`Development ${id} procedural Original samples`;const originals:THREE.InstancedMesh[]=[];
    if(tree){const trunk=this.own(trunkGeometry(true,1)),crown=this.own(broadleafGeometry(1,this.worldRevision>=6,this.worldRevision>=6?'all':'all')),trunks=new THREE.InstancedMesh(trunk,this.bark,placements.length),crowns=new THREE.InstancedMesh(crown,this.leaves,placements.length);trunks.name='Development procedural tree trunks';crowns.name='Development procedural tree crowns';trunks.castShadow=trunks.receiveShadow=crowns.castShadow=true;crown.computeBoundingSphere();for(const [index,point]of placements.entries()){this.matrixDummy.position.set(point.x,this.heightAt(point.x,point.z),point.z);this.matrixDummy.rotation.set(0,point.rotation,0);this.matrixDummy.scale.setScalar(point.scale);this.matrixDummy.updateMatrix();trunks.setMatrixAt(index,this.matrixDummy.matrix);crowns.setMatrixAt(index,this.matrixDummy.matrix);}trunks.computeBoundingSphere();crowns.computeBoundingSphere();original.add(trunks,crowns);originals.push(trunks,crowns);}
    else{const mesh=new THREE.InstancedMesh(source!.geometry,Array.isArray(source!.material)?source!.material[0]!:source!.material,placements.length);mesh.name=`Development ${id} procedural Original samples`;mesh.castShadow=mesh.receiveShadow=true;for(const [index,point]of placements.entries()){this.matrixDummy.position.set(point.x,this.heightAt(point.x,point.z),point.z);this.matrixDummy.rotation.set(0,point.rotation,0);this.matrixDummy.scale.setScalar(point.scale);this.matrixDummy.updateMatrix();mesh.setMatrixAt(index,this.matrixDummy.matrix);}mesh.computeBoundingSphere();original.add(mesh);originals.push(mesh);}original.visible=false;this.root.add(original);
    const lodMeshes:THREE.InstancedMesh[][]=[],triangleCounts:number[]=[];
    for(const [lodIndex,level] of levels.entries()){
      level!.updateMatrixWorld(true);const inverse=level!.matrixWorld.clone().invert(),meshes:THREE.InstancedMesh[]=[];let triangles=0;
      level!.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const geometry=object.geometry.clone();geometry.applyMatrix4(inverse.clone().multiply(object.matrixWorld));geometry.computeBoundingSphere();const sources=Array.isArray(object.material)?object.material:[object.material],materials=sources.filter((material):material is THREE.MeshStandardMaterial=>material instanceof THREE.MeshStandardMaterial).map(sourceMaterial=>{const material=sourceMaterial.clone();material.side=THREE.DoubleSide;material.needsUpdate=true;this.preserveDevelopmentAlphaCoverage(material);addInstanceWindResponse(material,this.windUniform,this.windStrengthUniform,.11,.30);addWeatherSurfaceResponse(material,this.surfaceWetness,.56,.52);this.materials.add(material);return material;});if(!materials.length){geometry.dispose();return;}this.geometries.add(geometry);const mesh=new THREE.InstancedMesh(geometry,materials.length===1?materials[0]!:materials,placements.length);mesh.name=`Development ${id} Candidate LOD${lodIndex} · ${object.name}`;mesh.castShadow=true;mesh.receiveShadow=true;if(materials.length===1)this.bindWindDepth(mesh,materials[0]!, .11,.30);mesh.visible=false;placements.forEach((point,index)=>{this.matrixDummy.position.set(point.x,this.heightAt(point.x,point.z),point.z);this.matrixDummy.rotation.set(0,point.rotation,0);this.matrixDummy.scale.setScalar(point.scale);this.matrixDummy.updateMatrix();mesh.setMatrixAt(index,this.matrixDummy.matrix);});mesh.computeBoundingSphere();this.root.add(mesh);meshes.push(mesh);triangles+=(geometry.index?.count??geometry.getAttribute('position').count)/3*placements.length;});
      if(!meshes.length){this.root.remove(original);originals.forEach(mesh=>{if(tree)this.geometries.delete(mesh.geometry);});return 0;}lodMeshes.push(meshes);triangleCounts.push(Math.round(triangles));
    }
    const groundedPlacements:TreeImpostorPlacement[]=placements.map(point=>({x:point.x,y:this.heightAt(point.x,point.z),z:point.z,rotation:point.rotation,scale:point.scale}));
    const zone=DEVELOPMENT_ZONES.find(item=>item.id==='forest')!,center=new THREE.Vector3(DEVELOPMENT_FERN_SHOWCASE.x,this.heightAt(DEVELOPMENT_FERN_SHOWCASE.x,DEVELOPMENT_FERN_SHOWCASE.z+zOffset),DEVELOPMENT_FERN_SHOWCASE.z+zOffset);this.developmentPlants.set(id,{original,lods:lodMeshes,center,mode:'original',currentLod:0,triangleCounts,placements:groundedPlacements,impostorActive:false});return triangleCounts[0]!;
  }
  useDevelopmentLeafAtlas(id:DevelopmentLeafAtlasId,albedo:THREE.Texture,normal:THREE.Texture,roughness:THREE.Texture):boolean{
    if(!this.developmentIsland){albedo.dispose();normal.dispose();roughness.dispose();return false;}
    const image=albedo.image as {width?:number;height?:number}|undefined;
    if(!image?.width||!image.height||normal.image?.width!==image.width||normal.image?.height!==image.height||roughness.image?.width!==image.width||roughness.image?.height!==image.height){albedo.dispose();normal.dispose();roughness.dispose();return false;}
    albedo.colorSpace=THREE.SRGBColorSpace;albedo.wrapS=albedo.wrapT=THREE.ClampToEdgeWrapping;albedo.minFilter=THREE.LinearMipmapLinearFilter;albedo.magFilter=THREE.LinearFilter;
    normal.colorSpace=THREE.NoColorSpace;normal.wrapS=normal.wrapT=THREE.ClampToEdgeWrapping;normal.minFilter=THREE.LinearMipmapLinearFilter;normal.magFilter=THREE.LinearFilter;
    roughness.colorSpace=THREE.NoColorSpace;roughness.wrapS=roughness.wrapT=THREE.ClampToEdgeWrapping;roughness.minFilter=THREE.LinearMipmapLinearFilter;roughness.magFilter=THREE.LinearFilter;
    const cutout=createAlphaCoverageDataTexture(albedo,.5);cutout.wrapS=cutout.wrapT=THREE.ClampToEdgeWrapping;cutout.colorSpace=THREE.SRGBColorSpace;cutout.minFilter=THREE.LinearMipmapLinearFilter;cutout.magFilter=THREE.LinearFilter;cutout.anisotropy=4;albedo.dispose();
    const existing=this.developmentLeafAtlases.get(id);if(existing){const material=existing.material as THREE.MeshStandardMaterial,previous=[material.map,material.normalMap,material.roughnessMap].filter((texture):texture is THREE.Texture=>texture instanceof THREE.Texture);material.map=cutout;material.normalMap=normal;material.roughnessMap=roughness;material.userData.textures=[cutout,normal,roughness];material.needsUpdate=true;previous.forEach(texture=>texture.dispose());return true;}
    const material=new THREE.MeshStandardMaterial({name:`${id} · atlas inspection only`,map:cutout,normalMap:normal,roughnessMap:roughness,roughness:1,alphaTest:.5,transparent:false,side:THREE.DoubleSide});material.userData.developmentLeafAtlas=true;material.userData.textures=[cutout,normal,roughness];this.materials.add(material);
    const aspect=image.width/image.height,width=id==='LeafSet005'?3.4:2.8,height=width/aspect,offset=id==='LeafSet005'?-4:id==='LeafSet023'?0:4,geometry=this.own(new THREE.PlaneGeometry(width,height)),mesh=new THREE.Mesh(geometry,material);
    mesh.name=`${id} foliage atlas inspection card · not a plant model`;mesh.position.set(DEVELOPMENT_FERN_SHOWCASE.x+offset,this.heightAt(DEVELOPMENT_FERN_SHOWCASE.x+offset,DEVELOPMENT_FERN_SHOWCASE.z+30)+height*.5+1,DEVELOPMENT_FERN_SHOWCASE.z+30);mesh.rotation.y=Math.PI;mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.developmentLeafAtlas={id,displayOnly:true,physicalScaleMeters:null,sourceUvPreserved:true,modelApproved:false};this.root.add(mesh);
    const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=96;const context=labelCanvas.getContext('2d');if(context){context.fillStyle='#111915';context.fillRect(0,0,512,96);context.strokeStyle='#a5ad8a';context.lineWidth=4;context.strokeRect(2,2,508,92);context.fillStyle='#e7e5d7';context.font='600 29px sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillText(id==='periwinkle_plant'?'PERIWINKLE · ATLAS ONLY':`${id} · ATLAS INSPECTION`,256,49);const labelTexture=new THREE.CanvasTexture(labelCanvas);labelTexture.colorSpace=THREE.SRGBColorSpace;labelTexture.minFilter=THREE.LinearFilter;labelTexture.magFilter=THREE.LinearFilter;labelTexture.generateMipmaps=false;const labelMaterial=new THREE.SpriteMaterial({map:labelTexture,transparent:true,depthWrite:false});labelMaterial.userData.textures=[labelTexture];this.materials.add(labelMaterial);const label=new THREE.Sprite(labelMaterial);label.name=`${id} preview label`;label.position.set(mesh.position.x,mesh.position.y+height*.5+.42,mesh.position.z);label.scale.set(width,.52,1);label.userData.developmentLeafAtlasLabel=true;this.root.add(label);}
    this.developmentLeafAtlases.set(id,mesh);return true;
  }
  developmentLeafAtlasStats(){return[...this.developmentLeafAtlases.entries()].map(([id,mesh])=>{const material=mesh.material as THREE.MeshStandardMaterial,texture=material.map,coverage=texture?.userData.tidelandAlphaCoverage as {base:number;levels:{width:number;height:number;coverage:number;error:number;alphaScale:number}[]}|undefined;return{id,available:true,width:texture?.image&&'width'in texture.image?Number(texture.image.width):0,height:texture?.image&&'height'in texture.image?Number(texture.image.height):0,mapTextureIds:{albedo:texture?.id??null,normal:material.normalMap?.id??null,roughness:material.roughnessMap?.id??null},alphaTest:material.alphaTest,alphaMipCount:texture?.mipmaps.length??0,alphaCoverage:coverage??null,normalMap:!!material.normalMap,roughnessMap:!!material.roughnessMap,displayOnly:true,previewRole:'atlas-inspection-only' as const,modelApproved:mesh.userData.developmentLeafAtlas?.modelApproved===true,physicalScaleMeters:null};});}
  setDevelopmentPlantMode(id:DevelopmentPlantId,mode:'original'|'candidate'):{mode:'original'|'candidate';lod:number;triangles:number;instances:number}{
    const plant=this.developmentPlants.get(id);if(!this.developmentIsland||!plant)return{mode:'original',lod:0,triangles:0,instances:0};plant.mode=mode;plant.original.visible=mode==='original';
    const showImpostor=id==='tree_small_02'&&mode==='candidate'&&!!this.developmentTreeSmallImpostor&&this.developmentTreeSmallImpostorEnabled&&plant.impostorActive;
    if(id==='tree_small_02'&&this.developmentTreeSmallImpostor)this.developmentTreeSmallImpostor.mesh.visible=showImpostor;
    plant.lods.forEach((meshes,lod)=>meshes.forEach(mesh=>mesh.visible=mode==='candidate'&&!showImpostor&&lod===plant.currentLod));
    return{mode,lod:plant.currentLod,triangles:mode==='candidate'?(showImpostor?2*(plant.lods[0]?.[0]?.count??0):plant.triangleCounts[plant.currentLod]!):0,instances:mode==='candidate'?plant.lods[0]?.[0]?.count??0:0};
  }
  useDevelopmentTreeSmallImpostor(albedoAlpha:THREE.Texture,normalAtlas:THREE.Texture):boolean{
    const plant=this.developmentPlants.get('tree_small_02');
    if(this.disposed||!this.developmentIsland||!plant||this.developmentTreeSmallImpostor){for(const tex of new Set([albedoAlpha,normalAtlas]))tex.dispose();return false;}
    const layer=new TreeImpostorLayer(plant.placements,albedoAlpha,normalAtlas);
    this.root.add(layer.mesh);
    this.developmentTreeSmallImpostor=layer;this.developmentTreeSmallImpostorEnabled=false;
    return true;
  }
  setDevelopmentTreeSmallImpostorEnabled(enabled:boolean):boolean{
    if(this.disposed||!this.developmentIsland||!this.developmentTreeSmallImpostor)return false;
    this.developmentTreeSmallImpostorEnabled=enabled;
    const plant=this.developmentPlants.get('tree_small_02');
    if(plant)this.setDevelopmentPlantMode('tree_small_02',plant.mode);
    return true;
  }
  private ensureDevelopmentDiversityLayer():WorldDiversityLayer|null{
    if(this.disposed||(!this.developmentIsland&&this.worldRevision<6))return null;
    if(!this.developmentDiversity){
      const plan=buildDiversityScatterPlan({
        seed:this.seed,
        terrainSize:this.terrain.size,
        developmentIsland:this.developmentIsland,
        spawn:this.spawn,
        heightAt:(x,z)=>this.heightAt(x,z),
        slopeAt:(x,z)=>this.terrain.slopeAt(x,z),
        noiseAt:(x,z)=>this.terrain.noise.at(x,z),
        climateAtSample:(x,z,h)=>this.terrain.climateAtSample(x,z,h),
        roadClear:(x,z,margin)=>this.roadClear(x,z,margin),
        poiPositions:this.layout?.pois.map(poi=>poi.position)??[],
      });
      this.developmentDiversity=new WorldDiversityLayer(plan);
      this.root.add(this.developmentDiversity.group);
    }
    return this.developmentDiversity;
  }
  useDevelopmentDiversityFlora(id:DiversityFloraId,asset:THREE.Object3D):number{
    const layer=this.ensureDevelopmentDiversityLayer();
    if(!layer)return 0;
    return layer.addFloraAsset(id,asset,material=>{
      material.side=THREE.DoubleSide;
      material.needsUpdate=true;
      this.preserveDevelopmentAlphaCoverage(material);
      addInstanceWindResponse(material,this.windUniform,this.windStrengthUniform,.11,.30);
      addWeatherSurfaceResponse(material,this.surfaceWetness,.54,.54);
      return material;
    });
  }
  useDevelopmentDiversityLandmark(id:DiversityLandmarkId,asset:THREE.Object3D):number{
    const layer=this.ensureDevelopmentDiversityLayer();
    if(!layer)return 0;
    return layer.addLandmarkAsset(id,asset,material=>{
      addWeatherSurfaceResponse(material,this.surfaceWetness,.64,.42);
      return material;
    });
  }
  setDevelopmentDiversityMode(mode:'original'|'candidate'):WorldDiversityStats{
    const empty:WorldDiversityStats={available:false,mode:'original',batches:0,materialBatches:0,understoryInstances:0,landmarkInstances:0,understorySubInstances:0,landmarkSubInstances:0,biomesCovered:[],triangles:0,drawCalls:0};
    const layer=this.ensureDevelopmentDiversityLayer();
    if(!layer)return empty;
    return layer.setMode(mode);
  }
  developmentDiversityStats():WorldDiversityStats{
    return this.developmentDiversity?.stats()??{available:false,mode:'original',batches:0,materialBatches:0,understoryInstances:0,landmarkInstances:0,understorySubInstances:0,landmarkSubInstances:0,biomesCovered:[],triangles:0,drawCalls:0};
  }
  activeTextureUuids():Set<string>{
    const uuids=new Set<string>();
    const addMat=(mat:THREE.Material)=>{
      const textured=mat as THREE.MeshStandardMaterial;
      for(const key of ['map','normalMap','roughnessMap','metalnessMap','bumpMap','alphaMap','aoMap','emissiveMap','lightMap','displacementMap'] as const){
        const tex=textured[key];
        if(tex instanceof THREE.Texture)uuids.add(tex.uuid);
      }
      if(Array.isArray(mat.userData.textures))for(const tex of mat.userData.textures)if(tex instanceof THREE.Texture)uuids.add(tex.uuid);
    };
    for(const mat of this.materials)addMat(mat);
    for(const mat of this.developmentPreviewMaterials)addMat(mat);
    for(const tex of this.developmentPreviewTextures)uuids.add(tex.uuid);
    if(this.developmentDiversity)for(const uuid of this.developmentDiversity.ownedTextureUuids())uuids.add(uuid);
    return uuids;
  }
  developmentPlantStats(id:DevelopmentPlantId){const plant=this.developmentPlants.get(id),allMeshes=plant?.lods.flat()??[],materials=(plant?.lods[0]??[]).flatMap(mesh=>Array.isArray(mesh.material)?mesh.material:[mesh.material]).filter((material):material is THREE.Material=>material instanceof THREE.Material),cutout=materials.find(material=>material.alphaTest>0)??materials[0],pbr=materials.find((material):material is THREE.MeshStandardMaterial=>material instanceof THREE.MeshStandardMaterial),albedo=(cutout instanceof THREE.MeshStandardMaterial?cutout.map:pbr?.map)??null,alphaCoverage=albedo?.userData.tidelandAlphaCoverage as {base:number;levels:{width:number;height:number;coverage:number;error:number;alphaScale:number}[]} | undefined,cutoutMaps=materials.filter((material):material is THREE.MeshStandardMaterial=>material instanceof THREE.MeshStandardMaterial&&material.alphaTest>=.5&&!!material.map),coveredMaps=cutoutMaps.filter(material=>!!material.map?.userData.tidelandAlphaCoverage),windShadow=allMeshes.length>0&&allMeshes.every(mesh=>{const sources=Array.isArray(mesh.material)?mesh.material:[mesh.material];return mesh.castShadow&&sources.length===1&&mesh.customDepthMaterial instanceof THREE.MeshDepthMaterial&&mesh.customDepthMaterial.userData.tidelandWindDepthFor===sources[0]!.uuid;});return{available:!!plant,mode:plant?.mode??'original',lod:plant?.currentLod??0,triangleCounts:plant?.triangleCounts??[],instances:plant?.mode==='candidate'?plant.lods[0]?.[0]?.count??0:0,materialSlots:materials.length,normalMap:materials.some(material=>material instanceof THREE.MeshStandardMaterial&&!!material.normalMap),alphaTest:cutout?.alphaTest??0,alphaCutoutMapCount:cutoutMaps.length,alphaCoverageMapCount:coveredMaps.length,transparent:materials.some(material=>material.transparent),albedoWidth:albedo?.image&&'width'in albedo.image?Number(albedo.image.width):0,alphaMipCount:albedo?.mipmaps.length??0,alphaCoverage:alphaCoverage??null,wind:materials.some(material=>!!material.userData.tidelandWindResponse),windShadow,visibleCandidateMeshes:plant?.lods[plant.currentLod]?.filter(mesh=>mesh.visible).length??0};}
  useDevelopmentShrubModel(asset:THREE.Object3D):number{return this.useDevelopmentPlantModel('shrub_02',asset);}
  setDevelopmentShrubMode(mode:'original'|'candidate'){return this.setDevelopmentPlantMode('shrub_02',mode);}
  developmentShrubStats(){return this.developmentPlantStats('shrub_02');}
  useDevelopmentShrub01Model(asset:THREE.Object3D):number{return this.useDevelopmentPlantModel('shrub_01',asset);}
  setDevelopmentShrub01Mode(mode:'original'|'candidate'){return this.setDevelopmentPlantMode('shrub_01',mode);}
  developmentShrub01Stats(){return this.developmentPlantStats('shrub_01');}
  useDevelopmentCelandineModel(asset:THREE.Object3D):number{return this.useDevelopmentPlantModel('celandine_01',asset);}
  setDevelopmentCelandineMode(mode:'original'|'candidate'){return this.setDevelopmentPlantMode('celandine_01',mode);}
  developmentCelandineStats(){return this.developmentPlantStats('celandine_01');}
  useDevelopmentSearsiaModel(asset:THREE.Object3D):number{return this.useDevelopmentPlantModel('searsia_lucida',asset);}
  setDevelopmentSearsiaMode(mode:'original'|'candidate'){return this.setDevelopmentPlantMode('searsia_lucida',mode);}
  developmentSearsiaStats(){return this.developmentPlantStats('searsia_lucida');}
  async useDevelopmentGrassMediumModel(asset:THREE.Object3D):Promise<number>{return this.useDevelopmentPlantModel('grass_medium_01',asset);}
  setDevelopmentGrassMediumMode(mode:'original'|'candidate'){return this.setDevelopmentPlantMode('grass_medium_01',mode);}
  developmentGrassMediumStats(){return this.developmentPlantStats('grass_medium_01');}
  useDevelopmentTreeSmallModel(asset:THREE.Object3D):number{return this.useDevelopmentPlantModel('tree_small_02',asset);}
  setDevelopmentTreeSmallMode(mode:'original'|'candidate'){return this.setDevelopmentPlantMode('tree_small_02',mode);}
  developmentTreeSmallStats(){const base=this.developmentPlantStats('tree_small_02'),impostor=this.developmentTreeSmallImpostor,active=!!impostor&&impostor.mesh.visible;return{...base,impostor:{available:!!impostor,enabled:this.developmentTreeSmallImpostorEnabled,active,enterMeters:26,exitMeters:22,instances:impostor?impostor.mesh.count:0,triangles:active?impostor.mesh.count*2:0,drawCalls:active?1:0,viewIndex:impostor?.lastPrimaryViewIndex??0}};}
  useDevelopmentIslandTreeModel(asset:THREE.Object3D):number{return this.useDevelopmentPlantModel('island_tree_01',asset);}
  setDevelopmentIslandTreeMode(mode:'original'|'candidate'){return this.setDevelopmentPlantMode('island_tree_01',mode);}
  developmentIslandTreeStats(){return this.developmentPlantStats('island_tree_01');}
  useDevelopmentFirTreeModel(asset:THREE.Object3D):number{return this.useDevelopmentPlantModel('fir_tree_01',asset);}
  setDevelopmentFirTreeMode(mode:'original'|'candidate'){return this.setDevelopmentPlantMode('fir_tree_01',mode);}
  developmentFirTreeStats(){return this.developmentPlantStats('fir_tree_01');}
  useDevelopmentStaticPropModel(id:DevelopmentStaticPropId,asset:THREE.Object3D):number{
    if(!this.developmentIsland||this.developmentStaticProps.has(id))return this.developmentStaticProps.get(id)?.triangles??0;
    const model=asset.clone(true);model.name=`Development candidate · ${id}`;model.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),rawMaximum=Math.max(size.x,size.y,size.z);
    if(!Number.isFinite(rawMaximum)||rawMaximum<=0)return 0;
    // Poly Haven glTF models are meter-scaled; normalize only unusually unit-scaled exports before fitting the review row.
    const unitScale=rawMaximum>100?0.001:1,targetScale=Math.min(1,2.4/(rawMaximum*unitScale));model.scale.setScalar(unitScale*targetScale);model.updateMatrixWorld(true);
    const scaledBounds=new THREE.Box3().setFromObject(model),scaledCenter=scaledBounds.getCenter(new THREE.Vector3()),zone=DEVELOPMENT_ZONES.find(item=>item.id==='construction')!,placement=new THREE.Group();placement.name=`Development prop placement · ${id}`;placement.add(model);
    const order:DevelopmentStaticPropId[]=['barrel_03','wooden_crate_01','old_military_crate','plastic_crate_01','metal_jerrycan','sand_rocks_small_01'],index=order.indexOf(id),spacing=2.5;
    placement.position.set(zone.position.x+(index-(order.length-1)/2)*spacing-scaledCenter.x, this.heightAt(zone.position.x+(index-(order.length-1)/2)*spacing,zone.position.z+24)-scaledBounds.min.y,zone.position.z+24-scaledCenter.z);
    placement.rotation.y=(index%2===0?1:-1)*.12;let triangles=0;
    model.traverse(object=>{if(!(object instanceof THREE.Mesh))return;object.geometry=object.geometry.clone();this.geometries.add(object.geometry);object.castShadow=true;object.receiveShadow=true;triangles+=(object.geometry.index?.count??object.geometry.getAttribute('position').count)/3;const sources=Array.isArray(object.material)?object.material:[object.material],materials=sources.map(source=>{const material=source.clone();if(material instanceof THREE.MeshStandardMaterial){material.side=THREE.DoubleSide;addWeatherSurfaceResponse(material,this.surfaceWetness,.58,.52);}this.materials.add(material);return material;});object.material=Array.isArray(object.material)?materials:materials[0]!;});
    placement.visible=this.developmentStaticPropsVisible;this.root.add(placement);this.developmentStaticProps.set(id,{group:placement,triangles:Math.round(triangles)});return Math.round(triangles);
  }
  setDevelopmentStaticPropsVisible(visible:boolean):{visible:boolean;assets:number;triangles:number;ids:DevelopmentStaticPropId[]}{
    this.developmentStaticPropsVisible=this.developmentIsland&&visible;for(const value of this.developmentStaticProps.values())value.group.visible=this.developmentStaticPropsVisible;
    return{visible:this.developmentStaticPropsVisible,assets:this.developmentStaticProps.size,ids:[...this.developmentStaticProps.keys()].sort(),triangles:[...this.developmentStaticProps.values()].reduce((sum,value)=>sum+value.triangles,0)};
  }
  get developmentStaticPropStats(){const rockGroup=this.developmentStaticProps.get('sand_rocks_small_01')?.group,rockLod=rockGroup?.getObjectByProperty('isLOD',true),lod=rockLod instanceof THREE.LOD?rockLod:null;return{visible:this.developmentStaticPropsVisible,assets:this.developmentStaticProps.size,ids:[...this.developmentStaticProps.keys()],triangles:[...this.developmentStaticProps.values()].reduce((sum,value)=>sum+value.triangles,0),lod:lod?{currentLevel:lod.getCurrentLevel(),levels:lod.levels.map((level,index)=>({index,distance:level.distance,visible:level.object.visible}))}:null};}
  setDevelopmentPlantReviewMode(mode:'original'|'candidate'):{assets:number;instances:number;triangles:number}{
    if(!this.developmentIsland)return{assets:0,instances:0,triangles:0};this.setDevelopmentFernMode(mode);let assets=0,instances=0,triangles=0;
    for(const plant of this.developmentPlants.values()){plant.mode=mode;plant.original.visible=mode==='original';plant.lods.forEach((meshes,lod)=>meshes.forEach(mesh=>mesh.visible=mode==='candidate'&&lod===plant.currentLod));if(mode==='candidate'){assets++;instances+=plant.lods[plant.currentLod]?.[0]?.count??0;triangles+=plant.triangleCounts[plant.currentLod]??0;}}
    if(mode==='candidate'&&this.developmentFern){assets++;const stats=this.developmentFernStats();instances+=stats.instances;triangles+=stats.triangleCounts[stats.lod]??0;}return{assets,instances,triangles};
  }
  get developmentPlantReviewStats(){const plants=[...this.developmentPlants.values()].filter(plant=>plant.mode==='candidate');let instances=0,triangles=0;for(const plant of plants){instances+=plant.lods[plant.currentLod]?.[0]?.count??0;triangles+=plant.triangleCounts[plant.currentLod]??0;}const fern=this.developmentFern?.mode==='candidate'?this.developmentFernStats():null;if(fern){instances+=fern.instances;triangles+=fern.triangleCounts[fern.lod]??0;}return{assets:plants.length+(fern?1:0),instances,triangles};}
  private applyCandidateBarkMaterial(material:THREE.Material):number{
    let applied=0;
    for(const batch of this.treeBatches){
      const trunkMeshes=batch.lodMeshes?batch.lodMeshes.map(level=>level.trunks):[batch.trunks];
      let batchApplied=false;
      for(const mesh of trunkMeshes){
        if(!mesh.geometry.getAttribute('uv'))continue;
        this.developmentOriginalMaterials.set(mesh,mesh.material as THREE.Material);
        mesh.material=material;
        batchApplied=true;
      }
      if(batchApplied)applied+=batch.fullCount;
    }
    return applied;
  }
  private readonly previewGeometries=new Map<THREE.BufferGeometry,THREE.BufferGeometry>();
  private restoreDevelopmentRocks():void{
    for(const [mesh,original] of this.developmentOriginalMaterials){mesh.material=original;for(const [own,preview] of this.previewGeometries)if(mesh.geometry===preview)mesh.geometry=own;}
    this.developmentOriginalMaterials.clear();for(const preview of this.previewGeometries.values())preview.dispose();this.previewGeometries.clear();
  }
  /** The current rocks are drawn from three sides and have no texture coordinates; a previewed material gets them on a copy. */
  private unwrapForPreview(mesh:THREE.Mesh):void{
    if(mesh.geometry.getAttribute('uv'))return;let preview=this.previewGeometries.get(mesh.geometry);
    if(!preview){preview=boxUnwrapped(mesh.geometry);this.previewGeometries.set(mesh.geometry,preview);}mesh.geometry=preview;
  }
  setDevelopmentMaterialCandidate(id:ApprovedDevelopmentMaterial,material:THREE.Material|null):{rockMeshes:number;terrainPatch:boolean;barkInstances:number}{
    this.setTestWorldTerrainMaterialCandidate(null);
    if(material)addWeatherSurfaceResponse(material,this.surfaceWetness,.72,.28);
    this.restoreDevelopmentRocks();
    const surface=DEVELOPMENT_MATERIAL_VARIANTS[id].surface;
    this.developmentCandidate=material?{id,material}:undefined;if(material instanceof THREE.MeshStandardMaterial){material.transparent=surface==='terrain';material.depthWrite=surface!=='terrain';material.needsUpdate=true;}const candidateMeshes:(THREE.Mesh|THREE.InstancedMesh)[]=[];
    if(material&&surface==='rock'){
      candidateMeshes.push(...this.outcropBatches.map(batch=>batch.mesh),...this.cliffBatches.map(batch=>batch.mesh),...this.shorePebbleBatches.map(batch=>batch.mesh),...this.resourceRockMeshes.flatMap(batch=>[batch.mesh,...batch.originalMeshes]));
      if(this.brokenStoneDebris)candidateMeshes.push(this.brokenStoneDebris.mesh);
      for(const mesh of candidateMeshes){this.unwrapForPreview(mesh);this.developmentOriginalMaterials.set(mesh,mesh.material);mesh.material=material;}
    }
    const barkInstances=material&&surface==='bark'?this.applyCandidateBarkMaterial(material):0;
    const groundPatch=this.developmentGroundPatch;if(groundPatch){groundPatch.visible=!!material&&surface==='terrain';if(material&&surface==='terrain')groundPatch.material=material;else groundPatch.material=this.developmentPreviewMeshes.get('ground-085')!.candidate.material;}
    return{rockMeshes:surface==='rock'?this.developmentOriginalMaterials.size:0,terrainPatch:!!material&&surface==='terrain',barkInstances};
  }
  setTestWorldTerrainMaterialCandidate(material:THREE.Material|null,profileId?:ApprovedDevelopmentMaterial):number{
    if(this.developmentIsland)return 0;
    if(!material)return this.setTestWorldTerrainMaterialLayers([]);
    const ground=this.root.getObjectByName('Island ground');if(!(ground instanceof THREE.Mesh)||Array.isArray(ground.material))return 0;
    const id=profileId??this.developmentCandidate?.id;if(!id)return 0;const layer=terrainCandidateLayerFor(id,material);return layer?this.setTestWorldTerrainMaterialLayers([layer]):0;
  }
  private setTestWorldTerrainMaterialLayers(layers:readonly TerrainCandidateLayer[]):number{
    if(this.developmentIsland)return 0;
    if(!layers.length){if(this.testWorldTerrain&&this.testWorldTerrainOriginal){setTerrainCandidateLayers(this.testWorldTerrainOriginal as THREE.MeshStandardMaterial,[]);this.testWorldTerrain.material=this.testWorldTerrainOriginal;}this.testWorldTerrain=undefined;this.testWorldTerrainOriginal=undefined;return 0;}
    const ground=this.root.getObjectByName('Island ground');if(!(ground instanceof THREE.Mesh)||Array.isArray(ground.material))return 0;
    this.testWorldTerrain=ground;this.testWorldTerrainOriginal??=ground.material as THREE.Material;
    setTerrainCandidateLayers(this.testWorldTerrainOriginal as THREE.MeshStandardMaterial,layers);return this.groundMeshes.length;
  }
  setTestWorldTerrainMaterialPair(candidates:ReadonlyMap<ApprovedDevelopmentMaterial,THREE.Material>,pair:readonly [ApprovedDevelopmentMaterial,ApprovedDevelopmentMaterial]):{terrainMeshes:number;terrainCandidateLayers:{id:string;blend:string;hasAo:boolean;hasNormal:boolean}[]}{
    if(this.developmentIsland)return{terrainMeshes:0,terrainCandidateLayers:[]};
    const layers=pair.flatMap(id=>{const material=candidates.get(id),layer=material?terrainCandidateLayerFor(id,material):null;return layer?[layer]:[]}).slice(0,2);
    const samplerSafeLayers=pair[0]==='ground-025'&&pair[1]==='ground-061'?layers.map(layer=>({...layer,normal:null})):layers;return{terrainMeshes:this.setTestWorldTerrainMaterialLayers(samplerSafeLayers),terrainCandidateLayers:samplerSafeLayers.map(({id,blend,ao,normal})=>({id,blend,hasAo:!!ao,hasNormal:!!normal}))};
  }
  /** The coastal shader is opt-in and restores the original terrain on exit. */
  setCoastalTerrainPreview(enabled:boolean):void {
    for(const material of this.materials){
      const flag=material.userData.coastalPreview as {value:number}|undefined;
      if(!flag || flag.value===Number(enabled))continue;
      flag.value=Number(enabled);
      for(const texture of material.userData.textures as THREE.Texture[] ?? []){
        texture.anisotropy=enabled?8:1;texture.needsUpdate=true;
      }
      material.needsUpdate=true;
    }
  }
  prepareTestWorldPreviewMaterial(material:THREE.Material):void{if(!material.userData.tidelandWeatherResponse)addWeatherSurfaceResponse(material,this.surfaceWetness,.72,.28);}
  setTestWorldMaterialCandidates(candidates:ReadonlyMap<ApprovedDevelopmentMaterial,THREE.Material>,terrainPair:readonly [ApprovedDevelopmentMaterial,ApprovedDevelopmentMaterial]=['forest-floor','coast-sand-01']):{rockMeshes:number;trunkInstances:number;terrainMeshes:number;terrainCandidateLayers:{id:string;blend:string;hasAo:boolean;hasNormal:boolean}[];rockTargets:{outcrop:number;cliff:number;shore:number;resource:number;resourceVariants:{0:number;1:number;2:number}}}{
    if(this.developmentIsland)return{rockMeshes:0,trunkInstances:0,terrainMeshes:0,terrainCandidateLayers:[],rockTargets:{outcrop:0,cliff:0,shore:0,resource:0,resourceVariants:{0:0,1:0,2:0}}};
    this.setTestWorldTerrainMaterialCandidate(null);this.restoreDevelopmentRocks();this.developmentCandidate=undefined;
    let rockMeshes=0,trunkInstances=0,terrainMeshes=0;const terrainCandidateLayers:TerrainCandidateLayer[]=[],rockTargets={outcrop:0,cliff:0,shore:0,resource:0,resourceVariants:{0:0,1:0,2:0}},applied=new Set<THREE.Material>();
    for(const [id,material]of candidates){const profile=DEVELOPMENT_MATERIAL_VARIANTS[id];if(!profile||!['rock','bark','terrain'].includes(profile.surface)||applied.has(material))continue;applied.add(material);if(!material.userData.tidelandWeatherResponse)addWeatherSurfaceResponse(material,this.surfaceWetness,.72,.28);
      if(profile.surface==='rock'){
        const outcrops=this.outcropBatches.map(batch=>batch.mesh),cliffs=this.cliffBatches.map(batch=>batch.mesh),shore=this.shorePebbleBatches.map(batch=>batch.mesh),resourceBatches=profile.testWorldRockTarget==='resource'&&profile.testWorldResourceVariant!==undefined?this.resourceRockMeshes.filter(batch=>batch.variant===profile.testWorldResourceVariant):this.resourceRockMeshes,resources=resourceBatches.flatMap(batch=>[batch.mesh,...batch.originalMeshes]);if(this.brokenStoneDebris&&profile.testWorldResourceVariant===undefined)resources.push(this.brokenStoneDebris.mesh);
        const groups={outcrop:outcrops,cliff:cliffs,shore,resource:resources},target=profile.testWorldRockTarget;
        const selected=target?groups[target]:[...outcrops,...cliffs,...shore,...resources];
        for(const mesh of selected){this.unwrapForPreview(mesh);this.developmentOriginalMaterials.set(mesh,mesh.material as THREE.Material);mesh.material=material;rockMeshes++;if(target)rockTargets[target]++;if(target==='resource'&&profile.testWorldResourceVariant!==undefined)rockTargets.resourceVariants[profile.testWorldResourceVariant]++;}
      }
      else if(profile.surface==='bark'){trunkInstances+=this.applyCandidateBarkMaterial(material);}
      else{const layer=terrainCandidateLayerFor(id,material);if(layer)terrainCandidateLayers.push(layer);}
    }
    const activeTerrainLayers=terrainPair.flatMap(id=>terrainCandidateLayers.filter(layer=>layer.id===id)).slice(0,2);terrainMeshes=this.setTestWorldTerrainMaterialLayers(activeTerrainLayers);return{rockMeshes,trunkInstances,terrainMeshes,terrainCandidateLayers:activeTerrainLayers.map(({id,blend,ao,normal})=>({id,blend,hasAo:!!ao,hasNormal:!!normal})),rockTargets};
  }
  setDevelopmentGeometryMode(mode:'original'|'candidate'):{mode:'original'|'candidate';instances:number;triangles:number}{
    if(!this.developmentIsland)return{mode:'original',instances:0,triangles:0};this.developmentGeometryMode=mode;const lod=this.quality==='low'?2:this.quality==='medium'?1:0;let instances=0,triangles=0;
    for(const batch of [...this.outcropBatches,...this.cliffBatches,...this.shorePebbleBatches]){const original=batch.baseGeometry,level=batch.generatedLods?.[lod];if(!original||!level)continue;const chosen=!!this.developmentOriginalMaterials?.has(batch.mesh);batch.mesh.geometry=mode==='candidate'?level:original;/* the first shapes have no data for the new stone */if(batch.mesh.userData.firstMaterial){const first=mode==='original',data=batch.mesh.userData;const own=first?data.firstMaterial:data.currentMaterial;if(chosen)this.developmentOriginalMaterials.set(batch.mesh,own);else batch.mesh.material=own;batch.mesh.instanceColor=first?data.firstColor:data.currentColor;}/* a chosen test material stays on through the change of shape */if(chosen)this.unwrapForPreview(batch.mesh);batch.mesh.userData.developmentGeometryMode=mode;if(mode==='candidate'){instances+=batch.mesh.count;triangles+=(level.index?.count??level.getAttribute('position').count)/3*batch.mesh.count;}}
    for(const batch of this.resourceRockMeshes){batch.mesh.visible=mode==='candidate';for(const original of batch.originalMeshes)original.visible=mode==='original';batch.mesh.geometry=batch.generatedLods[lod]!;batch.mesh.userData.developmentGeometryMode=mode;if(mode==='candidate'){instances++;triangles+=(batch.mesh.geometry.index?.count??batch.mesh.geometry.getAttribute('position').count)/3;}}
    if(this.brokenStoneDebris){this.brokenStoneDebris.mesh.visible=mode==='candidate';if(this.brokenStoneDebris.originalMesh)this.brokenStoneDebris.originalMesh.visible=mode==='original';this.brokenStoneDebris.mesh.geometry=this.brokenStoneDebris.generatedLods[lod]!;if(mode==='candidate'){instances+=this.brokenStoneDebris.mesh.count;triangles+=(this.brokenStoneDebris.mesh.geometry.index?.count??this.brokenStoneDebris.mesh.geometry.getAttribute('position').count)/3*this.brokenStoneDebris.mesh.count;}}
    return{mode,instances,triangles:Math.round(triangles)};
  }
  clearDevelopmentMaterialPreview():void {this.setTestWorldTerrainMaterialCandidate(null);this.restoreDevelopmentRocks();for(const material of this.developmentPreviewMaterials)material.dispose();for(const texture of this.developmentPreviewTextures)texture.dispose();this.developmentPreviewMaterials.clear();this.developmentPreviewTextures.clear();this.developmentPreviewMeshes.clear();this.developmentGroundPatch=undefined;this.developmentCandidate=undefined;}
  private addDevelopmentZoneMarkers():void {
    for(const zone of DEVELOPMENT_ZONES){if(zone.floor!==undefined&&!zone.viewPosition)continue;
      // Keep the marker plinth clear of the teleport landing point and small
      // enough to avoid intersecting the uneven terrain across a large flat pad.
      const markerX=zone.position.x-3.1,markerZ=zone.position.z-3.1,markerGround=this.heightAt(markerX,markerZ);
      // Revision-6 stone maps use world-space triplanar coordinates and instanced
      // attributes. A direct UV-mapped copy on these ordinary meshes samples
      // meaningless coordinates and renders nearly black. Keep zone markers on
      // a dedicated neutral PBR profile while retaining shared weather response.
      const markerMaterial=new THREE.MeshStandardMaterial({name:'Development Island marker stone',color:0x6d6f68,roughness:.9,metalness:.015});markerMaterial.userData.developmentMarkerMaterial=true;addWeatherSurfaceResponse(markerMaterial,this.surfaceWetness,.68,.38);this.materials.add(markerMaterial);const pad=new THREE.Mesh(this.own(new THREE.CylinderGeometry(.34,.46,.2,7)),markerMaterial);pad.name=`Development Island marker · ${zone.id}`;pad.position.set(markerX,markerGround+.02,markerZ);pad.receiveShadow=true;pad.userData.developmentZone=zone.id;this.root.add(pad);
      const postHeight=2.1,post=new THREE.Mesh(this.own(new THREE.CylinderGeometry(.075,.1,postHeight,9)),markerMaterial);post.name=`Development Island sign post · ${zone.id}`;post.position.set(markerX,pad.position.y+.06+postHeight/2,markerZ);post.castShadow=true;post.userData.developmentZone=zone.id;post.userData.developmentTimber=true;this.root.add(post);
      // The board faces the spot where the zone teleport puts the tester down.
      const stand=zone.viewPosition??zone.position,face=Math.atan2(stand.x-markerX,stand.z-markerZ),board=new THREE.Mesh(this.own(new THREE.BoxGeometry(1.5,.46,.06)),this.developmentSign(zone.name.en,zone.name.cs,zone.letter));board.name=`Development Island sign · ${zone.id}`;board.position.set(markerX+Math.sin(face)*.12,pad.position.y+postHeight-.22,markerZ+Math.cos(face)*.12);board.rotation.y=face;board.castShadow=true;board.userData.developmentZone=zone.id;this.root.add(board);
    }
    this.addDevelopmentExhibitFence();
  }
  private gathered:Gathered|null=null;
  /** After the yards and the boards have their last materials; may be asked again when those change. */
  gatherDevelopment():void{if(!this.developmentIsland)return;this.gathered?.dispose();this.gathered=gatherDevelopmentPieces(this.root);}
  private developmentSign(en:string,cs:string,letter?:string):THREE.Material{
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const c=canvas.getContext('2d');
    if(c){c.fillStyle='#3b3226';c.fillRect(0,0,512,160);for(let y=0;y<160;y+=3){c.fillStyle=`rgba(${y%9?20:150},${y%9?16:126},${y%9?10:92},.13)`;c.fillRect(0,y,512,1.6);}c.strokeStyle='#d98f62';c.lineWidth=5;c.strokeRect(9,9,494,142);c.textAlign='center';c.textBaseline='middle';const middle=letter?316:256,room=letter?350:470;if(letter){c.fillStyle='#d98f62';c.fillRect(22,24,104,112);c.fillStyle='#2a2218';c.font="700 96px 'Barlow Condensed',sans-serif";c.fillText(letter,74,84);}c.fillStyle='#ebeadd';c.font="700 66px 'Barlow Condensed',sans-serif";c.fillText(cs.toUpperCase(),middle,66,room);c.font="500 36px 'Barlow Condensed',sans-serif";c.fillStyle='#cbbf9f';c.fillText(en,middle,120,room);}
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;this.developmentPreviewTextures.add(map);
    const material=new THREE.MeshStandardMaterial({name:'Development Island zone sign',map,roughness:.88});this.materials.add(material);return material;
  }
  /** Low posts mark where the comparison samples stand, so exhibits read as a yard and not as part of the landscape. */
  private addDevelopmentExhibitFence():void{
    const points:{x:number;z:number}[]=[];
    for(const area of DEVELOPMENT_EXHIBITS){const count=Math.round(Math.PI*2*area.radiusMeters/4.2);for(let i=0;i<count;i++){const a=i/count*Math.PI*2,x=area.x+Math.cos(a)*area.radiusMeters,z=area.z+Math.sin(a)*area.radiusMeters;if(this.heightAt(x,z)>1.2&&!DEVELOPMENT_EXHIBITS.some(other=>other!==area&&Math.hypot(x-other.x,z-other.z)<other.radiusMeters))points.push({x,z});}}
    const material=new THREE.MeshStandardMaterial({name:'Development Island exhibit posts',color:0x8a7355,roughness:.9});this.materials.add(material);
    const posts=new THREE.InstancedMesh(this.own(new THREE.CylinderGeometry(.05,.065,.95,7)),material,points.length);posts.name='Development Island exhibit boundary';posts.castShadow=posts.receiveShadow=true;posts.userData.developmentTimber=true;
    const place=new THREE.Object3D();points.forEach((p,i)=>{place.position.set(p.x,this.heightAt(p.x,p.z)+.32,p.z);place.rotation.set(Math.sin(i*7.1)*.05,i*2.4,Math.cos(i*5.3)*.05);place.updateMatrix();posts.setMatrixAt(i,place.matrix);});posts.computeBoundingSphere();this.root.add(posts);
  }
  private readonly developmentPathMeshes:THREE.Mesh[]=[];
  /** Centre lines of the walkways between the test zones. The landscape ground wears them into the terrain itself. */
  private developmentPathLines():{x:number;z:number}[][]{
    return developmentWalkLines();
  }
  private addDevelopmentPaths():void {
    // Only seen while the landscape ground is missing: five vertices across follow the terrain, the outer ones are transparent.
    const material=new THREE.MeshStandardMaterial({name:'Development Island walkable dirt test paths',map:groundTexture('dirt',DEVELOPMENT_ISLAND.seed),color:0xffffff,roughness:.98,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});addWeatherSurfaceResponse(material,this.surfaceWetness,.72,.28);this.materials.add(material);
    const across=[-1,-.55,0,.55,1],columns=across.length;
    for(const [index,line] of this.developmentPathLines().entries()){const segments=line.length-1,vertices:number[]=[],uvs:number[]=[],colors:number[]=[],indices:number[]=[];let along=0;
      for(let i=0;i<=segments;i++){const p=line[i]!,q=line[Math.min(segments,i+1)]!,o=line[Math.max(0,i-1)]!,dx=q.x-o.x,dz=q.z-o.z,full=Math.hypot(dx,dz)||1,nx=-dz/full,nz=dx/full,fade=Math.min(1,i/2,(segments-i)/2),halfWidth=1.25+this.terrain.noise.at(along*.35+index*9,index)*.5;along+=Math.hypot(q.x-p.x,q.z-p.z);
        for(const side of across){const offset=side*halfWidth,x=p.x+nx*offset,z=p.z+nz*offset;vertices.push(x,this.heightAt(x,z)+.045,z);uvs.push((side+1)*.5,along/2.7);colors.push(.86,.86,.86,Math.abs(side)===1?0:.92*fade);}
        if(i<segments)for(let c=0;c<columns-1;c++){const v=i*columns+c;indices.push(v,v+1,v+columns,v+1,v+columns+1,v+columns);}}
      const geometry=this.own(new THREE.BufferGeometry());geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));geometry.setIndex(indices);geometry.computeVertexNormals();
      if(geometry.getAttribute('normal').getY(columns*2)<0){geometry.setIndex(indices.map((_,i)=>indices[i-i%3+2-i%3]!));geometry.computeVertexNormals();}
      const mesh=new THREE.Mesh(geometry,material);this.developmentPathMeshes.push(mesh);mesh.name=`Development Island path ${index}`;mesh.receiveShadow=true;this.root.add(mesh);
    }
  }
  private populateNow():void {
    if(this.populated)return;
    measureSync('env.populateTrees','world',()=>this.populateTrees());measureSync('env.populateRocks','world',()=>this.populateRocks());measureSync('env.populatePlants','world',()=>this.populatePlants());measureSync('env.populateUnderstory','world',()=>this.populateUnderstory());measureSync('env.populateForestDeadfall','world',()=>this.populateForestDeadfall());this.populateMarshReeds();measureSync('env.populateGrass','world',()=>this.populateGrass());measureSync('env.populateShore','world',()=>this.populateShore());this.populateGroundDecals();this.populateRainPuddles();this.setQuality('high');this.update(0,9.4,new THREE.Vector3(this.spawn.x,this.spawn.y,this.spawn.z));this.populated=true;
  }
  private removeTreeInstance(id:string):void {
    const tree=this.treeInstancesById.get(id);if(!tree)return;tree.active=false;
    for(const batch of this.treeBatches){
      const removed=batch.instances.find(instance=>instance.id===id);if(!removed||!removed.visible)continue;batch.visibleInstances.delete(removed);
      const meshes=batch.lodMeshes?.[removed.lod]??{trunks:batch.trunks,crowns:batch.crowns,masses:batch.masses},index=removed.renderIndex,last=meshes.trunks.count-1;
      if(index>=0&&index<last){
        const matrix=new THREE.Matrix4(),color=new THREE.Color();meshes.trunks.getMatrixAt(last,matrix);meshes.trunks.setMatrixAt(index,matrix);meshes.crowns.getMatrixAt(last,matrix);meshes.crowns.setMatrixAt(index,matrix);meshes.masses?.getMatrixAt(last,matrix);meshes.masses?.setMatrixAt(index,matrix);
        if(meshes.trunks.instanceColor){meshes.trunks.getColorAt(last,color);meshes.trunks.setColorAt(index,color);}if(meshes.crowns.instanceColor){meshes.crowns.getColorAt(last,color);meshes.crowns.setColorAt(index,color);}if(meshes.masses?.instanceColor){meshes.masses.getColorAt(last,color);meshes.masses.setColorAt(index,color);}
        const moved=batch.instances.find(instance=>instance.visible&&instance.lod===removed.lod&&instance.renderIndex===last);if(moved){moved.renderIndex=index;const refs=this.instances.get(moved.id);if(refs)for(const ref of refs)if(ref.mesh===meshes.trunks||ref.mesh===meshes.crowns||ref.mesh===meshes.masses)ref.index=index;}
        meshes.trunks.instanceMatrix.needsUpdate=meshes.crowns.instanceMatrix.needsUpdate=true;if(meshes.masses)meshes.masses.instanceMatrix.needsUpdate=true;if(meshes.trunks.instanceColor)meshes.trunks.instanceColor.needsUpdate=true;if(meshes.crowns.instanceColor)meshes.crowns.instanceColor.needsUpdate=true;if(meshes.masses?.instanceColor)meshes.masses.instanceColor.needsUpdate=true;
      }
      removed.visible=false;removed.renderIndex=-1;const removedRefs=this.instances.get(removed.id);if(removedRefs)for(const ref of removedRefs)ref.index=-1;
      meshes.trunks.count=meshes.crowns.count=Math.max(0,last);if(meshes.masses)meshes.masses.count=Math.max(0,last);
    }
  }
  async populateAsync(stage:(progress:number,status:string,detail?:string)=>Promise<void>):Promise<void> {
    if(this.populated)return;
    await stage(24,'Growing coastal forest','Placing harvestable trees and preparing canopy batches');measureSync('env.populateTrees','world',()=>this.populateTrees());
    await stage(36,'Scattering rock fields','Building stone outcrops and metal deposits');measureSync('env.populateRocks','world',()=>this.populateRocks());
    await stage(47,'Planting ground resources','Adding fiber, berries and shoreline pickups');measureSync('env.populatePlants','world',()=>this.populatePlants());
    await stage(53,'Layering forest understory','Adding ferns, fallen logs, broken twigs and dry meadow tufts');measureSync('env.populateUnderstory','world',()=>this.populateUnderstory());measureSync('env.populateForestDeadfall','world',()=>this.populateForestDeadfall());
    await stage(56,'Growing wetland reeds','Planting climate-aware marsh cover');measureSync('env.populateMarshReeds','world',()=>this.populateMarshReeds());measureSync('env.populateMarshPools','world',()=>this.populateMarshPools());
    await stage(59,'Seeding windblown grass','Preparing vegetation chunks and distance culling');measureSync('env.populateGrass','world',()=>this.populateGrass());
    await stage(63,'Finishing the shoreline','Placing pebbles, driftwood and tidal seaweed');measureSync('env.populateShore','world',()=>this.populateShore());
    await stage(64,'Painting terrain detail','Scattering low-cost soil, leaf-litter and rock decals');measureSync('env.populateGroundDecals','world',()=>this.populateGroundDecals());measureSync('env.populateRainPuddles','world',()=>this.populateRainPuddles());
    measureSync('env.setQualityAndUpdate','world',()=>{this.setQuality('high');this.update(0,9.4,new THREE.Vector3(this.spawn.x,this.spawn.y,this.spawn.z));});this.populated=true;
    await stage(65,'World vegetation ready','Terrain resources are ready for gameplay systems');
  }
  /** Applies the owner-approved landscape surface to existing terrain meshes without touching terrain data, colliders or save state. */
  async applyLandscapeGround(anisotropy:number,fine=false):Promise<boolean>{
    if(this.disposed)return false;if(this.landscapeGroundActive)return this.setGroundDetail(anisotropy,fine);
    const textures=await loadGroundTextures(Math.max(1,Math.min(16,anisotropy)),fine?1024:512,fine?512:256);this.groundFine=fine;
    if(this.disposed){textures.dispose();return false;}
    this.roads=this.transport?transportField(this.transport,this.terrain.size,2048,this.developmentIsland?this.developmentPathLines():[]):this.layout?roadField(this.layout.trails,this.terrain.size):this.developmentIsland?roadField(this.developmentPathLines(),this.terrain.size,1024):undefined;for(const path of this.developmentPathMeshes)path.visible=false;const handle=landscapeGroundMaterial(textures,this.surfaceWetness,this.roads,this.puddleLevel),material=handle.material;this.groundHandle=handle;
    material.userData.landscapeTextureBytes=textures.bytes;
    this.landscapeGroundTextures=textures;this.materials.add(material);for(const mesh of this.groundMeshes)mesh.material=material;this.landscapeGroundActive=true;/* the new ground carries its own standing water */if(this.rainPuddleMaterial)this.rainPuddleMaterial.visible=false;
    // It also paints its own soil, litter, stones, mud and moss; the old flat patches only showed as bright ovals on it. Oil and rust stay.
    for(const mesh of this.decalMeshes)if(/^(soil|leaves|stone|mud|moss) ground/.test(mesh.name))(mesh.material as THREE.Material).visible=false;
    return true;
  }
  private groundFine=false;private groundHandle?:GroundMaterialHandle;private groundRequest=0;
  /** Ultra reads the ground at twice the resolution. Switching loads the other set first, so the old one stays visible until then. */
  async setGroundDetail(anisotropy:number,fine:boolean):Promise<boolean>{
    if(!this.groundHandle||fine===this.groundFine){this.groundRequest++;return this.landscapeGroundActive;}
    const request=++this.groundRequest,next=await loadGroundTextures(Math.max(1,Math.min(16,anisotropy)),fine?1024:512,fine?512:256);
    if(this.disposed||request!==this.groundRequest){next.dispose();return false;}
    const old=this.landscapeGroundTextures;this.landscapeGroundTextures=next;this.groundFine=fine;this.groundHandle.use(next);this.groundHandle.material.userData.landscapeTextureBytes=next.bytes;old?.dispose();return true;
  }
  get landscapeGroundStats():{active:boolean;textureBytes:number;layers:number}{return{active:this.landscapeGroundActive,textureBytes:this.landscapeGroundTextures?.bytes??0,layers:this.landscapeGroundActive?12:0};}
  async applyLandscapeHorizon():Promise<boolean>{if(this.disposed)return false;if(this.landscapeHorizon)return true;const horizon=await createHorizon(this.seed,1,512,relativePath=>envArtAssetUrl(import.meta.env.BASE_URL,'world',relativePath,import.meta.env.DEV));if(this.disposed){horizon.dispose();return false;}this.landscapeHorizon=horizon;this.atmosphere.setLandscapeHorizon(horizon);return true;}
  get landscapeHorizonStats():{active:boolean;triangles:number;textureBytes:number}{return{active:!!this.landscapeHorizon,triangles:this.landscapeHorizon?.triangles??0,textureBytes:this.landscapeHorizon?.bytes??0};}
  heightAt(x:number,z:number):number{return this.terrain.heightAt(x,z);}
  /** Draws the metro only for someone who can see it: below, or near a way down. */
  showBelow(camera:Vec3,deep:number,fov=70,/** Not yet, unless somebody stands below. */wait=false,/** All of it, however far: a flight through the ground. */all=false):void{
    wait&&=deep<0;this.caveWorks?.show(camera,wait,all);this.transportWorks?.show(camera,Math.max(1,.7/Math.tan(fov*Math.PI/360))*(all?6:1),deep>=0);
    const works=this.transportWorks,line=this.transport?.rail;if(!works||!line)return;works.showUnder(!wait&&(all||deep>=0||this.waysDown().some(w=>Math.hypot(w.x-camera.x,w.z-camera.z)<130)));
  }
  /** Metro and caves nobody can see from here. Their shaders can wait until the island is ready. */
  hiddenBelow():THREE.Object3D[]{return [this.transportWorks?.under,...this.caveWorks?.insides??[]].filter((o):o is THREE.Group=>!!o&&!o.visible);}
  /** Ground cut along the edges of tunnel mouths, stairs and caves. */groundEdge:THREE.BufferGeometry|null=null;
  groundForTest():readonly THREE.Mesh[]{return this.groundMeshes;}
  private ways:{x:number;z:number}[]|null=null;
  /** Levelled ground the tracks lead into. */
  private transportYards(){return[...this.sites,...this.transport?.rail?.stops.flatMap(stop=>[...(stop.entrance?[stop.entrance]:[]),...(stop.lot?[stop.lot]:[])])??[],...this.transport?.deep?.stops.flatMap(stop=>stop.entrance&&!stop.link?[stop.entrance]:[])??[]];}
  private waysDown(){return this.ways??=[this.transport?.rail,this.transport?.deep].flatMap(line=>line?groundHoles(line):[]);}
  biomeAt(x:number,z:number):string{return this.terrain.biomeAt(x,z);}
  private foliageMaterial(tex:THREE.Texture,color:number,emissiveIntensity=.055):THREE.MeshLambertMaterial {
    // Opaque alpha cutouts write depth in the same way in color and shadow passes.
    // No vertex deformation: the old wind shader only moved the color geometry.
    const material=new THREE.MeshLambertMaterial({map:tex,color,alphaTest:.38,
      transparent:false,depthWrite:true,side:THREE.DoubleSide,
      emissive:0xffffff,emissiveMap:tex,emissiveIntensity});
    addInstanceWindResponse(material,this.windUniform,this.windStrengthUniform,.095,.34);if(this.worldRevision>=6)this.windResponsiveFoliage.push(material);this.addFoliageWeatherResponse(material,.48);return material;
  }
  private bindWindDepth(mesh:THREE.InstancedMesh,material:THREE.Material,heightScale:number,amplitude:number):void {const depth=instanceWindDepthMaterial(material,this.windUniform,this.windStrengthUniform,heightScale,amplitude);mesh.customDepthMaterial=depth;this.materials.add(depth);}

  private addFoliageWeatherResponse(material:THREE.Material,strength=.48):void {
    if(this.worldRevision<6)return;addWeatherSurfaceResponse(material,this.surfaceWetness,strength,.68);this.weatherResponsiveFoliage.push(material);
  }
  private addRevision6FoliageWindResponse(material:THREE.Material,heightScale=.8,amplitude=.14):void {
    if(this.worldRevision<6)return;addInstanceWindResponse(material,this.windUniform,this.windStrengthUniform,heightScale,amplitude);this.windResponsiveFoliage.push(material);
  }

  own<T extends THREE.BufferGeometry>(g:T):T {this.geometries.add(g);return g;}
  private addNode(kind:ResourceNode['kind'],x:number,z:number,scale:number,rotation:number,capacity:number,floor?:number):ResourceNode {
    const node:ResourceNode={id:`${kind}-${this.nodes.length}`,kind,position:{x,y:floor??this.heightAt(x,z),z},scale,rotation,capacity,remaining:capacity};this.nodes.push(node);this.nodesById.set(node.id,node);return node;
  }
  private place(object:THREE.Object3D,node:ResourceNode):void {
    object.position.set(node.position.x,node.position.y,node.position.z);object.rotation.y=node.rotation;object.scale.setScalar(node.scale);object.userData.nodeId=node.id;object.traverse(o=>{o.userData.nodeId=node.id;});this.nodeObjects.set(node.id,object);this.resources.push(object);(object instanceof THREE.Mesh&&object.material===this.invisible?this.pickShapes:this.root).add(object);
  }
  /** Shapes that are only asked for by rays, such as the trunk of each tree. They are never drawn, so they stay out of the scene the renderer walks through; their matrices are looked after here, a few in each frame. */
  private readonly pickShapes=new THREE.Group();private pickTurn=-1;
  private refreshPicks():void{const list=this.pickShapes.children;if(this.pickTurn<0){this.pickShapes.updateMatrixWorld(true);this.pickTurn=0;return;}for(let i=0;i<24&&i<list.length;i++){this.pickTurn=(this.pickTurn+1)%list.length;list[this.pickTurn]!.updateMatrixWorld();}}
  private landformClear(x:number,z:number,margin:number):boolean{for(const form of this.landformCells.get(cellKey(Math.floor(x/16),Math.floor(z/16)))??[])if(closer(form.x-x,form.z-z,form.radius*.92+margin))return false;return true;}
  /** Climate cover sampled on a 4 m grid: neighbouring plants share it, and planning a cell stays cheap. */
  private coverClimate():(x:number,z:number)=>{arid:number;snow:number;forest:number;marsh:number}{const cache=new Map<number,{arid:number;snow:number;forest:number;marsh:number}>();return (x,z)=>{const i=Math.round(x/4),j=Math.round(z/4),key=(i+4096)*8192+j+4096;let value=cache.get(key);if(!value){if(cache.size>20000)cache.clear();const px=i*4,pz=j*4,h=this.heightAt(px,pz);value=surfaceClimate(this.terrain.climateAtSample(px,pz,h),h,this.terrain.slopeAt(px,pz),this.terrain.noise.at(px*.0071+72,pz*.0071-31));cache.set(key,value);}return value;};}
  /** Rock forms whose foot would hang over a dip go down until it meets the ground. Picture and collider share the corrected height. */
  private settleLandforms(library:Awaited<ReturnType<typeof loadNatureParts>>):void{
    const matrix=new THREE.Matrix4(),heightAt=(x:number,z:number)=>this.heightAt(x,z);
    for(const form of this.landforms){if(/^(log|snag|stump|windthrow)/.test(form.asset))continue;const parts=library.get(form.asset)?.[0];if(!parts?.length)continue;
      const drops=parts.map(part=>rockSeatDrop(part.geometry,landformMatrix(form,heightAt,matrix),heightAt,.08,.5,LANDFORM_FOOT));(form as {y:number}).y-=Math.min(...drops);}
  }
  /** Bridges, poles, signs and wrecks along the roads with their solids. Call after the landforms and before physics is built. */
  private labList:readonly Lab[]|null=null;
  /** Laboratories on the bed of a deep sea; none in older worlds. */
  private craftList:readonly CraftSpot[]|null=null;
  /** Landings where boats and submarines wait; none on older islands. */
  get craftSpots():readonly CraftSpot[]{if(this.craftList)return this.craftList;const t=this.terrain;if(this.developmentIsland)return this.craftList=developmentCraftSpots();if(!t.sea)return this.craftList=[];return this.craftList=planCraft({seed:t.noise.seed,half:t.halfSize,heightAt:(x,z)=>this.heightAt(x,z),fresh:(x,z)=>!!t.fresh&&freshWaterDistance(t.fresh,x,z)<14,busy:[...this.labs.map(l=>({x:l.x,z:l.z,r:8+Math.max(...l.rooms.map(q=>Math.hypot(q.gx,q.gz)))*LAB.PITCH})),...this.rig?[{x:this.rig.x,z:this.rig.z,r:26}]:[],...this.sites.map(s=>({x:s.x,z:s.z,r:s.kind===PIER?12:16}))],landings:this.sites.filter(s=>s.kind===PIER||s.kind===BOAT_SHED||s.kind===COAST_STATION).map(s=>({x:s.x,z:s.z})),start:this.spawn});}
  /** Where schools of fish find no room: laboratories with their legs and necks, wrecks, piers and rocks of the bed. */
  readonly fishSpace:FishSpace={blocked:(x,z,reach)=>!labClear(this.labs,x,z,reach-LAB.PITCH/2+LAB.HALF+1.2)||this.sites.some(s=>Math.hypot(s.x-x,s.z-z)<40+reach&&siteCovers(s,x,z,reach)),
    top:(x,z,reach)=>this.terrain.deep?rockTop({noise:this.terrain.noise,heightAt:(a,b)=>this.heightAt(a,b)},x,z,reach):-Infinity};
  /** The Harbor of this island, or null. */
  harbor:HarborPlan|null=null;
  /** Everything at sea keeps clear of the places and of the way of the freighter into the Harbor. */
  private busyAt(lane:number):{x:number;z:number;r:number}[]{const list=this.sites.map(s=>({x:s.x,z:s.z,r:isDeepWreck(s.kind)?30:14})),b=this.harbor?.berth;if(b)for(let s=-SHIP.RUN;s<=SHIP.RUN;s+=40)list.push({...shipWorld(b,0,s),r:lane+Math.max(0,90-Math.abs(s))});return list;}
  get labs():readonly Lab[]{return this.labList??=this.developmentIsland?[developmentLab()]:this.terrain.sea?planLabs({seed:this.terrain.noise.seed,half:this.terrain.halfSize,heightAt:(x,z)=>this.heightAt(x,z),start:this.spawn,busy:this.busyAt(10)}).labs:[];}
  /** Set before anything asks for the rigs: a save says how its island placed them. */rigEdition:RigEdition=RIG_EDITION;
  private rigPlan:Rig|null|undefined;private largePlan:Rig|null|undefined;
  /** The large rig in the open sea beyond the fine ground; it belongs to the same worlds as the small one. */
  get largeRig():Rig|null{const small=this.rig;return this.largePlan!==undefined?this.largePlan:this.largePlan=!small?null:planLargeRig({seed:this.terrain.noise.seed,half:this.terrain.seaHalf,heightAt:(x,z)=>this.heightAt(x,z),labs:this.labs,busy:this.busyAt(40),start:this.spawn},small,this.rigEdition);}
  get rigs():readonly Rig[]{return [this.rig,this.largeRig].filter(r=>!!r);}
  /** The oil rig off the coast; none in worlds before revision 14. */
  get rig():Rig|null{return this.rigPlan!==undefined?this.rigPlan:this.rigPlan=this.developmentIsland||!this.terrain.sea||this.worldRevision<RIG_REVISION?null:planRig({seed:this.terrain.noise.seed,half:this.terrain.halfSize,heightAt:(x,z)=>this.heightAt(x,z),labs:this.labs,busy:this.busyAt(40),start:this.spawn});}
  async loadTransport(library:V4SurfaceLibrary):Promise<number>{
    if(!this.transport||this.transportWorks||this.disposed)return 0;const cells=new Map<string,{x:number;z:number;r:number}[]>(),mark=(x:number,z:number,r:number)=>{for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){const key=`${i},${j}`,list=cells.get(key);if(list)list.push({x,z,r});else cells.set(key,[{x,z,r}]);}};
    for(const node of this.nodes)mark(node.position.x,node.position.z,node.kind==='tree'?1.1*node.scale:.9*node.scale);for(const box of this.colliders)mark(box.position.x,box.position.z,Math.min(20,Math.hypot(box.halfExtents.x,box.halfExtents.z)));
    const free=(x:number,z:number,room:number)=>{const h=this.heightAt(x,z);if(h<.9||h>74||Math.hypot(x-this.spawn.x,z-this.spawn.z)<22||this.wet(x,z,room+.4)||!this.besideRoads(x,z,room*.75)||this.sites.some(site=>siteCovers(site,x,z,room+1)))return false;for(let i=Math.floor((x-room)/8);i<=Math.floor((x+room)/8);i++)for(let j=Math.floor((z-room)/8);j<=Math.floor((z+room)/8);j++)if(cells.get(`${i},${j}`)?.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+room))return false;return true;};
    const works=new IslandTransport(this.transport,new Map((this.layout?.pois??DEVELOPMENT_ALL_PLACES).map(p=>[p.id,p.kind])),{heightAt:(x,z)=>this.heightAt(x,z),slopeAt:(x,z)=>this.terrain.slopeAt(x,z),free,water:(x,z)=>this.terrain.fresh?freshLevelAt(this.terrain.fresh,x,z):null},this.seed,this.harbor);
    await works.dress(library,this.surfaceWetness);if(this.disposed){works.dispose();return 0;}this.transportWorks=works;if(this.underground){this.underground.rooms=works.rail?.rooms.map(roomBox)??[];this.underground.addDeepRooms(works.deep?.rooms.map(roomBox)??[]);}this.root.add(works.root);this.colliders.push(...works.solids);
    if(this.caves.length){const skins=await this.caveRock!();if(this.disposed)return 0;const caves=new IslandCaves(this.caves,skins);await caves.dress(library,this.surfaceWetness);if(this.disposed){caves.dispose();return 0;}this.caveWorks=caves;this.root.add(caves.root);this.colliders.push(...caves.solids);}
    return works.solids.length;
  }
  /** Caves go where roads, rails, places and water leave room; the ground before their entrances is levelled. */
  private caveRock:(()=>Promise<CaveSkin[]>)|null=null;
  private placeCaves(plan:TransportPlan):void{
    const t=this.terrain,stops=plan.rail?.stops??[];(this as {caves:readonly Cave[]}).caves=measureSync('env.caves','world',()=>planCaves({halfSize:t.halfSize,spawn:this.spawn,heightAt:(x,z)=>t.heightAt(x,z),wet:(x,z,m)=>this.wet(x,z,m)},[...this.layout!.pois.map(p=>({x:p.position.x,z:p.position.z,r:26})),...plan.roads.flatMap(r=>r.points.map(p=>({x:p.x,z:p.z,r:ROAD_HALF[r.kind]+2,mouth:true}))),...(plan.rail?.points??[]).map(p=>({x:p.x,z:p.z,r:9})),/* tunnels are wider where a second track lies */...(plan.rail?.sidings??[]).flatMap(s=>{const {points}=plan.rail!,n=points.length,out:{x:number;z:number;r:number}[]=[];for(let i=s.from/RAIL_STEP;i!==s.to/RAIL_STEP;i=(i+1)%n){const p=points[i]!,q=points[(i+1)%n]!,l=Math.hypot(q.x-p.x,q.z-p.z)||1;out.push({x:p.x-(q.z-p.z)/l*5*s.side,z:p.z+(q.x-p.x)/l*5*s.side,r:9});}return out;}),...stops.flatMap(s=>s.lot?[{x:s.lot.x,z:s.lot.z,r:15}]:[]),...stops.flatMap(s=>s.entrance?[{x:s.entrance.x,z:s.entrance.z,r:16}]:[]),...plan.deep?.stops.flatMap(s=>s.entrance?[{x:s.entrance.x,z:s.entrance.z,r:20}]:[])??[],/* where the deep line lies close below the ground */...plan.deep?.points.filter(p=>t.heightAt(p.x,p.z)-p.y<40).map(p=>({x:p.x,z:p.z,r:11}))??[]],this.seed));
    if(!this.caves.length)return;t.shape(caveAprons(this.caves,{halfSize:t.halfSize,step:t.step,resolution:t.resolution,heights:t.heights}));
    this.caveRock=caveSkins(this.caves,{halfSize:t.halfSize,step:t.step,resolution:t.resolution,heights:t.heights});
    // Nothing grows or lies in the entrance and on the rock above it.
    for(const c of this.caves)for(let d=-c.collar-1;d<=8;d+=2.5){const x=c.mouth.x+Math.sin(c.mouth.out)*d,z=c.mouth.z+Math.cos(c.mouth.out)*d,key=cellKey(Math.floor(x/16),Math.floor(z/16)),cell=this.roadCells.get(key),point={x,y:c.mouth.y,z,wide:2.4};if(cell)cell.push(point);else this.roadCells.set(key,[point]);}
  }
  /** Ground under a rock: the floor of its cave, or the land. */
  private groundOf(id:string|undefined):(x:number,z:number)=>number{const floor=id===undefined||!this.caves?.length?undefined:this.caveFloors.get(id);return floor===undefined?(x,z)=>this.heightAt(x,z):()=>floor;}
  /** Models of the planned landforms and their exact colliders. Call before physics is built. */
  async loadLandforms(textures:NatureTextures):Promise<number>{
    if(!this.landforms.length||this.islandLandforms||this.disposed)return 0;const sand=new Set(['mesa_a','arch_a','hoodoo_a']),library=await loadNatureParts(['models-v4/arid','models-v4/coastal','models-v4/mountain','models-v4/boulders','models-v4/deadwood','models-land/coastal_b'],sand);
    if(this.disposed)return 0;this.settleLandforms(library);const materials=natureMaterials(textures,{wetness:this.surfaceWetness,wind:{time:this.windUniform,strength:this.windStrengthUniform}}),drawn=new IslandLandforms(this.landforms,library,materials,(x,z)=>this.heightAt(x,z));
    for(const material of Object.values(materials))this.materials.add(material);for(const levels of library.values())for(const parts of levels)for(const part of parts)this.geometries.add(part.geometry);
    drawn.setQuality(this.quality);this.root.add(drawn.root);this.islandLandforms=drawn;this.oreSeams=new OreSeams(seamsBeside(this.nodes,this.landforms.filter(f=>!/^(log|windthrow|stump|snag|drift)/.test(f.asset))));// The table of shapes decides where landforms stand and must not change with them; lying wood takes its solid pieces from the drawn trunk and branches.
    const heightAt=(x:number,z:number)=>this.heightAt(x,z),wood=new Map<string,Float32Array[]>(),shapes=landformHulls as LandformHulls;
    for(const form of this.landforms){let solid:CollisionBox|null=null;if(/^(log|windthrow)/.test(form.asset)){let pieces=wood.get(form.asset);if(!pieces){pieces=(library.get(form.asset)?.[0]??[]).filter(part=>!/leaf|foliage|needle|moss/i.test(part.slot)).flatMap(part=>woodPieces(part.geometry));wood.set(form.asset,pieces);}solid=placePieces(pieces,landformMatrix(form,heightAt),heightAt);}this.colliders.push(solid??landformCollider(form,shapes,heightAt));}return this.landforms.length;
  }
  /** Dense small plants and litter around the player, in every world of the current terrain. */
  async loadGroundCover(textures:Omit<NatureTextures,'atlas'>):Promise<boolean>{
    const atlas=this.generatedTreeFoliageMaterial?.map;if(this.disposed||this.groundCover||!atlas||this.developmentIsland||this.terrain.generation!==5||this.worldRevision<6)return false;
    const [details,plants]=await Promise.all([loadNatureParts(['models-land/details_forest','models-land/details_meadow','models-land/details_stone','models-land/details_shore']),loadPlantParts('models-v4/understory',COVER_PLANTS)]);if(this.disposed)return false;for(const [asset,levels] of plants)details.set(asset,levels);
    /* Steep cold ground counts as snow here: the white reaches further down a slope than the slope rule alone says. */const surface=this.coverClimate(),climateAt=(x:number,z:number)=>{const c=surface(x,z),h=this.heightAt(x,z);return h<14?c:{...c,snow:surfaceClimate(this.terrain.climateAtSample(x,z,h),h,0).snow};},pois=this.layout?.pois??[];this.groundCover=new GroundCover({heightAt:(x,z)=>this.heightAt(x,z),slopeAt:(x,z)=>this.terrain.slopeAt(x,z),biomeAt:()=>'',climateAt,dryness:(x,z)=>smoothstep(.46,.72,this.terrain.noise.fbm(x*.03+17,z*.03+53,2)),
      free:(x,z)=>(this.sites.length?!this.sites.some(site=>siteCovers(site,x,z,.25)):pois.every(p=>Math.hypot(x-p.position.x,z-p.position.z)>8.5))&&this.trailDistance(x,z)>1.7+this.terrain.noise.at(x*.5,z*.5)*1.4&&!this.built(x,z)&&!this.wet(x,z,.35+this.terrain.noise.at(x*.6+9,z*.6)*.9)},this.seed,details,natureMaterials({...textures,atlas},{wetness:this.surfaceWetness,wind:{time:this.windUniform,strength:this.windStrengthUniform}}));
    this.root.add(this.groundCover.root);this.groundCover.setQuality(this.quality,this.foliageDensity,VEGETATION_REACH[this.vegetationDistance].cover);return true;
  }
  prepareGroundCover(eye:THREE.Vector3):void{this.groundCover?.prepare(eye);}
  get natureStats(){return{landforms:this.islandLandforms?.stats()??null,cover:this.groundCover?.stats()??null};}
  private built(x:number,z:number):boolean{for(const f of this.footprints.values()){const dx=x-f.x,dz=z-f.z;if(Math.abs(dx*f.c-dz*f.s)<f.width/2+.15&&Math.abs(dx*f.s+dz*f.c)<f.depth/2+.15)return true;}return false;}
  private trailDistance(x:number,z:number):number{let best=Infinity;const cx=Math.floor(x/16),cz=Math.floor(z/16);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of this.roadCells.get(cellKey(cx+i,cz+j))??[])best=Math.min(best,Math.hypot(x-p.x,z-p.z));return best;}
  /** Off every road and off the rails, `room` metres beside their edge. */
  besideRoads(x:number,z:number,room:number):boolean{const cx=Math.floor(x/16),cz=Math.floor(z/16);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of this.roadCells.get(cellKey(cx+i,cz+j))??[])if(closer(x-p.x,z-p.z,1.25+(p.wide??0)+room))return false;return true;}
  /** In a lake or a river of a new island, or closer than `margin` to it. */
  wet(x:number,z:number,margin=0):boolean{return(this.worldRevision>=10||this.developmentIsland)&&!!this.terrain.fresh&&freshWaterDistance(this.terrain.fresh,x,z)<=margin;}
  /** Road or rails nearer than this. */
  nearRoad(x:number,z:number,margin:number):boolean{return !this.roadClear(x,z,margin);}
  private roadClear(x:number,z:number,margin=4):boolean {
    if(this.developmentIsland){if(!developmentSpotFree(x,z,margin)||this.sites.some(site=>siteCovers(site,x,z,1.8))||this.wet(x,z,.5+margin*.4))return false;}
    else if(!this.layout)return true;
    if(this.landformCells.size&&!this.landformClear(x,z,Math.min(1.6,margin*.3)))return false;
    const clear=this.sites.length?12.5:9;if(this.layout)for(const p of this.layout.pois)if(closer(x-p.position.x,z-p.position.z,clear))return false;
    for(const site of this.sites)if(closer(x-site.x,z-site.z,38)&&siteCovers(site,x,z,1.8))return false;if(this.wet(x,z,.5+margin*.4))return false;
    // Only the cells of the road that the circle reaches, at most one beside its own.
    const reach=margin+1.25,near=Math.min(16,reach+(this.transport?2.6:0)),x1=Math.floor((x+near)/16),z0=Math.floor((z-near)/16),z1=Math.floor((z+near)/16);
    for(let cx=Math.floor((x-near)/16);cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++){const cell=this.roadCells.get(cellKey(cx,cz));if(cell)for(const p of cell)if(closer(x-p.x,z-p.z,reach+(p.wide??0)))return false;}return true;
  }
  /** Bushes and saplings of revision 9; pictures only, without collision or saved state. */
  private undergrowth:PlantedShrub[]=[];
  private woodsWorld():WoodsWorld{return{halfSize:this.terrain.halfSize,spawn:this.spawn,noise:this.terrain.noise,heightAt:(x,z)=>this.heightAt(x,z),slopeAt:(x,z)=>this.terrain.slopeAt(x,z),climateAt:(x,z,h)=>this.terrain.climateAtSample(x,z,h),biomeAt:(x,z,h,slope,climate)=>this.terrain.biomeAtSample(x,z,h,slope,climate),clear:(x,z,margin)=>this.roadClear(x,z,margin)};}
  private undergrowthMaterial?:THREE.MeshLambertMaterial;
  /** Draws the planned undergrowth whose models are in `sources`: full detail near the player, the light model further off, nothing beyond. */
  useUndergrowthModels(sources:readonly THREE.Object3D[]):number{
    const atlas=this.generatedTreeFoliageMaterial?.map;if(!this.undergrowth.length||!atlas||this.disposed)return 0;const plants=new Map<string,PlantedShrub[]>();for(const p of this.undergrowth){const list=plants.get(p.plant);if(list)list.push(p);else plants.set(p.plant,[p]);}
    let drawn=0;for(const [plant,list] of plants){const name=`Undergrowth ${plant}`,source=sources.find(root=>root.getObjectByName(`${plant}__lod0__foliage`));if(!source||this.root.getObjectByName(name))continue;
      const material=this.undergrowthMaterial??=(()=>{const m=understoryMaterial(atlas);this.addFoliageWeatherResponse(m,.42);this.addRevision6FoliageWindResponse(m,.8,.11);this.materials.add(m);return m;})();
      const near=this.own(understoryGeometry(source,plant,0)),middle=this.own(understoryGeometry(source,plant,1)),far=this.own(understoryGeometry(source,plant,2)),mesh=new THREE.InstancedMesh(near,material,list.length),rand=randomSource(this.seed+plant.length*1931),tint=new THREE.Color();mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=true;
      list.forEach((p,i)=>{this.matrixDummy.position.set(p.x,this.heightAt(p.x,p.z)-.05,p.z);this.matrixDummy.rotation.set(0,p.rotation,0);this.matrixDummy.scale.setScalar(p.scale);this.matrixDummy.updateMatrix();mesh.setMatrixAt(i,this.matrixDummy.matrix);const value=.60+rand()*.22;mesh.setColorAt(i,tint.setRGB(value*(.94+rand()*.14),value,value*(.88+rand()*.12)));});
      mesh.computeBoundingSphere();this.root.add(mesh);this.detailMeshes.push({mesh,fullCount:list.length,minimum:'medium'});this.addPlantLevels(mesh,[{geometry:near,until:16},{geometry:middle,until:42},{geometry:far,until:Infinity}],this.shrubReach);this.undergrowthMeshes.push({mesh,fullCount:list.length,center:{x:0,z:0}});drawn+=list.length;}
    // Bases that already stand keep their floors free.
    if(drawn)for(const [id,f] of this.footprints){this.undergrowthCoverage.remove(id);this.undergrowthCoverage.cover(id,f,f.width+1,f.depth+1,Math.atan2(f.s,f.c),this.undergrowthMeshes,this.terrain.size*2+2000);}
    return drawn;
  }
  private addPlantLevels(mesh:THREE.InstancedMesh,levels:readonly {geometry:THREE.BufferGeometry;until:number}[],reach:{value:number}):void{const plants=new PlantLevels(mesh,levels,{eye:this.vegetationEye,reach,thinFrom:.72,widen:0});for(const material of plants.materials)this.materials.add(material);this.plantLevels.push(plants);}
  private populateTrees():void {
    const rand=randomSource(this.seed+139),treeNodes:{node:ResourceNode;species:number}[]=[];
    const useTreeGrid=this.terrain.generation===5&&this.worldRevision>=3,treeGrid=new Map<string,{x:number;z:number}[]>(),cellKey=(x:number,z:number)=>`${Math.floor(x/4)},${Math.floor(z/4)}`;
    const rememberTree=(tree:{node:ResourceNode;species:number})=>{treeNodes.push(tree);if(useTreeGrid){const key=cellKey(tree.node.position.x,tree.node.position.z),cell=treeGrid.get(key)??[];cell.push(tree.node.position);treeGrid.set(key,cell);}};
    // Keep the starter clearing readable from the default first-person heading.
    // The first hand-placed trees still frame the spawn, but no trunk fills the
    // reticle at arm's length before the player has had a chance to look around.
    const starterTrees=this.terrain.generation>=3?[[this.spawn.x-22,this.spawn.z-11,.86,0],[this.spawn.x+23,this.spawn.z-9,.96,1],[this.spawn.x-18,this.spawn.z+18,1.02,0],[this.spawn.x+20,this.spawn.z+17,.84,0]] as const:[[6,198,.86,0],[55,200,.96,1],[-4,190,1.02,0],[53,181,.84,0]] as const;
    for(const [x,z,scale,species] of starterTrees)if((!this.developmentIsland||!isInsideDevelopmentFernShowcase(x,z,2))&&this.roadClear(x,z,4.4))rememberTree({node:this.addNode('tree',x,z,scale,rand()*6.28,300),species});
    const modern=this.terrain.generation===2,expanded=this.terrain.generation>=4,g5=this.terrain.generation===5;
    const treeLimit=g5?(this.developmentIsland?290:this.worldRevision>=7?2900:this.worldRevision>=6?1500:this.worldRevision>=3?1180:900):expanded?620:modern?820:560,treeAttempts=g5?(this.developmentIsland?9000:this.worldRevision>=7?64000:this.worldRevision>=6?43000:this.worldRevision>=3?27000:18000):expanded?9000:modern?12000:7000;
    if(this.developmentIsland)for(const tree of DEVELOPMENT_TREES)rememberTree({node:this.addNode('tree',tree.x,tree.z,tree.scale,rand()*6.28,300),species:tree.species});
    // Revision 9 plants whole groves with glades between them; every older world keeps its own scattering below.
    const groves=g5&&this.worldRevision>=9&&!this.developmentIsland;
    if(groves)for(const tree of plantWoods(this.woodsWorld(),this.seed,treeNodes.map(t=>t.node.position)))rememberTree({node:this.addNode('tree',tree.x,tree.z,tree.scale,tree.rotation,300),species:tree.species});
    if(groves&&this.transport?.camps)for(const tree of plantIslands(this.woodsWorld(),this.seed,this.transport.deep!.stops.flatMap(s=>s.character?[s.entrance!]:[]),treeNodes.map(t=>t.node.position)))rememberTree({node:this.addNode('tree',tree.x,tree.z,tree.scale,tree.rotation,300),species:tree.species});
    if(!groves)for(let i=0;i<treeAttempts&&treeNodes.length<treeLimit;i++){
      const span=g5?this.terrain.size*.94:expanded?650:580,x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z),forest=this.terrain.forestAtSample(x,z,h);
      if(h<4||h>(g5?58:38)||slope>.68||Math.hypot(x-this.spawn.x,z-this.spawn.z)<30||(this.developmentIsland&&isInsideDevelopmentFernShowcase(x,z,2))||!this.roadClear(x,z,4.4))continue;
      const climate=g5&&this.worldRevision>=2?this.terrain.climateAtSample(x,z,h):undefined,biome=this.terrain.biomeAtSample(x,z,h,slope,climate);
      const density=smoothstep(.32,.68,forest),wetlandNoise=this.worldRevision>=6?this.terrain.noise.at(x*.0071+72,z*.0071-31):0,climateDensity=climate?revisionTreeCover(vegetationCover(climate,h,slope,wetlandNoise),forest,this.worldRevision):treeDensityForBiome(biome,forest),clump=g5&&this.worldRevision>=3?.40+this.terrain.noise.fbm(x*.013+81,z*.013-47,3)*1.2:1,biomeDensity=g5?Math.min(.98,climateDensity*clump):.055+density*.79;if(rand()>biomeDensity)continue;
      // Blue-noise rejection gives each trunk natural breathing room inside groves.
      let overlaps=false;if(useTreeGrid){for(let dz=-1;dz<=1&&!overlaps;dz++)for(let dx=-1;dx<=1&&!overlaps;dx++)for(const t of treeGrid.get(`${Math.floor(x/4)+dx},${Math.floor(z/4)+dz}`)??[])if(Math.hypot(t.x-x,t.z-z)<4){overlaps=true;break;}}else overlaps=treeNodes.some(t=>Math.hypot(t.node.position.x-x,t.node.position.z-z)<4);if(overlaps)continue;
      const variant=Math.sin(x*12.9898+z*78.233)>0;
      const selectedSpecies=g5?treeSpeciesForBiome(biome,forest,rand(),rand(),variant,climate,h):(rand()<(.27+(h<16?.18:0))?(variant?1:4):(forest>.5?(variant?0:2):3)),variantRoll=this.terrain.noise.at(x*.037+this.seed*.001,z*.041-this.seed*.001),inland=selectedSpecies===5&&g5&&this.worldRevision>=6&&!palmShore(biome,h,x,z,(px,pz)=>this.heightAt(px,pz)),species=g5&&this.worldRevision>=6&&climate?climateTreeAssetVariant(inland?(biome==='ARID'?3:variant?1:4):selectedSpecies,biome,climate.temperature,climate.moisture,h,variantRoll):selectedSpecies;
      rememberTree({node:this.addNode('tree',x,z,.72+rand()*.57,rand()*6.28,300),species});
    }
    for(let species=0;species<TREE_KINDS;species++){
      const entries=treeNodes.filter(t=>t.species===species);if(!entries.length)continue;
      const palm=species===5,broad=LEAFY.has(species),leafMassTree=broad,pineVariant=species===2?1:species===3?2:species===6?1:0,variant=species===4||species===8||species===9?1:0,trunk=this.own(palm?palmTrunkGeometry():trunkGeometry(broad,species===2||species===4?1:species===3?2:0)),crown=this.own(palm?palmGeometry():broad?broadleafGeometry(variant,this.worldRevision>=6,this.worldRevision>=6?'leaves':'all'):pineGeometry(pineVariant,this.worldRevision>=6)),massGeometry=this.worldRevision>=6?(leafMassTree?this.own(broadleafGeometry(variant,true,'masses')):!palm?this.own(pineMassGeometry(pineVariant)):undefined):undefined;
      if(this.worldRevision>=6){const lateral=palm?1.08:broad?1.28:1.18;for(const geometry of [crown,massGeometry].filter((entry):entry is THREE.BufferGeometry=>!!entry)){const position=geometry.getAttribute('position');for(let i=0;i<position.count;i++)position.setXYZ(i,position.getX(i)*lateral,position.getY(i),position.getZ(i)*lateral);position.needsUpdate=true;geometry.computeVertexNormals();}}
      // Instanced canopy tinting needs a neutral per-vertex color channel;
      // without it Three.js multiplies the foliage texture by an undefined
      // attribute and the entire canopy falls to black.
      if(!crown.getAttribute('color')){const colors=new Float32Array(crown.getAttribute('position').count*3);colors.fill(1);crown.setAttribute('color',new THREE.BufferAttribute(colors,3));}
      const trunks=new THREE.InstancedMesh(trunk,this.bark,entries.length),crowns=new THREE.InstancedMesh(crown,palm?this.palm:broad?this.leaves:this.pine,entries.length),masses=massGeometry?new THREE.InstancedMesh(massGeometry,leafMassTree?this.leafMass:this.pineMass,entries.length):undefined;
      trunks.name=palm?'Palm trunks':broad?'Oak trunks':'Pine trunks';crowns.name=palm?'Palm canopy':broad?'Oak canopy':'Pine canopy';if(masses)masses.name=leafMassTree?'Oak canopy masses':'Pine canopy masses';trunks.castShadow=trunks.receiveShadow=true;crowns.castShadow=this.worldRevision<6;crowns.receiveShadow=false;if(masses){masses.castShadow=false;masses.receiveShadow=false;this.root.add(masses);}this.root.add(trunks,crowns);
      const hitGeometry=this.own(new THREE.CylinderGeometry(.37,.45,broad?7.7:12.8,6));hitGeometry.translate(0,broad?3.85:6.4,0);
      const batchInstances:TreeRenderInstance[]=[];entries.forEach(({node},index)=>{
        this.matrixDummy.position.set(node.position.x,node.position.y-.08,node.position.z);this.matrixDummy.rotation.set(0,node.rotation,0);this.matrixDummy.scale.setScalar(node.scale);this.matrixDummy.updateMatrix();const m=this.matrixDummy.matrix.clone();trunks.setMatrixAt(index,m);
        const crownVariation=this.worldRevision>=6,scaleX=crownVariation ? .90+Math.abs(Math.sin(node.position.x*12.9898+node.position.z*78.233))*.20:1,scaleY=crownVariation ? .94+Math.abs(Math.sin(node.position.x*39.346+node.position.z*11.135))*.12:1,scaleZ=crownVariation ? .90+Math.abs(Math.sin(node.position.x*73.156+node.position.z*23.789))*.20:1;this.matrixDummy.scale.set(node.scale*scaleX,node.scale*scaleY,node.scale*scaleZ);this.matrixDummy.updateMatrix();const crownMatrix=this.matrixDummy.matrix.clone();crowns.setMatrixAt(index,crownMatrix);masses?.setMatrixAt(index,crownMatrix);
        const trunkColor=new THREE.Color().setHSL(.08+(rand()-.5)*.018,.18,.78+rand()*.12),crownColor=treeCrownTint(species,rand(),rand(),this.worldRevision);
        trunks.setColorAt(index,trunkColor);crowns.setColorAt(index,crownColor);masses?.setColorAt(index,crownColor);
        this.instances.set(node.id,[{mesh:trunks,index,matrix:m},{mesh:crowns,index,matrix:crownMatrix},...(masses?[{mesh:masses,index,matrix:crownMatrix}]:[])]);
        const hit=new THREE.Mesh(hitGeometry,this.invisible);hit.userData.species=species;this.place(hit,node);
        const collision={...(this.worldRevision>=6?collisionBoundsFromGeometry(trunk,m,.08):treeTrunkCollision(node.position,node.scale,species)),nodeId:node.id,rainSurface:false};this.colliders.push(collision);
        batchInstances.push({id:node.id,species,x:node.position.x,y:node.position.y,z:node.position.z,scale:node.scale,sourceIndex:index,matrix:m,crownMatrix,active:true,visible:true,lod:0,renderIndex:index,trunkColor,crownColor,collision});
      });if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;if(masses?.instanceColor)masses.instanceColor.needsUpdate=true;if(trunks.instanceColor)trunks.instanceColor.needsUpdate=true;trunks.computeBoundingSphere();crowns.computeBoundingSphere();masses?.computeBoundingSphere();const cells=buildVegetationCellIndex(batchInstances.map(tree=>({x:tree.x,y:tree.y,z:tree.z,value:tree})),TREE_RENDER_CELL_SIZE);this.treeBatches.push({trunks,crowns,masses,species,fullCount:entries.length,instances:batchInstances,cells,visibleInstances:new Set(batchInstances)});for(const tree of batchInstances)this.treeInstancesById.set(tree.id,tree);
    }
  }

  /** Replace procedural tree silhouettes with the original Blender LOD0 meshes while retaining one instanced batch per surface. */
  useGeneratedTreeModels(models:Record<string,THREE.Object3D>,options:{collision?:'authored'|'v4';foliageAtlas?:THREE.Texture;barks?:Readonly<Record<string,PackedPair>>}={}):number {
    return measureSync('env.useGeneratedTreeModels','world',()=>{
    if(this.terrain.generation!==5||this.worldRevision<6)return 0;
      const assetBySpecies:Record<number,string>={0:'conifer_a',1:'broadleaf_a',2:'conifer_b',3:'conifer_c',4:'broadleaf_c',5:'palm_tree_a',6:'alpine_conifer',7:'marsh_tree',8:'coastal_tree',9:'broadleaf_b',...WOODS_ASSETS};let integrated=0;
    for(const batch of this.treeBatches){
      const assetId=assetBySpecies[batch.species],asset=models[assetId],lod=asset?.getObjectByName('LOD0');if(!asset||!lod)continue;
      asset.updateMatrixWorld(true);const generatedLods:{trunk:THREE.BufferGeometry;foliage:THREE.BufferGeometry}[]=[],treeBarkGeometries:THREE.BufferGeometry[]=[],treeFoliageGeometries:THREE.BufferGeometry[]=[];let valid=true,barkSlot='bark';
      for(const lodName of ['LOD0','LOD1','LOD2']){const level=asset.getObjectByName(lodName);if(!level){valid=false;break;}level.updateMatrixWorld(true);const inverseLod=level.matrixWorld.clone().invert(),trunkGeometries:THREE.BufferGeometry[]=[],foliageGeometries:THREE.BufferGeometry[]=[];
        level.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const parts=splitTreeAssetMesh(object,inverseLod.clone().multiply(object.matrixWorld),!!options.barks);const slot=(object.material as THREE.Material).userData?.barkSlot as string|undefined;if(slot)barkSlot=slot;trunkGeometries.push(...parts.trunk);foliageGeometries.push(...parts.foliage);});
        const trunk=trunkGeometries.length?mergeGeometries(trunkGeometries,false):null,foliage=foliageGeometries.length?mergeGeometries(foliageGeometries,false):null;treeBarkGeometries.push(...trunkGeometries);treeFoliageGeometries.push(...foliageGeometries);if(!trunk||!foliage){trunk?.dispose();foliage?.dispose();valid=false;break;}trunk.computeBoundingSphere();foliage.computeBoundingSphere();generatedLods.push({trunk,foliage});
      }
      if(!valid||generatedLods.length!==3){generatedLods.forEach(level=>{level.trunk.dispose();level.foliage.dispose();});[...treeBarkGeometries,...treeFoliageGeometries].forEach(geometry=>geometry.dispose());continue;}
      [...treeBarkGeometries,...treeFoliageGeometries].forEach(geometry=>geometry.dispose());for(const level of generatedLods){this.geometries.add(level.trunk);this.geometries.add(level.foliage);}
      const trunkMaterial=options.barks?this.authoredBark(barkSlot,options.barks):this.generatedTreeBarkMaterial??=treeBarkMaterial(this.bark.map!,retainWoodSurfaceMaps(this.generatedBarkMaps!),true);trunkMaterial.shadowSide=THREE.FrontSide;if(!options.barks&&!trunkMaterial.userData.tidelandWeatherResponse)addWeatherSurfaceResponse(trunkMaterial,this.surfaceWetness,.58,.58);thinNearEye(trunkMaterial,.14,.26);this.materials.add(trunkMaterial);
      const foliageMaterial=this.generatedTreeFoliageMaterial??=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.92,metalness:0,vertexColors:true,side:THREE.DoubleSide,...(options.foliageAtlas?{map:options.foliageAtlas,alphaTest:.42}:{})});if(options.foliageAtlas){keepAuthoredNormals(foliageMaterial);foliageMaterial.color.setScalar(.76);}if(!foliageMaterial.userData.tidelandWindResponse)addInstanceWindResponse(foliageMaterial,this.windUniform,this.windStrengthUniform,.095,.34);if(!foliageMaterial.userData.tidelandWeatherResponse)addWeatherSurfaceResponse(foliageMaterial,this.surfaceWetness,.62,.58);thinNearEye(foliageMaterial,.35,.95);this.materials.add(foliageMaterial);
      batch.generatedLods=generatedLods;const broadleaf=LEAFY.has(batch.species),trunkName=batch.species===5?'Palm trunks':broadleaf?'Oak trunks':'Pine trunks',crownName=batch.species===5?'Palm canopy':broadleaf?'Oak canopy':'Pine canopy';batch.trunks.geometry=generatedLods[0]!.trunk;batch.trunks.material=trunkMaterial;batch.crowns.geometry=generatedLods[0]!.foliage;batch.crowns.material=foliageMaterial;batch.trunks.name=trunkName;batch.crowns.name=crownName;batch.trunks.castShadow=batch.trunks.receiveShadow=true;batch.crowns.castShadow=false;batch.crowns.receiveShadow=false;batch.trunks.frustumCulled=batch.crowns.frustumCulled=false;if(batch.masses)batch.masses.frustumCulled=false;
      const lodMeshes:TreeLodMeshes[]=[{trunks:batch.trunks,crowns:batch.crowns}];
      for(let index=1;index<generatedLods.length;index++){const level=generatedLods[index]!,trunks=new THREE.InstancedMesh(level.trunk,trunkMaterial,batch.fullCount),crowns=new THREE.InstancedMesh(level.foliage,foliageMaterial,batch.fullCount);trunks.name=`${trunkName} LOD${index}`;crowns.name=`${crownName} LOD${index}`;trunks.castShadow=trunks.receiveShadow=true;crowns.castShadow=false;crowns.receiveShadow=false;trunks.frustumCulled=crowns.frustumCulled=false;trunks.userData.generatedWorldAsset=crowns.userData.generatedWorldAsset=assetId;trunks.userData.generatedWorldLod=crowns.userData.generatedWorldLod=index;trunks.count=crowns.count=0;this.root.add(trunks,crowns);lodMeshes.push({trunks,crowns});}
      batch.trunks.userData.generatedWorldAsset=batch.crowns.userData.generatedWorldAsset=assetId;batch.trunks.userData.generatedWorldLod=batch.crowns.userData.generatedWorldLod=0;batch.lodMeshes=lodMeshes;
      const hitGeometry=this.own(trunkHitGeometry(generatedLods[0]!.trunk)),solid=options.collision==='v4'?trunkSolid(generatedLods[0]!.trunk,batch.species):null;
      for(const tree of batch.instances){tree.lod=0;tree.renderIndex=tree.sourceIndex;{const node=this.nodesById.get(tree.id);if(node)Object.assign(tree.collision,(options.collision==='v4'?v4TreeCollision:treeAssetCollision)(node.position,node.scale,batch.species),solid?{hulls:placedHulls(solid,(tree.full??tree).matrix)}:{});const hit=this.nodeObjects.get(tree.id);if(hit instanceof THREE.Mesh)hit.geometry=hitGeometry;}const refs=this.instances.get(tree.id);if(refs){const trunkRef=refs[0],crownRef=refs[1];if(trunkRef){trunkRef.mesh=batch.trunks;trunkRef.index=tree.renderIndex;trunkRef.matrix=tree.matrix;}if(crownRef){crownRef.mesh=batch.crowns;crownRef.index=tree.renderIndex;crownRef.matrix=tree.crownMatrix;}}}
      batch.trunks.computeBoundingSphere();batch.crowns.computeBoundingSphere();batch.crowns.instanceMatrix.needsUpdate=true;if(batch.masses){batch.masses.visible=false;batch.masses.count=0;}
      integrated+=batch.fullCount;
    }
    this.cullClock=0;return integrated;
    });
  }
  private readonly trunkBarks=new Map<string,THREE.MeshStandardMaterial>();
  private authoredBark(slot:string,barks:Readonly<Record<string,PackedPair>>):THREE.MeshStandardMaterial{
    const known=this.trunkBarks.get(slot);if(known)return known;const pair=barks[slot];if(!pair)throw new Error(`Bark surface "${slot}" is missing`);const material=trunkBark(slot,pair,this.surfaceWetness);this.trunkBarks.set(slot,material);return material;
  }
  /** Convert authored ore-rock material groups into one shared, biome-ready mesh per LOD. */
  private authoredResourceRockLods(asset:THREE.Object3D,variant:number):THREE.BufferGeometry[]|null {
    asset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];
    for(const lodName of ['LOD0','LOD1','LOD2']){
      const lod=asset.getObjectByName(lodName);if(!lod){levels.forEach(geometry=>geometry.dispose());return null;}lod.updateMatrixWorld(true);
      const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
      lod.traverse(object=>{
        if(!(object instanceof THREE.Mesh))return;
        const source=object.geometry,sourceMaterials=Array.isArray(object.material)?object.material:[object.material];
        for(const group of source.groups.length?source.groups:[{start:0,count:source.index?.count??source.getAttribute('position').count,materialIndex:0}]){
          const material=sourceMaterials[group.materialIndex??0];if(!material)continue;
          const expanded=source.index?source.toNonIndexed():source.clone(),geometry=new THREE.BufferGeometry();
          for(const [name,attribute] of Object.entries(expanded.attributes) as [string,THREE.BufferAttribute][]){const first=group.start*attribute.itemSize,last=(group.start+group.count)*attribute.itemSize;geometry.setAttribute(name,new THREE.BufferAttribute(attribute.array.slice(first,last) as THREE.TypedArray,attribute.itemSize,attribute.normalized));}
          expanded.dispose();geometry.clearGroups();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(.58,.58,.58);
          const materialName=material.name.toLowerCase(),base=materialName.includes('moss')?[.80,.97,.72]:materialName.includes('fracture')?[1.10,1.06,.99]:[.97,.98,1.01],position=geometry.getAttribute('position'),colors=new Float32Array(position.count*3);
          for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i),noise=.96+.05*Math.sin(x*19.7+y*13.1+z*17.9+variant*4.3);colors[i*3]=base[0]!*noise;colors[i*3+1]=base[1]!*noise;colors[i*3+2]=base[2]!*noise;}
          geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);
        }
      });
      const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());
      if(!merged){levels.forEach(geometry=>geometry.dispose());return null;}merged.computeBoundingSphere();levels.push(merged);
    }
    levels.forEach(geometry=>this.geometries.add(geometry));return levels;
  }
  private readonly oreMaterials=new Map<OreKind,THREE.MeshStandardMaterial>();private readonly oreStages=new Map<string,THREE.BufferGeometry[]>();
  /** Called with the new bounds whenever a mined ore gets smaller, so its live collider can follow. */
  onOreCollider:((nodeId:string,bounds:NaturalCollider)=>void)|null=null;
  private ownOreLevels(asset:THREE.Object3D):THREE.BufferGeometry[]|null{const levels=oreLevels(asset);levels?.forEach(geometry=>this.geometries.add(geometry));return levels;}
  private orePair:PackedPair|null=null;
  private oreSurface(kind:OreKind):THREE.MeshStandardMaterial{let material=this.oreMaterials.get(kind);if(!material){if(!this.orePair)throw new Error('The ore rock surface is not loaded');material=oreMaterial(kind,this.orePair,this.surfaceWetness);this.oreMaterials.set(kind,material);this.materials.add(material);}return material;}
  /**
   * Seat an ore in the ground and make its solid box match what is drawn. The model grows from its ground plane down to 0.7 m below
   * it; the plane lies on the slope and sinks until the whole visible outline meets the soil. Node, position and yield stay as they were.
   */
  private settleOre(group:THREE.Object3D,mesh:THREE.Mesh,geometry:THREE.BufferGeometry,nodeId:string):void{
    // The test island keeps the procedural originals for its Original/Candidate switch.
    if(!this.developmentIsland)for(const child of [...group.children])if(child!==mesh&&!child.name)child.removeFromParent();
    const collider=this.colliders.find(entry=>entry.nodeId===nodeId),node=this.nodes.find(entry=>entry.id===nodeId);if(!collider||!node)return;const x=node.position.x,z=node.position.z,ground=this.groundOf(nodeId);
    const local=visibleBounds(geometry).getSize(new THREE.Vector3()),wanted=(collider.halfExtents.x+collider.halfExtents.z)/((local.x+local.z)/2*group.scale.x);mesh.scale.setScalar(THREE.MathUtils.clamp(wanted*1.06,.62,1.5));
    const reach=(local.x+local.z)/4*group.scale.x*mesh.scale.x,up=new THREE.Vector3(ground(x-reach,z)-ground(x+reach,z),reach*2,ground(x,z-reach)-ground(x,z+reach)).normalize(),lean=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),up.lerp(new THREE.Vector3(0,1,0),.25).normalize()),turned=lean.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),node.rotation));
    // The group keeps its transform for the save and the strike reaction; only the mesh inside it moves.
    group.updateMatrixWorld(true);mesh.quaternion.copy(group.quaternion).invert().multiply(turned);let sink=0;for(let i=0;i<16;i++){const a=i/16*Math.PI*2,p=new THREE.Vector3(Math.cos(a)*reach,0,Math.sin(a)*reach).applyQuaternion(turned);sink=Math.max(sink,ground(x,z)+p.y-ground(x+p.x,z+p.z));}
    mesh.position.copy(group.worldToLocal(new THREE.Vector3(x,ground(x,z)-Math.min(.32,sink)-.02,z)));mesh.updateMatrixWorld(true);Object.assign(collider,this.oreBounds(geometry,mesh.matrixWorld,ground));
  }
  private oreBounds(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4,ground:(x:number,z:number)=>number):Pick<NaturalCollider,'position'|'halfExtents'>{
    const box=visibleBounds(geometry,matrix,ground),size=box.getSize(new THREE.Vector3()),centre=box.getCenter(new THREE.Vector3()),low=box.min.y-.15,high=box.max.y-.03;
    // Outlying chips and corners of the box are thin air: the solid part covers nine tenths of the outline.
    return {position:{x:centre.x,y:(low+high)/2,z:centre.z},halfExtents:{x:size.x*.45,y:(high-low)/2,z:size.z*.45}};
  }
  /** Saves are read before the models exist: bring partly mined ores to their size once the rocks are seated. */
  restoreOreStages():void{for(const node of this.nodes)if(node.remaining>0&&node.remaining<node.capacity)this.syncOre(node);}
  oreForTest(id:string){const entry=this.resourceRockMeshes.find(item=>item.nodeId===id),group=this.nodeObjects.get(id),box=entry&&new THREE.Box3().setFromObject(entry.mesh);return entry&&group&&box?{stage:entry.mesh.userData.oreStage as number|undefined,quaternion:group.quaternion.toArray(),top:box.max.y,height:box.max.y-box.min.y,visible:group.visible&&entry.mesh.visible}:null;}
  /** Shapes of one stage of a mined ore. Every call works out one more level of detail until all are there. */
  private oreShape(kind:string,variant:number,stage:number,base:readonly THREE.BufferGeometry[]):THREE.BufferGeometry[]{
    const key=`${kind}:${variant}:${stage}`;let levels=this.oreStages.get(key);if(!levels)this.oreStages.set(key,levels=[]);
    if(levels.length<base.length){const box=this.oreBoxes.get(base[0]!)??visibleBounds(base[0]!);this.oreBoxes.set(base[0]!,box);const geometry=minedGeometry(base[levels.length]!,stage,variant*7+kind.length+3,box);this.geometries.add(geometry);levels.push(geometry);}
    return levels;
  }
  private readonly oreBoxes=new WeakMap<THREE.BufferGeometry,THREE.Box3>();private oreAhead={id:'',wait:0};
  /** The player points a tool at this ore: work out its next shape a little at a time between the strikes, so the strike that breaks a piece off only has to show it. */
  prepareOre(node:ResourceNode):void{
    if(this.oreAhead.id!==node.id)this.oreAhead={id:node.id,wait:6};if(this.oreAhead.wait-->0)return;this.oreAhead.wait=6;
    const entry=this.resourceRockMeshes.find(item=>item.nodeId===node.id);if(!entry||entry.mesh.userData.oreStage===undefined)return;const base=(entry.mesh.userData.oreBase??entry.generatedLods) as THREE.BufferGeometry[],next=oreStage(node.remaining,node.capacity)+1;
    if(next<ORE_STAGES)for(let stage=1;stage<=next;stage++)if((this.oreStages.get(`${node.kind}:${entry.variant}:${stage}`)?.length??0)<base.length){this.oreShape(node.kind,entry.variant,stage,base);return;}
  }
  /** Show how much of an ore is left. Runs after a hit and after a save is loaded. */
  private syncOre(node:ResourceNode):void{
    const entry=this.resourceRockMeshes.find(item=>item.nodeId===node.id);if(!entry||entry.mesh.userData.oreStage===undefined)return;const stage=oreStage(node.remaining,node.capacity);if(stage===entry.mesh.userData.oreStage)return;
    const base=(entry.mesh.userData.oreBase??=entry.generatedLods) as THREE.BufferGeometry[],shape=(at:number)=>{if(!at)return base;let levels=this.oreShape(node.kind,entry.variant,at,base);while(levels.length<base.length)levels=this.oreShape(node.kind,entry.variant,at,base);return levels;},levels=shape(stage);
    entry.generatedLods=levels;entry.mesh.geometry=levels[(entry.mesh.userData.generatedWorldLod as number|undefined)??0]!;entry.mesh.userData.oreStage=stage;
    const collider=this.colliders.find(item=>item.nodeId===node.id);if(!collider)return;entry.mesh.updateWorldMatrix(true,false);
    // Always worked out from the untouched rock through every stage, so a loaded save has the same solid shape as the rock that was mined.
    const whole=(entry.mesh.userData.oreSolid??={position:{...collider.position},halfExtents:{...collider.halfExtents}}) as {position:Vec3;halfExtents:Vec3},solid={position:{...whole.position},halfExtents:{...whole.halfExtents}};
    for(let at=1;at<=stage;at++){const bounds=this.oreBounds(shape(at)[0]!,entry.mesh.matrixWorld,this.groundOf(node.id));
      // A tightly seated rock can show slightly more than its first box. Mining may only take solid space away.
      for(const axis of ['x','y','z'] as const){const low=Math.max(bounds.position[axis]-bounds.halfExtents[axis],solid.position[axis]-solid.halfExtents[axis]),high=Math.min(bounds.position[axis]+bounds.halfExtents[axis],solid.position[axis]+solid.halfExtents[axis]);if(high-low<.1)continue;solid.position[axis]=(low+high)/2;solid.halfExtents[axis]=(high-low)/2;}}
    Object.assign(collider,solid);if((collider as CollisionBox).hulls)(collider as CollisionBox).hulls=[hullOf(levels[1]??levels[0]!,entry.mesh.matrixWorld)];this.onOreCollider?.(node.id,collider);
  }
  /** Exact v0.16 authored GLB placement and collision integration, used only
   * for ordinary Generation-5 Revision-6 worlds with immutable legacy blobs.
   * Keep separate from the opt-in island geometry experiment. */
  useLegacyGeneratedRockModels(models:Record<string,THREE.Object3D>):number {
    return measureSync('env.useLegacyGeneratedRockModels','world',()=>{
    if(this.developmentIsland||this.terrain.generation!==5||this.worldRevision<6)return 0;
    const assetIds=['large_boulder_a','large_boulder_b','large_boulder_c','coastal_rock','alpine_rock'];let integrated=0;
    for(const batch of this.outcropBatches){const assetId=assetIds[batch.variant]!,asset=models[assetId];if(!asset)continue;asset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];let valid=true;
      for(const lodName of ['LOD0','LOD1','LOD2']){const lod=asset.getObjectByName(lodName);if(!lod){valid=false;break;}lod.updateMatrixWorld(true);const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
        lod.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const material=Array.isArray(object.material)?object.material[0]:object.material,geometry=object.geometry.clone();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(.38,.22,.40);const materialName=material?.name.toLowerCase()??'',tint=materialName.includes('moss')?[.76,.94,.70]:materialName.includes('fracture')?[1.13,1.08,1.02]:[1,1,1],colors=new Float32Array(geometry.getAttribute('position').count*3);for(let i=0;i<colors.length;i+=3){colors[i]=tint[0]!;colors[i+1]=tint[1]!;colors[i+2]=tint[2]!;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.clearGroups();parts.push(geometry);});
        const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());if(!merged){valid=false;break;}merged.computeBoundingSphere();levels.push(merged);
      }
      if(!valid||levels.length!==3){levels.forEach(geometry=>geometry.dispose());continue;}for(const geometry of levels){geometry.computeBoundingBox();this.geometries.add(geometry);}batch.generatedLods=levels;const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0;batch.mesh.geometry=levels[lodIndex]!;batch.mesh.userData.generatedWorldAsset=assetId;batch.mesh.userData.generatedWorldLod=lodIndex;
      const matrix=new THREE.Matrix4();for(let index=0;index<batch.mesh.count;index++){batch.mesh.getMatrixAt(index,matrix);matrix.decompose(this.matrixDummy.position,this.matrixDummy.quaternion,this.matrixDummy.scale);this.matrixDummy.position.y+=terrainContactOffset(levels,matrix,(x,z)=>this.heightAt(x,z),this.matrixDummy.scale.y*.14);this.matrixDummy.updateMatrix();batch.mesh.setMatrixAt(index,this.matrixDummy.matrix);const collider=batch.collisionRefs[index];if(collider)Object.assign(collider,collisionBoundsFromGeometries(levels,this.matrixDummy.matrix,.08));}batch.mesh.instanceMatrix.needsUpdate=true;batch.mesh.computeBoundingSphere();integrated+=batch.mesh.count;
    }
    const cliffIds=['cliff_slab_a','cliff_slab_b'];
    for(const batch of this.cliffBatches){const assetId=cliffIds[batch.variant]!,asset=models[assetId];if(!asset)continue;asset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];let valid=true;
      for(const lodName of ['LOD0','LOD1','LOD2']){const lod=asset.getObjectByName(lodName);if(!lod){valid=false;break;}lod.updateMatrixWorld(true);const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
        lod.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const material=Array.isArray(object.material)?object.material[0]:object.material,geometry=object.geometry.clone();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(.54,.54,.54);const materialName=material?.name.toLowerCase()??'',tint=materialName.includes('moss')?[.62,.80,.49]:materialName.includes('light')?[1.07,1.05,.99]:[1,1,1],colors=new Float32Array(geometry.getAttribute('position').count*3);for(let i=0;i<colors.length;i+=3){colors[i]=tint[0]!;colors[i+1]=tint[1]!;colors[i+2]=tint[2]!;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.clearGroups();parts.push(geometry);});
        const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());if(!merged){valid=false;break;}merged.computeBoundingSphere();levels.push(merged);
      }
      if(!valid||levels.length!==3){levels.forEach(geometry=>geometry.dispose());continue;}for(const geometry of levels){geometry.computeBoundingBox();this.geometries.add(geometry);}batch.generatedLods=levels;const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0;batch.mesh.geometry=levels[lodIndex]!;batch.mesh.userData.generatedWorldAsset=assetId;batch.mesh.userData.generatedWorldLod=lodIndex;
      const matrix=new THREE.Matrix4();for(let index=0;index<batch.mesh.count;index++){batch.mesh.getMatrixAt(index,matrix);matrix.decompose(this.matrixDummy.position,this.matrixDummy.quaternion,this.matrixDummy.scale);this.matrixDummy.position.y+=terrainContactOffset(levels,matrix,(x,z)=>this.heightAt(x,z),-.12);this.matrixDummy.updateMatrix();batch.mesh.setMatrixAt(index,this.matrixDummy.matrix);Object.assign(batch.collisionRefs[index]!,collisionBoundsFromGeometries(levels,this.matrixDummy.matrix,.08));}batch.mesh.instanceMatrix.needsUpdate=true;batch.mesh.computeBoundingSphere();integrated+=batch.mesh.count;
    }
    const pebbleIds=['small_rock_a','small_rock_b','small_rock_c'];
    for(const batch of this.shorePebbleBatches){const assetId=pebbleIds[batch.variant]!,asset=models[assetId];if(!asset)continue;asset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];let valid=true;
      for(const lodName of ['LOD0','LOD1','LOD2']){const lod=asset.getObjectByName(lodName);if(!lod){valid=false;break;}lod.updateMatrixWorld(true);const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
        lod.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const sourceMaterials=Array.isArray(object.material)?object.material:[object.material],source=object.geometry;for(const group of source.groups.length?source.groups:[{start:0,count:source.index?.count??source.getAttribute('position').count,materialIndex:0}]){const material=sourceMaterials[group.materialIndex??0];if(!material)continue;const expanded=source.index?source.toNonIndexed():source.clone(),geometry=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(expanded.attributes) as [string,THREE.BufferAttribute][]){const first=group.start*attribute.itemSize,last=(group.start+group.count)*attribute.itemSize;geometry.setAttribute(name,new THREE.BufferAttribute(attribute.array.slice(first,last) as THREE.TypedArray,attribute.itemSize,attribute.normalized));}expanded.dispose();geometry.clearGroups();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(1.12,1,1.12);geometry.translate(0,-.70,0);const materialName=material.name.toLowerCase(),base=materialName.includes('moss')?[.78,.94,.70]:materialName.includes('fracture')?[1.08,1.04,.98]:[.96,.98,1.02],position=geometry.getAttribute('position'),colors=new Float32Array(position.count*3);for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i),noise=.96+.055*Math.sin(x*23.1+y*11.7+z*17.3+batch.variant*5.1);colors[i*3]=base[0]!*noise;colors[i*3+1]=base[1]!*noise;colors[i*3+2]=base[2]!*noise;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);}});
        const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());if(!merged){valid=false;break;}merged.computeBoundingSphere();levels.push(merged);
      }
      if(!valid||levels.length!==3){levels.forEach(geometry=>geometry.dispose());continue;}for(const geometry of levels)this.geometries.add(geometry);batch.generatedLods=levels;const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0;batch.mesh.geometry=levels[lodIndex]!;batch.mesh.userData.generatedWorldAsset=assetId;batch.mesh.userData.generatedWorldLod=lodIndex;batch.mesh.computeBoundingSphere();integrated+=batch.mesh.count;
    }
    const resourceIds=['medium_rock_a','medium_rock_b','medium_rock_c'],resourceLods=new Map<number,THREE.BufferGeometry[]>(),resourceMaterial=(kind:ResourceNode['kind'])=>kind==='stone'?this.stone:kind==='metal'?this.metal:kind==='sulfur'?this.sulfur:this.hqmetal;
    for(const node of this.nodes){if(!['stone','metal','sulfur','hqmetal'].includes(node.kind))continue;const group=this.nodeObjects.get(node.id);if(!group)continue;
      const previous=[...this.resourceRockMeshes].reverse().find(entry=>entry.nodeId===node.id),baseMeshes=previous?.originalMeshes??group.children.filter((object):object is THREE.Mesh=>object instanceof THREE.Mesh&&object.name!=='Authored resource rock').slice(0,2);if(!previous&&baseMeshes.length<2)continue;
      const variant=Math.floor(Math.abs(Math.sin(node.position.x*12.9898+node.position.z*78.233))*resourceIds.length),assetId=resourceIds[variant]!,asset=models[assetId];if(!asset)continue;
      let levels=resourceLods.get(variant);if(!levels){levels=this.authoredResourceRockLods(asset,variant)??undefined;if(!levels)continue;resourceLods.set(variant,levels);}
      const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0,mesh=new THREE.Mesh(levels[lodIndex]!,resourceMaterial(node.kind));mesh.name='Authored resource rock';mesh.castShadow=mesh.receiveShadow=true;mesh.userData.nodeId=node.id;mesh.userData.generatedWorldAsset=assetId;mesh.userData.generatedWorldLod=lodIndex;
      group.remove(...baseMeshes);group.add(mesh);group.updateMatrixWorld(true);group.position.y+=terrainContactOffset(levels,mesh.matrixWorld,this.groundOf(node.id),.035);group.updateMatrixWorld(true);
      this.resourceRockMeshes.push({mesh,originalMeshes:[],nodeId:node.id,variant,generatedLods:levels});integrated++;
    }
    const debrisAsset=models.broken_stone;
    if(this.brokenStonePositions?.length&&debrisAsset){
      debrisAsset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];let valid=true;
      for(const lodName of ['LOD0','LOD1','LOD2']){const lod=debrisAsset.getObjectByName(lodName);if(!lod){valid=false;break;}lod.updateMatrixWorld(true);const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
        lod.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const geometry=object.geometry.clone();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(.36,.31,.36);geometry.clearGroups();const position=geometry.getAttribute('position'),colors=new Float32Array(position.count*3);for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i),shade=.94+.07*Math.sin(x*17.1+y*13.7+z*19.3);colors[i*3]=shade;colors[i*3+1]=shade*1.01;colors[i*3+2]=shade*1.02;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);});
        const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());if(!merged){valid=false;break;}merged.computeBoundingSphere();levels.push(merged);
      }
      if(valid&&levels.length===3){levels.forEach(geometry=>this.geometries.add(geometry));const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0,mesh=new THREE.InstancedMesh(levels[lodIndex]!,this.outcrop,this.brokenStonePositions.length);mesh.name='Mountain broken-stone debris';mesh.castShadow=false;mesh.receiveShadow=true;mesh.userData.generatedWorldAsset='broken_stone';mesh.userData.generatedWorldLod=lodIndex;
        this.brokenStonePositions.forEach((point,index)=>{const gradeX=(this.heightAt(point.x+1,point.z)-this.heightAt(point.x-1,point.z))*.5,gradeZ=(this.heightAt(point.x,point.z+1)-this.heightAt(point.x,point.z-1))*.5,normal=new THREE.Vector3(-gradeX,1,-gradeZ).normalize(),rotation=Math.sin(point.x*.83+point.z*.67)*Math.PI;this.matrixDummy.position.set(point.x,point.y,point.z);this.matrixDummy.quaternion.copy(surfaceAlignedQuaternion(normal,rotation));const size=.72+Math.abs(Math.sin(point.x*.27-point.z*.19))*.42;this.matrixDummy.scale.set(size,size,size);this.matrixDummy.updateMatrix();this.matrixDummy.position.y+=terrainContactOffset(levels,this.matrixDummy.matrix,(x,z)=>this.heightAt(x,z),.015);this.matrixDummy.updateMatrix();mesh.setMatrixAt(index,this.matrixDummy.matrix);mesh.setColorAt(index,rockInstanceTint(this.biomeAt(point.x,point.z),point.x,point.z,.34+Math.abs(Math.sin(point.x+point.z))*.54));});
        mesh.computeBoundingSphere();this.root.add(mesh);this.brokenStoneDebris={mesh,generatedLods:levels,positions:this.brokenStonePositions};integrated+=mesh.count;
      }else levels.forEach(geometry=>geometry.dispose());
    }
    this.legacyRockLibraryLoaded=integrated>0;
    return integrated;
    });
  }
  /** Use the authored fractured-stone library for landscape and harvest visuals without changing resource identity or collider placement. */
  /**
   * Sink outcrops, cliff slabs and ore rocks until their lower rim meets the ground all the way round. World
   * generation leaves them balanced a little above their highest contact point. Only the height changes, for the
   * mesh and its collider alike, so sizes, headings, map positions, node identities and saves are unaffected.
   */
  seatRocks():{instances:number;maximumDrop:number} {
    let instances=0,maximumDrop=0;if(this.terrain.generation!==5||this.worldRevision<6)return {instances,maximumDrop};
    const matrix=new THREE.Matrix4(),heightAt=(x:number,z:number)=>this.heightAt(x,z),seated=(drop:number,collider?:NaturalCollider)=>{if(collider)collider.position.y-=drop;instances++;maximumDrop=Math.max(maximumDrop,drop);};
    for(const batch of [...this.outcropBatches,...this.cliffBatches]){const geometry=batch.generatedLods?.[0]??batch.mesh.geometry,maximum=1.4; // steep ground: the uphill side may vanish into the slope, the downhill face stays visible
      for(let index=0;index<batch.mesh.count;index++){batch.mesh.getMatrixAt(index,matrix);const collider=batch.collisionRefs[index];let drop=rockSeatDrop(geometry,matrix,heightAt,.06,maximum);
        // A solid rock stays an obstacle, not a step: it never sinks below the character's step height. If its rim is still in the air then,
        // the rock grows downwards from its top until the rim is in the ground. The solid box keeps its top; its
        // lower edge stays closer to the slope than any player is tall.
        if(collider){const free=Math.max(0,collider.position.y+collider.halfExtents.y-this.heightAt(collider.position.x,collider.position.z)-SOLID_ROCK_HEIGHT);
          if(drop>free){drop=free;matrix.elements[13]!-=drop;let stretched=false;const top=collider.position.y+collider.halfExtents.y-drop;for(let pass=0;pass<6;pass++){const {gap,height}=rockRimGap(geometry,matrix,heightAt);if(!(gap>-.02))break;const factor=1+(gap+.05)/Math.max(.2,height*.6);matrix.premultiply(new THREE.Matrix4().makeTranslation(0,top,0).scale(new THREE.Vector3(1,factor,1)).multiply(new THREE.Matrix4().makeTranslation(0,-top,0)));stretched=true;}
            if(drop<=0&&!stretched)continue;batch.mesh.setMatrixAt(index,matrix);seated(drop,collider);continue;}}
        if(drop<=0)continue;
        matrix.elements[13]!-=drop;batch.mesh.setMatrixAt(index,matrix);seated(drop,collider);}
      batch.mesh.instanceMatrix.needsUpdate=true;batch.mesh.computeBoundingSphere();
    }
    const nodeColliders=new Map(this.colliders.filter(collider=>collider.nodeId).map(collider=>[collider.nodeId,collider]));
    for(const {mesh,nodeId,generatedLods} of this.resourceRockMeshes){const group=mesh.parent;if(!group)continue;mesh.updateWorldMatrix(true,false);
      // Keep ore easy to see and reach: it settles at most a quarter of its height.
      const drop=rockSeatDrop(generatedLods[0]!,mesh.matrixWorld,this.groundOf(nodeId),.04,.25);if(drop<=0)continue;group.position.y-=drop;group.updateMatrixWorld(true);seated(drop,nodeColliders.get(nodeId));}
    return {instances,maximumDrop};
  }
  /**
   * Gives every drawn rock the solid shape that it shows: a convex piece cut from its own corners instead of a box, also for the boulders
   * that had none. Call after the rocks are seated. Low stones and wood come from `lowSolids`, which do not stand in the way of building.
   */
  fitRockColliders():{fitted:number;added:number}{
    let fitted=0,added=0;if(this.terrain.generation!==5||this.worldRevision<6)return{fitted,added};const matrix=new THREE.Matrix4(),heightAt=(x:number,z:number)=>this.heightAt(x,z);
    for(const batch of [...this.outcropBatches,...this.cliffBatches]){const geometry=batch.generatedLods?.[1]??batch.mesh.geometry;for(let i=0;i<batch.mesh.count;i++){batch.mesh.getMatrixAt(i,matrix);const old=batch.collisionRefs[i],solid=solidOf(geometry,matrix,heightAt,OBSTACLE_FROM);if(!solid)continue;if(old){(old as CollisionBox).hulls=solid.hulls;delete old.rotation;Object.assign(old,{position:solid.position,halfExtents:solid.halfExtents});fitted++;}else{this.colliders.push(solid);batch.collisionRefs[i]=solid;added++;}}}
    for(const {mesh,nodeId,generatedLods} of this.resourceRockMeshes){const collider=this.colliders.find(entry=>entry.nodeId===nodeId);if(!collider)continue;mesh.updateWorldMatrix(true,false);(collider as CollisionBox).hulls=[hullOf(generatedLods[1]??mesh.geometry,mesh.matrixWorld)];fitted++;}
    return{fitted,added};
  }
  /** Stones, logs and driftwood low enough to step on. They carry the foot and stop thrown things. Call when all models are in place. */
  lowSolids():CollisionBox[]{
    const out:CollisionBox[]=[];if(this.terrain.generation!==5||this.worldRevision<6)return out;const matrix=new THREE.Matrix4(),heightAt=(x:number,z:number)=>this.heightAt(x,z),batch=(mesh:THREE.InstancedMesh|undefined|null,geometry:THREE.BufferGeometry|undefined,count:number,skip?:(i:number)=>boolean)=>{if(!mesh||!geometry)return;for(let i=0;i<count;i++){if(skip?.(i))continue;mesh.getMatrixAt(i,matrix);const solid=solidOf(geometry,matrix,heightAt);if(solid)out.push({...solid,rainSurface:false});}};
    for(const rocks of [...this.outcropBatches,...this.cliffBatches])batch(rocks.mesh,rocks.generatedLods?.[2]??rocks.mesh.geometry,rocks.mesh.count,i=>!!rocks.collisionRefs[i]);
    for(const pebbles of this.shorePebbleBatches)batch(pebbles.mesh,pebbles.generatedLods?.[2]??pebbles.mesh.geometry,pebbles.mesh.instanceMatrix.count);
    batch(this.brokenStoneDebris?.mesh,this.brokenStoneDebris?.generatedLods[2],this.brokenStoneDebris?.mesh.instanceMatrix.count??0);
    const pieces=(name:string,skipTrunk=false)=>this.root.traverse(object=>{if(!(object instanceof THREE.Mesh)||object.name!==name)return;const local=woodPieces(object.geometry);
      // The trunk itself already has its shape; what was missing are the stubs of its branches.
      if(skipTrunk){const size=(p:Float32Array)=>{const b=new THREE.Box3().setFromArray(p).getSize(new THREE.Vector3());return b.x*b.y*b.z;},largest=Math.max(...local.map(size));for(let i=local.length-1;i>=0;i--)if(size(local[i]!)>largest*.4)local.splice(i,1);}
      object.updateWorldMatrix(true,false);for(let i=0;i<(object instanceof THREE.InstancedMesh?object.count:1);i++){matrix.copy(object.matrixWorld);if(object instanceof THREE.InstancedMesh){object.getMatrixAt(i,matrix);matrix.premultiply(object.matrixWorld);}const solid=placePieces(local,matrix,heightAt);if(solid)out.push({...solid,rainSurface:false});}});
    pieces('Forest fallen logs',true);
    if(this.developmentIsland){const whole=(object:THREE.Object3D)=>{if(!(object instanceof THREE.Mesh)||!/^(Development Island (sign|exhibit boundary)|Yard sign)/.test(object.name))return;object.updateWorldMatrix(true,false);for(let i=0;i<(object instanceof THREE.InstancedMesh?object.count:1);i++){matrix.copy(object.matrixWorld);if(object instanceof THREE.InstancedMesh){object.getMatrixAt(i,matrix);matrix.premultiply(object.matrixWorld);}const solid=solidOf(object.geometry,matrix,heightAt);if(solid)out.push({...solid,rainSurface:false});}};this.root.traverse(whole);}
    batch(this.shoreDriftwoodBatch?.mesh,this.shoreDriftwoodBatch?.mesh.geometry,this.shoreDriftwoodBatch?.mesh.instanceMatrix.count??0);
    for(const node of this.nodes){if(node.kind!=='wood'||node.remaining<=0)continue;let mesh:THREE.Mesh|null=null;this.nodeObjects.get(node.id)?.traverse(object=>{if(!mesh&&object instanceof THREE.Mesh)mesh=object;});if(!mesh)continue;(mesh as THREE.Mesh).updateWorldMatrix(true,false);const solid=solidOf((mesh as THREE.Mesh).geometry,(mesh as THREE.Mesh).matrixWorld,heightAt);if(solid)out.push({...solid,nodeId:node.id,rainSurface:false});}
    return out;
  }
  /** Every drawn rock, log and piece of wood with its measured size, and pairs of things that stand in each other. */
  solidsForTest():{solids:{kind:string;x:number;z:number;hx:number;hz:number;top:number;ground:number;solid:boolean}[];overlaps:{a:string;b:string;distance:number;needed:number;x:number;z:number}[]}{
    const matrix=new THREE.Matrix4(),box=new THREE.Box3(),c=new THREE.Vector3(),h=new THREE.Vector3(),solids:ReturnType<Environment['solidsForTest']>['solids']=[],add=(kind:string,geometry:THREE.BufferGeometry,m:THREE.Matrix4,solid:boolean)=>{const piece=hullOf(geometry,m);box.setFromArray(piece);box.getCenter(c);box.getSize(h).multiplyScalar(.5);solids.push({kind,x:c.x,z:c.z,hx:h.x,hz:h.z,top:box.max.y,ground:this.heightAt(c.x,c.z),solid});};
    for(const [kind,batches] of [['outcrop',this.outcropBatches],['cliff',this.cliffBatches]] as const)for(const batch of batches)for(let i=0;i<batch.mesh.count;i++){batch.mesh.getMatrixAt(i,matrix);add(kind,batch.mesh.geometry,matrix,!!(batch.collisionRefs[i] as CollisionBox|undefined)?.hulls);}
    const logs=this.root.getObjectByName('Forest fallen logs');if(logs instanceof THREE.InstancedMesh)for(let i=0;i<logs.count;i++){logs.getMatrixAt(i,matrix);add('log',logs.geometry,matrix,true);}
    for(const node of this.nodes){if(['tree','fiber','berries','herbs','mushroom','pebbles','sticks','orebits','mint'].includes(node.kind))continue;let mesh:THREE.Mesh|null=null;this.nodeObjects.get(node.id)?.traverse(object=>{if(!mesh&&object instanceof THREE.Mesh&&object.visible)mesh=object;});if(mesh){(mesh as THREE.Mesh).updateWorldMatrix(true,false);add(node.kind,(mesh as THREE.Mesh).geometry,(mesh as THREE.Mesh).matrixWorld,true);}}
    // A landform is measured by its own collision shape: a trunk is long but thin.
    for(const form of this.landforms){const local=new THREE.Box3(),pieces=(landformHulls as LandformHulls)[form.asset]??[];for(const piece of pieces)local.union(new THREE.Box3().setFromArray(piece));solids.push({kind:'landform '+form.asset,x:form.x,z:form.z,hx:(local.max.x-local.min.x)/2*form.scale,hz:(local.max.z-local.min.z)/2*form.scale,top:form.y+local.max.y*form.scale,ground:this.heightAt(form.x,form.z),solid:pieces.length>0});}
    const overlaps:ReturnType<Environment['solidsForTest']>['overlaps']=[],plants=this.nodes.filter(node=>['berries','fiber','herbs','mushroom'].includes(node.kind));
    for(const plant of plants)for(const s of solids){const d=Math.hypot(plant.position.x-s.x,plant.position.z-s.z),needed=(s.hx+s.hz)/2*(s.kind.startsWith('landform')?.8:.7)+.35*plant.scale;if(d<needed)overlaps.push({a:plant.kind,b:s.kind,distance:d,needed,x:plant.position.x,z:plant.position.z});}
    const rocks=solids.filter(s=>['stone','metal','sulfur','hqmetal','wood'].includes(s.kind));for(const a of rocks)for(const b of solids){if(a===b||b.kind===a.kind&&(b.x<a.x))continue;const d=Math.hypot(a.x-b.x,a.z-b.z),needed=(a.hx+a.hz)/2*.6+(b.hx+b.hz)/2*.6;if(d<needed)overlaps.push({a:a.kind,b:b.kind,distance:d,needed,x:a.x,z:a.z});}
    return{solids,overlaps};
  }
  private readonly clearance=new Clearance();
  /** Remembers where rocks, ores and trees stand, so that nothing planted later grows into them. */
  private noteSolidPlaces():void{
    const matrix=new THREE.Matrix4(),box=new THREE.Box3(),half=new THREE.Vector3(),centre=new THREE.Vector3();
    for(const batch of [...this.outcropBatches,...this.cliffBatches])for(let i=0;i<batch.mesh.count;i++){batch.mesh.getMatrixAt(i,matrix);if(!batch.mesh.geometry.boundingBox)batch.mesh.geometry.computeBoundingBox();box.copy(batch.mesh.geometry.boundingBox!).applyMatrix4(matrix);box.getSize(half);box.getCenter(centre);this.clearance.add(centre.x,centre.z,(half.x+half.z)/4);}
    for(const node of this.nodes)this.clearance.add(node.position.x,node.position.z,node.kind==='tree'?.45*node.scale:.95*node.scale);
  }
  /** Moves a bush, flax or driftwood that would grow through a rock or a trunk to the nearest free ground. Names and amounts stay, so saves do too. */
  private spreadGatherables():number{
    let moved=0;for(const node of this.nodes){if(node.kind!=='berries'&&node.kind!=='fiber'&&node.kind!=='wood')continue;const own=(node.kind==='wood'?.85:node.kind==='berries'?.75:.45)*node.scale,{x,z}=node.position,open=(px:number,pz:number)=>{const h=this.heightAt(px,pz);return h>1.2&&this.terrain.slopeAt(px,pz)<.7&&(!this.landformCells.size||this.landformClear(px,pz,own));};
      if(!this.clearance.free(x,z,own)||!open(x,z)){const at=this.clearance.nearest(x+.01,z,own,open);if(at){node.position.x=at.x;node.position.z=at.z;node.position.y=this.heightAt(at.x,at.z);this.nodeObjects.get(node.id)?.position.set(at.x,node.position.y,at.z);moved++;}}
      this.clearance.add(node.position.x,node.position.z,own);}
    return moved;
  }
  /** Rim gap in metres of every large rock and ore as drawn now. Positive means that light shows under it. */
  rockSeatingForTest():{kind:string;x:number;y:number;z:number;gap:number;height:number;slope:number;solid:{top:number;bottom:number;x:number;z:number;hx:number;hz:number}|null}[]{
    const matrix=new THREE.Matrix4(),heightAt=(x:number,z:number)=>this.heightAt(x,z),out:ReturnType<Environment['rockSeatingForTest']>=[],add=(kind:string,geometry:THREE.BufferGeometry,m:THREE.Matrix4,collider?:NaturalCollider,foot=1)=>{const x=m.elements[12]!,z=m.elements[14]!;out.push({kind,x,y:m.elements[13]!,z,...rockRimGap(geometry,m,heightAt,foot),slope:this.terrain.slopeAt(x,z),solid:collider?{top:collider.position.y+collider.halfExtents.y,bottom:collider.position.y-collider.halfExtents.y,x:collider.position.x,z:collider.position.z,hx:collider.halfExtents.x,hz:collider.halfExtents.z}:null});};
    for(const [kind,batches] of [['outcrop',this.outcropBatches],['cliff',this.cliffBatches]] as const)for(const batch of batches)for(let i=0;i<batch.mesh.count;i++){batch.mesh.getMatrixAt(i,matrix);add(kind,batch.mesh.geometry,matrix,batch.collisionRefs[i]);}
    const colliders=new Map(this.colliders.filter(collider=>collider.nodeId).map(collider=>[collider.nodeId,collider])),kinds=new Map(this.nodes.map(node=>[node.id,node.kind]));
    for(const {nodeId} of this.resourceRockMeshes){const group=this.nodeObjects.get(nodeId);group?.updateWorldMatrix(true,true);group?.traverse(object=>{if(object instanceof THREE.Mesh&&object.visible)add(`${kinds.get(nodeId)}${object.name==='Authored resource rock'?'':' loose part'}`,object.geometry,object.matrixWorld,colliders.get(nodeId));});}
    this.islandLandforms?.visit((asset,geometry,placed)=>add(`landform ${asset}`,geometry,placed,undefined,LANDFORM_FOOT));
    return out;
  }
  /** Give the existing ground cover its V4 plants. Every position, count and resource node stays; only geometry, material and tint change. */
  useAuthoredUnderstory(model:THREE.Object3D):number {
    if(this.terrain.generation!==5||this.worldRevision<6||this.authoredUnderstory.size)return 0;
    const atlas=this.generatedTreeFoliageMaterial?.map;if(!atlas)throw new Error('The V4 foliage atlas is not loaded');
    const geometries=new Map<string,THREE.BufferGeometry>();
    try{
      for(const [name,choice] of Object.entries(UNDERSTORY_BATCHES))for(const lod of [0,1,2] as const)geometries.set(`${name}:${lod}`,understoryGeometry(model,choice.variant,lod,choice.scale));
      for(const variant of GRASS_VARIANTS){geometries.set(variant,understoryGeometry(model,variant,1,1.5));geometries.set(`${variant}:near`,understoryGeometry(model,variant,0,1.5));}
      geometries.set('fiber',understoryGeometry(model,'flax_a',0,1.25));const berryBush=understoryGeometry(model,'berry_bush',0,.9);geometries.set('berries',fullerBush(berryBush));berryBush.dispose();for(let i=0;i<3;i++)geometries.set(`fruit:${i}`,berryClusterGeometry(geometries.get('berries')!,i*17+5));geometries.set('fruit:far',berryClusterGeometry(geometries.get('berries')!,5,30,false));
    }catch(error){for(const geometry of geometries.values())geometry.dispose();throw error;}
    for(const geometry of geometries.values())this.geometries.add(geometry);
    const material=understoryMaterial(atlas),still=understoryMaterial(atlas);this.addFoliageWeatherResponse(material,.42);this.addFoliageWeatherResponse(still,.42);this.addRevision6FoliageWindResponse(material,1,.13);this.materials.add(material);this.materials.add(still);
    let instances=0;const tint=new THREE.Color();
    for(const [name,choice] of Object.entries(UNDERSTORY_BATCHES)){
      const mesh=this.root.getObjectByName(name);if(!(mesh instanceof THREE.InstancedMesh)||!mesh.instanceMatrix.count)continue;
      mesh.geometry=geometries.get(`${name}:0`)!;mesh.material=material;mesh.castShadow=false;const rand=randomSource(this.seed+choice.variant.length*977);
      for(let i=0;i<mesh.instanceMatrix.count;i++){const value=(.82+rand()*.3)*choice.tone;mesh.setColorAt(i,tint.setRGB(value*(.95+rand()*.12),value,value*(.92+rand()*.1)));}
      mesh.instanceColor!.needsUpdate=true;mesh.computeBoundingSphere();this.addPlantLevels(mesh,[0,1,2].map(lod=>({geometry:geometries.get(`${name}:${lod}`)!,until:lod===2?Infinity:choice.levels[lod]!})),choice.shrub?this.shrubReach:this.meadowReach);instances+=mesh.instanceMatrix.count;this.authoredUnderstory.add(name);
    }
    const meadow=understoryMaterial(atlas);this.addFoliageWeatherResponse(meadow,.42);this.addRevision6FoliageWindResponse(meadow,1,.13);fadeVegetation(meadow,{eye:this.vegetationEye,reach:this.meadowReach,band:this.meadowBand,thinFrom:.42,widen:.6,low:true});this.materials.add(meadow);
    const nearMeadow=fadedCopy(material,{eye:this.vegetationEye,reach:this.meadowReach,band:{value:NEAR_GRASS_BAND},thinFrom:.42,widen:0,low:true});this.materials.add(nearMeadow);this.nearGrass=new NearGrass(this.root,new Map(GRASS_VARIANTS.map(variant=>[variant,geometries.get(`${variant}:near`)!])),nearMeadow,grassReceivesShadows(this.worldRevision),5000,this.meadowBand);
    for(const [index,chunk] of this.grassChunks.entries()){const variant=grassVariantForBiome(this.biomeAt(chunk.center.x,chunk.center.z),index);chunk.detail=variant;chunk.mesh.geometry=geometries.get(variant)!;chunk.mesh.material=meadow;this.blendGrassWithGround(chunk.mesh);chunk.mesh.computeBoundingSphere();instances+=chunk.fullCount;}
    const berrySkin=berryMaterial();this.materials.add(berrySkin);
    for(const node of this.nodes){
      if(node.kind!=='fiber'&&node.kind!=='berries')continue;const [plant,detail]=(this.nodeObjects.get(node.id)?.children??[]) as THREE.Mesh[];if(!plant)continue;
      plant.geometry=geometries.get(node.kind)!;plant.material=still;plant.scale.setScalar(1);if(node.kind==='fiber'&&detail)detail.visible=false;if(node.kind==='berries'&&detail){detail.removeFromParent();const fruit=new THREE.LOD();fruit.name='Berries';for(const [key,at] of [[`fruit:${instances%3}`,0],['fruit:far',16]] as const){const mesh=new THREE.Mesh(geometries.get(key)!,berrySkin);mesh.name='Berries';mesh.castShadow=false;mesh.receiveShadow=true;fruit.addLevel(mesh,at,.08);}fruit.addLevel(new THREE.Object3D(),70);plant.parent!.add(fruit);}instances++;
    }
    return instances;
  }
  /** Sun-bleached and fresh patches run through a meadow, so tufts take the tone of the ground they stand on instead of one bright green. */
  private blendGrassWithGround(mesh:THREE.InstancedMesh):void{
    const tint=new THREE.Color(),matrix=mesh.instanceMatrix.array;
    for(let i=0;i<mesh.instanceMatrix.count;i++){const x=matrix[i*16+12]!,z=matrix[i*16+14]!,patch=smoothstep(.46,.72,this.terrain.noise.fbm(x*.03+17,z*.03+53,2)),grain=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1,dry=Math.min(1,patch*.7+grain*grain*.5),value=.66+grain*.24;mesh.setColorAt(i,tint.setRGB(value*(.90+dry*.26),value*(.92+dry*.02),value*(.86-dry*.14)));}
    mesh.instanceColor!.needsUpdate=true;
  }
  /** World rock for small camp stones, twice as bright because their vertex colours use the half-range prop convention. */
  campStone(pair:PackedPair):THREE.Material{const material=matte(triplanar('camp stone',{name:'granite',albedo:pair.albedo,nr:pair.nr},{wet:this.surfaceWetness,cavity:.6,tint:new THREE.Color().setScalar(1.35)}),.5);this.materials.add(material);return material;}
  /** Natural wood in place of plain cylinders: pickups, stranded branches and fallen logs. Same nodes, positions and yields. */
  useAuthoredDriftwood(pair:PackedPair,bark:PackedPair):number{
    if(this.terrain.generation!==5||this.worldRevision<6)return 0;
    const shapes=Array.from({length:DRIFTWOOD_VARIANTS},(_,i)=>[WOOD_NEAR,WOOD_MIDDLE,WOOD_FAR].map(detail=>this.own(driftwoodGeometry(i,detail)))),fresh=looseWoodMaterial('loose bark',bark,this.surfaceWetness,{tint:0xd9dccb,light:1.6}),worn=looseWoodMaterial('driftwood',pair,this.surfaceWetness,{tint:0xe2dccf,heart:0xb3a184}),plain=propMaterial('wood',pair,this.surfaceWetness);for(const material of [fresh,worn,plain])this.materials.add(material);let count=0;
    this.root.traverse(object=>{if(!(object instanceof THREE.Mesh)||!object.userData.developmentTimber)return;const geometry=object.geometry as THREE.BufferGeometry;geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count*3).fill(.5),3));object.material=plain;});
    for(const node of this.nodes){const group=this.nodeObjects.get(node.id);if(node.kind!=='wood'||!group)continue;
      const x=node.position.x,z=node.position.z,lod=new THREE.LOD(),levels=shapes[count%shapes.length]!;lod.name='Driftwood';
      for(const [i,geometry] of levels.entries()){const mesh=new THREE.Mesh(geometry,node.position.y<2.6?worn:fresh);mesh.name='Driftwood';mesh.castShadow=i<2;mesh.receiveShadow=true;mesh.userData.nodeId=node.id;lod.addLevel(mesh,[0,14,42][i]!,.08);}
      group.clear();group.add(lod);
      // Lie on the slope instead of hovering over its lower side, a little sunk into the soil.
      group.quaternion.copy(surfaceAlignedQuaternion(new THREE.Vector3(this.heightAt(x-.6,z)-this.heightAt(x+.6,z),1.2,this.heightAt(x,z-.6)-this.heightAt(x,z+.6)).normalize(),node.rotation));group.updateMatrixWorld(true);group.position.y+=terrainContactOffset(levels[1]!,lod.matrixWorld,(px,pz)=>this.heightAt(px,pz),.03);count++;}
    const shore=this.shoreDriftwoodBatch?.mesh;if(shore){delete shore.userData.generatedWorldAsset;shore.userData.builtAsset='stranded_branch';shore.geometry=this.own(strandedBranchGeometry(WOOD_MIDDLE));shore.material=worn;shore.castShadow=true;shore.computeBoundingSphere();if(this.distanceDetail)this.distanceInstances.push(new DistanceInstances(shore,{near:38,distant:this.own(strandedBranchGeometry(WOOD_FAR))}));}
    const logs=this.root.getObjectByName('Forest fallen logs');if(logs instanceof THREE.InstancedMesh){logs.geometry=this.own(fallenTrunkGeometry(WOOD_MIDDLE));logs.material=fresh;logs.receiveShadow=true;logs.castShadow=true;for(let i=0;i<logs.count;i++)logs.setColorAt(i,new THREE.Color().setScalar(.8+(Math.sin(i*12.9)*.5+.5)*.3));logs.instanceColor!.needsUpdate=true;logs.computeBoundingSphere();if(this.distanceDetail)this.distanceInstances.push(new DistanceInstances(logs,{near:38,distant:this.own(fallenTrunkGeometry(WOOD_FAR))}));}
    return count;
  }
  /**
   * The surfaces and small shapes that still came from the first renderer: rocks and pebbles take the stone of the landforms, the tide line
   * its kelp, the forest floor its fallen twigs and the marsh real water. Placements, counts, colliders and nodes stay as they are.
   */
  async useAuthoredScenery(textures:Omit<NatureTextures,'atlas'>):Promise<number>{
    if(this.terrain.generation!==5||this.worldRevision<6||this.disposed)return 0;
    const library=await loadNatureParts(['models-v4/deadwood','models-land/details_shore','models-land/details_stone']);if(this.disposed)return 0;
    const surfaces=natureMaterials({...textures,atlas:null},{wetness:this.surfaceWetness,wind:{time:this.windUniform,strength:this.windStrengthUniform}}),{rock,plain,bark}=surfaces;for(const material of Object.values(surfaces))this.materials.add(material);
    let changed=0;const matrix=new THREE.Matrix4(),tint=new THREE.Color(),tinted=(mesh:THREE.InstancedMesh)=>{if(!mesh.count)return; // a shape this island does not use
      if(this.developmentIsland&&!mesh.userData.firstMaterial){mesh.userData.firstMaterial=mesh.material;mesh.userData.firstColor=mesh.instanceColor?.clone()??null;}mesh.userData.currentMaterial=rock;for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);const x=matrix.elements[12]!,z=matrix.elements[14]!;mesh.setColorAt(i,rockPlacementTint(this.biomeAt(x,z),x,z,tint));}mesh.material=rock;mesh.instanceColor!.needsUpdate=true;mesh.userData.currentColor=mesh.instanceColor;mesh.instanceMatrix.needsUpdate=true;changed+=mesh.count;};
    for(const batch of [...this.outcropBatches,...this.cliffBatches])if(batch.generatedLods?.map(useRockData).every(Boolean))tinted(batch.mesh);
    const stones=this.outcropBatches.map(batch=>batch.generatedLods?.[2]).filter((geometry):geometry is THREE.BufferGeometry=>geometry?.userData.rockSurface===true);
    const reshape=(mesh:THREE.InstancedMesh,geometry:THREE.BufferGeometry)=>{mesh.geometry=this.own(geometry);mesh.computeBoundingSphere();};
    if(stones.length)for(const batch of this.shorePebbleBatches){const geometry=stoneInBounds(stones[batch.variant%stones.length]!,batch.mesh.geometry,.72);batch.generatedLods=[geometry,geometry,geometry];batch.mesh.userData.generatedWorldAsset='boulder';reshape(batch.mesh,geometry);tinted(batch.mesh);}
    if(this.brokenStoneDebris){const {mesh,generatedLods}=this.brokenStoneDebris,levels=[0,1,2].map(lod=>stoneInBounds(detailGeometry(library,'stones_c',lod,1),generatedLods[0]!));this.brokenStoneDebris.generatedLods=levels;mesh.userData.generatedWorldAsset='stones_c';for(const level of levels)this.own(level);reshape(mesh,levels[this.quality==='low'?2:this.quality==='medium'?1:0]!);tinted(mesh);}
    // Flat things lie on the slope instead of cutting through it.
    const lay=(name:string,geometry:THREE.BufferGeometry,material:THREE.Material,lift:number,near:number)=>{
      const mesh=this.root.getObjectByName(name);if(!(mesh instanceof THREE.InstancedMesh))return;const euler=new THREE.Euler(),up=new THREE.Vector3(),d=this.matrixDummy;
      for(let i=0;i<mesh.instanceMatrix.count;i++){mesh.getMatrixAt(i,matrix);matrix.decompose(d.position,d.quaternion,d.scale);const {x,z}=d.position,turn=euler.setFromQuaternion(d.quaternion,'YXZ').y;up.set(this.heightAt(x-.5,z)-this.heightAt(x+.5,z),1,this.heightAt(x,z-.5)-this.heightAt(x,z+.5)).normalize();
        d.position.y=this.heightAt(x,z)+lift;d.quaternion.copy(surfaceAlignedQuaternion(up,turn));d.scale.setScalar(d.scale.x);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);}
      mesh.instanceMatrix.needsUpdate=true;mesh.material=material;reshape(mesh,geometry);if(this.distanceDetail)this.distanceInstances.push(new DistanceInstances(mesh,{near,fade:true}));changed+=mesh.count;
    };
    lay('Tidal seaweed',detailGeometry(library,'kelp_b',1,.95),plain,.012,60);lay('Fallen twig litter',detailGeometry(library,'branch_litter',2,.42),bark,.01,45);
    const pools=this.root.getObjectByName('Marsh pools');if(pools instanceof THREE.InstancedMesh){const water=marshPoolMaterial(this.windUniform);this.materials.add(water);addPoolDepth(pools.geometry);pools.material=water;pools.instanceColor=null;changed+=pools.count;}
    const used=new Set<THREE.BufferGeometry>();for(const levels of library.values())for(const parts of levels)for(const part of parts)if(!used.has(part.geometry)){used.add(part.geometry);part.geometry.dispose();}
    return changed;
  }
  /** Draw island-wide rocks and shore scatter by distance. Call once all geometry and matrices are final. */
  enableDistanceDetail():void {
    if(this.distanceDetail||this.developmentIsland||this.terrain.generation!==5||this.worldRevision<6)return;this.distanceDetail=true;
    // Shadows reach 72 m on High; beyond that the full rock geometry and its shadow pass cannot be told apart.
    for(const batch of [...this.outcropBatches,...this.cliffBatches])if(batch.generatedLods?.[2])this.distanceInstances.push(new DistanceInstances(batch.mesh,{near:85,distant:batch.generatedLods[2]}));
    // Pebbles and branches are thinner than a pixel here.
    for(const {mesh} of this.shorePebbleBatches)this.distanceInstances.push(new DistanceInstances(mesh,{near:140,fade:true}));
  }
  useGeneratedRockModels(models:Record<string,THREE.Object3D>,options:{resourceModelIds?:Partial<Record<ResourceNode['kind'],readonly string[]>>;orePair?:PackedPair}={}):number {
    if(options.orePair)this.orePair=options.orePair;
    if(this.terrain.generation!==5||this.worldRevision<6)return 0;
    const assetIds=['large_boulder_a','large_boulder_b','large_boulder_c','coastal_rock','alpine_rock'];let integrated=0;
    for(const batch of this.outcropBatches){const assetId=assetIds[batch.variant]!,asset=models[assetId];if(!asset)continue;asset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];let valid=true;batch.baseGeometry??=batch.mesh.geometry;
      for(const lodName of ['LOD0','LOD1','LOD2']){const lod=asset.getObjectByName(lodName);if(!lod){valid=false;break;}lod.updateMatrixWorld(true);const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
        lod.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const material=Array.isArray(object.material)?object.material[0]:object.material,geometry=object.geometry.clone();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(.38,.22,.40);if(options.resourceModelIds&&geometry.getAttribute('color'))geometry.setAttribute(ROCK_DATA,geometry.getAttribute('color'));const materialName=material?.name.toLowerCase()??'',tint=materialName.includes('moss')?[.76,.94,.70]:materialName.includes('fracture')?[1.13,1.08,1.02]:[1,1,1],colors=new Float32Array(geometry.getAttribute('position').count*3);for(let i=0;i<colors.length;i+=3){colors[i]=tint[0]!;colors[i+1]=tint[1]!;colors[i+2]=tint[2]!;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.clearGroups();parts.push(geometry);});
        const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());if(!merged){valid=false;break;}merged.computeBoundingSphere();levels.push(merged);
      }
      if(!valid||levels.length!==3){levels.forEach(geometry=>geometry.dispose());continue;}for(const geometry of levels){fitGeometryToBounds(geometry,batch.baseGeometry);this.geometries.add(geometry);}batch.generatedLods=levels;const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0;batch.mesh.geometry=levels[lodIndex]!;batch.mesh.userData.generatedWorldAsset=assetId;batch.mesh.userData.generatedWorldLod=lodIndex;
      // The visual geometry is fitted to the original local bounds. Preserve
      // instance transforms and collider references exactly; rendering LODs
      // must never redefine the Rapier proxy or move a world placement.
      batch.mesh.computeBoundingSphere();integrated+=batch.mesh.count;
    }
    const cliffIds=['cliff_slab_a','cliff_slab_b'];
    for(const batch of this.cliffBatches){const assetId=cliffIds[batch.variant]!,asset=models[assetId];if(!asset)continue;asset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];let valid=true;batch.baseGeometry??=batch.mesh.geometry;
      for(const lodName of ['LOD0','LOD1','LOD2']){const lod=asset.getObjectByName(lodName);if(!lod){valid=false;break;}lod.updateMatrixWorld(true);const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
        lod.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const material=Array.isArray(object.material)?object.material[0]:object.material,geometry=object.geometry.clone();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(.54,.54,.54);if(options.resourceModelIds&&geometry.getAttribute('color'))geometry.setAttribute(ROCK_DATA,geometry.getAttribute('color'));const materialName=material?.name.toLowerCase()??'',tint=materialName.includes('moss')?[.62,.80,.49]:materialName.includes('light')?[1.07,1.05,.99]:[1,1,1],colors=new Float32Array(geometry.getAttribute('position').count*3);for(let i=0;i<colors.length;i+=3){colors[i]=tint[0]!;colors[i+1]=tint[1]!;colors[i+2]=tint[2]!;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.clearGroups();parts.push(geometry);});
        const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());if(!merged){valid=false;break;}merged.computeBoundingSphere();levels.push(merged);
      }
      if(!valid||levels.length!==3){levels.forEach(geometry=>geometry.dispose());continue;}for(const geometry of levels){fitGeometryToBounds(geometry,batch.baseGeometry);this.geometries.add(geometry);}batch.generatedLods=levels;const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0;batch.mesh.geometry=levels[lodIndex]!;batch.mesh.userData.generatedWorldAsset=assetId;batch.mesh.userData.generatedWorldLod=lodIndex;
      // Keep the v0.16 gameplay pose and Rapier envelope fixed in both modes.
      // This is a visual-only Development Island comparison.
      batch.mesh.computeBoundingSphere();integrated+=batch.mesh.count;
    }
    const pebbleIds=['small_rock_a','small_rock_b','small_rock_c'];
    for(const batch of this.shorePebbleBatches){const assetId=pebbleIds[batch.variant]!,asset=models[assetId];if(!asset)continue;asset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];let valid=true;batch.baseGeometry??=batch.mesh.geometry;
      for(const lodName of ['LOD0','LOD1','LOD2']){const lod=asset.getObjectByName(lodName);if(!lod){valid=false;break;}lod.updateMatrixWorld(true);const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
        lod.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const sourceMaterials=Array.isArray(object.material)?object.material:[object.material],source=object.geometry;for(const group of source.groups.length?source.groups:[{start:0,count:source.index?.count??source.getAttribute('position').count,materialIndex:0}]){const material=sourceMaterials[group.materialIndex??0];if(!material)continue;const expanded=source.index?source.toNonIndexed():source.clone(),geometry=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(expanded.attributes) as [string,THREE.BufferAttribute][]){const first=group.start*attribute.itemSize,last=(group.start+group.count)*attribute.itemSize;geometry.setAttribute(name,new THREE.BufferAttribute(attribute.array.slice(first,last) as THREE.TypedArray,attribute.itemSize,attribute.normalized));}expanded.dispose();geometry.clearGroups();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(1.12,1,1.12);geometry.translate(0,-.70,0);const materialName=material.name.toLowerCase(),base=materialName.includes('moss')?[.78,.94,.70]:materialName.includes('fracture')?[1.08,1.04,.98]:[.96,.98,1.02],position=geometry.getAttribute('position'),colors=new Float32Array(position.count*3);for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i),noise=.96+.055*Math.sin(x*23.1+y*11.7+z*17.3+batch.variant*5.1);colors[i*3]=base[0]!*noise;colors[i*3+1]=base[1]!*noise;colors[i*3+2]=base[2]!*noise;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);}});
        const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());if(!merged){valid=false;break;}merged.computeBoundingSphere();levels.push(merged);
      }
      if(!valid||levels.length!==3){levels.forEach(geometry=>geometry.dispose());continue;}for(const geometry of levels){fitGeometryToBounds(geometry,batch.baseGeometry);this.geometries.add(geometry);}batch.generatedLods=levels;const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0;batch.mesh.geometry=levels[lodIndex]!;batch.mesh.userData.generatedWorldAsset=assetId;batch.mesh.userData.generatedWorldLod=lodIndex;batch.mesh.computeBoundingSphere();integrated+=batch.mesh.count;
    }
    const resourceIds=['medium_rock_a','medium_rock_b','medium_rock_c'],resourceLods=new Map<string,THREE.BufferGeometry[]>(),resourceMaterial=(kind:ResourceNode['kind'])=>kind==='stone'?this.stone:kind==='metal'?this.metal:kind==='sulfur'?this.sulfur:this.hqmetal;
    for(const node of this.nodes){if(!['stone','metal','sulfur','hqmetal'].includes(node.kind))continue;const group=this.nodeObjects.get(node.id);if(!group)continue;
      const previous=[...this.resourceRockMeshes].reverse().find(entry=>entry.nodeId===node.id),baseMeshes=previous?.originalMeshes??group.children.filter((object):object is THREE.Mesh=>object instanceof THREE.Mesh&&object.name!=='Authored resource rock');if(!previous&&baseMeshes.length<2)continue;
      const variant=Math.floor(Math.abs(Math.sin(node.position.x*12.9898+node.position.z*78.233))*resourceIds.length),assetId=options.resourceModelIds?.[node.kind]?.[variant]??resourceIds[variant]!,asset=models[assetId];if(!asset)continue;
      const baseGeometry=(previous?.mesh.userData.authoredRockBaseGeometry as THREE.BufferGeometry|undefined)??previous?.mesh.geometry??(baseMeshes[0]!.userData.authoredRockBaseGeometry as THREE.BufferGeometry|undefined)??baseMeshes[0]!.geometry;for(const base of baseMeshes)base.userData.authoredRockBaseGeometry=baseGeometry;
      const v4=!!options.resourceModelIds,lodKey=`${node.kind}:${variant}:${assetId}`;let levels=resourceLods.get(lodKey);if(!levels){levels=(v4?this.ownOreLevels(asset):this.authoredResourceRockLods(asset,variant))??undefined;if(!levels)continue;if(!v4)for(const level of levels)fitGeometryToBounds(level,baseGeometry);resourceLods.set(lodKey,levels);}
      const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0,mesh=new THREE.Mesh(levels[lodIndex]!,v4?this.oreSurface(node.kind as OreKind):resourceMaterial(node.kind));mesh.name='Authored resource rock';mesh.castShadow=mesh.receiveShadow=true;mesh.userData.nodeId=node.id;mesh.userData.generatedWorldAsset=assetId;mesh.userData.generatedWorldLod=lodIndex;if(v4)mesh.userData.oreStage=0;
      mesh.userData.authoredRockBaseGeometry=baseGeometry;mesh.visible=!this.developmentIsland;if(previous)previous.mesh.removeFromParent();else for(const original of baseMeshes)original.visible=this.developmentIsland;group.add(mesh);if(v4)this.settleOre(group,mesh,levels[0]!,node.id);group.updateMatrixWorld(true);
      const previousIndex=this.resourceRockMeshes.findIndex(entry=>entry.nodeId===node.id);if(previousIndex>=0)this.resourceRockMeshes.splice(previousIndex,1);this.resourceRockMeshes.push({mesh,originalMeshes:baseMeshes,nodeId:node.id,variant,generatedLods:levels});integrated++;
    }
    const debrisAsset=models.broken_stone;
    if(this.brokenStonePositions?.length&&debrisAsset){
      debrisAsset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];let valid=true;
      for(const lodName of ['LOD0','LOD1','LOD2']){const lod=debrisAsset.getObjectByName(lodName);if(!lod){valid=false;break;}lod.updateMatrixWorld(true);const inverseLod=lod.matrixWorld.clone().invert(),parts:THREE.BufferGeometry[]=[];
        lod.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const geometry=object.geometry.clone();geometry.applyMatrix4(inverseLod.clone().multiply(object.matrixWorld));geometry.scale(.36,.31,.36);geometry.clearGroups();const position=geometry.getAttribute('position'),colors=new Float32Array(position.count*3);for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i),shade=.94+.07*Math.sin(x*17.1+y*13.7+z*19.3);colors[i*3]=shade;colors[i*3+1]=shade*1.01;colors[i*3+2]=shade*1.02;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);});
        const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(geometry=>geometry.dispose());if(!merged){valid=false;break;}merged.computeBoundingSphere();levels.push(merged);
      }
      if(valid&&levels.length===3){levels.forEach(geometry=>this.geometries.add(geometry));const lodIndex=this.quality==='low'?2:this.quality==='medium'?1:0,mesh=new THREE.InstancedMesh(levels[lodIndex]!,this.outcrop,this.brokenStonePositions.length);mesh.name='Mountain broken-stone debris';mesh.castShadow=false;mesh.receiveShadow=true;mesh.userData.generatedWorldAsset='broken_stone';mesh.userData.generatedWorldLod=lodIndex;
        this.brokenStonePositions.forEach((point,index)=>{const gradeX=(this.heightAt(point.x+1,point.z)-this.heightAt(point.x-1,point.z))*.5,gradeZ=(this.heightAt(point.x,point.z+1)-this.heightAt(point.x,point.z-1))*.5,normal=new THREE.Vector3(-gradeX,1,-gradeZ).normalize(),rotation=Math.sin(point.x*.83+point.z*.67)*Math.PI;this.matrixDummy.position.set(point.x,point.y,point.z);this.matrixDummy.quaternion.copy(surfaceAlignedQuaternion(normal,rotation));const size=.72+Math.abs(Math.sin(point.x*.27-point.z*.19))*.42;this.matrixDummy.scale.set(size,size,size);this.matrixDummy.updateMatrix();this.matrixDummy.position.y+=terrainContactOffset(levels,this.matrixDummy.matrix,(x,z)=>this.heightAt(x,z),.015);this.matrixDummy.updateMatrix();mesh.setMatrixAt(index,this.matrixDummy.matrix);mesh.setColorAt(index,rockInstanceTint(this.biomeAt(point.x,point.z),point.x,point.z,.34+Math.abs(Math.sin(point.x+point.z))*.54));});
        mesh.visible=false;mesh.computeBoundingSphere();this.root.add(mesh);let originalMesh:THREE.InstancedMesh|undefined;if(this.developmentIsland){const originalGeometry=rockGeometry(21873,true,true);fitGeometryToBounds(originalGeometry,levels[0]!);this.geometries.add(originalGeometry);originalMesh=new THREE.InstancedMesh(originalGeometry,this.outcrop,mesh.count);originalMesh.name='Mountain broken-stone debris · original';originalMesh.castShadow=false;originalMesh.receiveShadow=true;const color=new THREE.Color();for(let index=0;index<mesh.count;index++){mesh.getMatrixAt(index,this.matrixDummy.matrix);originalMesh.setMatrixAt(index,this.matrixDummy.matrix);mesh.getColorAt(index,color);originalMesh.setColorAt(index,color);}originalMesh.computeBoundingSphere();this.root.add(originalMesh);}this.brokenStoneDebris={mesh,originalMesh,generatedLods:levels,positions:this.brokenStonePositions};integrated+=mesh.count;
      }else levels.forEach(geometry=>geometry.dispose());
    }
    return integrated;
  }
  private populateRocks():void {
    const rand=randomSource(this.seed+283),revision6Shape=this.terrain.generation===5&&this.worldRevision>=6,geos=[this.own(rockGeometry(51,revision6Shape,revision6Shape)),this.own(rockGeometry(114,revision6Shape,revision6Shape)),this.own(rockGeometry(221,revision6Shape,revision6Shape))];if(revision6Shape)geos.push(this.own(rockGeometry(316,true,true)),this.own(rockGeometry(417,true,true)));
    const boulders:{x:number;y:number;z:number;sx:number;sy:number;sz:number;rot:number;variant:number}[]=[];
    const anchors=this.terrain.generation>=4
      ? [[this.spawn.x-31,this.spawn.z-24,3.7,3.2,3.4],[this.spawn.x+34,this.spawn.z-27,4.1,3.6,3.9]] as const
      : this.terrain.generation>=3
        ? [[this.spawn.x-31,this.spawn.z-26,6,5.8,4.6],[this.spawn.x-38,this.spawn.z-22,4.2,3.4,3.7],[this.spawn.x+37,this.spawn.z-25,6.5,6,5]] as const
        : [[-3,185,6,5.8,4.6],[-10,183,4.2,3.4,3.7],[68,180,6.5,6,5]] as const;
    // The Development Island has no rocks without a purpose: three in the movement zone, the rest in Rocks and Mountains.
    for(const [x,z,sx,sy,sz] of this.developmentIsland?DEVELOPMENT_BOULDERS:anchors)boulders.push({x,y:this.heightAt(x,z)-.1,z,sx,sy,sz,rot:rand()*6.28,variant:Math.floor(rand()*3)});
    if(this.terrain.generation>=4){
      const g5=this.terrain.generation===5,span=g5?this.terrain.size*.96:650;
      for(let i=0;i<(this.developmentIsland?2600:g5?(this.worldRevision>=6?5600:3800):1800)&&boulders.length<(this.developmentIsland?36:g5?(this.worldRevision>=6?320:240):150);i++){
        const x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z);
        if(h<.7||(this.layout&&slope>1.15)||Math.hypot(x-this.spawn.x,z-this.spawn.z)<22||!this.roadClear(x,z,6)||this.developmentIsland&&!DEVELOPMENT_BOULDER_ZONES.some(zone=>Math.hypot(x-zone.x,z-zone.z)<zone.r))continue;
        if(this.nodes.some(n=>n.kind==='tree'&&Math.hypot(n.position.x-x,n.position.z-z)<4.8))continue;
        if(boulders.some(b=>Math.hypot(b.x-x,b.z-z)<3.1))continue;
        const biome=this.biomeAt(x,z),rocky=h>24||slope>.47||biome==='ROCKY MOUNTAIN';if(rand()>(rocky?.22:biome==='ARID'?.065:.035))continue;
        const size=rocky?1.25+rand()*3.8:.65+rand()*1.45;boulders.push({x,y:h-size*.12,z,sx:size*(.8+rand()*.45),sy:size*(.7+rand()*.48),sz:size*(.8+rand()*.45),rot:rand()*6.28,variant:climateRockAssetVariant(biome,this.terrain.climateAt(x,z).temperature,h,rand(),revision6Shape)});
      }
    }else for(let i=0;i<950;i++){
      const x=(rand()-.5)*570,z=(rand()-.5)*570,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z);
      if(h<.7||Math.hypot(x-this.spawn.x,z-this.spawn.z)<20)continue;
      const rocky=h>22||slope>.44;if(rand()>(rocky?.62:.10))continue;
      const size=rocky?1.8+rand()*5:.7+rand()*1.8;boulders.push({x,y:h-size*.12,z,sx:size*(.8+rand()*.5),sy:size*(.7+rand()*.55),sz:size*(.8+rand()*.5),rot:rand()*6.28,variant:Math.floor(rand()*3)});
    }
    if(revision6Shape){for(const rock of boulders){const biome=this.biomeAt(rock.x,rock.z);if(rock.sy<1.7||!['ROCKY MOUNTAIN','SNOW / ALPINE'].includes(biome))continue;const angle=Math.sin(rock.x*1.713+rock.z*.913+this.seed*.001)*Math.PI*2,radius=1.15+Math.abs(Math.cos(rock.x*.31-rock.z*.47))*.95,x=rock.x+Math.cos(angle)*radius,z=rock.z+Math.sin(angle)*radius,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z);if(h<22||slope>.92||!this.roadClear(x,z,3)||Math.hypot(x-this.spawn.x,z-this.spawn.z)<24)continue;this.brokenStonePositions.push({x,y:h,z});}}
    for(let v=0;v<(revision6Shape?5:3);v++){
      const rocks=boulders.filter(b=>b.variant===v),mesh=new THREE.InstancedMesh(geos[v]!,this.outcrop,rocks.length),collisionRefs:(NaturalCollider|undefined)[]=new Array(rocks.length);mesh.castShadow=mesh.receiveShadow=true;mesh.name='Weathered granite outcrops';mesh.userData.rockVariant=v;rocks.forEach((r,i)=>{this.matrixDummy.position.set(r.x,r.y,r.z);if(revision6Shape){const gradeX=(this.heightAt(r.x+2,r.z)-this.heightAt(r.x-2,r.z))*.25,gradeZ=(this.heightAt(r.x,r.z+2)-this.heightAt(r.x,r.z-2))*.25,surface=new THREE.Vector3(-gradeX,1,-gradeZ).normalize();this.matrixDummy.quaternion.copy(surfaceAlignedQuaternion(surface,r.rot)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((rand()-.5)*.12,0,(rand()-.5)*.14)));}else this.matrixDummy.rotation.set((rand()-.5)*.18,r.rot,(rand()-.5)*.2);this.matrixDummy.scale.set(r.sx,r.sy,r.sz);this.matrixDummy.updateMatrix();
        // The original fixed center offset only worked for one rock scale and
        // flat ground. Seat each shared instance against its sampled terrain.
        this.matrixDummy.position.y+=terrainContactOffset(geos[v]!,this.matrixDummy.matrix,(x,z)=>this.heightAt(x,z),.035);this.matrixDummy.updateMatrix();mesh.setMatrixAt(i,this.matrixDummy.matrix);
        const tone=rand(),biome=this.worldRevision>=6?this.biomeAt(r.x,r.z):'';if(this.worldRevision>=6)mesh.setColorAt(i,rockInstanceTint(biome,r.x,r.z,tone));else mesh.setColorAt(i,new THREE.Color().setHSL(.12,.08,.72+tone*.24));if(r.sy>1.5){const collider=collisionBoundsFromGeometry(geos[v]!,this.matrixDummy.matrix,.08);this.colliders.push(collider);collisionRefs[i]=collider;}});mesh.computeBoundingSphere();this.root.add(mesh);if(revision6Shape)this.outcropBatches.push({mesh,variant:v,collisionRefs});
    }
    if(revision6Shape){
      const cliffRand=randomSource(this.seed+71629),placements:{x:number;y:number;z:number;scale:number;rotation:number;variant:number}[]=[],centers:{x:number;z:number}[]=[],span=this.terrain.size*.92;
      for(let attempt=0;attempt<10000&&centers.length<6;attempt++){
        const x=(cliffRand()-.5)*span,z=(cliffRand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z),biome=this.biomeAt(x,z);
        if(h<23||slope<.48||slope>1.45||Math.hypot(x-this.spawn.x,z-this.spawn.z)<70||!this.roadClear(x,z,10))continue;
        if(biome!=='ROCKY MOUNTAIN'&&biome!=='SNOW / ALPINE'&&slope<.78)continue;
        if(this.nodes.some(node=>node.kind==='tree'&&Math.hypot(node.position.x-x,node.position.z-z)<8))continue;
        if(boulders.some(rock=>Math.hypot(rock.x-x,rock.z-z)<9)||centers.some(center=>Math.hypot(center.x-x,center.z-z)<52))continue;
        const chance=biome==='ROCKY MOUNTAIN'?.56:biome==='SNOW / ALPINE'?.34:.18;if(cliffRand()>chance)continue;
        centers.push({x,z});const members=3+Math.floor(cliffRand()*2),first=placements.length,grouped=this.worldRevision>=7;
        // The denser woods of revision 7 often refuse a slab: try more places, and leave no lonely slab behind.
        for(let member=0;member<(grouped?24:members)&&placements.length<22&&(!grouped||placements.length-first<members);member++){
          const angle=cliffRand()*Math.PI*2,radius=member===0?0:1.5+cliffRand()*2,cx=x+Math.cos(angle)*radius,cz=z+Math.sin(angle)*radius,ch=this.heightAt(cx,cz),cs=this.terrain.slopeAt(cx,cz),cb=this.biomeAt(cx,cz);
          if(ch<23||cs<.48||cs>1.45||!this.roadClear(cx,cz,8)||cb==='OCEAN'||cb==='BEACH')continue;
          if(this.nodes.some(node=>node.kind==='tree'&&Math.hypot(node.position.x-cx,node.position.z-cz)<7))continue;
          if(boulders.some(rock=>Math.hypot(rock.x-cx,rock.z-cz)<5.6)||placements.some(cliff=>Math.hypot(cliff.x-cx,cliff.z-cz)<1.35))continue;
          placements.push({x:cx,y:ch-.08,z:cz,scale:.82+cliffRand()*.48,rotation:cliffRand()*Math.PI*2,variant:Math.floor(cliffRand()*2)});
        }
        if(grouped&&placements.length-first<3){placements.length=first;centers.pop();}
      }
      for(let variant=0;variant<2;variant++){
        const rocks=placements.filter(cliff=>cliff.variant===variant),mesh=new THREE.InstancedMesh(geos[variant]!,this.outcrop,rocks.length),collisionRefs:NaturalCollider[]=[];mesh.name='Mountain cliff slabs';mesh.castShadow=mesh.receiveShadow=true;
        rocks.forEach(cliff=>{this.matrixDummy.position.set(cliff.x,cliff.y,cliff.z);this.matrixDummy.rotation.set(0,cliff.rotation,0);this.matrixDummy.scale.setScalar(cliff.scale);this.matrixDummy.updateMatrix();this.matrixDummy.position.y+=terrainContactOffset(geos[variant]!,this.matrixDummy.matrix,(x,z)=>this.heightAt(x,z),.035);this.matrixDummy.updateMatrix();mesh.setMatrixAt(collisionRefs.length,this.matrixDummy.matrix);mesh.setColorAt(collisionRefs.length,rockInstanceTint(this.biomeAt(cliff.x,cliff.z),cliff.x,cliff.z,.42+cliffRand()*.48));const collider=collisionBoundsFromGeometry(geos[variant]!,this.matrixDummy.matrix,.08);this.colliders.push(collider);collisionRefs.push(collider);});
        mesh.computeBoundingSphere();this.root.add(mesh);this.cliffBatches.push({mesh,variant,collisionRefs});
      }
    }
    const make=(kind:'stone'|'metal'|'sulfur'|'hqmetal',x:number,z:number,size:number,floor?:number)=>{
      const capacity=kind==='stone'?240:kind==='metal'?180:kind==='sulfur'?160:90;
      const material=kind==='stone'?this.stone:kind==='metal'?this.metal:kind==='sulfur'?this.sulfur:this.hqmetal;
      const node=this.addNode(kind,x,z,size,rand()*6.28,capacity,floor);if(floor!==undefined)this.caveFloors.set(node.id,floor);const ground=this.groundOf(node.id),group=new THREE.Group(),main=new THREE.Mesh(geos[Math.floor(rand()*3)]!,material);main.position.y=.39;main.scale.set(.94,.82,.88);main.castShadow=main.receiveShadow=true;group.add(main);
      const secondary=new THREE.Mesh(geos[Math.floor(rand()*3)]!,material);secondary.position.set(.57,.22,.19);secondary.scale.set(.5,.5,.55);secondary.castShadow=true;group.add(secondary);
      if(kind!=='stone'){
        const colors={metal:0xb46e43,sulfur:0xe0c83d,hqmetal:0xacc7ce} as const,veinMat=new THREE.MeshStandardMaterial({color:colors[kind],metalness:kind==='sulfur'?.08:.62,roughness:kind==='sulfur'?.76:.38,emissive:kind==='sulfur'?0x302700:kind==='hqmetal'?0x10191b:0x1e0d05,emissiveIntensity:.18});this.materials.add(veinMat);
        const chunks=kind==='hqmetal'?3:kind==='sulfur'?5:4;for(let j=0;j<chunks;j++){const vein=new THREE.Mesh(this.own(new THREE.DodecahedronGeometry(.12+rand()*.07,0)),veinMat);const a=rand()*Math.PI*2;vein.position.set(Math.cos(a)*(.38+rand()*.24),.48+rand()*.55,Math.sin(a)*(.34+rand()*.22));vein.scale.set(1.3+rand()*1.5,.38+rand()*.45,.55+rand()*.65);vein.rotation.set(rand(),rand()*6.28,rand());group.add(vein);}
      }
      group.name=kind==='stone'?'Stone node':kind==='metal'?'Metal ore node':kind==='sulfur'?'Sulfur ore node':'High quality metal ore node';
      this.place(group,node);
      // Keep resource identity and the gameplay collider upright, while the
      // rendered mineral mass settles into the local terrain plane.
      const gradeX=(ground(x+2,z)-ground(x-2,z))*.25,gradeZ=(ground(x,z+2)-ground(x,z-2))*.25;
      const surfaceNormal=new THREE.Vector3(-gradeX,1,-gradeZ).normalize();group.quaternion.copy(surfaceAlignedQuaternion(surfaceNormal,node.rotation));group.updateMatrixWorld(true);group.position.y+=terrainContactOffset(main.geometry,main.matrixWorld,ground);
      this.colliders.push({...collisionBoundsFromObject(group,.08),nodeId:node.id,rainSurface:false});
    };
    if(this.developmentIsland)for(const ore of DEVELOPMENT_ORES)make(ore.kind,ore.x,ore.z,ore.size);
    if(this.terrain.generation>=3){make('stone',this.spawn.x+10,this.spawn.z-10,.95);make('stone',this.spawn.x-13,this.spawn.z-8,1.08);make('metal',this.spawn.x+16,this.spawn.z+11,1.02);}
    else {make('stone',24,206,.95);make('stone',35,199,1.1);make('metal',60,175,1.1);}
    if(this.terrain.generation>=4){
      const g5=this.terrain.generation===5,span=g5?this.terrain.size*.94:640;
      for(let i=0,count=0;i<(this.developmentIsland?1600:g5?(this.worldRevision>=6?13800:9200):4400)&&count<(this.developmentIsland?56:g5?(this.worldRevision>=6?195:150):92);i++){
        const x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z);if(!this.roadClear(x,z,4)||h<2.1||Math.hypot(x-this.spawn.x,z-this.spawn.z)<18||this.terrain.slopeAt(x,z)>.82)continue;
        if(this.nodes.some(n=>n.kind==='tree'&&Math.hypot(n.position.x-x,n.position.z-z)<4.6))continue;
        if(boulders.some(b=>Math.hypot(b.x-x,b.z-z)<3.5))continue;
        const biome=this.biomeAt(x,z),mineralRegion=biome==='ROCKY MOUNTAIN'||biome==='ARID'||biome==='SNOW / ALPINE';if(rand()>(h>20?.45:mineralRegion?.28:.16))continue;const roll=rand(),kind=roll<.48?'stone':roll<.76?'metal':roll<.94?'sulfur':'hqmetal';make(kind,x,z,.82+rand()*.58);count++;
      }
    }else for(let i=0,count=0;i<3600&&count<155;i++){
      const x=(rand()-.5)*540,z=(rand()-.5)*540,h=this.heightAt(x,z);if(h<2.1||Math.hypot(x-this.spawn.x,z-this.spawn.z)<17||this.terrain.slopeAt(x,z)>.9)continue;
      if(rand()>(h>20?.72:.31))continue;const roll=rand(),kind=roll<.57?'stone':roll<.80?'metal':roll<.95?'sulfur':'hqmetal';make(kind,x,z,.8+rand()*.65);count++;
    }
    for(const cave of this.caves)for(const ore of cave.ores)make(ore.kind,ore.x,ore.z,ore.size,ore.y);
  }
  private populatePlants():void {
    if(this.terrain.generation===5&&this.worldRevision>=6)this.noteSolidPlaces();
    const rand=randomSource(this.seed+590),bush=this.own(bushGeometry()),fiberGeo=this.own(fiberGeometry()),berryGeo=this.own(berryGeometry()),twigGeo=this.own(new THREE.CylinderGeometry(.07,.12,1.5,7));
    twigGeo.rotateZ(Math.PI/2);const bushPositions:{x:number;y:number;z:number;s:number;r:number}[]=[];
    for(let i=0;i<(this.developmentIsland?2600:this.worldRevision>=6?3800:2800)&&bushPositions.length<(this.developmentIsland?90:this.worldRevision>=6?620:490);i++){
      const span=this.terrain.generation===5?this.terrain.size*.94:this.terrain.generation>=4?650:570,x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z);if(!this.roadClear(x,z,3.5)||h<3||h>32||this.terrain.slopeAt(x,z)>.64||Math.hypot(x-this.spawn.x,z-this.spawn.z)<9||(this.developmentIsland&&isInsideDevelopmentFernShowcase(x,z,2)))continue;
      if(this.terrain.forestAt(x,z)<.3||rand()>.42)continue;bushPositions.push({x,y:h,z,s:.55+rand()*.8,r:rand()*6.28});
    }
    this.shrubSpots.push(...bushPositions.map(({x,z})=>({x,z})));const shrub=new THREE.InstancedMesh(bush,this.leaves,bushPositions.length);shrub.name='Coastal shrubs';shrub.receiveShadow=true;for(let i=0;i<bushPositions.length;i++){const b=bushPositions[i]!;this.matrixDummy.position.set(b.x,b.y,b.z);this.matrixDummy.rotation.set(0,b.r,0);this.matrixDummy.scale.set(b.s,b.s*.8,b.s);this.matrixDummy.updateMatrix();shrub.setMatrixAt(i,this.matrixDummy.matrix);}shrub.computeBoundingSphere();this.root.add(shrub);
    const create=(kind:'fiber'|'berries'|'wood',x:number,z:number,s:number)=>{
      const node=this.addNode(kind,x,z,s,rand()*6.28,kind==='wood'?60:kind==='fiber'?30:12);const group=new THREE.Group();
      if(kind==='wood'){
        for(let j=0;j<3;j++){const twig=new THREE.Mesh(twigGeo,this.bark);twig.position.set((rand()-.5)*.4,.15+j*.08,(j-1)*.2);twig.rotation.set(0,(rand()-.5)*.6,(rand()-.5)*.09);twig.castShadow=true;group.add(twig);}
      }else if(kind==='fiber'){
        const leaves=new THREE.Mesh(fiberGeo,this.fiber);leaves.castShadow=true;group.add(leaves);const stem=new THREE.Mesh(this.own(new THREE.CylinderGeometry(.013,.025,.88,5)),this.fiber);stem.position.y=.44;group.add(stem);
      }else{
        const foliage=new THREE.Mesh(bush,this.leaves);foliage.scale.set(.8,.8,.8);group.add(foliage);const fruit=new THREE.Mesh(berryGeo,this.berries);fruit.castShadow=true;group.add(fruit);
      }
      this.place(group,node);
    };
    if(this.developmentIsland)for(const plant of DEVELOPMENT_PLANTS)create(plant.kind,plant.x,plant.z,plant.size);
    if(this.terrain.generation>=3){create('wood',this.spawn.x+8,this.spawn.z-7,1);create('fiber',this.spawn.x-7,this.spawn.z-8,1.2);create('berries',this.spawn.x+10,this.spawn.z+8,1.3);create('fiber',this.spawn.x-10,this.spawn.z+9,1.15);create('wood',this.spawn.x+4,this.spawn.z+13,1.1);}
    else {create('wood',29.5,209,1);create('fiber',31,207.5,1.2);create('berries',35,208,1.3);create('fiber',22,210,1.15);create('wood',19,202,1.1);}
    for(let i=0,count=0;i<(this.developmentIsland?1400:this.worldRevision>=6?4600:3400)&&count<(this.developmentIsland?48:this.worldRevision>=6?330:260);i++){
      const span=this.terrain.generation===5?this.terrain.size*.94:this.terrain.generation>=4?640:520,x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z);if(!this.roadClear(x,z,3.5)||h<2.3||h>34||this.terrain.slopeAt(x,z)>.6||Math.hypot(x-this.spawn.x,z-this.spawn.z)<12||(this.developmentIsland&&isInsideDevelopmentFernShowcase(x,z,2)))continue;
      if(rand()>.62)continue;const roll=rand();create(roll<.40?'wood':roll<.70?'berries':'fiber',x,z,.75+rand()*.45);count++;
    }
    if(this.terrain.generation===5&&this.worldRevision>=6){this.spreadGatherables();/* Older islands stay exactly as they were. */if(this.worldRevision>=9||this.developmentIsland)this.populateForage();if(this.worldRevision>=12||this.developmentIsland)this.populateLoose();}
  }
  /** Yarrow in the meadows and mushrooms under the trees. They come last and draw their own numbers, so every older plant keeps its name and place. */
  private populateForage():void{
    const rand=randomSource(this.seed+20077),material=forageMaterial(),kinds=[{kind:'herbs',geometry:this.own(yarrowGeometry()),target:90,own:.35},{kind:'mushroom',geometry:this.own(mushroomClumpGeometry()),target:110,own:.3}] as const;this.materials.add(material);this.addFoliageWeatherResponse(material,.42);
    const create=(kind:'herbs'|'mushroom',geometry:THREE.BufferGeometry,x:number,z:number,size:number,turn:number)=>{
      const node=this.addNode(kind,x,z,size,turn,kind==='herbs'?6:4),group=new THREE.Group(),mesh=new THREE.Mesh(geometry,material);mesh.name=kind==='herbs'?'Wild yarrow':'Wild mushrooms';mesh.receiveShadow=true;const lod=new THREE.LOD();lod.addLevel(mesh,0,.05);lod.addLevel(new THREE.Object3D(),kind==='herbs'?60:42,.05);group.add(lod);this.place(group,node);
    };
    // The Development Island shows a few of each beside the other plants.
    if(this.developmentIsland){DEVELOPMENT_FORAGE.forEach(({kind,x,z},i)=>{if(kind==='herbs'||kind==='mushroom')create(kind,kinds.find(k=>k.kind===kind)!.geometry,x,z,.9+i%3*.2,i*1.7);});return;}
    for(const {kind,geometry,target,own} of kinds)for(let i=0,count=0;i<6000&&count<target;i++){
      const span=this.terrain.size*.94,x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z),forest=this.terrain.forestAt(x,z),turn=rand()*6.28,size=.85+rand()*.45;
      if(h<3||h>(kind==='herbs'?46:38)||this.terrain.slopeAt(x,z)>.5||(kind==='herbs'?forest>.34:forest<.5)||!this.roadClear(x,z,3)||Math.hypot(x-this.spawn.x,z-this.spawn.z)<14||!this.clearance.free(x,z,own)||(this.landformCells.size&&!this.landformClear(x,z,own)))continue;
      create(kind,geometry,x,z,size,turn);count++;
    }
  }
  /** Loose stones, fallen branches, chips beside ore and mint of the banks. Last again, with numbers of their own. */
  private populateLoose():void{
    const rand=randomSource(this.seed+31337),material=forageMaterial(),shapes={pebbles:[3,14,25].map(s=>this.own(looseStonesGeometry(s))),orebits:[8,19].map(s=>this.own(looseStonesGeometry(s,true))),sticks:[4,17,31].map(s=>this.own(branchesGeometry(s))),mint:[9,22].map(s=>this.own(mintGeometry(s)))},far={pebbles:55,orebits:55,sticks:65,mint:50},full={pebbles:8,orebits:3,sticks:10,mint:4};
    type Loose=keyof typeof shapes;this.materials.add(material);
    const create=(kind:Loose,x:number,z:number,size:number,turn:number)=>{const node=this.addNode(kind,x,z,size,turn,full[kind]),group=new THREE.Group(),mesh=new THREE.Mesh(shapes[kind][Math.floor(rand()*shapes[kind].length)]!,material);mesh.name=GATHERING[kind].label;mesh.receiveShadow=true;const lod=new THREE.LOD();lod.addLevel(mesh,0,.05);lod.addLevel(new THREE.Object3D(),far[kind],.05);group.add(lod);this.place(group,node);this.clearance.add(x,z,.3);};
    if(this.developmentIsland){DEVELOPMENT_FORAGE.forEach(({kind,x,z},i)=>{if(kind!=='herbs'&&kind!=='mushroom')create(kind,x,z,.95+i%3*.12,i*1.7);});return;}
    const span=this.terrain.size*.94,free=(x:number,z:number,low:number,high:number,steep:number,margin:number)=>{const h=this.heightAt(x,z);return h>low&&h<high&&this.terrain.slopeAt(x,z)<steep&&this.roadClear(x,z,margin)&&Math.hypot(x-this.spawn.x,z-this.spawn.z)>7&&this.clearance.free(x,z,.35)&&(!this.landformCells.size||this.landformClear(x,z,.3));};
    const scatter=(kind:Loose,target:number,tries:number,at:()=>{x:number;z:number}|null)=>{for(let i=0,n=0;i<tries&&n<target;i++){const p=at();if(!p)continue;create(kind,p.x,p.z,.85+rand()*.4,rand()*6.28);n++;}};
    const any=()=>({x:(rand()-.5)*span,z:(rand()-.5)*span});
    scatter('sticks',150,6000,()=>{const p=any();return this.terrain.forestAt(p.x,p.z)>.42&&free(p.x,p.z,2.4,40,.5,2.5)?p:null;});
    scatter('pebbles',150,6000,()=>{const p=any();return free(p.x,p.z,1.6,60,.55,2.5)?p:null;});
    const ores=this.nodes.filter(n=>n.kind==='metal'&&!this.caveFloors.has(n.id));if(ores.length)scatter('orebits',55,900,()=>{const n=ores[Math.floor(rand()*ores.length)]!,a=rand()*6.28,r=1.7*n.scale+.8+rand()*2.4,x=n.position.x+Math.cos(a)*r,z=n.position.z+Math.sin(a)*r;return free(x,z,1.6,70,.6,2)?{x,z}:null;});
    const fresh=this.terrain.fresh;if(!fresh)return;const banks=[...fresh.streams.flatMap(s=>s.map(p=>({x:p.x,z:p.z,r:p.half}))),...fresh.lakes.flatMap(l=>Array.from({length:14},(_,i)=>({x:l.x+Math.cos(i*.449)*l.rx,z:l.z+Math.sin(i*.449)*l.rz,r:1})))];
    if(banks.length)scatter('mint',70,3000,()=>{const b=banks[Math.floor(rand()*banks.length)]!,a=rand()*6.28,r=b.r+.8+rand()*3,x=b.x+Math.cos(a)*r,z=b.z+Math.sin(a)*r,d=freshWaterDistance(fresh,x,z);return d>1&&d<3.4&&free(x,z,1.4,45,.75,1)?{x,z}:null;});
  }
  private populateUnderstory():void {
    const revision6=this.worldRevision>=6,rand=randomSource(this.seed+4421),fernG=this.own(fernGeometry(revision6)),twigG=this.own(twigGeometry()),tuftG=this.own(grassGeometry(revision6));
    const fernM=new THREE.MeshLambertMaterial({color:revision6?0x6d8050:0x526d40,side:THREE.DoubleSide});
    const tuftM=new THREE.MeshLambertMaterial({color:0xd5c39a,vertexColors:true,side:THREE.DoubleSide});this.addFoliageWeatherResponse(fernM,.43);this.addFoliageWeatherResponse(tuftM,.38);this.addRevision6FoliageWindResponse(fernM,.72,.15);this.addRevision6FoliageWindResponse(tuftM,1,.13);this.materials.add(fernM);this.materials.add(tuftM);
    const fernPos:{x:number;y:number;z:number;s:number;r:number}[]=[],twigPos:{x:number;y:number;z:number;s:number;r:number}[]=[],tuftPos:{x:number;y:number;z:number;s:number;r:number}[]=[];
    const fernTarget=this.developmentIsland?320:revision6?2800:720,twigTarget=this.developmentIsland?45:revision6?780:620,tuftTarget=this.developmentIsland?50:revision6?850:680;
    for(let i=0;i<(this.developmentIsland?16000:revision6?34000:12500)&&(fernPos.length<fernTarget||twigPos.length<twigTarget||tuftPos.length<tuftTarget);i++){
      const span=this.terrain.generation===5?this.terrain.size*.94:this.terrain.generation>=4?640:550,x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z);if(h<2||h>42||slope>.68||this.wet(x,z,1)||Math.hypot(x-this.spawn.x,z-this.spawn.z)<12||(this.developmentIsland&&isInsideDevelopmentFernShowcase(x,z,2)))continue;const forest=this.terrain.forestAtSample(x,z,h),wetlandNoise=revision6?this.terrain.noise.at(x*.0071+72,z*.0071-31):0,climateSample=revision6?this.terrain.climateAtSample(x,z,h):undefined,biome=this.terrain.biomeAtSample(x,z,h,slope,climateSample),climate=climateSample?surfaceClimate(climateSample,h,slope,wetlandNoise):null,forestBand=climate?.forest??forest,fernEligible=climate?forestBand>.28&&climate.arid<.62&&climate.snow<.62&&climate.marsh<.58:(biome==='TEMPERATE FOREST'||biome==='FOREST')&&forest>.45,twigEligible=climate?forestBand>.25&&climate.arid<.48&&climate.snow<.58:biome!=='ARID'&&forest>.34,tuftEligible=climate?(climate.arid>.16||(forestBand<.34&&climate.snow<.48&&climate.marsh<.46&&h>3.4&&slope<.58)):(biome==='GRASSLAND'||biome==='TEMPERATE GRASSLAND'||biome==='ARID');
      if(fernPos.length<fernTarget&&fernEligible&&rand()<(climate?.12+forestBand*.17:.23)){const clump=revision6?3+Math.floor(rand()*3):2+Math.floor(rand()*3);for(let j=0;j<clump&&fernPos.length<fernTarget;j++){const angle=rand()*Math.PI*2,radius=j===0?0:rand()*(revision6?1.2:1.05),fx=x+Math.cos(angle)*radius,fz=z+Math.sin(angle)*radius,fy=this.heightAt(fx,fz);if(fy<2||this.terrain.slopeAt(fx,fz)>.72)continue;fernPos.push({x:fx,y:fy,z:fz,s:revision6?.48+rand()*.67:.38+rand()*.65,r:rand()*6.28});}}
      if(twigPos.length<twigTarget&&twigEligible&&rand()<.18)twigPos.push({x,y:h+.025,z,s:.42+rand()*.85,r:rand()*6.28});
      if(tuftPos.length<tuftTarget&&tuftEligible&&rand()<.20)tuftPos.push({x,y:h-.01,z,s:.32+rand()*.62,r:rand()*6.28});
    }
    const shrubPos:typeof fernPos=[];
    if(revision6){
      const shrubRand=randomSource(this.seed+77119),shrubG=this.own(forestShrubGeometry()),shrubM=new THREE.MeshLambertMaterial({color:0xffffff}),target=this.developmentIsland?110:1400,span=this.terrain.generation===5?this.terrain.size*.94:640;
      this.addFoliageWeatherResponse(shrubM,.46);this.addRevision6FoliageWindResponse(shrubM,.72,.095);this.materials.add(shrubM);
      for(let tries=0;tries<(this.developmentIsland?6000:42000)&&shrubPos.length<target;tries++){
        const x=(shrubRand()-.5)*span,z=(shrubRand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z);
        if(h<3.6||h>31||slope>.5||Math.hypot(x-this.spawn.x,z-this.spawn.z)<18||(this.developmentIsland&&isInsideDevelopmentFernShowcase(x,z,2))||!this.roadClear(x,z,4))continue;
        const climate=surfaceClimate(this.terrain.climateAtSample(x,z,h),h,slope,this.terrain.noise.at(x*.0071+72,z*.0071-31));
        if(climate.forest<.55||climate.arid>.54||climate.snow>.48||climate.marsh>.5||shrubRand()>.48)continue;
        const clump=2+Math.floor(shrubRand()*3);
        for(let j=0;j<clump&&shrubPos.length<target;j++){
          const angle=shrubRand()*Math.PI*2,radius=j===0?0:shrubRand()*1.8,sx=x+Math.cos(angle)*radius,sz=z+Math.sin(angle)*radius,sy=this.heightAt(sx,sz);
          if(sy<3.6||this.terrain.slopeAt(sx,sz)>.56||!this.roadClear(sx,sz,3.5))continue;
          shrubPos.push({x:sx,y:sy,z:sz,s:.68+shrubRand()*.56,r:shrubRand()*6.28});
        }
      }
      for(let i=shrubPos.length-1;i>=0;i--)if(!this.clearance.free(shrubPos[i]!.x,shrubPos[i]!.z,.3))shrubPos.splice(i,1);
      if(this.worldRevision>=9&&!this.developmentIsland){this.undergrowth=plantUndergrowth(this.woodsWorld(),this.seed,(x,z,radius)=>this.clearance.free(x,z,radius));this.shrubSpots.push(...this.undergrowth.map(({x,z})=>({x,z})));}
      this.shrubSpots.push(...shrubPos.map(({x,z})=>({x,z})));const mesh=new THREE.InstancedMesh(shrubG,shrubM,shrubPos.length);mesh.name='Forest shrub understory';mesh.receiveShadow=true;
      shrubPos.forEach((p,i)=>{this.matrixDummy.position.set(p.x,p.y,p.z);this.matrixDummy.rotation.set(0,p.r,0);this.matrixDummy.scale.set(p.s,p.s,p.s);this.matrixDummy.updateMatrix();mesh.setMatrixAt(i,this.matrixDummy.matrix);mesh.setColorAt(i,new THREE.Color().setHSL(.255+shrubRand()*.045,.34+shrubRand()*.12,.095+shrubRand()*.045));});
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();this.root.add(mesh);this.detailMeshes.push({mesh,fullCount:shrubPos.length,minimum:'medium'});
    }
    const build=(positions:typeof fernPos,geometry:THREE.BufferGeometry,material:THREE.Material,name:string,minimum:'low'|'medium'|'high')=>{const mesh=new THREE.InstancedMesh(geometry,material,positions.length);mesh.name=name;mesh.receiveShadow=true;positions.forEach((p,i)=>{this.matrixDummy.position.set(p.x,p.y,p.z);this.matrixDummy.rotation.set(0,p.r,0);this.matrixDummy.scale.setScalar(p.s);this.matrixDummy.updateMatrix();mesh.setMatrixAt(i,this.matrixDummy.matrix);if(name.includes('Fern'))mesh.setColorAt(i,new THREE.Color().setHSL(revision6?.29+rand()*.035:.24+rand()*.045,revision6?.38:.28,revision6?.34+rand()*.09:.52+rand()*.13));});if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();this.root.add(mesh);this.detailMeshes.push({mesh,fullCount:positions.length,minimum});};
    build(fernPos,fernG,fernM,'Forest fern understory','medium');build(twigPos,twigG,this.bark,'Fallen twig litter','medium');build(tuftPos,tuftG,tuftM,'Dry meadow tufts','low');
  }

  private populateForestDeadfall():void {
    if(this.terrain.generation!==5||this.worldRevision<6)return;
    const rand=randomSource(this.seed+93241),span=this.terrain.size*.94,target=this.developmentIsland?26:220,positions:{x:number;y:number;z:number;s:number;r:number}[]=[];
    for(let tries=0;tries<target*80&&positions.length<target;tries++){
      const ax=(rand()-.5)*span,az=(rand()-.5)*span,ah=this.heightAt(ax,az),aslope=this.terrain.slopeAt(ax,az);
      if(ah<3.6||ah>31||aslope>.36||Math.hypot(ax-this.spawn.x,az-this.spawn.z)<24||(this.developmentIsland&&isInsideDevelopmentFernShowcase(ax,az,2))||!this.roadClear(ax,az,6))continue;
      const climate=surfaceClimate(this.terrain.climateAtSample(ax,az,ah),ah,aslope,this.terrain.noise.at(ax*.0071+72,az*.0071-31));
      if(climate.forest<.64||climate.arid>.46||climate.snow>.38||climate.marsh>.44||rand()>.72)continue;
      const clump=1+Math.floor(rand()*3);
      for(let j=0;j<clump&&positions.length<target;j++){
        const angle=rand()*Math.PI*2,radius=j===0?0:rand()*4.8,x=ax+Math.cos(angle)*radius,z=az+Math.sin(angle)*radius,y=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z);
        if(y<3.6||y>31||slope>.4||!this.roadClear(x,z,5.5))continue;
        const local=surfaceClimate(this.terrain.climateAtSample(x,z,y),y,slope,this.terrain.noise.at(x*.0071+72,z*.0071-31));
        if(local.forest<.56||local.arid>.52||local.snow>.44||local.marsh>.48)continue;
        positions.push({x,y:y+.035,z,s:.72+rand()*.62,r:rand()*Math.PI*2});
      }
    }
    // A trunk lies in the open: not through a rock, a standing tree, a bush or another trunk.
    for(let i=positions.length-1;i>=0;i--){const p=positions[i]!,dx=Math.sin(p.r)*.8*p.s,dz=Math.cos(p.r)*.8*p.s;if([-1,0,1].some(k=>!this.clearance.free(p.x+dx*k,p.z+dz*k,.3)))positions.splice(i,1);else for(const k of [-1,0,1])this.clearance.add(p.x+dx*k,p.z+dz*k,.3);}
    const geometry=this.own(fallenLogGeometry()),mesh=new THREE.InstancedMesh(geometry,this.bark,positions.length);mesh.name='Forest fallen logs';geometry.computeBoundingBox();const size=geometry.boundingBox!.getSize(new THREE.Vector3()),half=size.x>size.z?new THREE.Vector3(size.x/2,0,0):new THREE.Vector3(0,0,size.z/2),girth=Math.min(size.x,size.y,size.z)/2;mesh.castShadow=false;mesh.receiveShadow=false;
    positions.forEach((p,i)=>{const gradeX=(this.heightAt(p.x+1.5,p.z)-this.heightAt(p.x-1.5,p.z))/3,gradeZ=(this.heightAt(p.x,p.z+1.5)-this.heightAt(p.x,p.z-1.5))/3,normal=new THREE.Vector3(-gradeX,1,-gradeZ).normalize();this.matrixDummy.position.set(p.x,p.y,p.z);this.matrixDummy.quaternion.copy(surfaceAlignedQuaternion(normal,p.r));this.matrixDummy.scale.setScalar(p.s);this.matrixDummy.updateMatrix();this.matrixDummy.position.y+=terrainContactOffset(geometry,this.matrixDummy.matrix,(x,z)=>this.heightAt(x,z),.025);
      // On a rounded crest a straight log would hang free at both ends: let the ground take its middle, at most to half its girth.
      this.matrixDummy.updateMatrix();const reach=half.clone().applyMatrix4(new THREE.Matrix4().extractRotation(this.matrixDummy.matrix)).multiplyScalar(p.s),crest=this.heightAt(p.x,p.z)-(this.heightAt(p.x+reach.x,p.z+reach.z)+this.heightAt(p.x-reach.x,p.z-reach.z))/2;this.matrixDummy.position.y-=THREE.MathUtils.clamp(crest*.5,0,girth*p.s);this.matrixDummy.updateMatrix();mesh.setMatrixAt(i,this.matrixDummy.matrix);this.colliders.push(fallenLogCollision(this.matrixDummy.matrix));mesh.setColorAt(i,new THREE.Color().setHSL(.055+rand()*.035,.22+rand()*.12,.43+rand()*.11));});
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();this.root.add(mesh);this.detailMeshes.push({mesh,fullCount:positions.length,minimum:'medium',solid:true});
  }

  private populateMarshReeds():void {
    if(this.terrain.generation!==5||this.worldRevision<6)return;
    const rand=randomSource(this.seed+78031),positions:{x:number;y:number;z:number;s:number;r:number}[]=[],target=2700,span=this.terrain.size*.94;
    for(let tries=0;positions.length<target&&tries<target*18;tries++){
      const x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z);if(h<3.35||h>13.5||slope>.28||!this.roadClear(x,z,3.4))continue;
      const wetland=surfaceClimate(this.terrain.climateAtSample(x,z,h),h,slope,this.terrain.noise.at(x*.0071+72,z*.0071-31)).marsh,patch=this.terrain.noise.fbm(x*.035+17,z*.035-63,3);if(wetland<.39||patch<.39||rand()>.62)continue;
      // Each accepted marsh patch seeds a small, tightly grouped clump rather than isolated stalks.
      for(let stalk=0;stalk<marshReedClumpSize(rand())&&positions.length<target;stalk++){
        const angle=rand()*Math.PI*2,radius=rand()*1.2,rx=x+Math.cos(angle)*radius,rz=z+Math.sin(angle)*radius,rh=this.heightAt(rx,rz);if(!this.roadClear(rx,rz,3.4))continue;
        positions.push({x:rx,y:rh-.025,z:rz,s:.78+rand()*.86,r:rand()*Math.PI*2});this.reedLocations.push({x:rx,y:rh,z:rz});
      }
    }
    if(!positions.length)return;
    const geometry=this.own(reedGeometry()),material=new THREE.MeshLambertMaterial({color:0xc4b27c}),mesh=new THREE.InstancedMesh(geometry,material,positions.length);this.addFoliageWeatherResponse(material,.40);this.addRevision6FoliageWindResponse(material,1.15,.22);this.materials.add(material);mesh.name='Marsh reeds';mesh.castShadow=false;mesh.receiveShadow=true;
    positions.forEach((p,i)=>{this.matrixDummy.position.set(p.x,p.y,p.z);this.matrixDummy.rotation.set(0,p.r,0);this.matrixDummy.scale.setScalar(p.s);this.matrixDummy.updateMatrix();mesh.setMatrixAt(i,this.matrixDummy.matrix);mesh.setColorAt(i,new THREE.Color().setHSL(.19+rand()*.07,.22+rand()*.16,.56+rand()*.16));});mesh.computeBoundingSphere();this.root.add(mesh);this.detailMeshes.push({mesh,fullCount:positions.length,minimum:'low'});
  }

  private populateMarshPools():void {
    if(this.terrain.generation!==5||this.worldRevision<6)return;
    const rand=randomSource(this.seed+88217),pools:{x:number;y:number;z:number;sx:number;sz:number;r:number}[]=[],target=150,span=this.terrain.size*.94,/* The wettest ground of these islands is a lake: look longer for the rest. */looks=target*(this.worldRevision>=10?260:110);
    for(let tries=0;pools.length<target&&tries<looks;tries++){
      const x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z);if(h<3.8||h>11.5||slope>.105||Math.hypot(x-this.spawn.x,z-this.spawn.z)<20||!this.roadClear(x,z,4))continue;
      const wetland=surfaceClimate(this.terrain.climateAtSample(x,z,h),h,slope,this.terrain.noise.at(x*.0071+72,z*.0071-31)).marsh,patch=this.terrain.noise.fbm(x*.035+49,z*.035-23,3);if(wetland<.48||patch<.39||rand()>.78)continue;
      pools.push({x,y:h+.085,z,sx:1.25+rand()*2.3,sz:.82+rand()*1.5,r:rand()*Math.PI});
      this.marshPoolLocations.push({x,y:h+.085,z});
    }
    if(!pools.length)return;
    const geometry=this.own(marshPoolGeometry()),material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.30,metalness:.035,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});this.materials.add(material);
    const mesh=new THREE.InstancedMesh(geometry,material,pools.length);mesh.name='Marsh pools';mesh.receiveShadow=true;mesh.castShadow=false;
    const up=new THREE.Vector3();pools.forEach((p,i)=>{const gradeX=(this.heightAt(p.x+2,p.z)-this.heightAt(p.x-2,p.z))*.25,gradeZ=(this.heightAt(p.x,p.z+2)-this.heightAt(p.x,p.z-2))*.25,normal=up.set(-gradeX,1,-gradeZ).normalize();this.matrixDummy.position.set(p.x,p.y-.055,p.z);this.matrixDummy.quaternion.copy(surfaceAlignedQuaternion(normal,p.r));this.matrixDummy.scale.set(p.sx,1,p.sz);this.matrixDummy.updateMatrix();mesh.setMatrixAt(i,this.matrixDummy.matrix);mesh.setColorAt(i,new THREE.Color().setHSL(.47+rand()*.035,.12+rand()*.07,.64+rand()*.07));});
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();this.root.add(mesh);this.detailMeshes.push({mesh,fullCount:pools.length,minimum:'medium'});
  }

  private populateGroundDecals():void {
    const rand=randomSource(this.seed+7719),geometry=this.own(new THREE.CircleGeometry(1,14));geometry.rotateX(-Math.PI/2);const normal=new THREE.Vector3();
    type DecalKind='soil'|'leaves'|'stone'|'mud'|'moss';const revision6=this.terrain.generation===5&&this.worldRevision>=6,multiplier=revision6?1.3:1,configs:[DecalKind,THREE.CanvasTexture,number][]=[['soil',groundDecalTexture(251,'soil'),Math.round(240*multiplier)],['leaves',groundDecalTexture(617,'leaves'),Math.round(220*multiplier)],['stone',groundDecalTexture(877,'stone'),Math.round(150*multiplier)]];
    if(revision6)configs.push(['mud',groundDecalTexture(1968,'mud'),135],['moss',groundDecalTexture(2077,'moss'),180]);
    for(const [kind,tex,count] of configs){const opacity=kind==='stone'?.30:kind==='mud'?.42:kind==='moss'?.26:.36,mat=new THREE.MeshStandardMaterial({map:tex,transparent:true,opacity,depthWrite:false,roughness:kind==='mud'?.84:1,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});this.materials.add(mat);const matrices:THREE.Matrix4[]=[];
      for(let i=0,tries=0; i<count&&tries<count*12;tries++){const span=this.terrain.generation===5?this.terrain.size*.94:this.terrain.generation>=4?640:540,x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z),forest=this.terrain.forestAt(x,z);if(h<1.4||h>46||slope>.45)continue;if(kind==='leaves'&&forest<.42)continue;if(kind==='stone'&&h<18&&slope<.28)continue;if(kind==='soil'&&forest>.68)continue;
        if(kind==='mud'||kind==='moss'){const wetlandNoise=this.terrain.noise.at(x*.0071+72,z*.0071-31),climate=surfaceClimate(this.terrain.climateAtSample(x,z,h),h,slope,wetlandNoise);if(kind==='mud'&&(climate.marsh<.34||h>13.5||slope>.20))continue;if(kind==='moss'&&(climate.forest<.26||climate.arid>.50||this.terrain.climateAtSample(x,z,h).moisture<.56))continue;}
        const yaw=rand()*6.28,gradeX=(this.heightAt(x+2,z)-this.heightAt(x-2,z))*.25,gradeZ=(this.heightAt(x,z+2)-this.heightAt(x,z-2))*.25;normal.set(-gradeX,1,-gradeZ).normalize();this.matrixDummy.position.set(x,h+.028,z);this.matrixDummy.quaternion.copy(surfaceAlignedQuaternion(normal,yaw));this.matrixDummy.scale.set(.75+rand()*2.1,1,.45+rand()*1.5);this.matrixDummy.updateMatrix();matrices.push(this.matrixDummy.matrix.clone());i++;}
      const mesh=new THREE.InstancedMesh(geometry,mat,matrices.length);mesh.name=`${kind} ground decals`;matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.renderOrder=1;mesh.computeBoundingSphere();this.root.add(mesh);this.decalMeshes.push(mesh);this.detailMeshes.push({mesh,fullCount:matrices.length,minimum:'high'});
    }
    if(revision6&&this.layout?.pois.length){
      const groups=[{kind:'oil' as const,seed:5107,sites:[0,2,5] as const},{kind:'rust' as const,seed:7319,sites:[0,1,2,4,5,6,7] as const}];
      for(const group of groups){const rand=randomSource(this.seed+group.seed),texture=groundDecalTexture(group.seed,group.kind),material=new THREE.MeshStandardMaterial({map:texture,transparent:true,opacity:group.kind==='oil'?.34:.31,depthWrite:false,roughness:group.kind==='oil'?.45:.96,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),matrices:THREE.Matrix4[]=[];this.materials.add(material);
        for(const poi of this.layout.pois){if(!group.sites.some(kind=>kind===poi.kind)||this.sites.length&&(poi.kind===5||poi.kind===6))continue;for(let stain=0;stain<4;stain++){for(let attempt=0;attempt<5;attempt++){const angle=rand()*Math.PI*2,radius=group.kind==='oil'?2.5+rand()*4.5:3.4+rand()*6.2,x=poi.position.x+Math.cos(angle)*radius,z=poi.position.z+Math.sin(angle)*radius,y=this.heightAt(x,z);if(y<.35||y>(poi.kind===7?48:28)||this.terrain.slopeAt(x,z)>.28)continue;const gradeX=(this.heightAt(x+2,z)-this.heightAt(x-2,z))*.25,gradeZ=(this.heightAt(x,z+2)-this.heightAt(x,z-2))*.25;normal.set(-gradeX,1,-gradeZ).normalize();this.matrixDummy.position.set(x,y+.032,z);this.matrixDummy.quaternion.copy(surfaceAlignedQuaternion(normal,rand()*Math.PI*2));const size=group.kind==='oil'?.58+rand()*.82:.42+rand()*.72;this.matrixDummy.scale.set(size,1,size*(.56+rand()*.5));this.matrixDummy.updateMatrix();matrices.push(this.matrixDummy.matrix.clone());break;}}}
        if(!matrices.length)continue;const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);mesh.name=`${group.kind} POI ground decals`;matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));mesh.renderOrder=1;mesh.computeBoundingSphere();this.root.add(mesh);this.decalMeshes.push(mesh);this.detailMeshes.push({mesh,fullCount:matrices.length,minimum:'high'});
      }
    }
  }

  /** One deterministic, instanced wet-ground layer; it fades with the shared
   * surface wetness signal instead of becoming permanent save data. */
  private populateRainPuddles():void {
    if(this.terrain.generation!==5||this.worldRevision<6)return;
    const rand=randomSource(this.seed+39217),target=this.developmentIsland?42:320,span=this.terrain.size*.90,matrices:THREE.Matrix4[]=[],normal=new THREE.Vector3();
    for(let tries=0;matrices.length<target&&tries<target*38;tries++){
      const x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z),slope=this.terrain.slopeAt(x,z),climate=this.terrain.climateAtSample(x,z,h),patch=this.terrain.noise.fbm(x*.041+83,z*.041-29,3);
      if(rainPuddleSuitability(climate,h,slope,patch)<.20||Math.hypot(x-this.spawn.x,z-this.spawn.z)<24||!this.roadClear(x,z,4.2))continue;
      const nearby=this.layout?.pois.some(poi=>Math.hypot(x-poi.position.x,z-poi.position.z)<12)??false;if(nearby)continue;
      const gradeX=(this.heightAt(x+2,z)-this.heightAt(x-2,z))*.25,gradeZ=(this.heightAt(x,z+2)-this.heightAt(x,z-2))*.25;normal.set(-gradeX,1,-gradeZ).normalize();
      this.matrixDummy.position.set(x,h+.038,z);this.matrixDummy.quaternion.copy(surfaceAlignedQuaternion(normal,rand()*Math.PI*2));this.matrixDummy.scale.set(1+rand()*2,1,.65+rand()*1.1);this.matrixDummy.updateMatrix();matrices.push(this.matrixDummy.matrix.clone());this.rainPuddleLocations.push({x,y:h+.038,z});
    }
    if(!matrices.length)return;
    const texture=groundDecalTexture(39217,'puddle'),material=new THREE.MeshStandardMaterial({name:'Temporary rainwater puddles',map:texture,color:0xffffff,transparent:true,opacity:0,depthWrite:false,roughness:.18,metalness:.055,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),geometry=this.own(new THREE.CircleGeometry(1,20));geometry.rotateX(-Math.PI/2);
    const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);mesh.name='Rain puddles';mesh.castShadow=false;mesh.receiveShadow=false;matrices.forEach((matrix,index)=>{mesh.setMatrixAt(index,matrix);mesh.setColorAt(index,new THREE.Color().setHSL(.50+rand()*.025,.07+rand()*.045,.88+rand()*.08));});mesh.computeBoundingSphere();this.root.add(mesh);this.materials.add(material);this.rainPuddleMaterial=material;this.detailMeshes.push({mesh,fullCount:matrices.length,minimum:'medium'});
  }

  private computeFallingTransform(fall:TreeFall,source:THREE.Matrix4,target:THREE.Matrix4):void {
    const fallT=Math.min(1,fall.elapsed/fall.duration),eased=1-Math.pow(1-fallT,3),fadeStart=fall.duration+fall.hold,fadeT=fall.elapsed>fadeStart?Math.min(1,(fall.elapsed-fadeStart)/fall.fade):0,scale=1-fadeT*.92,sink=fadeT*1.15*fall.node.scale;
    this.fallRotation.setFromAxisAngle(fall.axis,eased*Math.PI*.49);
    target.copy(source);target.decompose(this.matrixDummy.position,this.matrixDummy.quaternion,this.matrixDummy.scale);
    this.matrixDummy.quaternion.premultiply(this.fallRotation);this.matrixDummy.position.y-=sink;this.matrixDummy.scale.multiplyScalar(scale);this.matrixDummy.updateMatrix();
    target.copy(this.matrixDummy.matrix);
  }
  private updateGeneratedTreeBatch(batch:TreeRenderBatch,candidates:Set<TreeRenderInstance>,cameraPosition:THREE.Vector3,treeDistanceSq:number,nearKeepRadiusSq:number,thresholds:readonly number[],hasCamera:boolean):void {
    const lodMeshes=batch.lodMeshes! as [TreeLodMeshes,TreeLodMeshes,TreeLodMeshes],counts=[0,0,0],crownCounts=[0,0,0],changed=lodMeshes.map(()=>({trunks:false,crowns:false,trunkColors:false,crownColors:false})),nowVisible=new Set<TreeRenderInstance>();
    // Trees out of view stay only for the shadow of their trunk (crowns cast none): they come last, so their crowns are not drawn.
    const casting:TreeRenderInstance[]=[],seen:TreeRenderInstance[]=[],unseen:TreeRenderInstance[]=[],shadows=shadowReach(this.atmosphere.sun),castCounts=[0,0,0],hiddenCounts=[0,0,0];
    for(const tree of [...candidates].sort((a,b)=>a.sourceIndex-b.sourceIndex)){this.vegetationTreeBounds.center.set(tree.x,tree.y+8*tree.scale,tree.z);this.vegetationTreeBounds.radius=18*tree.scale;const falling=this.fallingTrees.has(tree.id),inView=!hasCamera||falling||this.vegetationFrustum.intersectsSphere(this.vegetationTreeBounds);/* The eye may walk on before the next list. */this.vegetationTreeBounds.radius+=6;(!inView?unseen:falling||shadows?.intersectsSphere(this.vegetationTreeBounds)?casting:seen).push(tree);}
    for(const [inView,trees] of [[true,casting],[true,seen],[false,unseen]] as const)for(const tree of trees){
      const dx=tree.x-cameraPosition.x,dz=tree.z-cameraPosition.z,dy=tree.y-cameraPosition.y,wasVisible=tree.visible,previousLod=tree.lod,previousIndex=tree.renderIndex,fall=this.fallingTrees.get(tree.id);
      const visible=shouldRenderTreeInCull(dx*dx+dz*dz,treeDistanceSq,nearKeepRadiusSq,inView,tree.active,fall!==undefined);tree.visible=visible;
      if(!visible){tree.renderIndex=-1;const refs=this.instances.get(tree.id);if(refs)for(const ref of refs)ref.index=-1;continue;}
      const distance=Math.sqrt(dx*dx+dy*dy+dz*dz),wanted=fall!==undefined?tree.lod:vegetationLodForDistance(distance,tree.lod,thresholds),lod=!inView&&distance>20?Math.max(1,wanted):wanted,meshes=lodMeshes[lod]!,index=counts[lod]!++;
      if(!wasVisible||previousLod!==lod||previousIndex!==index){
        if(fall){this.computeFallingTransform(fall,tree.matrix,this.matrixDummy.matrix);meshes.trunks.setMatrixAt(index,this.matrixDummy.matrix);this.computeFallingTransform(fall,tree.crownMatrix,this.matrixDummy.matrix);meshes.crowns.setMatrixAt(index,this.matrixDummy.matrix);}
        else{meshes.trunks.setMatrixAt(index,tree.matrix);meshes.crowns.setMatrixAt(index,tree.crownMatrix);}
        meshes.trunks.setColorAt(index,tree.trunkColor);meshes.crowns.setColorAt(index,tree.crownColor);
        const refs=this.instances.get(tree.id);if(refs){const trunkRef=refs[0],crownRef=refs[1];if(trunkRef){trunkRef.mesh=meshes.trunks;trunkRef.index=index;trunkRef.matrix=tree.matrix;}if(crownRef){crownRef.mesh=meshes.crowns;crownRef.index=index;crownRef.matrix=tree.crownMatrix;}}
        changed[lod]!.trunks=changed[lod]!.crowns=changed[lod]!.trunkColors=changed[lod]!.crownColors=true;
      }
      tree.lod=lod;tree.renderIndex=index;nowVisible.add(tree);if(inView)crownCounts[lod]!++;else hiddenCounts[lod]!++;if(trees===casting)castCounts[lod]!++;
    }
    batch.visibleInstances=nowVisible;
    for(let lod=0;lod<lodMeshes.length;lod++){const meshes=lodMeshes[lod]!,flags=changed[lod]!,passes=meshes.passes??=trunkPasses(meshes.trunks);passes.seen=crownCounts[lod]!;passes.cast=hiddenCounts[lod]?Infinity:castCounts[lod]!;meshes.trunks.count=counts[lod]!;meshes.crowns.count=crownCounts[lod]!;/* An empty batch would still cost its whole draw setup. */meshes.trunks.visible=counts[lod]!>0;meshes.crowns.visible=crownCounts[lod]!>0;if(flags.trunks)meshes.trunks.instanceMatrix.needsUpdate=true;if(flags.crowns)meshes.crowns.instanceMatrix.needsUpdate=true;if(flags.trunkColors&&meshes.trunks.instanceColor)meshes.trunks.instanceColor.needsUpdate=true;if(flags.crownColors&&meshes.crowns.instanceColor)meshes.crowns.instanceColor.needsUpdate=true;}
  }

  private populateShore():void {
    const rand=randomSource(this.seed+29119),stones:[THREE.Matrix4[],THREE.Matrix4[],THREE.Matrix4[]]=[[],[],[]],wood:THREE.Matrix4[]=[],weed:THREE.Matrix4[]=[],revision6=this.terrain.generation===5&&this.worldRevision>=6;
    // The larger revision-six archipelago needs a fuller, still batched tidal
    // berm so long beach views read as a worked shoreline instead of bare sand.
    for(let i=0;i<(this.developmentIsland?2800:revision6?54000:this.worldRevision>=6?5600:4200);i++){
      const span=this.terrain.generation===5?this.terrain.size*.98:this.terrain.generation>=4?670:590,x=(rand()-.5)*span,z=(rand()-.5)*span,h=this.heightAt(x,z);if(h<.15||h>(revision6?2.9:2.35)||this.terrain.noise.at(x*.06,z*.06)<(revision6?.48:.54))continue;
      const choice=rand();if(choice<(revision6?.095:.075)){const s=.62+rand()*.92,rotation=rand()*6.28;this.matrixDummy.position.set(x,h,z);this.matrixDummy.rotation.set(0,rotation,(rand()-.5)*.12);this.matrixDummy.scale.setScalar(s);this.matrixDummy.updateMatrix();wood.push(this.matrixDummy.matrix.clone());if(revision6&&rand()<.34){const side=rand()<.5?-1:1,offset=.8+rand()*1.2,branchX=x+Math.cos(rotation)*offset*side,branchZ=z+Math.sin(rotation)*offset*side,branchY=this.heightAt(branchX,branchZ);if(branchY>.15&&branchY<2.9){this.matrixDummy.position.set(branchX,branchY,branchZ);this.matrixDummy.rotation.set(0,rotation+(rand()-.5)*.48,(rand()-.5)*.1);this.matrixDummy.scale.setScalar(s*(.34+rand()*.18));this.matrixDummy.updateMatrix();wood.push(this.matrixDummy.matrix.clone());}}if(revision6){const pebbles=3+Math.floor(rand()*4);for(let pebble=0;pebble<pebbles;pebble++){const angle=rand()*Math.PI*2,radius=.28+rand()*1.35,px=x+Math.cos(angle)*radius,pz=z+Math.sin(angle)*radius,py=this.heightAt(px,pz);if(py<.15||py>2.9)continue;const size=revision6?.09+rand()*.20:.075+rand()*.14,variant=Math.floor(Math.abs(Math.sin(px*12.9898+pz*78.233))*3);this.matrixDummy.position.set(px,py-size*.28,pz);this.matrixDummy.rotation.set(0,rand()*6.28,(rand()-.5)*.12);this.matrixDummy.scale.setScalar(size);this.matrixDummy.updateMatrix();stones[variant]!.push(this.matrixDummy.matrix.clone());}}}
      else if(choice<(revision6?.25:.19)){const s=.38+rand()*.68;this.matrixDummy.position.set(x,h-.03,z);this.matrixDummy.rotation.set(0,rand()*6.28,0);this.matrixDummy.scale.set(s,s*(.65+rand()*.6),s);this.matrixDummy.updateMatrix();weed.push(this.matrixDummy.matrix.clone());}
      else{const s=revision6?.16+rand()*.52:.12+rand()*.38,variant=Math.floor(Math.abs(Math.sin(x*12.9898+z*78.233))*3);this.matrixDummy.position.set(x,h-s*.3,z);this.matrixDummy.rotation.set(0,rand()*6.28,(rand()-.5)*.12);this.matrixDummy.scale.setScalar(s);this.matrixDummy.updateMatrix();stones[variant]!.push(this.matrixDummy.matrix.clone());}
    }
    const log=this.own(new THREE.CylinderGeometry(.055,.10,1.9,7));log.rotateZ(Math.PI/2);const weedG=this.own(seaweedGeometry()),weedM=new THREE.MeshStandardMaterial({color:0x596340,roughness:.92,side:THREE.DoubleSide});this.materials.add(weedM);
    for(const [index,matrices] of stones.entries()){const mesh=new THREE.InstancedMesh(this.own(rockGeometry([811,1391,2209][index]!)),this.stone,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.name=index===0?'Tide-washed pebbles':`Tide-washed pebbles variant ${index+1}`;mesh.receiveShadow=true;mesh.computeBoundingSphere();this.root.add(mesh);if(revision6)this.shorePebbleBatches.push({mesh,variant:index});}
    for(const [matrices,geometry,material,name] of [[wood,log,this.bark,'Stranded branches'],[weed,weedG,weedM,'Tidal seaweed']] as const){const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.name=name;mesh.receiveShadow=true;mesh.computeBoundingSphere();this.root.add(mesh);if(name==='Stranded branches'&&revision6)this.shoreDriftwoodBatch={mesh};if(name==='Tidal seaweed')this.detailMeshes.push({mesh,fullCount:matrices.length,minimum:'medium'});}
  }
  private populateGrass():void {
    const rand=randomSource(this.seed+814),revision6=this.worldRevision>=6,grassVariants=Array.from({length:revision6?4:1},(_,variant)=>this.own(grassGeometry(revision6,variant))),chunks=new Map<string,{positions:{x:number;y:number;z:number;s:number;r:number;dry:boolean}[];x:number;z:number;type:number;variant:number}>();
    const chunkSize=this.worldRevision>=6?64:40;
    for(const color of (revision6?[0xffffff]:[0xffffff,0xd5c39a])){
      const mat=new THREE.MeshLambertMaterial({color,vertexColors:true,side:THREE.DoubleSide});
      addInstanceWindResponse(mat,this.windUniform,this.windStrengthUniform,1,.13);addWeatherSurfaceResponse(mat,this.surfaceWetness,.54,.66);
      fadeVegetation(mat,{eye:this.vegetationEye,reach:this.meadowReach,band:{value:EVERYWHERE()},thinFrom:.42,widen:.6,low:true});this.grassMaterials.push(mat);this.materials.add(mat);
    }
    const total=this.developmentIsland?22000:this.terrain.generation===5?(this.worldRevision>=6?84000:68000):16000;
    for(let attempt=0,count=0;attempt<total*8&&count<total;attempt++){
      const near=count<(this.developmentIsland?1500:this.terrain.generation===5?(this.worldRevision>=6?18000:15000):2800),span=this.terrain.generation===5?this.terrain.size*.94:this.terrain.generation>=4?650:560,x=near?this.spawn.x+(rand()-.5)*82:(rand()-.5)*span,z=near?this.spawn.z+(rand()-.5)*82:(rand()-.5)*span;
      const h=this.heightAt(x,z);if(h<2||h>48)continue;const slope=this.terrain.slopeAt(x,z);if(slope>.55||(this.developmentIsland&&isInsideDevelopmentFernShowcase(x,z,2)))continue;if(!this.roadClear(x,z,3.1)){this.grassPlaces.road++;continue;}
      const n=this.terrain.noise.at(x*.12,z*.12),patch=this.terrain.noise.fbm(x*.035+41,z*.035-17,3),wetlandNoise=this.worldRevision>=6?this.terrain.noise.at(x*.0071+72,z*.0071-31):0,climateSample=this.terrain.generation===5?this.terrain.climateAtSample(x,z,h):null;const climate=climateSample?surfaceClimate(climateSample,h,slope,wetlandNoise):null;const legacyCover=climate?(1-climate.arid*.80)*(1-climate.snow*.94)*(1-climate.marsh*.52):1,cover=climateSample&&revision6?grassSurfaceCover(climateSample,h,slope,wetlandNoise):legacyCover;if(rand()>(smoothstep(.2,.73,n)*smoothstep(.24,.68,patch)*.94+.035)*cover){this.grassPlaces.bare++;continue;}
      const cx=Math.floor(x/chunkSize),cz=Math.floor(z/chunkSize),type=rand()<Math.max(climate?.arid??0,smoothstep(.44,.7,patch)*.36)?1:0,key=revision6?`${cx},${cz}`:`${cx},${cz},${type}`;let chunk=chunks.get(key);if(!chunk){const variant=revision6?(((cx*73856093)^(cz*19349663)^this.seed)>>>0)%grassVariants.length:0;chunk={positions:[],x:cx*chunkSize+chunkSize/2,z:cz*chunkSize+chunkSize/2,type:revision6?0:type,variant};chunks.set(key,chunk);}
      const blade={x,y:h-.02,z,s:(.35+Math.pow(rand(),1.55)*.78)*(h<4?.82:1),r:rand()*Math.PI*2,dry:revision6&&type===1};/* No green tufts where the ground is white. */if(!(revision6&&climate&&surfaceClimate(climateSample!,h,0,wetlandNoise).snow>.36))chunk.positions.push(blade);this.grassPlaces.grown++;count++;
    }
    for(const chunk of chunks.values()){if(!chunk.positions.length)continue;
      const mesh=new THREE.InstancedMesh(grassVariants[chunk.variant]!,this.grassMaterials[chunk.type]!,chunk.positions.length);mesh.name='Windblown meadow';mesh.receiveShadow=grassReceivesShadows(this.worldRevision);
      chunk.positions.forEach((p,i)=>{this.matrixDummy.position.set(p.x,p.y,p.z);this.matrixDummy.rotation.set(0,p.r,0);this.matrixDummy.scale.set(p.s,p.s*(.55+rand()*.8),p.s);this.matrixDummy.updateMatrix();mesh.setMatrixAt(i,this.matrixDummy.matrix);const tint=new THREE.Color().setHSL(revision6 ? .18+rand()*.065 : .20+rand()*.035,revision6 ? .15+rand()*.09 : .10,revision6 ? .72+rand()*.18 : .84+rand()*.12);if(p.dry)tint.offsetHSL(.035,.07,-.12);mesh.setColorAt(i,tint);});mesh.computeBoundingSphere();this.root.add(mesh);this.grassChunks.push({mesh,center:new THREE.Vector3(chunk.x,this.heightAt(chunk.x,chunk.z),chunk.z),fullCount:chunk.positions.length});
    }
  }
  update(dt:number,timeOfDay:number,cameraPosition:THREE.Vector3,cameraFov=90,camera?:THREE.Camera):void {
    this.windUniform.value+=dt*this.windStrength;this.windStrengthUniform.value=THREE.MathUtils.damp(this.windStrengthUniform.value,.12+THREE.MathUtils.clamp((this.windStrength-1)*.20,0,.30),1.4,dt);this.cameraUniform.value.copy(cameraPosition);const previewLodThresholds=vegetationLodThresholds(this.quality,cameraFov);if(this.developmentFern){const fern=this.developmentFern,distance=cameraPosition.distanceTo(fern.center),lod=vegetationLodForDistance(distance,fern.currentLod,previewLodThresholds);if(lod!==fern.currentLod){fern.currentLod=lod;fern.lods.forEach((meshes,index)=>meshes.forEach(mesh=>mesh.visible=fern.mode==='candidate'&&index===lod));}}
    for(const [plantId,plant] of this.developmentPlants){
      const distance=cameraPosition.distanceTo(plant.center),lod=vegetationLodForDistance(distance,plant.currentLod,previewLodThresholds);
      const nextImpostorActive=plantId==='tree_small_02'&&!!this.developmentTreeSmallImpostor&&this.developmentTreeSmallImpostorEnabled?resolveImpostorHysteresis(plant.impostorActive,distance):false;
      if(lod!==plant.currentLod||nextImpostorActive!==plant.impostorActive){
        plant.currentLod=lod;plant.impostorActive=nextImpostorActive;
        const showImpostor=plantId==='tree_small_02'&&plant.mode==='candidate'&&nextImpostorActive;
        if(plantId==='tree_small_02'&&this.developmentTreeSmallImpostor)this.developmentTreeSmallImpostor.mesh.visible=showImpostor;
        plant.lods.forEach((meshes,index)=>meshes.forEach(mesh=>mesh.visible=plant.mode==='candidate'&&!showImpostor&&index===lod));
      }
      if(plantId==='tree_small_02'&&this.developmentTreeSmallImpostor&&this.developmentTreeSmallImpostor.mesh.visible){
        this.developmentTreeSmallImpostor.update({
          cameraPosition,
          sunDirection:this.atmosphere.sunDirection,
          sunColor:this.atmosphere.sun.color,
          sunIntensity:this.atmosphere.sun.intensity,
          fillColor:this.atmosphere.fill.color,
          groundColor:this.atmosphere.fill.groundColor,
          fillIntensity:this.atmosphere.fill.intensity,
          fogColor:this.atmosphere.fog.color,
          fogDensity:this.atmosphere.fog.density,
          wetness:this.surfaceWetness.value,
        });
      }
    }
    this.refreshPicks();if(this.developmentDiversity?.group.visible)this.developmentDiversity.update(cameraPosition,cameraFov,camera,this.quality);
    this.vegetationEye.value.set(cameraPosition.x,cameraPosition.z);const plantsSeen=camera instanceof THREE.PerspectiveCamera?plantView(camera,this.vegetationView):null;for(const plants of this.plantLevels)plants.update(cameraPosition,plantsSeen);
    for(const instances of this.distanceInstances)instances.update(cameraPosition,plantsSeen);
    this.oreSeams?.update(cameraPosition);if(this.islandLandforms){const seen=camera?this.landformFrustum.setFromProjectionMatrix(this.landformProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)):null;this.islandLandforms.update(cameraPosition,camera?camera.getWorldDirection(this.landformDirection):null,seen);}
    this.groundCover?.update(cameraPosition,1.6,plantsSeen);
    this.nearGrass?.update(cameraPosition,this.grassChunks,this.quality==='high'||this.quality==='ultra');
    this.atmosphere.update(dt,timeOfDay,cameraPosition);if(this.terrain.sea){const seen=this.atmosphere.submerged.amount>0||cameraPosition.y<-.2;if(this.seaGrowing&&(seen||dt>0))this.growSea(seen?Infinity:1.5);for(const bed of this.seaFloorMeshes)bed.visible=seen;if(this.shallows)this.shallows.visible=!seen;}this.cullClock-=dt;
    if(camera){camera.updateMatrixWorld(true);camera.getWorldDirection(this.cullCameraDirection);if(cameraNeedsVegetationRecull(cameraPosition,this.cullCameraDirection,cameraFov,this.lastCullPosition,this.lastCullDirection,this.lastCullFov,2.0,.9965))this.cullClock=0;}
    else if(!Number.isFinite(this.lastCullPosition.x)||cameraPosition.distanceToSquared(this.lastCullPosition)>4||Math.abs(cameraFov-this.lastCullFov)>.5)this.cullClock=0;
    if(this.cullClock<=0){this.cullClock=.28;this.lastCullPosition.copy(cameraPosition);if(camera)this.lastCullDirection.copy(this.cullCameraDirection);this.lastCullFov=cameraFov;this.lastVegetationCandidateCount=0;const vegetationCullStart=performance.now(),meadow=this.meadowReach.value+GRASS_CHUNK_RADIUS+4,meadowShare=(this.quality==='low'?.30:this.quality==='medium'?.58:this.quality==='high'?.82:1)*this.foliageDensity;/* Whole chunks only leave beyond the reach; the shader thins and shrinks every tuft on its own. */for(const c of this.grassChunks){c.mesh.count=Math.floor(c.fullCount*meadowShare);c.mesh.visible=c.mesh.count>0&&Math.hypot(c.center.x-cameraPosition.x,c.center.z-cameraPosition.z)<meadow;}if(camera){this.vegetationFrustum.setFromProjectionMatrix(this.vegetationProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}const treeDistance=scaledFoliageDistance(this.quality==='low'?250:this.quality==='medium'?360:this.quality==='high'?520:720,this.foliageDistance),treeDistanceSq=treeDistance*treeDistance,nearKeepRadius=camera?nearbyShadowKeepRadius(treeDistance,this.atmosphere.sun.shadow.camera.right,this.atmosphere.sun.castShadow):treeDistance,nearKeepRadiusSq=nearKeepRadius*nearKeepRadius;const treeLodThresholds=worldTreeLodThresholds(this.quality,cameraFov);for(const batch of this.treeBatches){const candidates=new Set(queryVegetationCells(batch.cells,cameraPosition.x,cameraPosition.z,treeDistance,TREE_RENDER_CELL_SIZE,camera?cell=>cellIntersectsHorizontalRadius(cell,cameraPosition.x,cameraPosition.z,nearKeepRadius,TREE_RENDER_CELL_SIZE)||vegetationCellIntersectsFrustum(cell,this.vegetationFrustum,TREE_RENDER_CELL_SIZE):undefined));for(const tree of batch.visibleInstances)candidates.add(tree);for(const fallingId of this.fallingTrees.keys()){const fallingTree=this.treeInstancesById.get(fallingId);if(fallingTree&&fallingTree.species===batch.species)candidates.add(fallingTree);}this.lastVegetationCandidateCount+=candidates.size;if(batch.lodMeshes){this.updateGeneratedTreeBatch(batch,candidates,cameraPosition,treeDistanceSq,nearKeepRadiusSq,treeLodThresholds,camera!==undefined);continue;}let visibleCount=0,changedTrunks=false,changedCrowns=false,changedMasses=false,changedTrunkColors=false,changedCrownColors=false;const nowVisible=new Set<TreeRenderInstance>();for(const tree of [...candidates].sort((a,b)=>a.sourceIndex-b.sourceIndex)){const dx=tree.x-cameraPosition.x,dz=tree.z-cameraPosition.z,fall=this.fallingTrees.get(tree.id);this.vegetationTreeBounds.center.set(tree.x,tree.y+8*tree.scale,tree.z);this.vegetationTreeBounds.radius=18*tree.scale;const inView=!camera||this.vegetationFrustum.intersectsSphere(this.vegetationTreeBounds),show=shouldRenderTreeInCull(dx*dx+dz*dz,treeDistanceSq,nearKeepRadiusSq,inView,tree.active,fall!==undefined),wasVisible=tree.visible;tree.visible=show;if(!show){tree.renderIndex=-1;const refs=this.instances.get(tree.id);if(refs)for(const ref of refs)ref.index=-1;continue;}nowVisible.add(tree);const index=visibleCount++;if(!wasVisible||tree.renderIndex!==index){if(fall){this.computeFallingTransform(fall,tree.matrix,this.matrixDummy.matrix);batch.trunks.setMatrixAt(index,this.matrixDummy.matrix);this.computeFallingTransform(fall,tree.crownMatrix,this.matrixDummy.matrix);batch.crowns.setMatrixAt(index,this.matrixDummy.matrix);batch.masses?.setMatrixAt(index,this.matrixDummy.matrix);}else{batch.trunks.setMatrixAt(index,tree.matrix);batch.crowns.setMatrixAt(index,tree.crownMatrix);batch.masses?.setMatrixAt(index,tree.crownMatrix);}batch.trunks.setColorAt(index,tree.trunkColor);batch.crowns.setColorAt(index,tree.crownColor);batch.masses?.setColorAt(index,tree.crownColor);const refs=this.instances.get(tree.id);if(refs)for(const ref of refs)ref.index=index;tree.renderIndex=index;changedTrunks=changedCrowns=changedTrunkColors=changedCrownColors=true;if(batch.masses)changedMasses=true;}}batch.visibleInstances=nowVisible;batch.trunks.count=batch.crowns.count=visibleCount;if(batch.masses)batch.masses.count=visibleCount;if(changedTrunks)batch.trunks.instanceMatrix.needsUpdate=true;if(changedCrowns)batch.crowns.instanceMatrix.needsUpdate=true;if(changedMasses&&batch.masses)batch.masses.instanceMatrix.needsUpdate=true;if(changedTrunkColors&&batch.trunks.instanceColor)batch.trunks.instanceColor.needsUpdate=true;if(changedCrownColors&&batch.crowns.instanceColor)batch.crowns.instanceColor.needsUpdate=true;if(changedCrownColors&&batch.masses?.instanceColor)batch.masses.instanceColor.needsUpdate=true;}this.lastVegetationCullCpuMs=performance.now()-vegetationCullStart;const resourceDistance=this.quality==='low'?115:this.quality==='medium'?165:215;for(const obj of this.resources){const node=this.nodesById.get(obj.userData.nodeId as string);obj.visible=!!node&&node.remaining>0&&obj.position.distanceToSquared(cameraPosition)<resourceDistance*resourceDistance;}}
    for(const [id,hit] of this.hits){const tree=this.treeInstancesById.get(id),refs=tree&&(!tree.visible||tree.renderIndex<0)?undefined:this.instances.get(id);const elapsed=hit.elapsed+dt,obj=this.nodeObjects.get(id);const wobble=(angle:number)=>{if(obj)obj.quaternion.copy(hit.rest??=obj.quaternion.clone()).multiply(this.hitTurn.setFromAxisAngle(HIT_AXIS,angle));};if(elapsed>.4){wobble(0);this.hits.delete(id);if(refs)for(const ref of refs){if(ref.index>=0){ref.mesh.setMatrixAt(ref.index,ref.matrix);ref.mesh.instanceMatrix.needsUpdate=true;}}}else{hit.elapsed=elapsed;const amount=Math.sin(elapsed*34)*(1-elapsed/.4)*.022*hit.intensity;wobble(amount);if(refs){this.hitRotation.makeRotationZ(amount);for(const ref of refs){if(ref.index<0)continue;this.matrixDummy.matrix.copy(ref.matrix).multiply(this.hitRotation);ref.mesh.setMatrixAt(ref.index,this.matrixDummy.matrix);ref.mesh.instanceMatrix.needsUpdate=true;}}}}
    for(const [id,fall] of this.fallingTrees){
      fall.elapsed+=dt;const fadeStart=fall.duration+fall.hold,total=fadeStart+fall.fade,tree=this.treeInstancesById.get(id);
      if(fall.elapsed>=total){for(const ref of fall.refs){if(ref.index>=0&&(!tree||tree.visible)){ref.mesh.setMatrixAt(ref.index,this.hiddenMatrix);ref.mesh.instanceMatrix.needsUpdate=true;}}this.removeTreeInstance(id);this.fallingTrees.delete(id);this.cullClock=0;continue;}
      if(tree&&(!tree.visible||tree.renderIndex<0))continue;
      for(const ref of fall.refs){if(ref.index<0)continue;this.computeFallingTransform(fall,ref.matrix,this.matrixDummy.matrix);ref.mesh.setMatrixAt(ref.index,this.matrixDummy.matrix);ref.mesh.instanceMatrix.needsUpdate=true;}
    }
  }
  setQuality(quality:'low'|'medium'|'high'|'ultra',modelQuality:'low'|'medium'|'high'|'ultra'=quality):void {
    this.renderQuality=quality;this.quality=modelQuality;this.islandLandforms?.setQuality(modelQuality);this.groundCover?.setQuality(modelQuality,this.foliageDensity,VEGETATION_REACH[this.vegetationDistance].cover);this.atmosphere.setQuality(quality);this.grassDistanceUniform.value=scaledFoliageDistance(modelQuality==='low'?62:modelQuality==='medium'?86:modelQuality==='high'?112:128,this.foliageDistance);
    const treeLod=modelQuality==='ultra'?0:modelQuality==='high'?1:2,rockLod=modelQuality==='low'?2:modelQuality==='medium'?1:0;for(const batch of this.treeBatches){const level=batch.generatedLods?.[treeLod];if(level&&!batch.lodMeshes){batch.trunks.geometry=level.trunk;batch.crowns.geometry=level.foliage;batch.trunks.userData.generatedWorldLod=treeLod;batch.crowns.userData.generatedWorldLod=treeLod;}}for(const batch of [...this.outcropBatches,...this.cliffBatches,...this.shorePebbleBatches]){const level=batch.generatedLods?.[rockLod];if(level){batch.mesh.geometry=!this.developmentIsland||this.developmentGeometryMode==='candidate'?level:(batch.baseGeometry??level);batch.mesh.userData.generatedWorldLod=rockLod;}}if(this.brokenStoneDebris){this.brokenStoneDebris.mesh.geometry=this.brokenStoneDebris.generatedLods[rockLod]!;this.brokenStoneDebris.mesh.userData.generatedWorldLod=rockLod;}const shoreLod=this.shoreDriftwoodBatch?.generatedLods?.[rockLod];if(shoreLod&&this.shoreDriftwoodBatch){this.shoreDriftwoodBatch.mesh.geometry=shoreLod;this.shoreDriftwoodBatch.mesh.userData.generatedWorldLod=rockLod;}for(const batch of this.resourceRockMeshes){batch.mesh.geometry=batch.generatedLods[rockLod]!;batch.mesh.userData.generatedWorldLod=rockLod;}
    const fraction=(modelQuality==='low'?.30:modelQuality==='medium'?.58:modelQuality==='high'?.82:1)*this.foliageDensity;for(const c of this.grassChunks)c.mesh.count=Math.floor(c.fullCount*fraction);
    const rank={low:0,medium:1,high:2,ultra:3} as const;for(const d of this.detailMeshes){if(d.solid){d.mesh.count=d.fullCount;continue;}const allowed=rank[modelQuality]>=rank[d.minimum],f=modelQuality==='low'?.25:modelQuality==='medium'?.55:modelQuality==='high'?.82:1;d.mesh.count=allowed?Math.floor(d.fullCount*f):0;}
    this.root.traverse(o=>{if(o instanceof THREE.InstancedMesh&&(o.name==='Oak canopy'||o.name==='Pine canopy'||o.name==='Oak canopy masses')&&!o.userData.generatedWorldAsset)o.castShadow=modelQuality==='ultra'||(this.worldRevision<6&&modelQuality==='high');});this.cullClock=0;this.developmentDiversity?.invalidateCull();
  }
  setFoliageDensity(value:number):void {this.foliageDensity=Math.max(.25,Math.min(1,value));this.groundCover?.setQuality(this.quality,this.foliageDensity,VEGETATION_REACH[this.vegetationDistance].cover);this.setQuality(this.renderQuality,this.quality);}
  /** How far grass, herbs and bushes are drawn. Trees follow `setFoliageDistance`. */
  setVegetationDistance(value:VegetationDistance):void {this.vegetationDistance=value;const reach=VEGETATION_REACH[value];this.meadowReach.value=reach.meadow;this.shrubReach.value=reach.shrubs;this.groundCover?.setQuality(this.quality,this.foliageDensity,reach.cover);this.cullClock=0;}
  /** Plants drawn now, for checks and the comparison of versions. */
  get vegetationMeshes(){const out:[string,number,number][]=[];this.root.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.visible&&o.count&&/^(Drawn|Ground cover)/.test(o.name))out.push([o.name,o.count,o.count*(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3]);});return out;}
  get vegetationStats(){const bushes=this.plantLevels.map(p=>p.levels.map(l=>l.drawn));return{distance:this.vegetationDistance,reach:VEGETATION_REACH[this.vegetationDistance],cover:this.groundCover?.stats()??null,bushes:[0,1,2].map(k=>bushes.reduce((n,b)=>n+(b[k]??0),0)),tufts:this.grassChunks.reduce((n,c)=>n+(c.mesh.visible?c.mesh.count:0),0)};}
  setFoliageDistance(value:number):void {this.foliageDistance=Math.max(.5,Math.min(1.5,value));this.groundCover?.setQuality(this.quality,this.foliageDensity,VEGETATION_REACH[this.vegetationDistance].cover);this.setQuality(this.renderQuality,this.quality);}
  /** `pool` is the standing water on flat ground; without it puddles follow the wetness. */
  setWeatherWetness(rain:number,storm=0,pool?:number):void {this.surfaceWetness.value=THREE.MathUtils.clamp(rain*.58+storm*.42,0,1);this.puddleLevel.value=pool??this.surfaceWetness.value;if(this.rainPuddleMaterial)this.rainPuddleMaterial.opacity=rainPuddleOpacity(this.puddleLevel.value);}
  private readonly puddleLevel={value:0};
  /** Standing broadleaf trees within reach: the wind takes their leaves. */
  private readonly perchSpots=new WeakMap<THREE.BufferGeometry,readonly THREE.Vector3[]>();
  /** Where a bird can sit in a tree, measured on the drawn wood: the tip and the highest ends of its branches. */
  private treePerches(batch:TreeRenderBatch):readonly THREE.Vector3[]{
    const wood=batch.generatedLods?.[0]?.trunk??batch.trunks.geometry,known=this.perchSpots.get(wood);if(known)return known;
    const position=wood.getAttribute('position'),leaf=(batch.generatedLods?.[0]?.foliage??batch.crowns.geometry).getAttribute('position'),conifer=[0,2,3,6].includes(batch.species),points:THREE.Vector3[]=[],p=new THREE.Vector3();
    let top=-Infinity;for(let i=0;i<position.count;i++)top=Math.max(top,position.getY(i));
    // The spire of a conifer is where a bird is seen best; other trees offer the highest twigs all around the crown.
    for(let sector=0;sector<(conifer?1:7);sector++){const best=new THREE.Vector3(0,-Infinity,0);for(let i=0;i<leaf.count;i++){p.fromBufferAttribute(leaf,i);if(p.y>best.y&&(conifer||Math.floor((Math.atan2(p.z,p.x)/Math.PI/2+.5)*6.999)===sector))best.copy(p);}if(best.y>top*.55){best.y-=.03;points.push(best);}}
    // Below the spire the ends of the longest boughs, one to a side and each on its own level.
    if(conifer)for(let sector=0;sector<4;sector++){const best=new THREE.Vector3(),low=top*(.52+sector*.09),high=low+top*.07;let far=0;for(let i=0;i<leaf.count;i++){p.fromBufferAttribute(leaf,i);const r=Math.hypot(p.x,p.z);if(p.y>low&&p.y<high&&r>far&&Math.floor((Math.atan2(p.z,p.x)/Math.PI/2+.5)*3.999)===(sector*3)%4){far=r;best.copy(p);}}if(far>.35)points.push(best);}
    if(!points.length)points.push(new THREE.Vector3(0,top,0));this.perchSpots.set(wood,points);return points;
  }
  /** Seats for birds in the standing trees around a point, up to three in each tree. */
  perchesNear(x:number,z:number,reach:number):{id:string;tree:string;x:number;y:number;z:number}[]{
    const out:{id:string;tree:string;x:number;y:number;z:number}[]=[],p=new THREE.Vector3();
    for(const batch of this.treeBatches){const spots=this.treePerches(batch);for(const tree of batch.instances){if(!tree.active||tree.growth||Math.abs(tree.x-x)>reach||Math.abs(tree.z-z)>reach||this.fallingTrees.has(tree.id))continue;const first=Math.abs(Math.floor(tree.x*7+tree.z*13)),seats=Math.min(3,spots.length),step=Math.max(1,Math.floor(spots.length/seats));for(let n=0;n<seats;n++){const spot=(first+n*step)%spots.length;p.copy(spots[spot]!).applyMatrix4(tree.crownMatrix);out.push({id:`${tree.id}#${spot}`,tree:tree.id,x:p.x,y:p.y,z:p.z});}}}
    return out;
  }
  treeStands(id:string):boolean{const tree=this.treeInstancesById.get(id);return !!tree?.active&&!tree.growth&&!this.fallingTrees.has(id);}
  /** Whole standing trees round a place, with their height in metres. */
  standingTrees(x:number,z:number,reach:number):{id:string;x:number;y:number;z:number;top:number}[]{const out:{id:string;x:number;y:number;z:number;top:number}[]=[];for(const t of this.treeInstancesById.values())if(t.active&&!t.growth&&Math.abs(t.x-x)<=reach&&Math.abs(t.z-z)<=reach&&Math.hypot(t.x-x,t.z-z)<=reach&&!this.fallingTrees.has(t.id))out.push({id:t.id,x:t.x,y:t.y,z:t.z,top:Math.max(3,Math.min(30,11*t.scale))});return out;}
  leafSources(x:number,z:number,reach:number):{x:number;y:number;z:number;scale:number;tint:number}[]{const out:{x:number;y:number;z:number;scale:number;tint:number}[]=[];for(const tree of this.treeInstancesById.values())if(tree.active&&!tree.growth&&LEAFY.has(tree.species)&&Math.abs(tree.x-x)<reach&&Math.abs(tree.z-z)<reach&&!this.fallingTrees.has(tree.id))out.push({x:tree.x,y:tree.y,z:tree.z,scale:tree.scale,tint:tree.species===4||tree.species===8||tree.species===TREE.ASPEN?1:0});return out;}
  syncNodes(nodeChanges:Record<string,number>):void {
    for(const node of this.nodes){
      const remaining=nodeChanges[node.id]??node.remaining;node.remaining=remaining;
      if(remaining>0){if(remaining<node.capacity)this.syncOre(node);continue;}
      const obj=this.nodeObjects.get(node.id);if(obj)obj.visible=false;
      const refs=this.instances.get(node.id),falling=this.fallingTrees.has(node.id),tree=this.treeInstancesById.get(node.id);if(tree?.growth&&!falling)continue;if(tree)tree.active=remaining>0;
      if(tree&&!falling){this.removeTreeInstance(node.id);this.cullClock=0;}
      else if(refs&&!falling&&!tree)for(const ref of refs){if(ref.index>=0){ref.mesh.setMatrixAt(ref.index,this.hiddenMatrix);ref.mesh.instanceMatrix.needsUpdate=true;}}
      this.hits.delete(node.id);
    }
  }
  /** Shows picked plants that have grown back. */
  regrow(nodes:readonly ResourceNode[]):void {for(const node of nodes){const object=this.nodeObjects.get(node.id);if(object)object.visible=true;}}
  /** Trees and rocks that came back, whole again. Returns their solid shapes. */
  /** Saplings and young trees where a tree was felled: to look at only, they give no wood and stop nobody. One in sight keeps its size. */
  growTrees(list:readonly {id:string;size:number;seen:boolean}[],all=false):void{for(const {id,size,seen} of list){const tree=this.treeInstancesById.get(id);if(!tree||(tree.growth??0)===size||seen&&!all||this.fallingTrees.has(id))continue;this.sizeTree(tree,size);}}
  private sizeTree(tree:TreeRenderInstance,size:number):void{
    const full=tree.full??={matrix:tree.matrix.clone(),crownMatrix:tree.crownMatrix.clone()},by=new THREE.Vector3().setScalar(size||1);this.removeTreeInstance(tree.id);
    tree.matrix.copy(full.matrix).scale(by);tree.crownMatrix.copy(full.crownMatrix).scale(by);if(size>0&&size<1)tree.growth=size;else delete tree.growth;tree.active=size>0;this.cullClock=0;
  }
  regrowSolids(nodes:readonly ResourceNode[]):CollisionBox[]{
    const ids=new Set(nodes.map(node=>node.id));for(const node of nodes){const object=this.nodeObjects.get(node.id);if(object)object.visible=true;if(node.kind==='tree'){const tree=this.treeInstancesById.get(node.id);if(tree?.full)this.sizeTree(tree,1);this.standTree(node.id);}else this.syncOre(node);}
    return ids.size?this.colliders.filter(box=>box.nodeId&&ids.has(box.nodeId)):[];
  }
  hitNode(id:string,intensity=1):void {const rest=this.hits.get(id)?.rest;this.hits.set(id,{...(rest?{rest}:{}),elapsed:0,intensity:Math.max(.7,Math.min(1.6,intensity))});}
  fallTree(id:string,source:Vec3):void {
    const node=this.nodes.find(n=>n.id===id),refs=this.instances.get(id);if(!node||node.kind!=='tree'||!refs||this.fallingTrees.has(id))return;
    this.hits.delete(id);const tree=this.treeInstancesById.get(id);if(tree)tree.active=false;const away=treeFallDirection(node.position,source);
    const awayX=away.x,awayZ=away.z,axis=new THREE.Vector3(-awayZ,0,awayX).normalize();
    this.fallingTrees.set(id,{elapsed:0,duration:1.18,hold:1.35,fade:.72,axis,refs,node});this.cullClock=0;
  }
  /** Puts back a tree that `fallTree` took down without the world knowing, for a benchmark scene. */
  standTree(id:string):void {const tree=this.treeInstancesById.get(id);this.fallingTrees.delete(id);this.hits.delete(id);if(tree){this.removeTreeInstance(id);tree.active=true;}this.cullClock=0;}
  /** Shows an ore with this much left, larger again too. */
  setOreLeft(node:ResourceNode,left:number):void {node.remaining=left;this.syncOre(node);}
  coverGrass(structures:Structure[]):void {
    const current=new Set<string>();
    for(const structure of structures){
      if(structure.pieceType!=='foundation'&&structure.pieceType!=='triFoundation'&&structure.pieceType!=='ramp')continue;
      const id='foundation:'+structure.id,size=structure.pieceType==='triFoundation'?2.3:3.16;current.add(id);
      this.coverArea(id,structure.position,size,size,structure.rotation);
    }
    for(const id of this.foundationGrassIds)if(!current.has(id))this.uncoverArea(id);
    this.foundationGrassIds=current;
  }
  /** Where bushes stand, for camera paths that must pass between them. */
  readonly shrubSpots:{x:number;z:number}[]=[];
  coverArea(id:string,p:{x:number;z:number},width:number,depth:number,rotation=0):void {
    const known=this.footprints.get(id);if(!known||known.x!==p.x||known.z!==p.z||known.width!==width||known.depth!==depth){this.footprints.set(id,{x:p.x,z:p.z,width,depth,c:Math.cos(rotation),s:Math.sin(rotation)});this.groundCover?.invalidate(p.x,p.z,Math.max(width,depth));}
    this.grassCoverage.cover(id,p,width,depth,rotation,this.grassChunks,this.worldRevision>=6?64:40);
    this.undergrowthCoverage.cover(id,p,width+1,depth+1,rotation,this.undergrowthMeshes,this.terrain.size*2+2000);
    if(id.startsWith('unified-env:')){
      // These non-interactive understory batches span the whole island. Keep their
      // matrices reversible just like grass; never suppress resource-node trees.
      const details=this.detailMeshes.filter(d=>['Forest fern understory','Forest shrub understory','Dry meadow tufts','Fallen twig litter','Forest fallen logs'].includes(d.mesh.name));
      this.showcaseUnderstoryCoverage.cover(id,p,width,depth,rotation,details.map(d=>({...d,center:{x:0,z:0}})),this.terrain.size*2+2000);
    }
  }
  uncoverArea(id:string):void {const area=this.footprints.get(id);if(area){this.footprints.delete(id);this.groundCover?.invalidate(area.x,area.z,Math.max(area.width,area.depth));}this.grassCoverage.remove(id);this.undergrowthCoverage.remove(id);this.showcaseUnderstoryCoverage.remove(id);}
  dispose():void {
    if(this.disposed)return;
    this.disposed=true;this.gathered?.dispose();this.gathered=null;this.transportWorks?.dispose();this.transportWorks=null;this.developmentDiversity?.dispose();this.developmentDiversity=undefined;this.developmentTreeSmallImpostor?.dispose();this.developmentTreeSmallImpostor=undefined;this.clearDevelopmentMaterialPreview();this.scene.remove(this.root);this.atmosphere.dispose();this.terrain.heightTexture.dispose();disposeInstancedMeshes(this.root);for(const g of this.geometries)g.dispose();this.groundCover?.dispose();this.roads?.texture.dispose();this.landscapeGroundTextures?.dispose();this.landscapeGroundTextures=undefined;
    for(const mat of this.materials)disposeMaterialTextures(mat);
    this.root.clear();
  }
}
