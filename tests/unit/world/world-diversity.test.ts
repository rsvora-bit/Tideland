// @ts-expect-error -- tsconfig omits @types/node; vitest executes under Node 22.
import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildDiversityScatterPlan, disposeObject3DResources, selectSingleLandmarkLod, WorldDiversityLayer } from '../../../src/rendering/worldDiversity';
import type { ClimateSample } from '../../../src/terrain/island';

const mockClimate = (x: number, _z: number, h: number): ClimateSample => ({
  temperature: h > 16 ? 0.18 : 0.62,
  moisture: x > 0 ? 0.72 : 0.3,
  continentalness: 0.6,
});

describe('CP07 reversible world diversity layer', () => {
  it('scatters deterministic biome flora and coastal/alpine landmarks while clearing roads, spawn, and POIs', () => {
    const query = {
      seed: 731942,
      terrainSize: 320,
      developmentIsland: true,
      spawn: { x: 0, y: 8, z: 0 },
      heightAt: (x: number, z: number) => {
        const r = Math.hypot(x, z);
        if (r > 120) return 1.8;
        if (x < -40 && z < -40) return 22;
        return 8;
      },
      slopeAt: (x: number, z: number) => (x < -40 && z < -40 ? 0.35 : 0.12),
      noiseAt: () => 0.5,
      climateAtSample: mockClimate,
      roadClear: (x: number) => Math.abs(x - 10) > 5,
      poiPositions: [{ x: 40, y: 8, z: 40 }],
    };

    const a = buildDiversityScatterPlan(query);
    const b = buildDiversityScatterPlan(query);
    expect(a).toEqual(b);

    const all = [...Object.values(a.flora).flat(), ...Object.values(a.landmarks).flat()];
    expect(all.length).toBeGreaterThan(25);
    for (const p of all) {
      expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(16);
      expect(Math.abs(p.x - 10)).toBeGreaterThan(5);
      expect(Math.hypot(p.x - 40, p.z - 40)).toBeGreaterThanOrEqual(13);
    }
    expect(a.landmarks.coastal_boulder_a.length + a.landmarks.driftwood_a.length).toBeGreaterThan(0);
    expect(a.landmarks.alpine_rock.length + a.landmarks.cliff_slab_a.length).toBeGreaterThan(0);
  });

  it('defaults to hidden Original mode, switches cleanly to Candidate, and disposes owned resources', () => {
    const plan = {
      flora: {
        celandine_01: [{ x: 25, y: 6, z: 25, rotation: 0, scale: 1, biome: 'forest' as const }],
        shrub_01: [],
        shrub_02: [],
        searsia_lucida: [],
        grass_medium_01: [],
      },
      landmarks: {
        coastal_boulder_a: [{ x: 110, y: 2, z: 10, rotation: 0, scale: 1, biome: 'coast' as const }],
        driftwood_a: [],
        alpine_rock: [],
        cliff_slab_a: [],
      },
    };
    const layer = new WorldDiversityLayer(plan);
    const floraMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    floraMesh.name = 'LOD2';
    const rockMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());

    layer.addFloraAsset('celandine_01', floraMesh, m => m);
    layer.addLandmarkAsset('coastal_boulder_a', rockMesh, m => m);

    expect(layer.group.visible).toBe(false);
    expect(layer.stats().mode).toBe('original');
    expect(layer.stats().drawCalls).toBe(0);

    const active = layer.setMode('candidate');
    expect(layer.group.visible).toBe(true);
    expect(active.available).toBe(true);
    expect(active.understoryInstances).toBe(1);
    expect(active.landmarkInstances).toBe(1);
    expect(active.biomesCovered).toEqual(['coast', 'forest']);
    expect(active.drawCalls).toBe(2);

    const restored = layer.setMode('original');
    expect(layer.group.visible).toBe(false);
    expect(restored.drawCalls).toBe(0);

    layer.dispose();
    // Idempotent second dispose must be a clean no-op
    layer.dispose();
    (floraMesh.geometry as THREE.BufferGeometry).dispose();
    (floraMesh.material as THREE.Material).dispose();
    (rockMesh.geometry as THREE.BufferGeometry).dispose();
    (rockMesh.material as THREE.Material).dispose();
  });

  it('selects only one LOD for multi-LOD landmarks and separates logical placements from material sub-batches (EX-1)', () => {
    const plan = {
      flora: {
        celandine_01: [
          { x: 10, y: 5, z: 10, rotation: 0, scale: 1, biome: 'forest' as const },
          { x: 14, y: 5, z: 12, rotation: 0, scale: 1, biome: 'forest' as const },
        ],
        shrub_01: [],
        shrub_02: [],
        searsia_lucida: [],
        grass_medium_01: [],
      },
      landmarks: {
        coastal_boulder_a: [
          { x: 90, y: 2, z: 10, rotation: 0, scale: 1, biome: 'coast' as const },
          { x: 94, y: 2, z: 14, rotation: 0, scale: 1, biome: 'coast' as const },
          { x: 98, y: 2, z: 18, rotation: 0, scale: 1, biome: 'coast' as const },
        ],
        driftwood_a: [],
        alpine_rock: [],
        cliff_slab_a: [],
      },
    };
    const landmarkAsset = new THREE.Group();
    const lod0 = new THREE.Group(); lod0.name = 'LOD0';
    const lod1 = new THREE.Group(); lod1.name = 'LOD1';
    const lod2 = new THREE.Group(); lod2.name = 'LOD2';
    const matA = new THREE.MeshStandardMaterial({ color: 0x888888 });
    const matB = new THREE.MeshStandardMaterial({ color: 0x557744 });
    const lod0Geo = new THREE.BoxGeometry(2, 2, 2); // 12 tris
    const lod1GeoA = new THREE.BoxGeometry(1, 1, 1); // 12 tris
    const lod1GeoB = new THREE.PlaneGeometry(1, 1); // 2 tris
    const lod2Geo = new THREE.PlaneGeometry(1, 1); // 2 tris
    lod0.add(new THREE.Mesh(lod0Geo, matA));
    lod1.add(new THREE.Mesh(lod1GeoA, matA), new THREE.Mesh(lod1GeoB, matB));
    lod2.add(new THREE.Mesh(lod2Geo, matA));
    landmarkAsset.add(lod0, lod1, lod2);

    const floraAsset = new THREE.Group();
    const floraLod3 = new THREE.Group(); floraLod3.name = 'LOD3';
    floraLod3.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matA), new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matB));
    floraAsset.add(floraLod3);

    const layer = new WorldDiversityLayer(plan);
    layer.addFloraAsset('celandine_01', floraAsset, m => m);
    layer.addLandmarkAsset('coastal_boulder_a', landmarkAsset, m => m);
    // Duplicate install must be ignored cleanly
    layer.addLandmarkAsset('coastal_boulder_a', landmarkAsset, m => m);

    const stats = layer.setMode('candidate');
    // Logical placements: 2 flora + 3 landmarks
    expect(stats.understoryInstances).toBe(2);
    expect(stats.landmarkInstances).toBe(3);
    // Material sub-batches: 2 materials * 2 flora = 4 sub-instances, 2 materials * 3 landmarks = 6 sub-instances
    expect(stats.understorySubInstances).toBe(4);
    expect(stats.landmarkSubInstances).toBe(6);
    expect(stats.materialBatches).toBe(4);
    expect(stats.drawCalls).toBe(4);
    // Landmark only uses LOD1 (12 + 2 = 14 tris * 3 = 42 tris), NOT LOD0+LOD1+LOD2 stacked!
    expect(stats.triangles).toBe(2 * (12 + 2) + 3 * (12 + 2));

    layer.dispose();
    lod0Geo.dispose(); lod1GeoA.dispose(); lod1GeoB.dispose(); lod2Geo.dispose();
    matA.dispose(); matB.dispose();
    floraAsset.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  });

  it('disposes all mixed/incompatible temporary geometries once and survives prepareMaterial failure or post-dispose calls (EX-2)', () => {
    const plan = {
      flora: {
        celandine_01: [{ x: 10, y: 5, z: 10, rotation: 0, scale: 1, biome: 'forest' as const }],
        shrub_01: [],
        shrub_02: [],
        searsia_lucida: [],
        grass_medium_01: [],
      },
      landmarks: { coastal_boulder_a: [], driftwood_a: [], alpine_rock: [], cliff_slab_a: [] },
    };
    const sharedMat = new THREE.MeshStandardMaterial();
    const indexedGeo = new THREE.BoxGeometry(1, 1, 1); // indexed
    const nonIndexedGeo = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); // non-indexed
    const extraAttrGeo = nonIndexedGeo.clone();
    extraAttrGeo.setAttribute('customExtra', new THREE.Float32BufferAttribute(new Float32Array(extraAttrGeo.getAttribute('position').count), 1));

    const clones: THREE.BufferGeometry[] = [];
    const origIndexedClone = indexedGeo.clone.bind(indexedGeo);
    const origNonIndexedClone = nonIndexedGeo.clone.bind(nonIndexedGeo);
    const trackClone = <T extends THREE.BufferGeometry>(fn: () => T) => (): T => {
      const g = fn();
      vi.spyOn(g as THREE.BufferGeometry, 'dispose');
      clones.push(g);
      return g;
    };
    vi.spyOn(indexedGeo, 'clone').mockImplementation(trackClone(() => origIndexedClone() as THREE.BoxGeometry));
    vi.spyOn(nonIndexedGeo, 'clone').mockImplementation(trackClone(origNonIndexedClone));

    const group = new THREE.Group();
    group.add(new THREE.Mesh(indexedGeo, sharedMat), new THREE.Mesh(nonIndexedGeo, sharedMat), new THREE.Mesh(extraAttrGeo, sharedMat));

    const layer = new WorldDiversityLayer(plan);
    layer.addFloraAsset('celandine_01', group, m => m);
    // Wait until merged: every cloned temporary geometry must be disposed exactly once!
    for (const cloned of clones) {
      expect(vi.mocked(cloned.dispose)).toHaveBeenCalledTimes(1);
    }

    // Error during prepareMaterial on a fresh layer must leave zero dangling batches and not leak
    const failingLayer = new WorldDiversityLayer(plan);
    expect(() => failingLayer.addFloraAsset('shrub_01', group, () => {
      throw new Error('prepareMaterial failure');
    })).not.toThrow(); // wait: shrub_01 has 0 placements, test celandine_01!
    expect(() => failingLayer.addFloraAsset('celandine_01', group, () => {
      throw new Error('prepareMaterial failure');
    })).toThrow(/prepareMaterial failure/);
    expect(failingLayer.stats().available).toBe(false);

    layer.dispose();
    // Double dispose and post-dispose calls must stay clean and not double-dispose
    layer.dispose();
    expect(layer.addFloraAsset('celandine_01', group, m => m)).toBe(0);
    expect(layer.setMode('candidate').available).toBe(false);
    failingLayer.dispose();

    indexedGeo.dispose();
    nonIndexedGeo.dispose();
    extraAttrGeo.dispose();
    sharedMat.dispose();
  });

  it('culls out-of-frustum and distant CP07 diversity placements via spatial cells (EX-3)', () => {
    const plan = {
      flora: {
        celandine_01: [
          { x: 0, y: 4, z: -35, rotation: 0, scale: 1, biome: 'forest' as const },
          { x: 0, y: 4, z: 90, rotation: 0, scale: 1, biome: 'forest' as const },
          { x: 0, y: 4, z: -260, rotation: 0, scale: 1, biome: 'forest' as const },
        ],
        shrub_01: [],
        shrub_02: [],
        searsia_lucida: [
          { x: 0, y: 2, z: -20, rotation: 0, scale: 1, biome: 'coast' as const },
          { x: 0, y: 2, z: -220, rotation: 0, scale: 1, biome: 'coast' as const },
        ],
        grass_medium_01: [],
      },
      landmarks: { coastal_boulder_a: [], driftwood_a: [], alpine_rock: [], cliff_slab_a: [] },
    };
    const mat = new THREE.MeshStandardMaterial();
    const box = new THREE.BoxGeometry(1, 1, 1);
    const mesh = new THREE.Mesh(box, mat);
    const layer = new WorldDiversityLayer(plan);
    layer.addFloraAsset('celandine_01', mesh, m => m);
    layer.addFloraAsset('searsia_lucida', mesh, m => m);
    layer.setMode('candidate');

    const camera = new THREE.PerspectiveCamera(60, 1.5, 0.1, 1000);
    camera.position.set(0, 6, 0);
    camera.lookAt(0, 4, -30);
    camera.updateMatrixWorld(true);
    layer.update(camera.position, camera.fov, camera, 'high');

    const stats = layer.stats();
    expect(stats.understoryInstances).toBe(2); // z=-35 (in view) and searsia z=-20 (in view + within 24m keep ring)
    expect(stats.biomesCovered).toEqual(['coast', 'forest']);

    // Turn 180 deg toward z=+90 -> z=-35 culls out, z=+90 enters, searsia at z=-20 stays via 24m near ring!
    camera.lookAt(0, 4, 90);
    camera.updateMatrixWorld(true);
    layer.update(camera.position, camera.fov, camera, 'high');
    expect(layer.stats().understoryInstances).toBe(2);

    // Move camera away beyond 24m from searsia (-20) while facing +z -> only z=+90 remains!
    camera.position.set(0, 6, 30);
    camera.lookAt(0, 4, 90);
    camera.updateMatrixWorld(true);
    layer.update(camera.position, camera.fov, camera, 'high');
    expect(layer.stats().understoryInstances).toBe(1);

    layer.dispose();
    box.dispose();
    mat.dispose();
  });

  it('verifies actual binary landmark GLBs select LOD1 with exact primitive and triangle counts and rejects ambiguous multi-LOD fallbacks (EX-1)', () => {
    const expected = {
      coastal_boulder_a: { prims: 3, tris: 50 },
      driftwood_a: { prims: 3, tris: 148 },
      alpine_rock: { prims: 3, tris: 50 },
      cliff_slab_a: { prims: 3, tris: 98 },
    } as const;

    for (const [name, spec] of Object.entries(expected)) {
      const buf = fs.readFileSync(`public/assets/world/${name}.glb`);
      const jsonLen = buf.readUInt32LE(12);
      const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
        nodes: { name?: string; mesh?: number; children?: number[] }[];
        meshes: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
        accessors: { count: number }[];
      };

      const buildNode = (idx: number): THREE.Object3D => {
        const nd = gltf.nodes[idx]!;
        const group = new THREE.Group();
        group.name = nd.name ?? `node_${idx}`;
        if (nd.mesh !== undefined) {
          for (const prim of gltf.meshes[nd.mesh]!.primitives) {
            const acc = prim.indices !== undefined ? gltf.accessors[prim.indices]! : gltf.accessors[prim.attributes.POSITION]!;
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(acc.count * 3), 3));
            const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial());
            group.add(mesh);
          }
        }
        for (const childIdx of nd.children ?? []) group.add(buildNode(childIdx));
        return group;
      };

      const root = new THREE.Group();
      gltf.nodes.forEach((n, idx) => {
        if (/^LOD\d+$/.test(n.name ?? '')) root.add(buildNode(idx));
      });
      const selected = selectSingleLandmarkLod(root);
      expect(selected.name, `${name} must select LOD1`).toBe('LOD1');
      let prims = 0;
      let tris = 0;
      selected.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          prims++;
          tris += obj.geometry.getAttribute('position').count / 3;
        }
      });
      expect(prims, `${name} LOD1 primitive count`).toBe(spec.prims);
      expect(tris, `${name} LOD1 triangle count`).toBe(spec.tris);
      disposeObject3DResources(root, true);
    }

    // Ambiguous multi-LOD group lacking LOD1/LOD0 must throw instead of rendering all LODs.
    const ambiguous = new THREE.Group();
    const l2 = new THREE.Group(); l2.name = 'LOD2';
    const l3 = new THREE.Group(); l3.name = 'LOD3';
    ambiguous.add(l2, l3);
    expect(() => selectSingleLandmarkLod(ambiguous)).toThrow(/Ambiguous landmark LOD/);
  });

  it('does not claim or double-dispose shared alpha-coverage textures and frees untransferred GLTF textures (EX-2)', () => {
    const plan = {
      flora: {
        celandine_01: [{ x: 10, y: 5, z: 10, rotation: 0, scale: 1, biome: 'forest' as const }],
        shrub_01: [],
        shrub_02: [],
        searsia_lucida: [],
        grass_medium_01: [],
      },
      landmarks: { coastal_boulder_a: [], driftwood_a: [], alpine_rock: [], cliff_slab_a: [] },
    };

    const sharedCoverage = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    sharedCoverage.userData.tidelandSharedAlphaCoverage = true;
    const sharedDispose = vi.spyOn(sharedCoverage, 'dispose');

    const unusedLodTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const unusedDispose = vi.spyOn(unusedLodTex, 'dispose');

    const ownedTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const ownedDispose = vi.spyOn(ownedTex, 'dispose');

    const root = new THREE.Group();
    const lod0 = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: unusedLodTex }));
    lod0.name = 'LOD0';
    const lod3 = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: ownedTex }));
    lod3.name = 'LOD3';
    root.add(lod0, lod3);

    const layer = new WorldDiversityLayer(plan);
    layer.addFloraAsset('celandine_01', root, mat => {
      mat.map = sharedCoverage;
      return mat;
    });
    expect(layer.ownedTextureUuids().size).toBe(0);

    // Disposing the source GLTF retaining active textures must free unusedLodTex + ownedTex (replaced), keep sharedCoverage alive.
    disposeObject3DResources(root, layer.ownedTextureUuids());
    expect(unusedDispose).toHaveBeenCalledTimes(1);
    expect(ownedDispose).toHaveBeenCalledTimes(1);
    expect(sharedDispose).not.toHaveBeenCalled();

    // Disposing the diversity layer must NOT dispose the environment-owned shared coverage texture.
    layer.dispose();
    expect(sharedDispose).not.toHaveBeenCalled();
    sharedCoverage.dispose();
  });
});
