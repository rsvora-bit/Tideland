import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildDiversityScatterPlan, WorldDiversityLayer } from '../src/rendering/worldDiversity';
import type { ClimateSample } from '../src/terrain/island';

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
    (floraMesh.geometry as THREE.BufferGeometry).dispose();
    (floraMesh.material as THREE.Material).dispose();
    (rockMesh.geometry as THREE.BufferGeometry).dispose();
    (rockMesh.material as THREE.Material).dispose();
  });
});
