import * as THREE from 'three';
import { releaseShadowDepthTextures } from '../rendering/shadowDepthGuard';
import { disposeObject3DResources } from '../rendering/resourceOwnership';

interface Disposable { dispose(): void }
interface Clearable { clear(): void }

/** World-owned dependencies disposed together when a save, seed or test world is replaced. */
export interface WorldSessionLifecycleParts {
  renderer: THREE.WebGLRenderer;
  wildlife?: Disposable;
  worldSurvival?: Disposable;
  weather?: Disposable;
  islandMap?: Disposable;
  stationRenderer?: Disposable;
  stationIds: { clear(): void };
  stationUI?: { close(): void };
  closeStationState(): void;
  interactions: Clearable;
  gatheringFeedback: Clearable;
  knownStructures: { clear(): void };
  rainBarrels: THREE.Object3D[];
  groundMesh?: THREE.Object3D;
  structures?: Disposable;
  worldItems?: Disposable;
  physics?: Disposable;
  environment?: Disposable;
}

/**
 * Own the teardown order for world-scoped state. App-independent scene objects
 * are released as one deduplicated batch so shared geometry/material resources
 * are handled by the same ownership policy as loaded GLTF scenes.
 */
export function disposeWorldSession(parts: WorldSessionLifecycleParts): void {
  parts.wildlife?.dispose();
  parts.worldSurvival?.dispose();
  parts.weather?.dispose();
  parts.islandMap?.dispose();
  parts.stationRenderer?.dispose();
  parts.stationIds.clear();
  parts.stationUI?.close();
  parts.closeStationState();
  parts.interactions.clear();
  parts.gatheringFeedback.clear();
  parts.knownStructures.clear();

  const ownedRoots = [...parts.rainBarrels];
  if (parts.groundMesh) ownedRoots.push(parts.groundMesh);
  for (const root of ownedRoots) root.removeFromParent();
  disposeObject3DResources(ownedRoots);
  parts.rainBarrels.length = 0;

  parts.structures?.dispose();
  parts.worldItems?.dispose();
  parts.physics?.dispose();
  parts.environment?.dispose();
  releaseShadowDepthTextures(parts.renderer);
}
