import * as THREE from 'three';
import { asset } from '../environmentArtOverhaul';
import { compressedSource } from '../compressedTextures';
import { GROUND_LAYERS, GROUND_TILE } from './landscapeCatalog';

/** Terrain material of the v0.19 landscape art. It reads the attributes the island already has (surfaceWeights, surfaceClimate),
 * keeps two texture arrays (two samplers for twelve PBR layers), blends the three strongest layers by height and needs no new terrain data. */
type ArrayMap = THREE.DataArrayTexture | THREE.CompressedArrayTexture;
export interface GroundTextures { albedo: ArrayMap; surface: ArrayMap; bytes: number; dispose(): void }
async function pixels(rel: string, size: number): Promise<Uint8ClampedArray> {
  const r = await fetch(asset(rel)); if (!r.ok) throw new Error(`landscape: ${rel} ${r.status}`); const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(size, size), g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, size, size); bmp.close(); return g.getImageData(0, 0, size, size).data;
}
/** albedo array: RGB colour, A height. surface array: RG normal, B roughness, A occlusion. */
export async function loadGroundTextures(anisotropy: number, colour: 512 | 1024 = 512, surface: 256 | 512 = 256): Promise<GroundTextures> {
  const packed = await compressedSource(), pa = packed?.load(`textures-land/ground-albedo-${colour}.webp`, false), ps = packed?.load(`textures-land/ground-surface-${surface}.webp`, false);
  if (pa && ps) {
    const [a, s] = await Promise.all([pa, ps]), ready = (t: THREE.Texture, srgb: boolean) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = anisotropy; t.needsUpdate = true; return t as THREE.CompressedArrayTexture; };
    const albedo = ready(a.texture, true), surf = ready(s.texture, false); return { albedo, surface: surf, bytes: a.bytes + s.bytes, dispose() { albedo.dispose(); surf.dispose(); } };
  }
  const n = GROUND_LAYERS.length, A = new Uint8Array(colour * colour * 4 * n), S = new Uint8Array(surface * surface * 4 * n), src = colour === 1024 ? 1024 : 512;
  await Promise.all(GROUND_LAYERS.map(async (name, i) => { const d = `textures-land/${name}`, [a, h, m, o] = await Promise.all([pixels(`${d}/albedo-${src}.webp`, colour), pixels(`${d}/ha-${src}.webp`, colour), pixels(`${d}/nrm-512.webp`, surface), pixels(`${d}/ha-512.webp`, surface)]);
    for (let p = 0, q = i * colour * colour * 4; p < a.length; p += 4, q += 4) { A[q] = a[p]!; A[q + 1] = a[p + 1]!; A[q + 2] = a[p + 2]!; A[q + 3] = h[p]!; } for (let p = 0, q = i * surface * surface * 4; p < m.length; p += 4, q += 4) { S[q] = m[p]!; S[q + 1] = m[p + 1]!; S[q + 2] = m[p + 2]!; S[q + 3] = o[p + 1]!; } }));
  const tex = (data: Uint8Array, s: number, srgb: boolean) => { const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, s, s, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true; return t; };
  const albedo = tex(A, colour, true), surf = tex(S, surface, false); return { albedo, surface: surf, bytes: Math.round((A.length + S.length) * 4 / 3), dispose() { albedo.dispose(); surf.dispose(); } };
}
const L = Object.fromEntries(GROUND_LAYERS.map((n, i) => [n, i])) as Record<typeof GROUND_LAYERS[number], number>;
const HEAD = /* glsl */`
uniform sampler2DArray lsA;uniform sampler2DArray lsS;uniform float lsWet;uniform float lsDebug;varying vec3 vLP;varying vec3 vLN;varying vec3 vLW;varying vec4 vLC;
const float lsTile[12]=float[12](${GROUND_LAYERS.map(n => GROUND_TILE[n].toFixed(2)).join(',')});
float lsH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float lsN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lsH(i),lsH(i+vec2(1,0)),f.x),mix(lsH(i+vec2(0,1)),lsH(i+1.),f.x),f.y);}
float lsF(vec2 p){return lsN(p)*.55+lsN(p*2.13+7.1)*.28+lsN(p*4.31-3.7)*.17;}
const mat2 lsR=mat2(.7986,.6018,-.6018,.7986);
void lsTop(int i,vec2 p,vec2 dx,vec2 dy,float pick,out vec4 a,out vec4 s){float t=1./lsTile[i],l=float(i);vec2 q=lsR*p*t*.713+vec2(.37,.61),qx=lsR*dx*t*.713,qy=lsR*dy*t*.713;vec4 a0=textureGrad(lsA,vec3(p*t,l),dx*t,dy*t),a1=textureGrad(lsA,vec3(q,l),qx,qy);float m=smoothstep(.42,.58,pick+(a1.a-a0.a)*.22);a=mix(a0,a1,m);vec4 s0=textureGrad(lsS,vec3(p*t,l),dx*t,dy*t),s1=textureGrad(lsS,vec3(q,l),qx,qy);vec2 n0=(s0.xy*2.-1.)*vec2(1,-1),n1=((s1.xy*2.-1.)*vec2(1,-1))*lsR;s=vec4(mix(n0,n1,m),mix(s0.zw,s1.zw,m));}`;
const BODY = /* glsl */`
vec3 gp=vLP,gN=normalize(vLN);vec2 gx=dFdx(gp.xz),gy=dFdy(gp.xz);float viewD=length(vViewPosition);
float n1=lsF(gp.xz*.0125),n2=lsF(gp.xz*.071+19.),n3=lsF(gp.xz*.43-7.);float steep=1.-gN.y;
vec3 w3=vLW+vec3((n2-.5)*.30+(n3-.5)*.16,(n2-.5)*.22+(n3-.5)*.22,(.5-n3)*.10)*smoothstep(0.,.12,vLW)*smoothstep(0.,.12,1.-vLW);w3=max(w3,0.);w3/=max(.001,w3.x+w3.y+w3.z);
vec4 cl=clamp(vLC+(vec4(n3,n2,n2,n3)-.5)*vec4(.30,.42,.34,.26)*smoothstep(vec4(0.),vec4(.15),vLC),0.,1.);float W[12];
{float sR=smoothstep(.15,.33,steep),sG=max(smoothstep(.26,.42,steep)*.8,smoothstep(.09,.19,steep)*smoothstep(15.,30.,gp.y)*smoothstep(.50,.62,n2)*.92),berm=smoothstep(1.3,2.,gp.y)*(1.-smoothstep(3.,4.2,gp.y)),low=1.-smoothstep(-.6,.35,gp.y),p2=smoothstep(.50,.64,n2),aB=smoothstep(30.,48.,gp.y);
float sh=w3.x*min(1.,p2*(berm*1.1+low)+smoothstep(.10,.22,steep)*.7);W[${L.shingle}]=sh;W[${L.sand}]=w3.x-sh;W[${L.cliff}]=w3.y*sR+w3.z*sG;float sc=w3.y*(1.-sR)*(1.-aB*.45*smoothstep(.4,.6,n2));W[${L.scree}]=sc;float tr=w3.y*(1.-sR)-sc;
float g=w3.z*(1.-sG),m=g*cl.w*(.55+.45*smoothstep(.35,.6,n2)),mg=g*cl.w-m;W[${L.mud}]=m;g*=1.-cl.w;float as=g*cl.x*smoothstep(.46,.62,n2),ag=g*cl.x-as;g*=1.-cl.x;
float shd=smoothstep(.30,.85,cl.z),wo=g*shd,mo=wo*smoothstep(.55,.70,n2)*.9,gl=wo*smoothstep(.40,.58,n1)*(1.-smoothstep(.55,.70,n2))*.85;W[${L.moss}]=mo;W[${L.litter}]=wo-mo-gl;g*=1.-shd;float al=g*aB;g-=al;float du=g*(1.-smoothstep(3.6,6.2,gp.y))*.75;g-=du;
float so=g*smoothstep(.68,.82,n3*.45+n2*.55),dr=(g-so)*smoothstep(.58,.74,n1)*.6;W[${L.grass}]=g-so-dr+gl+mg;W[${L.drygrass}]=dr+du+ag;W[${L.soil}]=so+as;W[${L.alpine}]=al+tr;W[${L.snow}]=0.;}
int i0=0,i1=1,i2=2;float w0=-1.,w1=-1.,w2=-1.;for(int i=0;i<12;i++){float w=W[i];if(w>w0){w2=w1;i2=i1;w1=w0;i1=i0;w0=w;i0=i;}else if(w>w1){w2=w1;i2=i1;w1=w;i1=i;}else if(w>w2){w2=w;i2=i;}}
float pick=lsF(gp.xz*.19+31.);vec4 A0,A1,A2,S0,S1,S2;lsTop(i0,gp.xz,gx,gy,pick,A0,S0);A1=A0;S1=S0;A2=A0;S2=S0;if(w1>.02)lsTop(i1,gp.xz,gx,gy,pick,A1,S1);if(w2>.03)lsTop(i2,gp.xz,gx,gy,pick,A2,S2);
float h0=w0+A0.a*.42*step(.001,w0),h1=w1>.02?w1+A1.a*.42:0.,h2=w2>.03?w2+A2.a*.42:0.,hm=max(h0,max(h1,h2))-.16;vec3 b3=max(vec3(h0,h1,h2)-hm,0.)*vec3(1.,smoothstep(.02,.08,w1),smoothstep(.03,.09,w2));b3/=max(.0001,b3.x+b3.y+b3.z);
vec3 col=A0.rgb*b3.x+A1.rgb*b3.y+A2.rgb*b3.z;vec4 sf=S0*b3.x+S1*b3.y+S2*b3.z;float relief=A0.a*b3.x+A1.a*b3.y+A2.a*b3.z;vec3 pert=vec3(sf.x,0.,sf.y);
float cw=(i0==${L.cliff}?b3.x:0.)+(i1==${L.cliff}?b3.y:0.)+(i2==${L.cliff}?b3.z:0.);
if(cw>.01&&steep>.06){vec3 tb=pow(abs(gN),vec3(5.));tb.y*=.35;tb/=tb.x+tb.y+tb.z;float t=1./lsTile[${L.cliff}];vec2 ux=vec2(gp.z,-gp.y)*t+vec2((n3-.5)*.05),uz=vec2(gp.x,-gp.y)*t+vec2((n3-.5)*.05),ux2=ux*.31+.4,uz2=uz*.31+.4;const float C=${L.cliff}.;vec4 cx=mix(texture(lsA,vec3(ux,C)),texture(lsA,vec3(ux2,C)),.38),cz=mix(texture(lsA,vec3(uz,C)),texture(lsA,vec3(uz2,C)),.38);vec4 sx=texture(lsS,vec3(ux,C)),sz=texture(lsS,vec3(uz,C)),sx2=texture(lsS,vec3(ux2,C)),sz2=texture(lsS,vec3(uz2,C));vec4 ca=(cx*tb.x+cz*tb.z)/max(.001,tb.x+tb.z);float side=smoothstep(.06,.24,steep);col=mix(col,ca.rgb,cw*side);relief=mix(relief,ca.a,cw*side);vec2 nx=(sx.xy+sx2.xy*1.2)-1.1,nz=(sz.xy+sz2.xy*1.2)-1.1;pert=mix(pert,vec3(nz.x*tb.z,nx.y*tb.x+nz.y*tb.z,nx.x*tb.x)*1.9,cw*side);sf.zw=mix(sf.zw,(sx.zw*tb.x+sz.zw*tb.z)/max(.001,tb.x+tb.z),cw*side);}
// snow settles into the hollows first, then covers; it slides off steep faces
float snowW=smoothstep(.16,.62,cl.y+(n3-.5)*.22-relief*.20+(1.-steep)*.10-.06)*(1.-smoothstep(.20,.40,steep));if(snowW>.01){vec4 a,s;lsTop(${L.snow},gp.xz,gx,gy,pick,a,s);col=mix(col,a.rgb*.70,snowW);sf=mix(sf,s,snowW);pert=mix(pert,vec3(s.x,0.,s.y),snowW);}
col*=mix(1.,.74,clamp(W[6]+W[7]*.4,0.,1.)*(1.-snowW));
// large-scale colour: nobody should see the same square metre twice
float veg=clamp(W[${L.grass}]+W[${L.moss}]+W[${L.drygrass}]*.6+W[${L.alpine}]*.5,0.,1.)*(1.-snowW);float mac=lsF(gp.xz*.031+53.),mac2=lsF(gp.xz*.0061-11.);col*=mix(vec3(1.),mix(vec3(.80,.90,.86),vec3(1.20,1.08,.88),mac*.6+mac2*.4),veg*.85);col*=mix(.84,1.16,mac*.55+n3*.45);col=mix(col,col*mix(vec3(.90,.94,1.),vec3(1.10,1.02,.90),mac2),(1.-veg)*(1.-snowW)*.8);
{float lt=clamp(W[2]+W[4]*(1.-cl.x)*.9,0.,1.)*(1.-snowW);float lg=dot(col,vec3(.3,.59,.11));col=mix(col,mix(vec3(lg),col,.62)*vec3(.90,.96,.92),lt);col=mix(col,vec3(.085,.105,.045)*(.7+.6*mac),lt*.45*smoothstep(35.,160.,viewD));}
col*=mix(1.,1.55,clamp(W[0]+W[2]+W[3]*.7+W[4]*.8+W[5]*.5+W[11]*.7+W[1]*.3,0.,1.)*(1.-snowW));
// water: swash and tide line, wrack, rain. Loose ground darkens, hollows hold a film of water
float porous=1.-clamp(W[${L.cliff}]*.6+snowW*.7,0.,1.),shore=(1.-smoothstep(.35,1.15,gp.y+(n2-.5)*.7+(n3-.5)*.25))*clamp(vLW.x*1.4+vLW.y,0.,1.),wrack=smoothstep(.95,1.08,gp.y+(n2-.5)*.55)*(1.-smoothstep(1.12,1.42,gp.y+(n2-.5)*.55))*smoothstep(.42,.62,n3)*clamp(vLW.x*1.6,0.,1.);col=mix(col,vec3(.055,.043,.026),wrack*.62*(1.-snowW));
float damp=max(max(lsWet*.85,shore),cl.w*.55*W[${L.mud}]);col*=mix(vec3(1.),mix(vec3(.72,.74,.76),vec3(.46,.50,.52),porous),damp);float film=damp*smoothstep(.55,.15,relief+(1.-lsWet)*(1.-shore)*.4)*(1.-smoothstep(.05,.14,steep))*(1.-snowW);float ao=mix(1.,sf.w,.85);
diffuseColor.rgb=col*mix(1.,ao,.35);if(lsDebug>.5){vec3 dc=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*2.399;dc+=W[i]*(.5+.5*cos(vec3(a,a+2.09,a+4.19)));}diffuseColor.rgb=mix(dc,vec3(1.),snowW);}`;

export interface GroundMaterialHandle { material: THREE.MeshStandardMaterial; debug: { value: number } }
export function landscapeGroundMaterial(tex: GroundTextures, wetness: { value: number }): GroundMaterialHandle {
  const m = new THREE.MeshStandardMaterial({ name: 'landscape ground', roughness: 1, metalness: 0 }), debug = { value: 0 };
  m.userData.surfaceWetness = wetness;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { lsA: { value: tex.albedo }, lsS: { value: tex.surface }, lsWet: wetness, lsDebug: debug });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surfaceWeights;attribute vec4 surfaceClimate;varying vec3 vLP;varying vec3 vLN;varying vec3 vLW;varying vec4 vLC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;vLN=normal;vLW=surfaceWeights;vLC=surfaceClimate;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <map_fragment>', BODY)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(sf.z,.05,1.);roughnessFactor=mix(roughnessFactor,.42,damp*.6);roughnessFactor=mix(roughnessFactor,.10,film*.85);')
      .replace('#include <normal_fragment_maps>', 'float nk=mix(1.25,.35,smoothstep(12.,90.,viewD))*(1.-film*.9);normal=normalize(mat3(viewMatrix)*normalize(gN+pert*nk));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=mix(.45,1.,damp);material.specularF90*=mix(.35,1.,damp);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(1.,ao,.6)*1.25;reflectedLight.indirectSpecular*=ao;');
  };
  m.customProgramCacheKey = () => 'landscape-ground-v1'; return { material: m, debug };
}
