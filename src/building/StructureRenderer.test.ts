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
    expect(affected).toBeGreaterThan(0);expect(renderer.developmentWoodMeshCount).toBe(affected);
    expect(meshes.filter(mesh=>mesh.material===candidate)).toHaveLength(affected);expect(meshes.map(mesh=>mesh.geometry.uuid)).toEqual(geometryBefore);
    structure.position={x:9,y:0,z:12};renderer.sync([structure]);
    const synced=renderer.objects.get(structure.id)!,syncedMeshes:THREE.Mesh[]=[];synced.traverse(object=>{if(object instanceof THREE.Mesh)syncedMeshes.push(object);});
    expect(renderer.developmentWoodMeshCount).toBeGreaterThan(0);expect(syncedMeshes.some(mesh=>mesh.material===candidate)).toBe(true);
    renderer.setDevelopmentWoodMaterialCandidate(null);
    expect(syncedMeshes.every(mesh=>mesh.material!==candidate)).toBe(true);expect(renderer.developmentWoodMeshCount).toBe(0);
    renderer.dispose();candidate.dispose();
  });
});
