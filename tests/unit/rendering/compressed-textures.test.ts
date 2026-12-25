// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {existsSync,statSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {compressedSource,ktx2Key,preferredFormat} from '../../../src/rendering/envArt/compressedTextures';
import files from '../../../src/rendering/envArt/ktx2Files.json';

const root='public/assets/world-art/';
describe('compressed production textures',()=>{
  it('ships every listed file with its exact size',()=>{for(const [key,bytes] of Object.entries(files))expect(statSync(`${root}ktx2/${key}`).size,key).toBe(bytes);});
  it('keeps a WebP fallback for every compressed picture',()=>{for(const key of Object.keys(files)){if(/ground-/.test(key))continue;expect(existsSync(root+key.replace('.ktx2','.webp')),key).toBe(true);}
    const layers=(files as Record<string,number>)['textures-land/ground-albedo-512.ktx2'];expect(layers).toBeGreaterThan(0);expect(existsSync(`${root}textures-land/grass/albedo-512.webp`)).toBe(true);});
  it('uses only the formats that keep normals and gradients clean',()=>{expect(preferredFormat(n=>n==='WEBGL_compressed_texture_astc')).toBe('astc');expect(preferredFormat(n=>n==='EXT_texture_compression_bptc')).toBe('bc7');expect(preferredFormat(n=>n==='WEBGL_compressed_texture_s3tc')).toBeNull();});
  it('names flipped copies separately',()=>{expect(ktx2Key('a/albedo-512.webp',true)).toBe('flip/a/albedo-512.ktx2');expect(ktx2Key('a/albedo-512.webp',false)).toBe('a/albedo-512.ktx2');});
  it('answers with the WebP path where there is no graphics context',async()=>{expect(await compressedSource()).toBeUndefined();});
});
