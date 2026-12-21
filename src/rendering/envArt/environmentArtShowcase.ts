import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DevelopmentKtx2Loader } from '../developmentKtx2Loader';
import { addInstanceWindResponse } from '../materials';

/**
 * v0.19 environment-art showcase (QA/DEV only).
 *
 * Loads the original Tideland environment set (tools/env-art: Blender vegetation/rock generator and
 * procedural PBR texture generator) and stages three compositions in the ordinary generated world:
 * coast, forest clearing and rocky slope. It is reached only through a dynamic import from the QA
 * bridge (constant-folded out of production), and its assets live in `assets-qa/env-art`, outside Vite's
 * asset pipeline; they are staged only into QA builds by tools/env-art/stage-qa-assets.mjs.
 * Purely visual: no colliders, no simulation state, no save writes; `disable()` removes everything.
 */

// Assets are deliberately NOT imported through Vite (which would emit them into every build's dist).
// `node tools/env-art/stage-qa-assets.mjs` copies assets-qa/env-art into a QA build's dist/qa/env-art.
export const envArtAsset = (rel: string) => import.meta.env.DEV ? `/assets-qa/env-art/${rel}` : `${import.meta.env.BASE_URL}qa/env-art/${rel}`;
const asset = envArtAsset;

export interface EnvArtHost {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  heightAt(x: number, z: number): number;
  biomeAt(x: number, z: number): string;
  slopeAt(x: number, z: number): number;
  spawn: { x: number; z: number };
  pois: readonly { kind: number; position: { x: number; y: number; z: number } }[];
  wind: { time: { value: number }; strength: { value: number } };
  /** Shared rain/storm wetness uniform (0..1). */
  wetness: { value: number };
  anisotropy: number;
}

export interface EnvArtView { id: string; from: { x: number; y: number; z: number }; to: { x: number; y: number; z: number } }
export interface EnvArtSite { id: 'coast' | 'forest-clearing' | 'rocky-slope'; center: { x: number; y: number; z: number }; views: EnvArtView[] }
export interface EnvArtStats {
  active: boolean; sites: EnvArtSite[]; instances: Record<string, number>; drawCalls: number;
  lodCounts: [number, number, number]; textures: number; textureBytesEstimate: number; geometryTriangles: number;
}

type Part = { geometry: THREE.BufferGeometry; slot: 'bark' | 'foliage' | 'rock' };
type AssetLods = Part[][]; // [lod][part]
const LOD_DISTANCE = [26, 100, 480];
/** Small ground detail is culled early: it is invisible beyond this and would only cost draw calls. */
const SMALL_CULL: Record<string, number> = { pebbles: 70, twigs: 55, fern: 70, bilberry: 60, seagrass: 80, marram: 120 };

// ---------- materials ----------
function tex(loader: THREE.TextureLoader, rel: string, srgb: boolean, anisotropy: number, ktx2?: DevelopmentKtx2Loader): Promise<THREE.Texture> {
  const apply = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = anisotropy; t.needsUpdate = true; return t; };
  if (ktx2) {
    return ktx2.load(asset(rel.replace(/\.(webp|png)$/i, '.ktx2'))).then(apply).catch(() => loader.loadAsync(asset(rel)).then(apply));
  }
  return loader.loadAsync(asset(rel)).then(apply);
}
/** albedo + normal + roughness. In the v2 integration set `normal` and `roughness` are the same packed texture (RGB normal, A roughness). */
type Pbr = { albedo: THREE.Texture; normal: THREE.Texture; roughness: THREE.Texture; packed: boolean };
/** Asset set: v1 = first delivery (1024 maps, models/), v2 = iteration 2 (packed 512 maps, models-v2/). v1 files are kept unchanged. */
export type EnvArtSet = 'v1' | 'v2';

export function wetResponse(material: THREE.Material, wet: { value: number }, darken: number, minRough: number) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, r) {
    Reflect.apply(prev, this, [shader, r]);
    shader.uniforms.envArtWet = wet;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float envArtWet;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=1.-envArtWet*${darken.toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,${minRough.toFixed(3)},envArtWet*.8);`);
  };
}

/** Triplanar world-space rock: rock albedo/normal/roughness, moss on up-facing areas masked by COLOR_0.g, cavity by COLOR_0.r. */
export function rockMaterial(rock: Pbr, moss: Pbr, tile: number, wet: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ name: 'env-art rock', vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { rA: { value: rock.albedo }, rN: { value: rock.normal }, rR: { value: rock.roughness }, mA: { value: moss.albedo }, mR: { value: moss.roughness }, tile: { value: tile } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nmat4 envM=modelMatrix;\n#ifdef USE_INSTANCING\nenvM=modelMatrix*instanceMatrix;\n#endif\nvW=(envM*vec4(transformed,1.)).xyz;vWN=normalize(mat3(envM)*objectNormal);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D rA;uniform sampler2D rN;uniform sampler2D rR;uniform sampler2D mA;uniform sampler2D mR;uniform float tile;varying vec3 vW;varying vec3 vWN;
vec3 tw(vec3 n){vec3 b=pow(abs(n),vec3(4.));return b/(b.x+b.y+b.z);}
vec4 tri(sampler2D t,vec3 p,vec3 b){return texture2D(t,p.zy)*b.x+texture2D(t,p.xz)*b.y+texture2D(t,p.xy)*b.z;}`)
      .replace('#include <map_fragment>', `vec3 envN=normalize(vWN);vec3 envB=tw(envN);vec3 envP=vW/tile;
float envMoss=clamp(vColor.g*1.6*smoothstep(.35,.85,envN.y),0.,1.);
vec3 envRock=tri(rA,envP,envB).rgb*mix(.82,1.12,vColor.b);vec3 envMossC=texture2D(mA,vW.xz/1.).rgb;
diffuseColor.rgb*=mix(envRock,envMossC,envMoss)*mix(.6,1.05,vColor.r);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(tri(rR,envP,envB).${rock.packed ? 'a' : 'g'},texture2D(mR,vW.xz).${moss.packed ? 'a' : 'g'},envMoss);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 n=envN;vec3 tx=texture2D(rN,envP.zy).xyz*2.-1.;vec3 ty=texture2D(rN,envP.xz).xyz*2.-1.;vec3 tz=texture2D(rN,envP.xy).xyz*2.-1.;
tx=vec3(tx.xy+n.zy,abs(tx.z)*n.x);ty=vec3(ty.xy+n.xz,abs(ty.z)*n.y);tz=vec3(tz.xy+n.xy,abs(tz.z)*n.z);
vec3 wn=normalize(tx.zyx*envB.x+ty.xzy*envB.y+tz.xyz*envB.z);wn=normalize(mix(wn,n,envMoss*.6));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`);
  };
  m.customProgramCacheKey = () => `env-art-rock-v2-${rock.packed}`;
  wetResponse(m, wet, .28, .32);
  return m;
}

export function packedBarkResponse(material: THREE.MeshStandardMaterial) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=texture2D(roughnessMap,vRoughnessMapUv).a;');
    Reflect.apply(prev, this, [shader, renderer]);
  };
  material.customProgramCacheKey = () => 'env-art-bark-packed';
}

export function foliageResponseV2(material: THREE.MeshStandardMaterial, atlas: THREE.Texture) {
  material.emissive.set(0x24301a); material.emissiveMap = atlas; material.emissiveIntensity = .35;
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    Reflect.apply(prev, this, [shader, renderer]);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  };
  material.customProgramCacheKey = () => `${key.call(material)}|env-art-foliage-v2`;
}

/** Conforming ground patch with world-XZ blended PBR layers and a feathered rim. */
function groundMaterial(a: Pbr, b: Pbr, tileA: number, tileB: number, mode: 'coast' | 'forest' | 'slope', wet: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ name: `env-art ground ${mode}`, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { gA: { value: a.albedo }, gAN: { value: a.normal }, gAR: { value: a.roughness }, gB: { value: b.albedo }, gBN: { value: b.normal }, gBR: { value: b.roughness }, tA: { value: tileA }, tB: { value: tileB }, envWet: wet });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float rim;varying float vRim;varying vec3 vGW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW=(modelMatrix*vec4(transformed,1.)).xyz;vRim=rim;');
    const mask = mode === 'coast' ? '1.-smoothstep(.55,1.45,vGW.y+(n1-.5)*.9)' : mode === 'forest' ? 'smoothstep(.56,.70,n1)' : 'smoothstep(.62,.74,n1)';
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D gA;uniform sampler2D gAN;uniform sampler2D gAR;uniform sampler2D gB;uniform sampler2D gBN;uniform sampler2D gBR;uniform float tA;uniform float tB;uniform float envWet;varying float vRim;varying vec3 vGW;
float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}`)
      .replace('#include <map_fragment>', `vec2 q=vGW.xz;float n1=gn(q*.11)*.65+gn(q*.37)*.35;float gm=clamp(${mask},0.,1.);${mode === 'coast' ? 'gm=max(gm,envWet*.9);' : ''}
vec2 uA=q/tA,uB=q/tB;vec2 rotA=mat2(.8,.6,-.6,.8)*uA*.27+.31;
vec3 cA=mix(texture2D(gA,uA).rgb,texture2D(gA,rotA).rgb,.35);vec3 cB=texture2D(gB,uB).rgb*${mode === 'coast' ? 'vec3(1.)' : 'vec3(.78,.80,.66)'};
diffuseColor.rgb*=mix(cA,cB,gm)*(.9+.2*gn(q*.05));diffuseColor.a*=smoothstep(0.,1.,vRim)*smoothstep(.0,.25,n1+vRim*.6);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(texture2D(gAR,uA).${a.packed ? 'a' : 'g'},texture2D(gBR,uB).${b.packed ? 'a' : 'g'},gm);roughnessFactor=mix(roughnessFactor,.3,envWet*.75);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 ta=texture2D(gAN,uA).xyz*2.-1.;vec3 tb=texture2D(gBN,uB).xyz*2.-1.;vec3 t=normalize(mix(ta,tb,gm));vec3 wn=normalize(vec3(t.x,t.z,-t.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=1.-envWet*.3;');
  };
  m.customProgramCacheKey = () => `env-art-ground-${mode}-v2-${a.packed}`;
  return m;
}

// ---------- LOD-instanced placement ----------
class LodBatch {
  readonly meshes: THREE.InstancedMesh[][] = [];
  private readonly items: THREE.Matrix4[] = [];
  private readonly centers: THREE.Vector3[] = [];
  constructor(readonly name: string, readonly lods: AssetLods, private readonly materials: Record<Part['slot'], THREE.Material>, private readonly maxDistance = LOD_DISTANCE[2]!) {}
  add(m: THREE.Matrix4) { this.items.push(m); this.centers.push(new THREE.Vector3().setFromMatrixPosition(m)); }
  build(root: THREE.Group) {
    this.lods.forEach((parts, lod) => {
      this.meshes[lod] = parts.map(p => {
        const mesh = new THREE.InstancedMesh(p.geometry, this.materials[p.slot], Math.max(1, this.items.length));
        mesh.name = `env-art ${this.name} lod${lod} ${p.slot}`; mesh.count = 0; mesh.frustumCulled = false;
        mesh.castShadow = lod < 2; mesh.receiveShadow = true; root.add(mesh); return mesh;
      });
    });
  }
  get size() { return this.items.length; }
  update(camera: THREE.Vector3, counts: [number, number, number]) {
    const n = [0, 0, 0];
    for (let i = 0; i < this.items.length; i++) {
      const d = this.centers[i]!.distanceTo(camera); if (d > this.maxDistance) continue;
      const lod = d < LOD_DISTANCE[0]! ? 0 : d < LOD_DISTANCE[1]! ? 1 : 2;
      for (const mesh of this.meshes[lod]!) mesh.setMatrixAt(n[lod]!, this.items[i]!);
      n[lod]!++;
    }
    this.meshes.forEach((parts, lod) => parts.forEach(m => { m.count = n[lod]!; m.instanceMatrix.needsUpdate = true; }));
    counts[0] += n[0]!; counts[1] += n[1]!; counts[2] += n[2]!;
  }
}

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class EnvironmentArtShowcase {
  private root?: THREE.Group;
  private batches: LodBatch[] = [];
  private disposables: { dispose(): void }[] = [];
  private textureBytes = 0;
  private textureCount = 0;
  private lastUpdate = -1;
  private lodCounts: [number, number, number] = [0, 0, 0];
  private sitesCache?: EnvArtSite[];

  constructor(private readonly host: EnvArtHost, private readonly set: EnvArtSet = 'v2') {}

  /** Deterministic sites and capture cameras for the current world (does not load anything). */
  sites(): EnvArtSite[] {
    if (this.sitesCache) return this.sitesCache;
    const h = this.host, eye = 1.7, sites: EnvArtSite[] = [];
    const ground = (x: number, z: number) => Math.max(h.heightAt(x, z), 0);
    const pt = (x: number, z: number, lift = eye) => ({ x, y: ground(x, z) + lift, z });
    const search = (ok: (x: number, z: number) => boolean, from: { x: number; z: number }, maxR = 520) => { for (let r = 20; r < maxR; r += 6) for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2 + r * .013, x = from.x + Math.cos(a) * r, z = from.z + Math.sin(a) * r; if (ok(x, z)) return { x, z }; } return null; };
    // 1) coast: a stretch of shore 60 m along from the pier (kind 6), away from the coast-showcase props.
    const pier = h.pois.find(p => p.kind === 6)?.position ?? h.pois.find(p => p.kind === 5)?.position;
    if (pier) {
      let sea = 0, low = Infinity; for (let i = 0; i < 32; i++) { const t = i / 32 * Math.PI * 2, y = h.heightAt(pier.x + Math.cos(t) * 40, pier.z + Math.sin(t) * 40); if (y < low) { low = y; sea = t; } }
      const along = sea + Math.PI / 2, c = search((x, z) => { const y = h.heightAt(x, z); return y > .9 && y < 3 && h.biomeAt(x, z) === 'COAST' && Math.hypot(x - pier.x, z - pier.z) > 55; }, { x: pier.x + Math.cos(along) * 70, z: pier.z + Math.sin(along) * 70 }, 200);
      if (c) {
        const inland = sea + Math.PI, cam = pt(c.x + Math.cos(inland) * 16 + Math.cos(along) * 6, c.z + Math.sin(inland) * 16 + Math.sin(along) * 6, 2.0);
        sites.push({ id: 'coast', center: { x: c.x, y: h.heightAt(c.x, c.z), z: c.z }, views: [
          { id: 'coast-wide', from: cam, to: { x: c.x + Math.cos(sea) * 12, y: .6, z: c.z + Math.sin(sea) * 12 } },
          { id: 'coast-dunes', from: pt(c.x + Math.cos(sea) * 6 - Math.cos(along) * 14, c.z + Math.sin(sea) * 6 - Math.sin(along) * 14), to: { x: c.x + Math.cos(inland) * 14 + Math.cos(along) * 6, y: h.heightAt(c.x, c.z) + 2.2, z: c.z + Math.sin(inland) * 14 + Math.sin(along) * 6 } },
        ] });
      }
    }
    // 2) forest clearing: flat temperate forest nearest to spawn.
    const f = search((x, z) => h.biomeAt(x, z) === 'TEMPERATE FOREST' && h.slopeAt(x, z) < .12 && h.heightAt(x, z) > 4 && h.slopeAt(x + 12, z) < .2 && h.slopeAt(x - 12, z) < .2, h.spawn);
    if (f) { const y = h.heightAt(f.x, f.z); sites.push({ id: 'forest-clearing', center: { x: f.x, y, z: f.z }, views: [
      { id: 'forest-wide', from: pt(f.x - 14, f.z - 9, 1.8), to: { x: f.x + 10, y: y + 3.5, z: f.z + 6 } },
      { id: 'forest-floor', from: pt(f.x + 3, f.z - 4, 1.6), to: { x: f.x + 7, y: h.heightAt(f.x + 7, f.z + 3) + .2, z: f.z + 3 } },
    ] }); }
    // 3) rocky slope: moderately steep rocky ground.
    const r = search((x, z) => { const b = h.biomeAt(x, z), s = h.slopeAt(x, z); return (b === 'ROCKY MOUNTAIN' || b === 'TEMPERATE GRASSLAND' || b === 'ARID') && s > .22 && s < .5 && h.heightAt(x, z) > 10; }, h.spawn, 700);
    if (r) {
      // look up the slope: camera on the downhill side
      const gx = h.heightAt(r.x + 2, r.z) - h.heightAt(r.x - 2, r.z), gz = h.heightAt(r.x, r.z + 2) - h.heightAt(r.x, r.z - 2), gl = Math.hypot(gx, gz) || 1, ux = gx / gl, uz = gz / gl, y = h.heightAt(r.x, r.z);
      sites.push({ id: 'rocky-slope', center: { x: r.x, y, z: r.z }, views: [
        { id: 'slope-wide', from: pt(r.x - ux * 24 + uz * 6, r.z - uz * 24 - ux * 6, 2.2), to: { x: r.x + ux * 4, y: y + 3, z: r.z + uz * 4 } },
        { id: 'slope-close', from: pt(r.x - ux * 9 - uz * 5, r.z - uz * 9 + ux * 5, 1.7), to: { x: r.x, y: y + 1.2, z: r.z } },
      ] });
    }
    return this.sitesCache = sites;
  }

  async enable(): Promise<EnvArtStats> {
    if (this.root) return this.stats();
    const h = this.host, root = new THREE.Group(); root.name = 'Environment art showcase';
    const tl = new THREE.TextureLoader(), an = h.anisotropy, Q = 1024, q = 512;
    const ktx2 = new DevelopmentKtx2Loader(h.renderer);
    const v2 = this.set === 'v2';
    const pbr = async (name: string, size: number): Promise<Pbr> => {
      if (v2) {
        const [albedo, nr] = await Promise.all([tex(tl, `textures-v2/${name}/albedo-512.webp`, true, an, ktx2), tex(tl, `textures-v2/${name}/nr-512.webp`, false, an, ktx2)]);
        this.textureCount += 2; this.textureBytes += 512 * 512 * 4 * 4 / 3 * 2; this.disposables.push(albedo, nr); return { albedo, normal: nr, roughness: nr, packed: true };
      }
      const [albedo, normal, roughness] = await Promise.all([tex(tl, `textures/${name}/albedo-${size}.webp`, true, an, ktx2), tex(tl, `textures/${name}/normal-${size}.webp`, false, an, ktx2), tex(tl, `textures/${name}/roughness-${size}.webp`, false, an, ktx2)]);
      this.textureCount += 3; this.textureBytes += size * size * 4 * 4 / 3 * 3; this.disposables.push(albedo, normal, roughness); return { albedo, normal, roughness, packed: false };
    };
    const atlasSize = v2 ? 512 : 1024, modelDir = v2 ? 'models-v2' : 'models';
    const [sand, wetSand, soil, bark, rock, moss, gravel, atlas, vegGltf, rockGltf] = await Promise.all([
      pbr('coastal-sand', Q), pbr('wet-sand', q), pbr('forest-soil', Q), pbr('bark', q), pbr('coastal-rock', Q), pbr('moss', q), pbr('gravel', q),
      tex(tl, v2 ? 'textures-v2/foliage-atlas/albedo-alpha-512.webp' : 'textures/foliage-atlas/albedo-alpha-1024.webp', true, an, ktx2),
      new GLTFLoader().loadAsync(asset(`${modelDir}/vegetation.glb`)), new GLTFLoader().loadAsync(asset(`${modelDir}/rocks.glb`)),
    ]);
    ktx2.dispose();
    this.textureCount += 1; this.textureBytes += atlasSize * atlasSize * 4 * 4 / 3; this.disposables.push(atlas); atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
    // glTF UVs have their origin at the image top: textures applied through GLB UVs must not be flipped.
    for (const t of [atlas, bark.albedo, bark.normal, bark.roughness]) { t.flipY = false; t.needsUpdate = true; }

<<<<<<< HEAD
    const barkMat = new THREE.MeshStandardMaterial({ name: 'env-art bark', map: bark.albedo, normalMap: bark.normal, roughnessMap: bark.roughness, vertexColors: true, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.1, 1.1) });
    if (bark.packed) packedBarkResponse(barkMat);
    wetResponse(barkMat, h.wetness, .3, .4);
    const foliageMat = new THREE.MeshStandardMaterial({ name: 'env-art foliage', map: atlas, alphaTest: .45, side: THREE.DoubleSide, vertexColors: true, roughness: .82, metalness: 0 });
    addInstanceWindResponse(foliageMat, h.wind.time, h.wind.strength, .09, .32); wetResponse(foliageMat, h.wetness, .18, .45);
    if (v2) {
      // v2: the crown normals point out of the crown; three.js flips normals on back faces of DoubleSide
      // materials, which turned half of every crown inward and black. Keep the authored normal on both sides and add a
      // small transmitted-light lift so shaded interior leaves stay green instead of black.
      foliageResponseV2(foliageMat, atlas);
=======
    const barkMat = new THREE.MeshStandardMaterial({ name: 'env-art bark', map: bark.albedo, normalMap: bark.normal, roughnessMap: bark.roughness, vertexColors: true, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.1, 1.1), shadowSide: THREE.FrontSide });
    if (bark.packed) {
      const prevB = barkMat.onBeforeCompile;
      barkMat.onBeforeCompile = function (sh, r) {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vBarkLocalY;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBarkLocalY=position.y;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vBarkLocalY;')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=texture2D(roughnessMap,vRoughnessMapUv).a;')
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(0.62,1.0,smoothstep(0.0,0.85,vBarkLocalY));');
        Reflect.apply(prevB, this, [sh, r]);
      };
      barkMat.customProgramCacheKey = () => 'env-art-bark-packed-ao';
    }
    wetResponse(barkMat, h.wetness, .3, .45);
    const foliageMat = new THREE.MeshStandardMaterial({ name: 'env-art foliage', map: atlas, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .82, metalness: 0 });
    addInstanceWindResponse(foliageMat, h.wind.time, h.wind.strength, .09, .32); wetResponse(foliageMat, h.wetness, .18, .48);
    if (v2) {
      // v2: the crown normals point out of the crown; three.js flips normals on back faces of DoubleSide
      // materials, which turned half of every crown inward and black. Keep the authored normal on both sides and add a
      // subtle view-dependent backlight translucency so shaded/backlit leaves have natural depth.
      foliageMat.emissive.set(0x24301a); foliageMat.emissiveMap = atlas; foliageMat.emissiveIntensity = .35;
      const prevF = foliageMat.onBeforeCompile;
      foliageMat.onBeforeCompile = function (sh, r) {
        Reflect.apply(prevF, this, [sh, r]);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat envBacklight=pow(max(dot(-normalize(vViewPosition),normalize(vec3(0.4,0.75,0.5))),0.0),3.0);\ntotalEmissiveRadiance+=diffuseColor.rgb*envBacklight*0.24;');
      };
      const prevKey = foliageMat.customProgramCacheKey; foliageMat.customProgramCacheKey = () => `${prevKey.call(foliageMat)}|env-art-foliage-v2-translucency`;
>>>>>>> 5033823 (feat(env-art): add foliage backlight translucency, alphaToCoverage and shadowSide)
    }
    const rockMat = rockMaterial(rock, moss, 3.0, h.wetness);
    const mats = { bark: barkMat, foliage: foliageMat, rock: rockMat };
    this.disposables.push(barkMat, foliageMat, rockMat);

    // Collect GLB parts: name "<asset>__lod<k>__<slot>"
    const lib = new Map<string, AssetLods>();
    for (const g of [vegGltf, rockGltf]) g.scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return; const [name, lodTag, slot] = o.name.split('__'); if (!name || !lodTag || !slot) return;
      const lod = Number(lodTag.slice(3)); let e = lib.get(name); if (!e) { e = [[], [], []]; lib.set(name, e); }
      const geo = o.geometry as THREE.BufferGeometry; geo.applyMatrix4(o.matrixWorld); e[lod]!.push({ geometry: geo, slot: slot as Part['slot'] }); this.disposables.push(geo); (o.material as THREE.Material).dispose();
    });
    const batch = (name: string, maxDistance?: number) => { let b = this.batches.find(x => x.name === name); if (!b) { b = new LodBatch(name, lib.get(name)!, mats, maxDistance ?? SMALL_CULL[name]); this.batches.push(b); } return b; };
    const place = (name: string, x: number, z: number, scale: number, yaw: number, sink = .05, tilt = 0, maxDistance?: number) => {
      const y = this.host.heightAt(x, z) - sink * scale; const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, tilt * .6, 'YXZ')), new THREE.Vector3(scale, scale, scale)); batch(name, maxDistance).add(m);
    };
    const patch = (cx: number, cz: number, radius: number, material: THREE.Material) => {
      const seg = 56, pos: number[] = [], rim: number[] = [], idx: number[] = [];
      for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) { const x = cx + (i / seg * 2 - 1) * radius, z = cz + (j / seg * 2 - 1) * radius, d = Math.hypot(x - cx, z - cz) / radius; pos.push(x, h.heightAt(x, z) + .04, z); rim.push(Math.max(0, Math.min(1, (1 - d) * 3.5))); }
      for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; idx.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rim', new THREE.Float32BufferAttribute(rim, 1)); g.setIndex(idx); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'env-art ground patch'; root.add(mesh); this.disposables.push(g);
    };

    for (const site of this.sites()) {
      const r = rng(site.id.length * 7919 + Math.round(site.center.x) * 31 + Math.round(site.center.z)), c = site.center;
      const ring = (n: number, r0: number, r1: number, fn: (x: number, z: number, i: number) => void) => { for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = r0 + Math.sqrt(r()) * (r1 - r0); fn(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, i); } };
      if (site.id === 'coast') {
        const gm = groundMaterial(sand, wetSand, 2.0, 2.0, 'coast', h.wetness); this.disposables.push(gm); patch(c.x, c.z, 34, gm);
        let sea = 0, low = Infinity; for (let i = 0; i < 32; i++) { const t = i / 32 * Math.PI * 2, y = h.heightAt(c.x + Math.cos(t) * 30, c.z + Math.sin(t) * 30); if (y < low) { low = y; sea = t; } }
        const sx = Math.cos(sea), sz = Math.sin(sea), ax = -sz, az = sx;
        place('sea_cliff', c.x + sx * 22 + ax * 18, c.z + sz * 22 + az * 18, 1.15, -sea + Math.PI / 2, .25);
        place('sea_cliff', c.x + sx * 26 - ax * 20, c.z + sz * 26 - az * 20, .8, -sea + Math.PI / 2 + .5, .3);
        for (let i = 0; i < 9; i++) { const t = r() * 2 - 1; place(r() < .5 ? 'boulder_a' : 'boulder_b', c.x + sx * (12 + r() * 10) + ax * t * 22, c.z + sz * (12 + r() * 10) + az * t * 22, .45 + r() * .8, r() * 6.28, .3); }
        ring(24, 2, 30, (x, z) => { if (h.heightAt(x, z) > .3) place('pebbles', x, z, .8 + r() * .8, r() * 6.28, 0); });
        ring(420, 3, 34, (x, z) => { const y = h.heightAt(x, z); if (y > 1.1) place(r() < .62 ? 'marram' : 'seagrass', x, z, .75 + r() * .6, r() * 6.28, .02); });
        ring(10, 12, 40, (x, z) => { if (h.heightAt(x, z) > 2) place('juniper', x, z, .8 + r() * .5, r() * 6.28, .05); });
        place('log', c.x + sx * 6 + ax * 4, c.z + sz * 6 + az * 4, .85, r() * 6.28, .12, .03);
        place('twigs', c.x + sx * 4 - ax * 6, c.z + sz * 4 - az * 6, 1.2, r() * 6.28, 0);
        for (let i = 0; i < 7; i++) { const d = 30 + r() * 26, t = (r() * 2 - 1) * 40, x = c.x - sx * d + ax * t, z = c.z - sz * d + az * t; if (h.heightAt(x, z) > 2.5) place('pine', x, z, .75 + r() * .35, r() * 6.28, .1); }
      } else if (site.id === 'forest-clearing') {
        const gm = groundMaterial(soil, moss, 2.4, 1.0, 'forest', h.wetness); this.disposables.push(gm); patch(c.x, c.z, 36, gm);
        ring(46, 13, 40, (x, z) => { const k = r(); place(k < .38 ? 'spruce' : k < .58 ? 'fir' : k < .8 ? 'oak' : 'birch', x, z, .8 + r() * .45, r() * 6.28, .1); });
        // undergrowth in clumps (around tree bases, logs and shade), not a uniform scatter
        const clump = (n: number, cx: number, cz: number, spread: number, fn: (x: number, z: number) => void) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread; fn(cx + Math.cos(a) * d, cz + Math.sin(a) * d); } };
        const hasBilberry = !!lib.get('bilberry');
        ring(14, 9, 32, (x, z) => { const k = r(); clump(k < .5 ? 9 : 6, x, z, 2.6, (fx, fz) => place(k < .5 ? 'fern' : hasBilberry ? 'bilberry' : 'bush', fx, fz, (k < .5 ? .7 : 1) + r() * .5, r() * 6.28, .02)); });
        ring(10, 12, 30, (x, z) => place('bush', x, z, .8 + r() * .5, r() * 6.28, .05));
        ring(30, 3, 34, (x, z) => place('fern', x, z, .55 + r() * .5, r() * 6.28, .02));
        ring(4, 4, 16, (x, z) => place('stump', x, z, .8 + r() * .5, r() * 6.28, .05));
        ring(3, 5, 18, (x, z) => place('log', x, z, .8 + r() * .3, r() * 6.28, .1, .02));
        ring(12, 2, 24, (x, z) => place('twigs', x, z, .8 + r() * .5, r() * 6.28, 0));
        ring(5, 6, 22, (x, z) => place(r() < .5 ? 'boulder_a' : 'boulder_b', x, z, .45 + r() * .4, r() * 6.28, .35));
        ring(6, 3, 20, (x, z) => place('pebbles', x, z, 1 + r() * .6, r() * 6.28, 0));
      } else {
        const gm = groundMaterial(gravel, moss, 1.5, 1.0, 'slope', h.wetness); this.disposables.push(gm); patch(c.x, c.z, 32, gm);
        ring(6, 10, 30, (x, z) => place('strata', x, z, .7 + r() * .7, r() * 6.28, .35));
        ring(1, 14, 22, (x, z) => place('sea_cliff', x, z, .75, r() * 6.28, .4));
        ring(14, 3, 30, (x, z) => place(r() < .5 ? 'boulder_a' : 'boulder_b', x, z, .4 + r() * .9, r() * 6.28, .3));
        ring(40, 1, 30, (x, z) => place('pebbles', x, z, .8 + r() * 1.1, r() * 6.28, 0));
        ring(9, 10, 40, (x, z) => place(r() < .6 ? 'pine' : 'fir', x, z, .6 + r() * .35, r() * 6.28, .1));
        ring(16, 4, 34, (x, z) => place('juniper', x, z, .7 + r() * .6, r() * 6.28, .05));
        ring(30, 3, 32, (x, z) => place('seagrass', x, z, .8 + r() * .5, r() * 6.28, .02));
      }
    }
    for (const b of this.batches) b.build(root);
    // LOD driver: an invisible, never-culled mesh whose onBeforeRender receives the active camera.
    const driverGeo = new THREE.BufferGeometry(); driverGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    const driverMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const driver = new THREE.Mesh(driverGeo, driverMat); driver.frustumCulled = false; driver.name = 'env-art lod driver';
    driver.onBeforeRender = (_r, _s, camera) => { const now = performance.now(); if (now - this.lastUpdate < 200) return; this.lastUpdate = now; this.updateLod(camera.position); };
    root.add(driver); this.disposables.push(driverGeo, driverMat);
    h.scene.add(root); this.root = root;
    return this.stats();
  }

  updateLod(camera: THREE.Vector3) { const c: [number, number, number] = [0, 0, 0]; for (const b of this.batches) b.update(camera, c); this.lodCounts = c; }

  stats(): EnvArtStats {
    const instances: Record<string, number> = {}; let draw = 0, tris = 0;
    for (const b of this.batches) { instances[b.name] = b.size; b.meshes.forEach(parts => parts.forEach(m => { if (m.count) { draw++; tris += (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3 * m.count; } })); }
    this.root?.children.forEach(o => { if (o instanceof THREE.Mesh && o.name === 'env-art ground patch') { draw++; tris += (o.geometry.index?.count ?? 0) / 3; } });
    return { active: !!this.root, sites: this.sites(), instances, drawCalls: draw, lodCounts: this.lodCounts, textures: this.textureCount, textureBytesEstimate: Math.round(this.textureBytes), geometryTriangles: Math.round(tris) };
  }

  disable(): EnvArtStats {
    this.root?.removeFromParent(); this.root = undefined; this.batches = [];
    for (const d of this.disposables) d.dispose(); this.disposables = []; this.textureBytes = 0; this.textureCount = 0; this.lodCounts = [0, 0, 0];
    return this.stats();
  }
}
