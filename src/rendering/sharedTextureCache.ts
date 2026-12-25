import * as THREE from 'three';

interface SharedTextureEntry {
  key: string;
  texture: THREE.Texture;
  refCount: number;
  originalDispose: () => void;
}

const MAX_PROCEDURAL_DATA_ENTRIES = 16;

const sharedTextures = new Map<string, SharedTextureEntry>();
const entriesByTexture = new WeakMap<THREE.Texture, SharedTextureEntry>();
const proceduralDataCache = new Map<string, unknown>();

let totalCacheHits = 0;
let totalCacheCreates = 0;
let totalDisposals = 0;

/**
 * Acquire a reference-counted shared GPU texture keyed by deterministic creation
 * parameters. Disposing the returned texture decrements its refcount and only
 * invokes the underlying Three.js `Texture.dispose()` once the last owner
 * releases it.
 */
export function acquireSharedTexture<T extends THREE.Texture>(key: string, create: () => T): T {
  const existing = sharedTextures.get(key);
  if (existing) {
    existing.refCount += 1;
    totalCacheHits += 1;
    return existing.texture as T;
  }

  const texture = create();
  const originalDispose = THREE.Texture.prototype.dispose.bind(texture);
  const entry: SharedTextureEntry = {
    key,
    texture,
    refCount: 1,
    originalDispose,
  };

  texture.dispose = () => {
    if (entry.refCount <= 0) return;
    entry.refCount -= 1;
    if (entry.refCount === 0) {
      sharedTextures.delete(entry.key);
      entriesByTexture.delete(entry.texture);
      totalDisposals += 1;
      entry.originalDispose();
    }
  };

  sharedTextures.set(key, entry);
  entriesByTexture.set(texture, entry);
  totalCacheCreates += 1;
  return texture;
}

/**
 * Retain an additional reference to a shared texture when a material clones or
 * reuses another material's texture bindings. Safe no-op for unshared textures.
 */
export function retainSharedTexture(texture: THREE.Texture | null | undefined): void {
  if (!texture) return;
  const entry = entriesByTexture.get(texture);
  if (entry && entry.refCount > 0) {
    entry.refCount += 1;
  }
}

/** Return the active reference count for a texture (0 if unshared or fully disposed). */
export function getSharedTextureRefCount(texture: THREE.Texture | null | undefined): number {
  if (!texture) return 0;
  return entriesByTexture.get(texture)?.refCount ?? 0;
}

/**
 * Cache small immutable procedural CPU buffers (e.g. deterministic MineralMaps)
 * across short-lived world resets so switching seeds avoids recomputing the
 * same 512x512 noise field while still releasing GPU textures at refCount === 0.
 */
export function acquireSharedProceduralData<T>(key: string, compute: () => T): T {
  if (proceduralDataCache.has(key)) {
    return proceduralDataCache.get(key) as T;
  }
  const value = compute();
  if (proceduralDataCache.size >= MAX_PROCEDURAL_DATA_ENTRIES) {
    const oldestKey = proceduralDataCache.keys().next().value;
    if (oldestKey !== undefined) proceduralDataCache.delete(oldestKey);
  }
  proceduralDataCache.set(key, value);
  return value;
}

export function getSharedTextureCacheStats(): {
  activeTextures: number;
  totalRefCount: number;
  hits: number;
  creates: number;
  disposals: number;
  dataCacheEntries: number;
} {
  let totalRefCount = 0;
  for (const entry of sharedTextures.values()) totalRefCount += entry.refCount;
  return {
    activeTextures: sharedTextures.size,
    totalRefCount,
    hits: totalCacheHits,
    creates: totalCacheCreates,
    disposals: totalDisposals,
    dataCacheEntries: proceduralDataCache.size,
  };
}

export function resetSharedTextureCacheForTest(disposeActive = true): void {
  if (disposeActive) {
    for (const entry of [...sharedTextures.values()]) {
      sharedTextures.delete(entry.key);
      entriesByTexture.delete(entry.texture);
      entry.refCount = 0;
      entry.originalDispose();
    }
  } else {
    sharedTextures.clear();
  }
  proceduralDataCache.clear();
  totalCacheHits = 0;
  totalCacheCreates = 0;
  totalDisposals = 0;
}
