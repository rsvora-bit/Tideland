import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  TREE_IMPOSTOR_SPEC,
  TreeImpostorLayer,
  impostorCellUv,
  resolveImpostorHysteresis,
  selectImpostorViewIndex,
} from '../../../src/rendering/impostorBillboard';

describe('CP03 Development Island tree impostor billboard layer', () => {
  it('enforces 26 m enter / 22 m exit hysteresis cleanly', () => {
    expect(resolveImpostorHysteresis(false, 18)).toBe(false);
    expect(resolveImpostorHysteresis(false, 25.9)).toBe(false);
    expect(resolveImpostorHysteresis(false, 26)).toBe(true);
    expect(resolveImpostorHysteresis(true, 24)).toBe(true);
    expect(resolveImpostorHysteresis(true, 22.1)).toBe(true);
    expect(resolveImpostorHysteresis(true, 22)).toBe(false);
    expect(resolveImpostorHysteresis(false, -1)).toBe(false);
  });

  it('selects deterministic 45-degree azimuth views relative to instance rotation', () => {
    expect(selectImpostorViewIndex(0, 0, 0, 0, 10)).toBe(0);
    expect(selectImpostorViewIndex(0, 0, 0, 10, 0)).toBe(2);
    expect(selectImpostorViewIndex(0, 0, 0, 0, -10)).toBe(4);
    expect(selectImpostorViewIndex(0, 0, 0, -10, 0)).toBe(6);
    expect(selectImpostorViewIndex(0, 0, Math.PI / 2, 10, 0)).toBe(0);
  });

  it('keeps padded atlas UV sampling strictly inside the target cell interior', () => {
    for (let view = 0; view < TREE_IMPOSTOR_SPEC.viewCount; view++) {
      const col = view % 4;
      const row = 1 - Math.floor(view / 4);
      const min = impostorCellUv(view, 0, 0);
      const max = impostorCellUv(view, 1, 1);
      expect(min.u).toBeGreaterThan(col / 4);
      expect(max.u).toBeLessThan((col + 1) / 4);
      expect(min.v).toBeGreaterThan(row / 2);
      expect(max.v).toBeLessThan((row + 1) / 2);
    }
  });

  it('builds a single InstancedMesh draw call and tracks its textures for disposal', () => {
    const albedo = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const normal = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    const layer = new TreeImpostorLayer(
      [
        { x: -5.5, y: 2, z: 42, rotation: 0, scale: 1 },
        { x: 0, y: 2, z: 42, rotation: 1.79, scale: 1 },
        { x: 5.5, y: 2, z: 42, rotation: 3.58, scale: 1 },
      ],
      albedo,
      normal,
    );
    expect(layer.mesh.count).toBe(3);
    expect(layer.mesh.frustumCulled).toBe(true);
    expect(layer.mesh.boundingSphere).toBeTruthy();
    expect(layer.mesh.boundingSphere!.radius).toBeGreaterThan(TREE_IMPOSTOR_SPEC.planeWidth * 0.5);
    expect(layer.geometry.index?.count).toBe(6);
    expect(layer.material.userData.textures).toEqual([albedo, normal]);
    layer.update({
      cameraPosition: new THREE.Vector3(10, 3, 42),
      sunDirection: new THREE.Vector3(-0.5, 0.72, 0.4),
      sunColor: new THREE.Color(0xffffff),
      sunIntensity: 2.5,
      fillColor: new THREE.Color(0xcfe8e2),
      groundColor: new THREE.Color(0x423e34),
      fillIntensity: 1.3,
      fogColor: new THREE.Color(0xb1c6cf),
      fogDensity: 0.00145,
      wetness: 0.5,
    });
    expect(layer.material.uniforms.uWetness.value).toBeCloseTo(0.5);

    const geomSpy = vi.spyOn(layer.geometry, 'dispose');
    const matSpy = vi.spyOn(layer.material, 'dispose');
    const albedoSpy = vi.spyOn(albedo, 'dispose');
    const normalSpy = vi.spyOn(normal, 'dispose');
    layer.dispose();
    layer.dispose(); // idempotent second dispose must not double-dispose
    expect(geomSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(albedoSpy).toHaveBeenCalledTimes(1);
    expect(normalSpy).toHaveBeenCalledTimes(1);
  });
});
