import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import type {Structure} from '../core/types';
import {StructureRenderer} from './StructureRenderer';

describe('Development Island wood material candidates',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('changes only the material on real wood construction meshes and restores it after sync',()=>{
    const context={fillRect(){},beginPath(){},bezierCurveTo(){},stroke(){},ellipse(){},moveTo(){}};
    vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})});
    const scene=new THREE.Scene(),renderer=new StructureRenderer(scene,()=>0),structure:Structure={id:'development-island-fixture-wall-1',pieceType:'wall',position:{x:8,y:0,z:12},rotation:0,health:250,currentHealth:250,maxHealth:250,grade:'wood',createdAt:0};
    renderer.sync([structure]);const root=renderer.objects.get(structure.id)!;const meshes:THREE.Mesh[]=[];root.traverse(object=>{if(object instanceof THREE.Mesh)meshes.push(object);});
    const geometryBefore=meshes.map(mesh=>mesh.geometry.uuid),candidate=new THREE.MeshStandardMaterial({color:'#82765d'});
    const affected=renderer.setDevelopmentWoodMaterialCandidate(candidate);
    expect(affected).toBeGreaterThan(0);expect(renderer.developmentStructureMeshCount).toBe(affected);
    expect(meshes.filter(mesh=>mesh.material===candidate)).toHaveLength(affected);expect(meshes.map(mesh=>mesh.geometry.uuid)).toEqual(geometryBefore);
    structure.position={x:9,y:0,z:12};renderer.sync([structure]);
    const synced=renderer.objects.get(structure.id)!,syncedMeshes:THREE.Mesh[]=[];synced.traverse(object=>{if(object instanceof THREE.Mesh)syncedMeshes.push(object);});
    expect(renderer.developmentStructureMeshCount).toBeGreaterThan(0);expect(syncedMeshes.some(mesh=>mesh.material===candidate)).toBe(true);
    renderer.setDevelopmentWoodMaterialCandidate(null);
    expect(syncedMeshes.every(mesh=>mesh.material!==candidate)).toBe(true);expect(renderer.developmentStructureMeshCount).toBe(0);
    renderer.dispose();candidate.dispose();
  });
});

describe('Development Island construction material slots',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('applies stone and metal candidates only to their real grade meshes and restores both',()=>{
    const context={fillRect(){},beginPath(){},bezierCurveTo(){},stroke(){},ellipse(){},moveTo(){}};
    vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})});
    const scene=new THREE.Scene(),renderer=new StructureRenderer(scene,()=>0),make=(grade:'wood'|'stone'|'metal',x:number):Structure=>({id:`development-island-fixture-${grade}-wall`,pieceType:'wall',position:{x,y:0,z:12},rotation:0,health:250,currentHealth:250,maxHealth:250,grade,createdAt:0});
    renderer.sync([make('wood',0),make('stone',8),make('metal',16)]);
    const byGrade=(grade:string)=>{const meshes:THREE.Mesh[]=[];renderer.objects.get(`development-island-fixture-${grade}-wall`)!.traverse(object=>{if(object instanceof THREE.Mesh)meshes.push(object);});return meshes;};
    const stone=byGrade('stone'),metal=byGrade('metal'),wood=byGrade('wood'),stoneCandidate=new THREE.MeshStandardMaterial(),metalCandidate=new THREE.MeshStandardMaterial();
    expect(renderer.setDevelopmentConstructionMaterialCandidate('stone',stoneCandidate)).toBeGreaterThan(0);
    expect(stone.some(mesh=>mesh.material===stoneCandidate)).toBe(true);expect([...wood,...metal].every(mesh=>mesh.material!==stoneCandidate)).toBe(true);
    expect(renderer.setDevelopmentConstructionMaterialCandidate('metal',metalCandidate)).toBeGreaterThan(0);
    expect(metal.some(mesh=>mesh.material===metalCandidate)).toBe(true);expect(stone.some(mesh=>mesh.material===stoneCandidate)).toBe(true);expect([...wood,...stone].every(mesh=>mesh.material!==metalCandidate)).toBe(true);
    renderer.setDevelopmentConstructionMaterialCandidate(null,null);
    expect([...wood,...stone,...metal].every(mesh=>mesh.material!==stoneCandidate&&mesh.material!==metalCandidate)).toBe(true);
    expect(renderer.developmentStructureMeshCount).toBe(0);renderer.dispose();stoneCandidate.dispose();metalCandidate.dispose();
  });
});
