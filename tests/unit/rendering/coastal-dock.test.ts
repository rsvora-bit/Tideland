import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { planCoastalDock, buildCoastalDock } from '../../../src/rendering/coastalDock';
import type { CoastalSite, CoastalTerrain } from '../../../src/world/coastalComposition';

const site: CoastalSite = { kind: 'industrial-pier', x: 0, z: 0, yaw: 0, anchor: 'test', placements: [], access: [] };
const terrain: CoastalTerrain = { seed: 1, heightAt: (_x, z) => z > -10 ? 1.5 : .1, biomeAt: () => 'COAST', colliders: [] };

describe('QA coastal dock', () => {
  it('connects level ground to water and provides deck and rail colliders', () => {
    const plan = planCoastalDock(site, terrain, []);
    expect(plan).not.toBeNull();
    const root = new THREE.Group(), material = new THREE.MeshBasicMaterial();
    const dock = buildCoastalDock(plan!, terrain, root, material);
    expect(dock.meshes).toHaveLength(1);
    expect(dock.meshes[0]!.count).toBeGreaterThan(20);
    expect(dock.boxes).toHaveLength(3);
    dock.meshes[0]!.dispose(); dock.geometry.dispose(); material.dispose();
  });
  it('does not place a dock without water or through an existing collider', () => {
    expect(planCoastalDock(site, { ...terrain, heightAt: () => 1.5 }, [])).toBeNull();
    expect(planCoastalDock(site, terrain, [{ position: { x: 0, y: 1, z: -10 },
      halfExtents: { x: 30, y: 3, z: 20 } }])).toBeNull();
  });
});
