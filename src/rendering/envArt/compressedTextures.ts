import type * as THREE from 'three';
import { DevelopmentKtx2Loader } from '../developmentKtx2Loader';

/**
 * Optional KTX2 (UASTC -> BC7 / ASTC on the GPU) versions of the environment-art textures, QA/DEV only.
 * Opt in with `globalThis.__tidelandCompressed = true` before a showcase is enabled. Files without a KTX2 version keep loading from WebP.
 * Compressed data cannot be flipped at upload, so textures used with flipY = true have their own, already flipped file (`flip/...`).
 */
export interface CompressedSource {
  /** Same colour space, wrapping and filtering are left to the caller; `bytes` is the size of all mip levels as uploaded. */
  load(rel: string, flipY: boolean): Promise<{ texture: THREE.CompressedTexture; bytes: number }> | undefined;
}
interface Manifest { files: Record<string, { bytes: number }> }
const BASE = `${import.meta.env.BASE_URL}qa/env-art/ktx2/`;
let shared: Promise<CompressedSource> | undefined;
export const ktx2Key = (rel: string, flipY: boolean) => `${flipY ? 'flip/' : ''}${rel.replace(/\.webp$/, '.ktx2')}`;

/** three's loader only asks the renderer which formats exist, so a throwaway context of the same GPU is enough. */
function formats() {
  const gl = document.createElement('canvas').getContext('webgl2'), known = new Map<string, unknown>();
  for (const n of ['WEBGL_compressed_texture_astc', 'WEBGL_compressed_texture_etc1', 'WEBGL_compressed_texture_etc', 'WEBGL_compressed_texture_s3tc', 'EXT_texture_compression_bptc', 'WEBGL_compressed_texture_pvrtc', 'WEBKIT_WEBGL_compressed_texture_pvrtc']) known.set(n, gl?.getExtension(n) ?? null);
  return { renderer: { extensions: { has: (n: string) => !!known.get(n), get: (n: string) => known.get(n) } } as unknown as THREE.WebGLRenderer, release: () => gl?.getExtension('WEBGL_lose_context')?.loseContext() };
}
/** undefined unless the QA switch is on. */
export async function compressedSource(): Promise<CompressedSource | undefined> {
  if (!(globalThis as { __tidelandCompressed?: boolean }).__tidelandCompressed) return undefined;
  return shared ??= (async () => {
    const r = await fetch(`${BASE}manifest.json`); if (!r.ok) throw new Error(`ktx2 manifest ${r.status}`);
    const { files } = await r.json() as Manifest, probe = formats(), loader = new DevelopmentKtx2Loader(probe.renderer); probe.release();
    return { load(rel, flipY) {
      const key = ktx2Key(rel, flipY); if (!files[key]) return undefined;
      return loader.load(BASE + key).then(t => { const texture = t as THREE.CompressedTexture; texture.flipY = false; let bytes = 0; for (const m of texture.mipmaps ?? []) bytes += (m as { data: ArrayBufferView }).data.byteLength; return { texture, bytes }; });
    } };
  })();
}
