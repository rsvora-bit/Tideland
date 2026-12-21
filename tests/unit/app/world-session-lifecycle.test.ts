import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { disposeWorldSession } from '../../../src/app/worldSessionLifecycle';

describe('world session resource lifecycle', () => {
  it('tears down world-owned systems in dependency order and releases scene roots as one batch', () => {
    const calls: string[] = [];
    const disposable = (name: string) => ({ dispose: () => calls.push(name) });
    const clearable = (name: string) => ({ clear: () => calls.push(name) });
    const parent = new THREE.Group();
    const barrel = new THREE.Group();
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshBasicMaterial();
    const geometryDisposed = vi.fn();
    const materialDisposed = vi.fn();
    geometry.addEventListener('dispose', geometryDisposed);
    material.addEventListener('dispose', materialDisposed);
    barrel.add(new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material));
    parent.add(barrel);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
    const stationIds = { clear: () => calls.push('stationIds') };
    const knownStructures = { clear: () => calls.push('knownStructures') };

    disposeWorldSession({
      renderer: {} as THREE.WebGLRenderer,
      wildlife: disposable('wildlife'),
      worldSurvival: disposable('worldSurvival'),
      weather: disposable('weather'),
      islandMap: disposable('islandMap'),
      stationRenderer: disposable('stationRenderer'),
      stationIds,
      stationUI: { close: () => calls.push('stationUI') },
      closeStationState: () => calls.push('closeStationState'),
      interactions: clearable('interactions'),
      gatheringFeedback: clearable('gatheringFeedback'),
      knownStructures,
      rainBarrels: [barrel],
      groundMesh: ground,
      structures: disposable('structures'),
      worldItems: disposable('worldItems'),
      physics: disposable('physics'),
      environment: disposable('environment'),
    });

    expect(calls).toEqual([
      'wildlife', 'worldSurvival', 'weather', 'islandMap', 'stationRenderer', 'stationIds',
      'stationUI', 'closeStationState', 'interactions', 'gatheringFeedback', 'knownStructures',
      'structures', 'worldItems', 'physics', 'environment',
    ]);
    expect(barrel.parent).toBeNull();
    expect(geometryDisposed).toHaveBeenCalledOnce();
    expect(materialDisposed).toHaveBeenCalledOnce();
  });
});
