import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  buildVegetationCellIndex,
  cameraNeedsVegetationRecull,
  cellIntersectsHorizontalRadius,
  nearbyShadowKeepRadius,
  queryVegetationCells,
  shouldRenderTreeInCull,
} from '../../../src/rendering/vegetationSpatial';
import { Environment } from '../../../src/rendering/environment';

function installCanvasStub(): void {
  const ctx = {
    fillStyle: '#808080',
    strokeStyle: '#808080',
    lineWidth: 1,
    globalAlpha: 1,
    fillRect: () => {},
    strokeRect: () => {},
    clearRect: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    fill: () => {},
    stroke: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    getImageData: (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData: () => {},
    drawImage: () => {},
    createPattern: () => null,
    createImageData: (w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    measureText: () => ({ width: 20 }),
    fillText: () => {},
  };
  const makeCanvas = () => ({
    width: 64,
    height: 64,
    style: {},
    getContext: () => ctx,
  });
  vi.stubGlobal('document', {
    createElement: (tag: string) => (tag === 'canvas' ? makeCanvas() : { style: {} }),
  });
}

function makeFakeTreeAsset(): THREE.Group {
  const root = new THREE.Group();
  for (const name of ['LOD0', 'LOD1', 'LOD2']) {
    const lod = new THREE.Group();
    lod.name = name;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, 1, 0, 0, 0, 2, 0,
      0, 3, 0, 1, 3, 0, 0, 5, 0,
    ], 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute([
      0, 0, 1, 0, 0, 1, 0, 0, 1,
      0, 0, 1, 0, 0, 1, 0, 0, 1,
    ], 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute([
      0, 0, 1, 0, 0, 1,
      0, 0, 1, 0, 0, 1,
    ], 2));
    geom.addGroup(0, 3, 0);
    geom.addGroup(3, 3, 1);
    const bark = new THREE.MeshStandardMaterial({ color: 0x5c432e });
    bark.name = 'Tideland furrowed bark';
    const leaf = new THREE.MeshStandardMaterial({ color: 0x3b6332 });
    leaf.name = 'Tideland leaf cluster';
    const mesh = new THREE.Mesh(geom, [bark, leaf]);
    mesh.name = `${name}_mesh`;
    lod.add(mesh);
    root.add(lod);
  }
  return root;
}

describe('RB-1 ordinary-world vegetation correctness', () => {
  beforeEach(() => installCanvasStub());
  afterEach(() => vi.unstubAllGlobals());

  it('invalidates the cull timer immediately on rapid camera rotation, movement or FOV change', () => {
    const lastPos = new THREE.Vector3(0, 5, 0);
    const lastDir = new THREE.Vector3(0, 0, -1);
    expect(cameraNeedsVegetationRecull(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, 0, -1), 60, lastPos, lastDir, 60)).toBe(false);
    // 180-degree immediate flip
    expect(cameraNeedsVegetationRecull(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, 0, 1), 60, lastPos, lastDir, 60)).toBe(true);
    // Slight turn (~12 deg -> dot ~ 0.978 < 0.99)
    const turned = new THREE.Vector3(Math.sin(0.21), 0, -Math.cos(0.21)).normalize();
    expect(cameraNeedsVegetationRecull(new THREE.Vector3(0, 5, 0), turned, 60, lastPos, lastDir, 60)).toBe(true);
    // Displacement > 4 m
    expect(cameraNeedsVegetationRecull(new THREE.Vector3(5, 5, 0), lastDir, 60, lastPos, lastDir, 60)).toBe(true);
    // FOV zoom change
    expect(cameraNeedsVegetationRecull(lastPos, lastDir, 75, lastPos, lastDir, 60)).toBe(true);
  });

  it('retains a 360-degree near shadow-caster keep radius and always keeps falling trees visible', () => {
    expect(nearbyShadowKeepRadius(520, 72, true)).toBe(80);
    expect(nearbyShadowKeepRadius(520, 110, true)).toBe(118);
    expect(nearbyShadowKeepRadius(60, 72, true)).toBe(60);
    expect(nearbyShadowKeepRadius(520, 72, false)).toBe(28);

    expect(shouldRenderTreeInCull(60 * 60, 520 * 520, 80 * 80, false, true, false)).toBe(true);
    expect(shouldRenderTreeInCull(120 * 120, 520 * 520, 80 * 80, false, true, false)).toBe(false);
    expect(shouldRenderTreeInCull(700 * 700, 520 * 520, 80 * 80, false, false, true)).toBe(true);

    const cells = buildVegetationCellIndex([{ x: 0, z: 30, value: 'behind' }], 16);
    const matches = queryVegetationCells(cells, 0, 0, 520, 16, (cell) => cellIntersectsHorizontalRadius(cell, 0, 0, 80, 16));
    expect(matches).toEqual(['behind']);
  });

  it('handles 180-degree camera turn immediately, keeps nearby behind-camera shadows, and preserves falling & neighbor instance ownership', () => {
    const scene = new THREE.Scene();
    const env = new Environment(scene, 731942, 5, false, 6);
    try {
      const models: Record<string, THREE.Object3D> = {};
      for (const id of ['broadleaf_a', 'broadleaf_b', 'broadleaf_c', 'conifer_a', 'conifer_b', 'conifer_c', 'alpine_conifer', 'marsh_tree', 'coastal_tree', 'palm_tree_a']) {
        models[id] = makeFakeTreeAsset();
      }
      const integrated = env.useGeneratedTreeModels(models);
      expect(integrated).toBeGreaterThan(0);

      const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1500);
      // Pick a real tree at medium distance (> 110m so outside the 88m shadow ring) to test frustum culling + 180 flip
      const batches = (env as unknown as { treeBatches: { species: number; lodMeshes: { trunks: THREE.InstancedMesh; crowns: THREE.InstancedMesh }[]; instances: { id: string; x: number; y: number; z: number; active: boolean; visible: boolean; lod: number; renderIndex: number; matrix: THREE.Matrix4 }[] }[] }).treeBatches;
      const denseBatch = [...batches].sort((a, b) => b.instances.length - a.instances.length)[0]!;
      expect(denseBatch.instances.length).toBeGreaterThan(5);

      const origin = env.spawn;
      // Find a tree in denseBatch > 115m and < 320m away
      const farTree = denseBatch.instances.find((t) => {
        const d = Math.hypot(t.x - origin.x, t.z - origin.z);
        return d > 115 && d < 320;
      });
      expect(farTree).toBeDefined();
      const assertMatrixClose = (actual: THREE.Matrix4, expected: THREE.Matrix4) => {
        for (let i = 0; i < 16; i++) expect(actual.elements[i]).toBeCloseTo(expected.elements[i]!, 4);
      };
      // Find a near tree in denseBatch
      const nearTarget = denseBatch.instances.find((t) => Math.hypot(t.x - origin.x, t.z - origin.z) < 85) ?? denseBatch.instances[0]!;
      const neighbor = denseBatch.instances.find((t) => t.id !== nearTarget.id)!;

      // Teleport near `nearTarget` so a neighbor can also exist nearby
      camera.position.set(nearTarget.x + 12, nearTarget.y + 4, nearTarget.z + 12);
      // Face AWAY from nearTarget & neighbor
      const awayX = nearTarget.x + 24;
      const awayZ = nearTarget.z + 24;
      camera.lookAt(awayX, nearTarget.y + 4, awayZ);
      camera.updateMatrixWorld(true);
      env.update(0.016, 10, camera.position, camera.fov, camera);

      // RB-1 (off-screen shadow caster): even though camera looks away from nearTarget (~17m behind),
      // nearTarget stays visible within nearKeepRadius!
      expect(nearTarget.visible).toBe(true);
      expect(nearTarget.renderIndex).toBeGreaterThanOrEqual(0);

      // Now position camera so `farTree` (~180m away) is behind camera, then wait dt=0.05 (< 280ms),
      // rotate 180 deg toward `farTree` with small dt=0.016 -> farTree must appear IMMEDIATELY on that frame!
      if (farTree) {
        camera.position.set(origin.x, origin.y + 5, origin.z);
        camera.lookAt(origin.x - (farTree.x - origin.x), origin.y + 5, origin.z - (farTree.z - origin.z));
        camera.updateMatrixWorld(true);
        env.update(0.05, 10, camera.position, camera.fov, camera);
        expect(farTree.visible).toBe(false);

        // Rapid 180-degree turn toward farTree with small dt=0.016 (no 280ms delay!)
        camera.lookAt(farTree.x, farTree.y + 4, farTree.z);
        camera.updateMatrixWorld(true);
        env.update(0.016, 10, camera.position, camera.fov, camera);
        expect(farTree.visible).toBe(true);
      }

      // Now test falling-tree instance ownership & neighbor preservation under rapid camera rotations
      const instancesMap = (env as unknown as { instances: Map<string, { mesh: THREE.InstancedMesh; index: number; matrix: THREE.Matrix4 }[]> }).instances;
      const node = env.nodes.find((n) => n.id === nearTarget.id)!;
      camera.position.set(nearTarget.x, nearTarget.y + 5, nearTarget.z + 14);
      camera.lookAt(nearTarget.x, nearTarget.y + 3, nearTarget.z);
      camera.updateMatrixWorld(true);
      env.update(0.016, 10, camera.position, camera.fov, camera);

      const expectedNeighborMatrix = neighbor.matrix.clone();
      const recordedFallLod = nearTarget.lod;
      env.fallTree(node.id, { x: camera.position.x, y: camera.position.y, z: camera.position.z });

      // Spin 180 degrees away mid-fall and also move camera 200m away (far beyond nearKeepRadius AND at different LOD boundary!)
      camera.position.set(nearTarget.x, nearTarget.y + 10, nearTarget.z + 240);
      camera.lookAt(nearTarget.x, nearTarget.y + 10, nearTarget.z + 400);
      camera.updateMatrixWorld(true);
      env.update(0.6, 10, camera.position, camera.fov, camera);

      // Falling tree must stay visible in its original LOD and never steal or get stolen by another index!
      const fallDiag = env.fallingTreeDiagnostics;
      expect(fallDiag.fallingTrees).toBe(1);
      expect(fallDiag.activeFalls[0]!.total).toBeCloseTo(3.25, 4);
      expect(fallDiag.activeFalls[0]!.elapsed).toBeCloseTo(0.6, 4);
      expect(fallDiag.activeFalls[0]!.remaining).toBeCloseTo(2.65, 4);
      expect(fallDiag.activeFalls[0]!.visible).toBe(true);
      expect(nearTarget.visible).toBe(true);
      expect(nearTarget.lod).toBe(recordedFallLod);
      expect(nearTarget.renderIndex).toBeGreaterThanOrEqual(0);
      const targetRefs = instancesMap.get(nearTarget.id)!;
      expect(targetRefs[0]!.index).toBe(nearTarget.renderIndex);

      if (neighbor.visible) {
        expect(neighbor.renderIndex).not.toBe(nearTarget.renderIndex);
        const neighborMesh = denseBatch.lodMeshes[neighbor.lod]!.trunks;
        const actualNeighborMat = new THREE.Matrix4();
        neighborMesh.getMatrixAt(neighbor.renderIndex, actualNeighborMat);
        assertMatrixClose(actualNeighborMat, expectedNeighborMatrix);
      }

      // Advance past total fall duration (1.18 + 1.35 + 0.72 = 3.25s)
      env.update(3.0, 10, camera.position, camera.fov, camera);
      env.update(0.016, 10, camera.position, camera.fov, camera);
      expect(env.fallingTreeCount).toBe(0);
      expect(nearTarget.visible).toBe(false);
      expect(nearTarget.active).toBe(false);

      // Verify neighbor still has its untouched transform if visible after compaction
      camera.position.set(neighbor.x, neighbor.y + 4, neighbor.z + 12);
      camera.lookAt(neighbor.x, neighbor.y + 3, neighbor.z);
      camera.updateMatrixWorld(true);
      env.update(0.016, 10, camera.position, camera.fov, camera);
      expect(neighbor.visible).toBe(true);
      const afterNeighborMat = new THREE.Matrix4();
      denseBatch.lodMeshes[neighbor.lod]!.trunks.getMatrixAt(neighbor.renderIndex, afterNeighborMat);
      assertMatrixClose(afterNeighborMat, expectedNeighborMatrix);

      // Verify syncNodes depletion on an already-culled tree does not clobber any visible slot
      const second = denseBatch.instances.find((t) => t.id !== nearTarget.id && t.id !== neighbor.id && !t.visible) ?? denseBatch.instances.find((t) => t.id !== nearTarget.id && t.id !== neighbor.id)!;
      const beforeNeighborSlot = neighbor.renderIndex;
      env.syncNodes({ [second.id]: 0 });
      expect(second.active).toBe(false);
      expect(second.visible).toBe(false);
      expect(neighbor.visible).toBe(true);
      const safeNeighborMat = new THREE.Matrix4();
      denseBatch.lodMeshes[neighbor.lod]!.trunks.getMatrixAt(neighbor.renderIndex, safeNeighborMat);
      assertMatrixClose(safeNeighborMat, expectedNeighborMatrix);
      expect(beforeNeighborSlot).toBeGreaterThanOrEqual(0);

      // EX-3 isolation: CP07 diversity is never instantiated or enabled in ordinary worlds
      expect(env.developmentDiversityStats().available).toBe(false);
      expect(env.developmentDiversityStats().mode).toBe('original');

      // EX-4: candidate bark material applies across ALL generated-tree LOD meshes (LOD0, LOD1, LOD2)
      // and restores the exact original bark material per LOD on revert
      const origMaterialsByLod = denseBatch.lodMeshes.map((lod) => lod.trunks.material);
      const candidateBark = new THREE.MeshStandardMaterial({ color: 0x6b4f35 });
      const applied = env.setDevelopmentMaterialCandidate('pine-bark', candidateBark);
      expect(applied.barkInstances).toBeGreaterThan(0);
      for (const lod of denseBatch.lodMeshes) {
        expect(lod.trunks.material).toBe(candidateBark);
      }
      env.setDevelopmentMaterialCandidate('pine-bark', null);
      denseBatch.lodMeshes.forEach((lod, idx) => {
        expect(lod.trunks.material).toBe(origMaterialsByLod[idx]);
      });

      const testWorldRes = env.setTestWorldMaterialCandidates(new Map([['pine-bark', candidateBark]]));
      expect(testWorldRes.trunkInstances).toBeGreaterThan(0);
      for (const lod of denseBatch.lodMeshes) {
        expect(lod.trunks.material).toBe(candidateBark);
      }
      env.setTestWorldMaterialCandidates(new Map());
      denseBatch.lodMeshes.forEach((lod, idx) => {
        expect(lod.trunks.material).toBe(origMaterialsByLod[idx]);
      });
      candidateBark.dispose();
    } finally {
      env.dispose();
    }
  },15000);
});
