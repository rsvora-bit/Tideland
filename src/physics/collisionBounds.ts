import * as THREE from 'three';

export interface CollisionBounds {
  position: { x: number; y: number; z: number };
  halfExtents: { x: number; y: number; z: number };
  rotation?: number;
  shape?: 'cuboid'|'capsule';
  hulls?: readonly Float32Array[];
}

/** Stable trunk proxy based on the authored species scale and meter height. */
export function treeTrunkCollision(position: { x: number; y: number; z: number }, scale: number, species: number): CollisionBounds {
  const halfHeight = species === 5 ? 3.9 : species === 1 ? 4.65 : species === 4 ? 4.25 : species === 2 ? 6.55 : species === 3 ? 5.1 : 5.8;
  const radius = .45 * scale, height = halfHeight * scale;
  return {
    position: { x: position.x, y: position.y + height, z: position.z },
    halfExtents: { x: radius, y: height, z: radius },
  };
}

/** Revision-6 authored tree trunk proxies, kept independent from decorative branches and crowns. */
const TREE_ASSET_COLLISION_PROXIES = [
  { center: 5.8, halfHeight: 5.42, radius: .38 }, // conifer_a
  { center: 4.65, halfHeight: 4.27, radius: .38 }, // broadleaf_a
  { center: 6.55, halfHeight: 6.17, radius: .38 }, // conifer_b
  { center: 5.1, halfHeight: 4.72, radius: .38 }, // conifer_c
  { center: 4.25, halfHeight: 3.87, radius: .38 }, // broadleaf_c
  { center: 4.8, halfHeight: 4.46, radius: .34 }, // palm_tree_a
  { center: 4.2, halfHeight: 3.86, radius: .34 }, // alpine_conifer
  { center: 3.9, halfHeight: 3.52, radius: .38 }, // marsh_tree
  { center: 4.55, halfHeight: 4.17, radius: .38 }, // coastal_tree
  { center: 5.35, halfHeight: 4.97, radius: .38 }, // broadleaf_b
] as const;

export function treeAssetCollision(position: { x: number; y: number; z: number }, scale: number, species: number): CollisionBounds {
  const proxy = TREE_ASSET_COLLISION_PROXIES[species];
  if (!proxy) return treeTrunkCollision(position, scale, species);
  return {
    position: { x: position.x, y: position.y + proxy.center * scale, z: position.z },
    halfExtents: { x: proxy.radius * scale, y: proxy.halfHeight * scale, z: proxy.radius * scale },
    shape: 'capsule',
  };
}

/**
 * Production V4 trunks: median bark radius at 0.6-1.4 m of LOD0, measured from the GLB files (tests/unit/gameplay/v4-tree-collision.test.ts
 * checks every LOD). The proxies of the older models were boxes around roots and low branches, an invisible wall around most V4 trees.
 */
const V4_TREE_TRUNKS = [
  { radius: .26, height: 15.5 }, // spruce_a
  { radius: .27, height: 9.0 }, // oak_a
  { radius: .25, height: 14.0 }, // fir_a
  { radius: .30, height: 15.0 }, // pine_a
  { radius: .34, height: 12.0 }, // birch_a
  { radius: .19, height: 8.0 }, // palm_a
  { radius: .12, height: 5.4 }, // spruce_alpine
  { radius: .35, height: 10.0 }, // birch_b
  { radius: .23, height: 12.0 }, // pine_b
  { radius: .38, height: 14.0 }, // beech_a
  // Woods of world revision 9 (models-v5/woods and variants of the first set).
  { radius: .26, height: 10.0 }, // alder_a
  { radius: .21, height: 7.0 }, // alder_b
  { radius: .34, height: 3.0 }, // willow_a
  { radius: .48, height: 2.6 }, // willow_b
  { radius: .15, height: 2.4 }, // pine_dune
  { radius: .17, height: 4.0 }, // pine_wind
  { radius: .21, height: 13.0 }, // aspen_a
  { radius: .25, height: 3.6 }, // rowan_a
  { radius: .30, height: 9.0 }, // oak_b
  { radius: .21, height: 12.0 }, // spruce_b
] as const;

export function v4TreeCollision(position: { x: number; y: number; z: number }, scale: number, species: number): CollisionBounds {
  const trunk = V4_TREE_TRUNKS[species];
  if (!trunk) return treeAssetCollision(position, scale, species);
  const radius = trunk.radius * scale, half = trunk.height * scale / 2;
  // The capsule starts one radius below ground, so its full width is reached where the player walks.
  return { position: { x: position.x, y: position.y + half - radius, z: position.z }, halfExtents: { x: radius, y: half, z: radius }, shape: 'capsule' };
}

/** Exact tapered body of a fallen forest log (`fallenTrunkGeometry`, 2.4 m along Z) under its instance matrix; twig stubs stay passable. */
export function fallenLogCollision(matrix: THREE.Matrix4): CollisionBounds {
  const point = new THREE.Vector3(), box = new THREE.Box3(), hull = new Float32Array(2 * 8 * 3);
  for (let end = 0; end < 2; end++) for (let i = 0; i < 8; i++) {
    const angle = i / 8 * Math.PI * 2, radius = end ? .14 : .195;
    point.set(Math.cos(angle) * radius, Math.sin(angle) * radius + end * .02, end ? 1.27 : -1.27).applyMatrix4(matrix); box.expandByPoint(point); point.toArray(hull, (end * 8 + i) * 3);
  }
  const center = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).multiplyScalar(.5);
  return { position: { x: center.x, y: center.y, z: center.z }, halfExtents: { x: half.x, y: half.y, z: half.z }, hulls: [hull] };
}

/** Convert a world-space visual bound into a conservative, axis-aligned proxy. */
export function collisionBoundsFromBox(box: THREE.Box3, padding = 0.06): CollisionBounds {
  const center = box.getCenter(new THREE.Vector3());
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  return {
    position: { x: center.x, y: center.y, z: center.z },
    halfExtents: {
      x: Math.max(0.05, half.x + padding),
      y: Math.max(0.05, half.y + padding),
      z: Math.max(0.05, half.z + padding),
    },
  };
}

/** Enclose several authored render LODs in one stable physical proxy. */
export function collisionBoundsFromLodObjects(levels:readonly THREE.Object3D[],padding=.06):CollisionBounds|null{
  const bounds=new THREE.Box3().makeEmpty();for(const level of levels){level.updateWorldMatrix(true,true);bounds.union(new THREE.Box3().setFromObject(level,true));}
  return bounds.isEmpty()?null:collisionBoundsFromBox(bounds,padding);
}

/** Enclose every LOD in its shared parent space, preserving the asset's yaw instead of inflating a rotated model into a world AABB. */
export function collisionBoundsFromLodObjectsOriented(levels:readonly THREE.Object3D[],padding=.06):CollisionBounds|null{
  if(!levels.length)return null;
  const root=levels[0]!.parent??levels[0]!;root.updateWorldMatrix(true,true);const inverseRoot=root.matrixWorld.clone().invert(),bounds=new THREE.Box3().makeEmpty();
  for(const level of levels){level.updateWorldMatrix(true,true);level.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const geometry=object.geometry;if(!geometry.boundingBox)geometry.computeBoundingBox();if(geometry.boundingBox)bounds.union(new THREE.Box3().copy(geometry.boundingBox).applyMatrix4(inverseRoot.clone().multiply(object.matrixWorld)));});}
  return bounds.isEmpty()?null:collisionBoundsFromLocalBox(bounds,root.matrixWorld,padding);
}

/** Build a yaw-oriented proxy from upright local bounds and their instance transform. */
export function collisionBoundsFromLocalBox(bounds:THREE.Box3,transform:THREE.Matrix4,padding=.06):CollisionBounds {
  const worldBounds=new THREE.Box3().copy(bounds).applyMatrix4(transform),localCenter=bounds.getCenter(new THREE.Vector3()),center=localCenter.clone().applyMatrix4(transform),position=new THREE.Vector3(),quaternion=new THREE.Quaternion(),scale=new THREE.Vector3();
  transform.decompose(position,quaternion,scale);const rotation=new THREE.Euler().setFromQuaternion(quaternion,'YXZ').y,c=Math.cos(rotation),s=Math.sin(rotation),half=new THREE.Vector3();
  // Project the transformed local bounds onto the collider's yaw axes. This
  // keeps tilted/rotated rocks enclosed without the oversized world AABB that
  // blocks empty space around their visible silhouette.
  for(let corner=0;corner<8;corner++){
    const point=new THREE.Vector3(corner&1?bounds.max.x:bounds.min.x,corner&2?bounds.max.y:bounds.min.y,corner&4?bounds.max.z:bounds.min.z).applyMatrix4(transform),dx=point.x-center.x,dz=point.z-center.z;
    half.x=Math.max(half.x,Math.abs(dx*c-dz*s));half.z=Math.max(half.z,Math.abs(dx*s+dz*c));
  }
  const verticalCenter=(worldBounds.min.y+worldBounds.max.y)*.5,verticalHalf=(worldBounds.max.y-worldBounds.min.y)*.5;
  return {position:{x:center.x,y:verticalCenter,z:center.z},halfExtents:{x:Math.max(.05,half.x+padding),y:Math.max(.05,verticalHalf+padding),z:Math.max(.05,half.z+padding)},rotation};
}

/** Build a stable proxy around the union of several visual LOD bounds. */
export function collisionBoundsFromGeometries(geometries:readonly THREE.BufferGeometry[],transform:THREE.Matrix4,padding=.06):CollisionBounds {
  const bounds=new THREE.Box3().makeEmpty();
  for(const geometry of geometries){if(!geometry.boundingBox)geometry.computeBoundingBox();if(geometry.boundingBox)bounds.union(geometry.boundingBox);}
  return collisionBoundsFromLocalBox(bounds,transform,padding);
}

/** Build a yaw-oriented proxy from upright local geometry and its instance transform. */
export function collisionBoundsFromGeometry(geometry: THREE.BufferGeometry, transform: THREE.Matrix4, padding = 0.06): CollisionBounds {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return collisionBoundsFromLocalBox(geometry.boundingBox!,transform,padding);
}

/** Two thin side walls for a long, open hull, derived from its authored bounds. */
export function longHullSideCollisions(box: THREE.Box3, thickness = 0.12, inset = 0.10): CollisionBounds[] {
  const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),halfLength=Math.max(.05,size.x*.5-inset),halfHeight=Math.max(.05,size.y*.5-inset),halfThickness=Math.max(.05,thickness);
  return [box.min.z+halfThickness,box.max.z-halfThickness].map(z=>({
    position:{x:center.x,y:center.y,z},
    halfExtents:{x:halfLength,y:halfHeight,z:halfThickness},
  }));
}

/** Keep open-hull side collision stable when authored render LODs extend beyond LOD0. */
export function longHullSideCollisionsFromLods(levels:readonly THREE.Object3D[],thickness=.12,inset=.10):CollisionBounds[]{
  const bounds=new THREE.Box3().makeEmpty();
  for(const level of levels){level.updateWorldMatrix(true,true);bounds.union(new THREE.Box3().setFromObject(level,true));}
  return bounds.isEmpty()?[]:longHullSideCollisions(bounds,thickness,inset);
}

/** Measure all rendered child meshes after their complete world transform. */
export function collisionBoundsFromObject(object: THREE.Object3D, padding = 0.06): CollisionBounds {
  object.updateWorldMatrix(true, true);
  return collisionBoundsFromBox(new THREE.Box3().setFromObject(object, true), padding);
}
