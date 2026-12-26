import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { boundsLineVertices,DebugView,groundingLineVertices,lodDebugGeometry,shadowCasterLineVertices } from '../../../src/diagnostics/DebugView';
import type { CollisionBox } from '../../../src/physics/PhysicsWorld';
import type { Structure } from '../../../src/core/types';

const fakePhysics={} as import('../../../src/physics/PhysicsWorld').PhysicsWorld;
const structure=(id:string,x:number):Structure=>({id,pieceType:'foundation',position:{x,y:0,z:0},rotation:0,health:1,createdAt:0});

describe('F3 world collision bounds', () => {
  it('builds one 12-edge wireframe cuboid per world proxy', () => {
    const boxes: CollisionBox[] = [
      { position: { x: 2, y: 3, z: 4 }, halfExtents: { x: 1, y: 2, z: 3 } },
      { position: { x: -1, y: 0, z: 1 }, halfExtents: { x: .5, y: .75, z: 1.25 } },
    ];
    const lines = boundsLineVertices(boxes);
    expect(lines).toHaveLength(2 * 12 * 2 * 3);
    expect([...lines.slice(0, 6)]).toEqual([1, 1, 1, 3, 1, 1]);
    expect([...lines.slice(-6)]).toEqual([-1.5, .75, 2.25, -.5, .75, 2.25]);
  });

  it('supports an empty world without allocating line vertices', () => {
    expect(boundsLineVertices([])).toHaveLength(0);
  });

  it('rotates world proxy bounds with the physics cuboid yaw',()=>{
    const box:CollisionBox={position:{x:0,y:0,z:0},halfExtents:{x:1,y:.5,z:2},rotation:Math.PI/2};
    const lines=boundsLineVertices([box]);
    expect([...lines.slice(0,6)]).toEqual([-2,-.5,1,-2,-.5,-1]);
  });

  it('shows tilted collision proxies with their authored Z lean',()=>{
    const lines=boundsLineVertices([{position:{x:0,y:0,z:0},halfExtents:{x:1,y:.5,z:2},rotationZ:Math.PI/2}]);
    expect([...lines.slice(0,6)]).toEqual([.5,-1,-2,.5,1,-2]);
  });

  it('draws authored tree capsules as round profiles and measures their true grounded base',()=>{
    const capsule:CollisionBox={position:{x:1,y:5.8,z:-2},halfExtents:{x:.38,y:5.42,z:.38},shape:'capsule'},lines=boundsLineVertices([capsule]);
    expect(lines.length).toBeGreaterThan(12*12*2*3);
    const xs=Array.from({length:lines.length/3},(_,index)=>lines[index*3]!),ys=Array.from({length:lines.length/3},(_,index)=>lines[index*3+1]!),zs=Array.from({length:lines.length/3},(_,index)=>lines[index*3+2]!);
    expect(Math.min(...xs)).toBeCloseTo(.62,2);expect(Math.max(...xs)).toBeCloseTo(1.38,2);expect(Math.min(...ys)).toBeCloseTo(0,5);expect(Math.max(...ys)).toBeCloseTo(11.6,5);expect(Math.min(...zs)).toBeCloseTo(-2.38,2);expect(Math.max(...zs)).toBeCloseTo(-1.62,2);
    const ground=groundingLineVertices([capsule],()=>0,{x:1,z:-2});expect(ground[1]).toBeCloseTo(0,5);
  });

  it('shows proxy contact gap, origin marker and the local terrain normal',()=>{
    const box:CollisionBox={position:{x:0,y:3,z:0},halfExtents:{x:1,y:2,z:1}},lines=groundingLineVertices([box],(x)=>x*.1,{x:0,z:0});
    expect(lines).toHaveLength(24);
    expect([...lines.slice(0,9)]).toEqual([0,1,0,0,0,0,0,0,0]);expect(lines[9]).toBeCloseTo(-.0995,3);expect(lines[10]).toBeCloseTo(.995,3);expect(lines[11]).toBe(0);
    const origin=[-.14,3,0,.14,3,0,0,3,-.14,0,3,.14];origin.forEach((value,index)=>expect(lines[index+12]).toBeCloseTo(value,5));
  });

  it('limits grounding guides to nearby colliders and ignores void samples',()=>{
    const boxes:CollisionBox[]=[{position:{x:0,y:2,z:0},halfExtents:{x:1,y:1,z:1}},{position:{x:100,y:2,z:0},halfExtents:{x:1,y:1,z:1}},{position:{x:2,y:2,z:0},halfExtents:{x:1,y:1,z:1}}];
    expect(groundingLineVertices(boxes,(x)=>x===2?-20:0,{x:0,z:0},20)).toHaveLength(24);
  });

  it('shows nearby shadow-casting meshes and instances while excluding distant or non-casting objects',()=>{
    const scene=new THREE.Scene(),geometry=new THREE.BoxGeometry(1,2,1),material=new THREE.MeshBasicMaterial(),caster=new THREE.Mesh(geometry,material);caster.castShadow=true;caster.position.set(2,1,0);scene.add(caster);
    const instanced=new THREE.InstancedMesh(geometry,material,2);instanced.castShadow=true;instanced.setMatrixAt(0,new THREE.Matrix4().makeTranslation(5,1,0));instanced.setMatrixAt(1,new THREE.Matrix4().makeTranslation(100,1,0));scene.add(instanced);
    const nonCaster=new THREE.Mesh(geometry,material);nonCaster.position.set(1,1,0);scene.add(nonCaster);
    expect(shadowCasterLineVertices(scene,{x:0,y:1,z:0},20)).toHaveLength(2*12*2*3);
    expect(shadowCasterLineVertices(scene,{x:0,y:1,z:0},20,1)).toHaveLength(12*2*3);
    geometry.dispose();material.dispose();
  });

  it('draws bounded nearby authored asset boxes colored by their active LOD',()=>{
    const scene=new THREE.Scene(),geometry=new THREE.BoxGeometry(2,2,2),mesh=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial(),2);mesh.userData.generatedWorldAsset='large_boulder_a';mesh.userData.generatedWorldLod=2;mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(4,0,0));mesh.setMatrixAt(1,new THREE.Matrix4().makeTranslation(200,0,0));scene.add(mesh);
    const result=lodDebugGeometry(scene,{x:0,y:0,z:0},30,10);
    expect(result.assets).toBe(1);expect(result.positions).toHaveLength(12*2*3);expect(result.colors).toHaveLength(result.positions.length);expect(result.colors[0]).toBe(1);expect(result.colors[1]).toBeCloseTo(.34,5);expect(result.colors[2]).toBeCloseTo(.28,5);
    expect(lodDebugGeometry(scene,{x:0,y:0,z:0},2,10).assets).toBe(0);geometry.dispose();(mesh.material as THREE.Material).dispose();
  });

  it('keeps the active-LOD overlay disabled until explicitly enabled',()=>{
    const scene=new THREE.Scene(),mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),1);mesh.userData.generatedWorldAsset='large_boulder_a';scene.add(mesh);const debug=new DebugView(scene),fakePhysics={} as import('../../../src/physics/PhysicsWorld').PhysicsWorld;
    debug.update(fakePhysics,[],[],new THREE.Vector3());expect(scene.getObjectByName('World active LOD debug')).toBeUndefined();debug.lod=true;debug.update(fakePhysics,[],[],new THREE.Vector3());const overlay=scene.getObjectByName('World active LOD debug') as THREE.LineSegments;expect(overlay.visible).toBe(true);expect(overlay.userData.assetCount).toBe(1);debug.lod=false;debug.update(fakePhysics,[],[],new THREE.Vector3());expect(overlay.visible).toBe(false);mesh.geometry.dispose();(mesh.material as THREE.Material).dispose();
  });

  it('toggles the F3 shadow-caster overlay on and off without enabling it by default',()=>{
    const scene=new THREE.Scene(),mesh=new THREE.Mesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshBasicMaterial());mesh.castShadow=true;scene.add(mesh);const debug=new DebugView(scene),fakePhysics={} as import('../../../src/physics/PhysicsWorld').PhysicsWorld;
    debug.update(fakePhysics,[],[],new THREE.Vector3(0,1,0));expect(scene.getObjectByName('World shadow caster debug')).toBeUndefined();
    debug.shadowCasters=true;debug.update(fakePhysics,[],[],new THREE.Vector3(0,1,0));const lines=scene.getObjectByName('World shadow caster debug') as THREE.LineSegments;
    expect(lines.visible).toBe(true);expect(lines.geometry.getAttribute('position').count).toBe(24);
    debug.shadowCasters=false;debug.update(fakePhysics,[],[],new THREE.Vector3(0,1,0));expect(lines.visible).toBe(false);mesh.geometry.dispose();(mesh.material as THREE.Material).dispose();
  });
  it('shares socket marker GPU resources across rebuilds and disposes them once',()=>{
    const scene=new THREE.Scene(),debug=new DebugView(scene);debug.sockets=true;debug.update(fakePhysics,[structure('a',0)]);
    const group=scene.getObjectByName('Debug attachment sockets') as THREE.Group,first=group.children[0] as THREE.Mesh,geometry=first.geometry,material=first.material as THREE.Material,geoDisposes=vi.fn(),materialDisposes=vi.fn();
    geometry.addEventListener('dispose',geoDisposes);material.addEventListener('dispose',materialDisposes);
    expect(group.children.length).toBeGreaterThan(0);expect(new Set(group.children.map(child=>(child as THREE.Mesh).geometry)).size).toBe(1);expect(new Set(group.children.map(child=>(child as THREE.Mesh).material)).size).toBe(1);
    for(let i=1;i<=5;i++){debug.update(fakePhysics,[structure(`structure-${i}`,i*4)]);expect(group.children[0]).not.toBe(first);expect((group.children[0] as THREE.Mesh).geometry).toBe(geometry);expect((group.children[0] as THREE.Mesh).material).toBe(material);}
    expect(geoDisposes).not.toHaveBeenCalled();expect(materialDisposes).not.toHaveBeenCalled();debug.dispose();debug.dispose();
    expect(scene.getObjectByName('Debug attachment sockets')).toBeUndefined();expect(geoDisposes).toHaveBeenCalledTimes(1);expect(materialDisposes).toHaveBeenCalledTimes(1);
  });
  it('reuses same-size debug buffers and disposes replaced geometry when bounds capacity changes',()=>{
    const scene=new THREE.Scene(),debug=new DebugView(scene),now=vi.spyOn(performance,'now').mockReturnValue(0);debug.worldBounds=true;
    const one:CollisionBox={position:{x:0,y:0,z:0},halfExtents:{x:1,y:1,z:1}};debug.update(fakePhysics,[],[one]);const line=scene.getObjectByName('World proxy bounds debug') as THREE.LineSegments,firstGeometry=line.geometry,disposed=vi.fn();firstGeometry.addEventListener('dispose',disposed);
    now.mockReturnValue(501);debug.update(fakePhysics,[],[{...one,position:{x:10,y:0,z:0}}]);expect(line.geometry).toBe(firstGeometry);expect(disposed).not.toHaveBeenCalled();expect(firstGeometry.getAttribute('position').array[0]).toBe(9);
    now.mockReturnValue(1002);debug.update(fakePhysics,[],[one,{...one,position:{x:5,y:0,z:0}}]);const replacement=line.geometry;expect(replacement).not.toBe(firstGeometry);expect(disposed).toHaveBeenCalledTimes(1);const replacementDisposed=vi.fn();replacement.addEventListener('dispose',replacementDisposed);debug.dispose();expect(replacementDisposed).toHaveBeenCalledTimes(1);now.mockRestore();
  });
});
