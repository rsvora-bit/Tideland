// @ts-expect-error -- tsconfig omits @types/node; vitest executes under Node 22.
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {describe,expect,it} from 'vitest';
import manifest from '../../../src/rendering/viewmodel/assets/viewmodel-proto-manifest.json';
import {splitTreeAssetMesh} from '../../../src/rendering/environment';
import {groupTools} from '../../../src/rendering/envArt/heldToolsV4';
import {addPoolDepth,marshPoolMaterial,ROCK_DATA,rockPlacementTint,stoneInBounds,useRockData} from '../../../src/rendering/nature/sceneryDetail';
import {marshPoolGeometry} from '../../../src/world/models';

const box=(object:THREE.Object3D)=>new THREE.Box3().setFromObject(object);
describe('authored scenery detail',()=>{
  it('keeps the footprint and the underside of a replaced stone',()=>{
    const old=new THREE.DodecahedronGeometry(.8,0);old.scale(1.2,.6,1);old.computeBoundingBox();const stone=stoneInBounds(new THREE.IcosahedronGeometry(3,1),old,.72),a=old.boundingBox!,b=stone.boundingBox!;
    for(const axis of ['x','z'] as const){expect(b.min[axis]).toBeCloseTo(a.min[axis],5);expect(b.max[axis]).toBeCloseTo(a.max[axis],5);}
    expect(b.min.y).toBeCloseTo(a.min.y,5);expect(b.max.y-b.min.y).toBeCloseTo((a.max.y-a.min.y)*.72,5);
  });
  it('restores authored rock data once and leaves a rock without it alone',()=>{
    const rock=new THREE.BoxGeometry(),count=rock.getAttribute('position').count,data=new THREE.BufferAttribute(new Float32Array(count*4).fill(.3),4);rock.setAttribute('color',new THREE.BufferAttribute(new Float32Array(count*3).fill(1),3));
    expect(useRockData(rock)).toBe(false);rock.setAttribute(ROCK_DATA,data);expect(useRockData(rock)).toBe(true);expect(rock.getAttribute('color')).toBe(data);expect(rock.getAttribute(ROCK_DATA)).toBeUndefined();expect(useRockData(rock)).toBe(true);
  });
  it('grows moss by climate and never in the desert',()=>{
    const moss=(biome:string)=>rockPlacementTint(biome,12,-40).g;expect(moss('ARID')).toBe(0);expect(moss('TEMPERATE FOREST')).toBeGreaterThan(moss('COAST'));expect(rockPlacementTint('COAST',12,-40)).toEqual(rockPlacementTint('COAST',12,-40));
  });
  it('marks the depth of a marsh pool from the middle to the rim',()=>{
    const depth=addPoolDepth(marshPoolGeometry()).getAttribute('poolDepth');expect(depth.getX(0)).toBe(1);expect(depth.getX(depth.count-1)).toBeCloseTo(0,6);expect(depth.getX(1)).toBeGreaterThan(depth.getX(200));const water=marshPoolMaterial({value:0});expect(water.transparent).toBe(true);expect(water.depthWrite).toBe(false);
  });
  it('leaves the authored bark colour of a trunk untouched and still tints the plain bark',()=>{
    const geometry=new THREE.BoxGeometry();geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count*3).fill(.5),3));const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({name:'bark',color:0x5a432e}));
    expect(splitTreeAssetMesh(mesh,new THREE.Matrix4(),true).trunk[0]!.getAttribute('color').getX(0)).toBeCloseTo(.5,6);expect(splitTreeAssetMesh(mesh,new THREE.Matrix4()).trunk[0]!.getAttribute('color').getX(0)).not.toBeCloseTo(.5,2);
  });
});
describe('authored hand tools',()=>{
  const load=async()=>{const bytes=readFileSync('public/assets/world-art/models-v4/held_tools_v4.glb'),loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length) as ArrayBuffer,'');return groupTools(scene);};
  it('holds all eight tools with the moving parts the approved clips drive',async()=>{
    const tools=await load();expect([...tools.keys()].sort()).toEqual(['bow','hammer','hatchet','pickaxe','rock','salvageRevolver','spear','torch']);
    for(const [tool,nodes] of [['bow',['HuntingBow','BowArrow']],['salvageRevolver',['SalvageRevolver','RevolverCylinder']]] as const)for(const node of nodes)expect(tools.get(tool)!.getObjectByName(node),node).toBeDefined();
  });
  it('puts the grips and working ends where the hands and effects expect them',async()=>{
    const tools=await load(),assets=manifest.assets,at=(tool:Parameters<typeof tools.get>[0])=>box(tools.get(tool)!);
    // Hafts pass through the fist at the socket and reach as far as before.
    for(const [tool,top] of [['hatchet',.34],['pickaxe',.415],['hammer',.318],['spear',1.12],['torch',.451]] as const){const b=at(tool);expect(b.max.y,tool).toBeGreaterThan(top-.03);expect(b.max.y,tool).toBeLessThan(top+.04);expect(b.min.y,tool).toBeLessThan(-.09);}
    expect(at('torch').max.y).toBeLessThan(assets.handTorch.fxFlame[1]!+.02);
    const string=assets.huntingBow.string,bow=box(tools.get('bow')!.getObjectByName('HuntingBow')!);expect(Math.abs(bow.max.y-string.top[1]!)).toBeLessThan(.04);expect(Math.abs(bow.min.y-string.bottom[1]!)).toBeLessThan(.04);
    const muzzle=new THREE.Vector3(...assets.salvageRevolver.fxMuzzle as [number,number,number]),gun=at('salvageRevolver');expect(gun.distanceToPoint(muzzle)).toBeLessThan(.02);
  });
});
