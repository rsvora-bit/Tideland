import type * as THREE from 'three';
import files from './ktx2Files.json';

/**
 * KTX2 (UASTC -> BC7 or ASTC 4x4 on the GPU) versions of the world-art textures: a quarter of the memory of RGBA8 and ready-made mip levels.
 * Only GPUs with one of these two formats use them; everything else, every missing file and every failure keeps the WebP picture.
 * Compressed data cannot be flipped at upload, so textures used with flipY = true have their own, already flipped file (`flip/...`).
 */
export interface CompressedSource {
  /** Colour space, wrapping and filtering are left to the caller; `bytes` is the size of all mip levels as uploaded. Resolves to undefined when the WebP file has to be used. */
  load(rel: string, flipY: boolean): Promise<{ texture: THREE.CompressedTexture; bytes: number } | undefined>;
}
const BASE = `${import.meta.env.BASE_URL}assets/world-art/ktx2/`, KNOWN = files as Record<string, number>;
const IDLE_MS = 6000;
let shared: Promise<CompressedSource | undefined> | undefined;
const state = { active: false, format: 'webp', loaded: 0, failed: 0, reason: '' };
export const ktx2Key = (rel: string, flipY: boolean) => `${flipY ? 'flip/' : ''}${rel.replace(/\.webp$/, '.ktx2')}`;
/** Which path the running game took, for telemetry and QA. */
export const compressedTextureStats = () => ({ ...state });
/** BC7 or ASTC; the older formats would visibly band normal maps and gradients. */
export const preferredFormat = (has: (name: string) => boolean): 'astc' | 'bc7' | null => has('WEBGL_compressed_texture_astc') ? 'astc' : has('EXT_texture_compression_bptc') ? 'bc7' : null;

/** three's loader only asks the renderer which formats exist, so a throwaway context of the same GPU is enough. */
function formats() {
  const gl = document.createElement('canvas').getContext('webgl2'), known = new Map<string, unknown>();
  for (const n of ['WEBGL_compressed_texture_astc', 'EXT_texture_compression_bptc']) known.set(n, gl?.getExtension(n) ?? null);
  return { has: (n: string) => !!known.get(n), renderer: { extensions: { has: (n: string) => !!known.get(n), get: (n: string) => known.get(n) } } as unknown as THREE.WebGLRenderer, release: () => gl?.getExtension('WEBGL_lose_context')?.loseContext() };
}
export function compressedSource(): Promise<CompressedSource | undefined> {
  return shared ??= (async () => {
    // QA can compare both paths with `globalThis.__tidelandCompressed = false` before the page starts.
    if (typeof document === 'undefined' || (globalThis as { __tidelandCompressed?: boolean }).__tidelandCompressed === false) { state.reason = 'switched off'; return undefined; }
    const probe = formats(), format = preferredFormat(probe.has); if (!format) { probe.release(); state.reason = 'neither ASTC nor BC7'; return undefined; }
    const { DevelopmentKtx2Loader } = await import('../developmentKtx2Loader'); probe.release(); state.active = true; state.format = format;
    // The transcoder keeps two workers and its WebAssembly memory. They go once nothing has been loaded for a while; a later request starts them again.
    let loader: InstanceType<typeof DevelopmentKtx2Loader> | undefined, busy = 0, idle: ReturnType<typeof setTimeout> | undefined;
    const rest = () => { clearTimeout(idle); if (!busy) idle = setTimeout(() => { loader?.dispose(); loader = undefined; }, IDLE_MS); };
    return { async load(rel: string, flipY: boolean) {
      const key = ktx2Key(rel, flipY); if (!(key in KNOWN)) return undefined;
      busy++; clearTimeout(idle);
      try {
        const texture = await (loader ??= new DevelopmentKtx2Loader(probe.renderer)).load(BASE + key) as THREE.CompressedTexture; if (!texture.mipmaps?.length) throw new Error('no mip levels'); texture.flipY = false; let bytes = 0;
        for (const m of texture.mipmaps) bytes += (m as { data: ArrayBufferView }).data.byteLength; state.loaded++; return { texture, bytes };
      } catch (error) { state.failed++; state.reason = String(error); console.warn(`KTX2 ${key} unavailable, using WebP`); return undefined; } finally { busy--; rest(); }
    } };
  })().catch(error => { state.active = false; state.reason = String(error); return undefined; });
}
