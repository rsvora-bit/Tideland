import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset } from '../environmentArtOverhaul';
import { FARTHEST, SKY_ORDER } from '../../skyOrder';
import { compressedSource } from '../compressedTextures';
import { hash2 } from './landscapeCatalog';

/** Distant massifs. Same contract as the current horizon (a ring centred on the camera, no depth writes, drawn after the sky),
 * so the map, the world shape and collisions stay untouched. Each depth layer is one merged mesh = one draw call. */
export const MASSIFS = ['horn', 'wall', 'twins', 'dome', 'escarp', 'foothills'] as const;
export interface HorizonSlot { massif: typeof MASSIFS[number]; angle: number; radius: number; scale: number; height: number; mirror: boolean; layer: 0 | 1 | 2 }
/** Deterministic plan: hero peaks behind, broad ridges between them, foothills in front; open sea stays visible in two gaps. */
export function horizonPlan(seed: number): HorizonSlot[] {
  const h = (i: number, q: number) => hash2(seed + i * 17, q * 91 + i, 40417), turn = h(0, 9) * Math.PI * 2, out: HorizonSlot[] = [];
  const far = ['horn', 'wall', 'twins', 'wall', 'horn', 'twins'] as const, farAt = [0, .74, 1.42, 3.05, 3.72, 4.5];
  farAt.forEach((a, i) => out.push({ massif: far[i]!, angle: turn + a + (h(i, 1) - .5) * .16, radius: 1290 + h(i, 2) * 110, scale: 1.12 + h(i, 3) * .3, height: (i === 0 ? 1.28 : .86 + h(i, 4) * .34), mirror: h(i, 5) > .5, layer: 2 }));
  const mid = ['escarp', 'dome', 'wall', 'dome', 'escarp'] as const; [.34, 1.1, 1.78, 3.4, 4.14].forEach((a, i) => out.push({ massif: mid[i]!, angle: turn + a + (h(i, 11) - .5) * .2, radius: 1090 + h(i, 12) * 80, scale: .9 + h(i, 13) * .25, height: .66 + h(i, 14) * .3, mirror: h(i, 15) > .5, layer: 1 }));
  [.08, .92, 1.6, 3.2, 3.95, 4.72].forEach((a, i) => out.push({ massif: i % 3 === 1 ? 'dome' : 'foothills', angle: turn + a + (h(i, 21) - .5) * .24, radius: 930 + h(i, 22) * 60, scale: .62 + h(i, 23) * .25, height: .42 + h(i, 24) * .3, mirror: h(i, 25) > .5, layer: 0 }));
  return out;
}
export interface HorizonHandle { group: THREE.Group; triangles: number; bytes: number; update(fog: THREE.Color, sun: THREE.Vector3, sunColor: THREE.Color, sky: THREE.Color, daylight: number, haze: number): void; dispose(): void }
export async function createHorizon(seed: number, lod: 0 | 1 | 2 = 1, atlasSize: 512 | 1024 = 1024, resolveAsset: (relativePath: string) => string = asset): Promise<HorizonHandle> {
  const [gl, packed] = await Promise.all([new GLTFLoader().loadAsync(resolveAsset('models-land/horizon.glb')), (async () => { const compressed = /* a compressed 1024 px atlas needs no more memory than the plain 512 px one */ await (await compressedSource())?.load('textures-land/horizon/atlas-1024.webp', false); return compressed ?? { texture: await new THREE.TextureLoader().loadAsync(resolveAsset(`textures-land/horizon/atlas-${atlasSize}.webp`)) as THREE.Texture, bytes: Math.round(atlasSize * atlasSize * 4 * 4 / 3) }; })()]), atlas: THREE.Texture = packed.texture;
  atlas.colorSpace = THREE.NoColorSpace; atlas.flipY = false; atlas.anisotropy = 4; atlas.needsUpdate = true;
  const src = new Map<string, THREE.BufferGeometry>(); gl.scene.traverse(o => { if (o instanceof THREE.Mesh) src.set(o.name, o.geometry as THREE.BufferGeometry); });
  const group = new THREE.Group(); group.name = 'Landscape horizon'; const U = { hzA: { value: atlas }, hzFog: { value: new THREE.Color() }, hzSun: { value: new THREE.Vector3() }, hzSunC: { value: new THREE.Color() }, hzSky: { value: new THREE.Color() }, hzDay: { value: 1 }, hzHaze: { value: 0 } }; let triangles = 0; const mats: THREE.Material[] = [], geos: THREE.BufferGeometry[] = [];
  for (const layer of [2, 1, 0] as const) {
    const tris: { d: number; v: number[] }[] = [], P: number[] = [], UV: number[] = [], T: number[] = []; let base = 0;
    for (const s of horizonPlan(seed).filter(x => x.layer === layer)) {
      const g = src.get(`massif_${s.massif}__lod${layer === 2 ? lod : Math.min(2, lod + (layer === 0 ? 1 : 0))}`); if (!g) throw new Error(`landscape: missing massif ${s.massif}`);
      const p = g.getAttribute('position'), uv = g.getAttribute('uv'), ix = g.index!, mir = s.mirror ? -1 : 1, yaw = -s.angle - Math.PI / 2, c = Math.cos(yaw), q = Math.sin(yaw), ox = Math.cos(s.angle) * s.radius, oz = Math.sin(s.angle) * s.radius, W: THREE.Vector3[] = [];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) * s.scale * mir, y = p.getY(i) * s.height, z = -p.getZ(i) * s.scale, wx = ox + x * c + z * q, wz = oz - x * q + z * c; W.push(new THREE.Vector3(wx, y, wz)); P.push(wx, y - 6, wz); UV.push(uv.getX(i), uv.getY(i)); T.push(yaw, mir, s.height / s.scale); }
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3(); for (let i = 0; i < ix.count; i += 3) { let a = ix.getX(i), b = ix.getX(i + 1), d = ix.getX(i + 2); const A = W[a]!, B = W[b]!, D = W[d]!; n.crossVectors(e1.subVectors(B, A), e2.subVectors(D, A)); if (n.y < 0) { [b, d] = [d, b]; n.negate(); } const cx = (A.x + B.x + D.x) / 3, cy = (A.y + B.y + D.y) / 3, cz = (A.z + B.z + D.z) / 3; if (n.x * -cx + n.y * (32 - cy) + n.z * -cz <= 0) continue; tris.push({ d: Math.hypot(cx, cz), v: [a + base, b + base, d + base] }); } base += p.count;
    }
    // seen from the centre the depth order never changes, so faces are sorted once and depth writes stay off
    tris.sort((a, b) => b.d - a.d); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('hzT', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(tris.flatMap(t => t.v)); triangles += tris.length;
    const m = new THREE.ShaderMaterial({ name: `landscape horizon ${layer}`, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, hzLayer: { value: layer } }, vertexShader: 'attribute vec3 hzT;varying vec2 vUv;varying vec3 vP;varying vec3 vT;void main(){vUv=uv;vP=position;vT=hzT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);' + FARTHEST + '}',
      fragmentShader: `uniform sampler2D hzA;uniform vec3 hzFog,hzSun,hzSunC,hzSky;uniform float hzDay,hzHaze,hzLayer;varying vec2 vUv;varying vec3 vP;varying vec3 vT;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}float f2(vec2 p){return n2(p)*.5+n2(p*2.1+9.)*.3+n2(p*4.3-5.)*.2;}
void main(){vec4 t=texture2D(hzA,vUv);vec2 l=t.xy*2.-1.;vec3 n=vec3(l.x*vT.y*vT.z,sqrt(max(.02,1.-dot(l,l))),-l.y*vT.z);n=normalize(vec3(n.x*cos(vT.x)+n.z*sin(vT.x),n.y,-n.x*sin(vT.x)+n.z*cos(vT.x)));
float y=vP.y,a=atan(vP.z,vP.x)*length(vP.xz);vec2 q=vec2(a,y*1.6+length(vP.xz)*.6);float nz=f2(q*.021),nf=f2(q*.11),fine=n2(q*.55),flat_=n.y;
vec3 rock=mix(vec3(.170,.165,.158),vec3(.330,.305,.270),nf*.6+.4*n2(vec2(a*.004,y*.20+nz*3.)));rock*=.82+.36*fine;vec3 scree=vec3(.30,.285,.26)*(.85+.3*nf),meadow=mix(vec3(.115,.140,.062),vec3(.205,.185,.090),nz),wood=mix(vec3(.022,.040,.027),vec3(.050,.070,.034),fine*.7+nf*.3);
vec3 col=mix(rock,scree,smoothstep(.25,.7,t.z)*smoothstep(.55,.78,flat_));float line=y+(nz-.5)*46.+(nf-.5)*18.;float mead=smoothstep(.50,.72,flat_)*(1.-smoothstep(96.,138.,line));col=mix(col,meadow,mead);float tree=smoothstep(.40,.60,flat_+(fine-.5)*.18)*(1.-smoothstep(52.,80.,line+(fine-.5)*14.));col=mix(col,wood,tree);
float snow=smoothstep(.46,.66,flat_+(nf-.5)*.16+t.z*.10)*smoothstep(152.,200.,line);col=mix(col,vec3(.58,.63,.70),snow);
float ao=mix(.42,1.,t.w)*mix(1.,.80,smoothstep(.35,.85,t.z)*(1.-snow));float nl=dot(n,hzSun),lit=max(0.,nl)*smoothstep(-.06,.10,hzSun.y),wrap=max(0.,nl*.6+.4);vec3 c=col*.80*(hzSunC*lit*mix(.35,1.,ao)+hzSky*ao*(.62+.38*n.y)+hzSunC*wrap*.05);
float dist=.07+hzLayer*.12,hz=1.-(1.-dist)*(1.-hzHaze*.75);hz=mix(hz,1.,(1.-smoothstep(-8.,34.+hzLayer*24.,y))*(.50+hzHaze*.4));c=mix(c,hzFog,clamp(hz,0.,1.));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    const mesh = new THREE.Mesh(g, m); mesh.name = `Landscape massif layer ${layer}`; mesh.renderOrder = SKY_ORDER + 1; mesh.frustumCulled = false; group.add(mesh); mats.push(m); geos.push(g);
  }
  for (const g of src.values()) g.dispose();
  return { group, triangles, bytes: Math.round(atlasSize * atlasSize * 4 * 4 / 3), update(fog, sun, sunColor, sky, daylight, haze) { U.hzFog.value.copy(fog); U.hzSun.value.copy(sun); U.hzSunC.value.copy(sunColor); U.hzSky.value.copy(sky); U.hzDay.value = daylight; U.hzHaze.value = haze; }, dispose() { group.removeFromParent(); mats.forEach(m => m.dispose()); geos.forEach(g => g.dispose()); atlas.dispose(); } };
}
