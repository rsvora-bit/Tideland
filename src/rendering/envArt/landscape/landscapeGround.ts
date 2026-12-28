import { stepRings } from '../../StepMarks';
import { lightUnderSea } from '../../sea/seaLight';
import { styleUniforms } from '../../shaderStyle';
import * as THREE from 'three';
import { snowExpression } from '../../snowCover';
import { asphaltPatchGLSL } from '../../asphalt';
import { ROAD_HALF, type TransportPlan } from '../../../world/transport';
import { asset } from '../environmentArtOverhaul';
import { envArtAssetUrl } from '../envArtAssetPath';
import { compressedSource } from '../compressedTextures';
import { bindSkyReflection, SKY_REFLECTION_GLSL } from '../../skyReflection';
import { GROUND_LAYERS, GROUND_TILE } from './landscapeCatalog';

/** Terrain material of the v0.19 landscape art. It reads the attributes the island already has (surfaceWeights, surfaceClimate),
 * keeps two texture arrays (two samplers for twelve PBR layers), blends the three strongest layers by height and needs no new terrain data. */
export interface GroundTextures { albedo: THREE.Texture; surface: THREE.Texture; bytes: number; dispose(): void }
async function pixels(rel: string, size: number): Promise<Uint8ClampedArray> {
  const url = import.meta.env.DEV ? asset(rel) : envArtAssetUrl(import.meta.env.BASE_URL, 'world', rel, false);
  const r = await fetch(url); if (!r.ok) throw new Error(`landscape: ${rel} ${r.status}`); const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(size, size), g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, size, size); bmp.close(); return g.getImageData(0, 0, size, size).data;
}
/** albedo array: RGB colour, A height. surface array: RG normal, B roughness, A occlusion. */
export async function loadGroundTextures(anisotropy: number, colour: 512 | 1024 = 512, surface: 256 | 512 = 256): Promise<GroundTextures> {
  const packed = await compressedSource(), pair = packed && await Promise.all([packed.load(`textures-land/ground-albedo-${colour}.webp`, false), packed.load(`textures-land/ground-surface-${surface}.webp`, false)]);
  if (pair?.[0] && pair[1]) { const [a, b] = [pair[0], pair[1]]; for (const [t, srgb] of [[a.texture, true], [b.texture, false]] as const) { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = anisotropy; t.needsUpdate = true; } return { albedo: a.texture, surface: b.texture, bytes: a.bytes + b.bytes, dispose() { a.texture.dispose(); b.texture.dispose(); } }; }
  pair?.forEach(half => half?.texture.dispose());
  const n = GROUND_LAYERS.length, A = new Uint8Array(colour * colour * 4 * n), S = new Uint8Array(surface * surface * 4 * n), src = colour === 1024 ? 1024 : 512;
  await Promise.all(GROUND_LAYERS.map(async (name, i) => { const d = `textures-land/${name}`, [a, h, m, o] = await Promise.all([pixels(`${d}/albedo-${src}.webp`, colour), pixels(`${d}/ha-${src}.webp`, colour), pixels(`${d}/nrm-512.webp`, surface), pixels(`${d}/ha-512.webp`, surface)]);
    for (let p = 0, q = i * colour * colour * 4; p < a.length; p += 4, q += 4) { A[q] = a[p]!; A[q + 1] = a[p + 1]!; A[q + 2] = a[p + 2]!; A[q + 3] = h[p]!; } for (let p = 0, q = i * surface * surface * 4; p < m.length; p += 4, q += 4) { S[q] = m[p]!; S[q + 1] = m[p + 1]!; S[q + 2] = m[p + 2]!; S[q + 3] = o[p + 1]!; } }));
  const tex = (data: Uint8Array, s: number, srgb: boolean) => { const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, s, s, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true; return t; };
  const albedo = tex(A, colour, true), surf = tex(S, surface, false); return { albedo, surface: surf, bytes: Math.round((A.length + S.length) * 4 / 3), dispose() { albedo.dispose(); surf.dispose(); } };
}
const L = Object.fromEntries(GROUND_LAYERS.map((n, i) => [n, i])) as Record<typeof GROUND_LAYERS[number], number>;
const HEAD = /* glsl */`
uniform sampler2DArray lsA;uniform sampler2DArray lsS;uniform float lsWet,lsPool;uniform vec4 lsSteps[4];uniform float shaderStyle;uniform float lsDebug;uniform sampler2D lsRoad;uniform float lsRoadSize;uniform float lsPaved;varying vec3 vLP;varying vec3 vLN;varying vec3 vLW;varying vec4 vLC;
const float lsTile[12]=float[12](${GROUND_LAYERS.map(n => GROUND_TILE[n].toFixed(2)).join(',')});
float lsH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float lsN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lsH(i),lsH(i+vec2(1,0)),f.x),mix(lsH(i+vec2(0,1)),lsH(i+1.),f.x),f.y);}
float lsF(vec2 p){return lsN(p)*.55+lsN(p*2.13+7.1)*.28+lsN(p*4.31-3.7)*.17;}
float lsCrack(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=g+vec2(lsH(i+g),lsH(i+g+17.3))-f;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
${asphaltPatchGLSL('lsMend','lsH')}
const mat2 lsR=mat2(.7986,.6018,-.6018,.7986);
void lsTop(int i,vec2 p,vec2 dx,vec2 dy,float pick,out vec4 a,out vec4 s){float t=1./lsTile[i],l=float(i);vec2 q=lsR*p*t*.713+vec2(.37,.61),qx=lsR*dx*t*.713,qy=lsR*dy*t*.713;vec4 a0=textureGrad(lsA,vec3(p*t,l),dx*t,dy*t),a1=textureGrad(lsA,vec3(q,l),qx,qy);float m=smoothstep(.42,.58,pick+(a1.a-a0.a)*.22);a=mix(a0,a1,m);vec4 s0=textureGrad(lsS,vec3(p*t,l),dx*t,dy*t),s1=textureGrad(lsS,vec3(q,l),qx,qy);vec2 n0=(s0.xy*2.-1.)*vec2(1,-1),n1=((s1.xy*2.-1.)*vec2(1,-1))*lsR;s=vec4(mix(n0,n1,m),mix(s0.zw,s1.zw,m));}`;
const BODY = /* glsl */`
vec3 gp=vLP,gN=normalize(vLN);vec2 gx=dFdx(gp.xz),gy=dFdy(gp.xz);float viewD=length(vViewPosition);
float n1=lsF(gp.xz*.0125),n2=lsF(gp.xz*.071+19.),n3=lsF(gp.xz*.43-7.);float steep=1.-gN.y;
vec3 w3=vLW+vec3((n2-.5)*.30+(n3-.5)*.16,(n2-.5)*.22+(n3-.5)*.22,(.5-n3)*.10)*smoothstep(0.,.12,vLW)*smoothstep(0.,.12,1.-vLW);w3=max(w3,0.);w3/=max(.001,w3.x+w3.y+w3.z);
vec4 cl=clamp(vLC+(vec4(n3,n2,n2,n3)-.5)*vec4(.30,.42,.34,.26)*smoothstep(vec4(0.),vec4(.15),vLC),0.,1.);float W[12];
{float sR=smoothstep(.15,.33,steep),sG=max(smoothstep(.26,.42,steep)*.8,smoothstep(.09,.19,steep)*smoothstep(15.,30.,gp.y)*smoothstep(.50,.62,n2)*.92),berm=smoothstep(1.3,2.,gp.y)*(1.-smoothstep(3.,4.2,gp.y)),low=1.-smoothstep(-.6,.35,gp.y),p2=smoothstep(.50,.80,n2*.7+n3*.3)*.55*(1.-smoothstep(2.4,3.1,gp.y)),aB=smoothstep(30.,48.,gp.y);
float sh=w3.x*min(1.,p2*(berm*1.1+low)+smoothstep(.10,.22,steep)*.7);W[${L.shingle}]=sh;W[${L.sand}]=w3.x-sh;W[${L.cliff}]=w3.y*sR+w3.z*sG;float sc=w3.y*(1.-sR)*(1.-aB*.45*smoothstep(.4,.6,n2));W[${L.scree}]=sc;float tr=w3.y*(1.-sR)-sc;
float g=w3.z*(1.-sG),m=g*cl.w*(.55+.45*smoothstep(.35,.6,n2)),mg=g*cl.w-m;W[${L.mud}]=m;g*=1.-cl.w;float as=g*cl.x*smoothstep(.46,.62,n2),ag=g*cl.x-as;g*=1.-cl.x;
float shd=smoothstep(.30,.85,cl.z),wo=g*shd,mo=wo*smoothstep(.55,.70,n2)*.9,gl=wo*smoothstep(.40,.58,n1)*(1.-smoothstep(.55,.70,n2))*.85;W[${L.moss}]=mo;W[${L.litter}]=wo-mo-gl;g*=1.-shd;float al=g*aB;g-=al;float du=g*(1.-smoothstep(3.6,6.2,gp.y))*.75;g-=du;
float so=g*smoothstep(.68,.82,n3*.45+n2*.55),dr=(g-so)*smoothstep(.58,.74,n1)*.6;W[${L.grass}]=g-so-dr+gl+mg;W[${L.drygrass}]=dr+du+ag;W[${L.soil}]=so+as;W[${L.alpine}]=al+tr;W[${L.snow}]=0.;}
// Trails belong to the ground itself: trodden soil with two ruts, a worn grass strip between them and a ragged edge.
float road=0.,rut=0.;if(lsRoadSize>0.){float rd=(1.-texture2D(lsRoad,gp.xz/lsRoadSize+.5).r)*6.;if(rd<4.5){float edge=(n3-.5)*1.5+(n2-.5)*1.7;road=(1.-smoothstep(1.15,2.7,rd+edge))*smoothstep(1.35,2.3,gp.y+(n3-.5)*.5);rut=exp(-pow((rd-.82)/.34,2.))*road*(.65+.35*n3);road*=1.-(1.-smoothstep(.12,.55,rd))*smoothstep(.42,.60,n3)*.75*(1.-cl.x);road*=mix(1.,.5,w3.x);float left=1.-road*.92;for(int i=0;i<12;i++)W[i]*=left;W[${L.soil}]+=road*(.62+rut*.5);W[${L.shingle}]+=road*.34*smoothstep(.45,.62,n2+n3*.3-.12);}}
int i0=0,i1=1,i2=2;float w0=-1.,w1=-1.,w2=-1.;for(int i=0;i<12;i++){float w=W[i];if(w>w0){w2=w1;i2=i1;w1=w0;i1=i0;w0=w;i0=i;}else if(w>w1){w2=w1;i2=i1;w1=w;i1=i;}else if(w>w2){w2=w;i2=i;}}
float pick=lsF(gp.xz*.19+31.);vec4 A0,A1,A2,S0,S1,S2;lsTop(i0,gp.xz,gx,gy,pick,A0,S0);A1=A0;S1=S0;A2=A0;S2=S0;if(w1>.02)lsTop(i1,gp.xz,gx,gy,pick,A1,S1);if(w2>.03)lsTop(i2,gp.xz,gx,gy,pick,A2,S2);
float h0=w0+A0.a*.42*step(.001,w0),h1=w1>.02?w1+A1.a*.42:0.,h2=w2>.03?w2+A2.a*.42:0.,hm=max(h0,max(h1,h2))-.16;vec3 b3=max(vec3(h0,h1,h2)-hm,0.)*vec3(1.,smoothstep(.02,.08,w1),smoothstep(.03,.09,w2));b3/=max(.0001,b3.x+b3.y+b3.z);
vec3 col=A0.rgb*b3.x+A1.rgb*b3.y+A2.rgb*b3.z;vec4 sf=S0*b3.x+S1*b3.y+S2*b3.z;float relief=A0.a*b3.x+A1.a*b3.y+A2.a*b3.z;vec3 pert=vec3(sf.x,0.,sf.y);
// Open ground dries first; under trees the damp stays longer.
float wetL=lsWet<=.001?0.:pow(lsWet,mix(1.45,.62,cl.z)),poolL=lsPool<=.001?0.:pow(lsPool,mix(1.15,.72,cl.z));
float cw=(i0==${L.cliff}?b3.x:0.)+(i1==${L.cliff}?b3.y:0.)+(i2==${L.cliff}?b3.z:0.);
if(cw>.01&&steep>.06){vec3 tb=pow(abs(gN),vec3(5.));tb.y*=.35;tb/=tb.x+tb.y+tb.z;float t=1./lsTile[${L.cliff}];vec2 ux=vec2(gp.z,-gp.y)*t+vec2((n3-.5)*.05),uz=vec2(gp.x,-gp.y)*t+vec2((n3-.5)*.05),ux2=ux*.31+.4,uz2=uz*.31+.4;const float C=${L.cliff}.;vec4 cx=mix(texture(lsA,vec3(ux,C)),texture(lsA,vec3(ux2,C)),.38),cz=mix(texture(lsA,vec3(uz,C)),texture(lsA,vec3(uz2,C)),.38);vec4 sx=texture(lsS,vec3(ux,C)),sz=texture(lsS,vec3(uz,C)),sx2=texture(lsS,vec3(ux2,C)),sz2=texture(lsS,vec3(uz2,C));vec4 ca=(cx*tb.x+cz*tb.z)/max(.001,tb.x+tb.z);float side=smoothstep(.06,.24,steep);col=mix(col,ca.rgb,cw*side);relief=mix(relief,ca.a,cw*side);vec2 nx=(sx.xy+sx2.xy*1.2)-1.1,nz=(sz.xy+sz2.xy*1.2)-1.1;pert=mix(pert,vec3(nz.x*tb.z,nx.y*tb.x+nz.y*tb.z,nx.x*tb.x)*1.9,cw*side);sf.zw=mix(sf.zw,(sx.zw*tb.x+sz.zw*tb.z)/max(.001,tb.x+tb.z),cw*side);}
// Asphalt of the big roads: old, cracked, patched, eaten by grass and earth from the sides, with worn white paint.
float asphalt=0.,lsKeep=0.;if(lsPaved>0.){vec4 rf=texture2D(lsRoad,gp.xz/lsRoadSize+.5);float inside=rf.g*7.-3.;if(rf.g>.02&&inside>-.9){
float ragged=(n3-.5)*1.1+(n2-.5)*.9;asphalt=smoothstep(-.12,.10,inside+ragged*.55);float hole=smoothstep(.70,.76,n3*.52+n2*.48)*step(.5,inside);asphalt*=1.-hole*.85;
if(asphalt>.003){float far=smoothstep(14.,60.,viewD),fine=mix(lsN(gp.xz*31.),.5,far),grit=mix(lsN(gp.xz*83.+4.),.5,smoothstep(5.,18.,viewD));vec2 cp=gp.xz+vec2(n3-.5,n2-.5)*1.3+vec2(fine-.5,grit-.5)*.10;float c1=lsCrack(cp*.42),c2=lsCrack(cp*1.9+7.),net=smoothstep(.54,.68,lsN(gp.xz*.17+5.)*.6+n2*.4),crack=(1.-smoothstep(.004,.016,c1))*.85+(1.-smoothstep(.012,.05,c2))*net*.9;crack=min(1.,crack)*(1.-far*.6);
float across=(rf.b-.5)*12.,patchy=0.;vec3 mend=lsMend(gp.xz,n3,.012+length(fwidth(gp.xz))*.7);patchy=mend.x;vec3 tar=mix(vec3(.066,.067,.069),vec3(.112,.109,.102),n2*.6+n1*.4)*(.80+fine*.26+grit*.22);tar*=mix(1.,mix(.66,.94,mend.z),patchy)*(1.-mend.y*.42);/* wheels polish the ruts and rain stays in them */tar*=mix(1.,mix(1.13,.84,lsWet),exp(-pow((abs(across)-1.55)/.55,2.)));crack*=1.-patchy*.85;/* ruts turn white last */lsKeep=.62*asphalt*exp(-pow((abs(across)-1.55)/.6,2.))*(.7+.6*n3);tar=mix(tar,vec3(.050,.047,.042),crack*.75);tar=mix(tar,vec3(.20,.165,.115),smoothstep(.55,-.1,inside)*.55*(.5+n3));
float px=max(.012,fwidth(across)*.75),main=smoothstep(.22,.30,rf.a),wear=smoothstep(.30,.56,n3*.55+fine*.45),centre=(1.-smoothstep(.07,.07+px,abs(across)))*smoothstep(.60,.70,rf.a),side=1.-smoothstep(.055,.055+px,abs(inside-.42)),paint=max(centre,side*.9)*main*wear*(1.-crack*.8);tar=mix(tar,vec3(.50,.49,.44),paint*.78);
col=mix(col,tar,asphalt);for(int i=0;i<12;i++)W[i]*=1.-asphalt;relief=mix(relief,.45+fine*.1-crack*.35,asphalt);pert=mix(pert,vec3((fine-.5)*.35,0.,(grit-.5)*.35),asphalt);sf.zw=mix(sf.zw,vec2(mix(.86,.72,patchy),1.-crack*.5),asphalt);}}}
// snow settles into the hollows first, then covers; it slides off steep faces
float snowW=smoothstep(.16,.62,cl.y+(n3-.5)*.22-relief*.20+(1.-steep)*.10-.06-road*.20-rut*.22)*(1.-smoothstep(.20,.40,steep));if(snowW>.01){vec4 a,s;lsTop(${L.snow},gp.xz,gx,gy,pick,a,s);col=mix(col,a.rgb*.70,snowW);sf=mix(sf,s,snowW);pert=mix(pert,vec3(s.x,0.,s.y),snowW);}
col*=mix(1.,.74,clamp(W[6]+W[7]*.4,0.,1.)*(1.-snowW));
// large-scale colour: nobody should see the same square metre twice
float veg=clamp(W[${L.grass}]+W[${L.moss}]+W[${L.drygrass}]*.6+W[${L.alpine}]*.5,0.,1.)*(1.-snowW);float mac=lsF(gp.xz*.031+53.),mac2=lsF(gp.xz*.0061-11.);col*=mix(vec3(1.),mix(vec3(.80,.90,.86),vec3(1.20,1.08,.88),mac*.6+mac2*.4),veg*.85);col*=mix(.84,1.16,mac*.55+n3*.45);col=mix(col,col*mix(vec3(.90,.94,1.),vec3(1.10,1.02,.90),mac2),(1.-veg)*(1.-snowW)*.8);
{float lt=clamp(W[2]+W[4]*(1.-cl.x)*.9,0.,1.)*(1.-snowW);float lg=dot(col,vec3(.3,.59,.11));col=mix(col,mix(vec3(lg),col,.62)*vec3(.90,.96,.92),lt);col=mix(col,vec3(.085,.105,.045)*(.7+.6*mac),lt*.45*smoothstep(35.,160.,viewD));}
col*=mix(1.,1.55,clamp(W[0]+W[2]+W[3]*.7+W[4]*.8+W[5]*.5+W[11]*.7+W[1]*.3,0.,1.)*(1.-snowW));
// water: swash and tide line, wrack, rain. Loose ground darkens, hollows hold a film of water
col*=1.-rut*.24;
float porous=1.-clamp(W[${L.cliff}]*.6+snowW*.7,0.,1.),shore=(1.-smoothstep(.35,1.15,gp.y+(n2-.5)*.7+(n3-.5)*.25))*clamp(vLW.x*1.4+vLW.y,0.,1.),wrack=smoothstep(.95,1.08,gp.y+(n2-.5)*.55)*(1.-smoothstep(1.12,1.42,gp.y+(n2-.5)*.55))*smoothstep(.42,.62,n3)*clamp(vLW.x*1.6,0.,1.);col=mix(col,vec3(.055,.043,.026),wrack*.62*(1.-snowW));
float sunk=seaView*smoothstep(-.1,-.7,gp.y);shore*=1.-sunk;float damp=max(max(wetL*(.85+rut*.15),shore),cl.w*.55*W[${L.mud}])*(1.-sunk);col*=mix(vec3(1.),mix(vec3(.72,.74,.76),vec3(.46,.50,.52),porous),damp);float film=damp*smoothstep(.55,.15,relief-rut*wetL*.30+(1.-wetL)*(1.-shore)*.4)*(1.-smoothstep(.05,.14,steep))*(1.-snowW);// Standing water: ruts and hollows of flat ground fill first and spread as the rain goes on. Sand, gravel and snow let it through.
// The shader styles let it collect a little sooner and on slightly less even ground; Ultra Atmosphere sooner still, with stronger grain.
float styled=step(.5,shaderStyle),ultra=step(2.5,shaderStyle),hold=(1.-smoothstep(.012,mix(.045,.060,styled),steep))*(1.-snowW)*(1.-clamp(W[${L.sand}]*1.3+W[${L.shingle}]*.8*(1.-road)+W[${L.scree}]+W[${L.cliff}],0.,1.))*(1.-shore),basin=lsF(gp.xz*.21+61.)*.62+lsF(gp.xz*.83-23.)*.25+(1.-relief)*.13+rut*.17+road*.03+cl.w*.06;
float pool=poolL>.02?smoothstep(0.,.035,basin-mix(.80,mix(mix(.615,.575,styled),.545,ultra),smoothstep(.02,.95,poolL)))*hold:0.;pool*=1.-sunk;film*=1.-sunk;vec2 rings=vec2(0.);if(pool>.01&&skRain>.02&&viewD<34.)rings=rainRings(gp.xz)*(1.-smoothstep(16.,34.,viewD));if(pool>.01&&viewD<12.)for(int i=0;i<4;i++){vec4 st=lsSteps[i];float t=st.z/1.1;if(t<1.){vec2 v=gp.xz-st.xy;float d=length(v);rings+=v/max(d,.001)*sin(clamp((d-t*.62)*38.,-6.28,6.28))*(1.-t)*(1.-t)*st.w*2.2;}}
col=mix(col,col*vec3(.50,.50,.47),pool*.85);film=max(film,pool);
float ao=mix(1.,sf.w,.85);
diffuseColor.rgb=col*mix(1.,ao,.35);if(lsDebug>.5){vec3 dc=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*2.399;dc+=W[i]*(.5+.5*cos(vec3(a,a+2.09,a+4.19)));}diffuseColor.rgb=mix(dc,vec3(1.),snowW);}`;

export interface GroundMaterialHandle { material: THREE.MeshStandardMaterial; debug: { value: number }; /** Swaps the texture arrays in place; the caller disposes the old ones. */ use(tex: GroundTextures): void }
/** Distance to the nearest trail over the whole island: 1 on its centre line, 0 at 6 m. */
export interface RoadField { texture: THREE.DataTexture; size: number; paved?: boolean }
export function roadField(trails: readonly (readonly { x: number; z: number }[])[], size: number, resolution = 2048): RoadField {
  const data = new Uint8Array(resolution * resolution), step = size / resolution, reach = 6;
  for (const trail of trails) for (let i = 1; i < trail.length; i++) { const a = trail[i - 1]!, b = trail[i]!, dx = b.x - a.x, dz = b.z - a.z, length2 = dx * dx + dz * dz || 1, at = (v: number) => (v + size / 2) / step - .5;
    const x0 = Math.max(0, Math.floor(at(Math.min(a.x, b.x) - reach))), x1 = Math.min(resolution - 1, Math.ceil(at(Math.max(a.x, b.x) + reach))), z0 = Math.max(0, Math.floor(at(Math.min(a.z, b.z) - reach))), z1 = Math.min(resolution - 1, Math.ceil(at(Math.max(a.z, b.z) + reach)));
    for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) { const x = (k + .5) * step - size / 2, z = (j + .5) * step - size / 2, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length2)), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t), v = Math.round(255 * Math.max(0, 1 - d / reach)), o = j * resolution + k; if (v > data[o]!) data[o] = v; } }
  const texture = new THREE.DataTexture(data, resolution, resolution, THREE.RedFormat); texture.magFilter = texture.minFilter = THREE.LinearFilter; texture.needsUpdate = true; return { texture, size };
}
/** Ground picture of the roads of revision 12. R: distance to a dirt track, as `roadField`. G: metres inside the edge of a paved road. B: place across the road. A: dashes along a main road, 0 on a side road and at crossings. */
export function transportField(plan: TransportPlan, size: number, resolution = 2048, walks: readonly (readonly { x: number; z: number }[])[] = []): RoadField {
  const data = new Uint8Array(resolution * resolution * 4), step = size / resolution, byte = (v: number) => Math.max(0, Math.min(255, Math.round(v))), busy = new Map<string, number>();
  for (const road of plan.roads) if (road.kind !== 'track') for (const end of road.ends) busy.set(end, (busy.get(end) ?? 0) + 1);
  for (const road of [...plan.roads, ...walks.map(points => ({ kind: 'track' as const, points, bridges: [] as readonly { from: number; to: number }[], ends: ['', ''] as const }))]) { const half = ROAD_HALF[road.kind], paved = road.kind !== 'track', reach = paved ? half + 3 : 6, total = (road.points.length - 1) * 3;
    road.points.forEach((b, i) => { const a = road.points[i - 1]; if (!a || road.bridges.some(s => i > s.from && i <= s.to)) return;
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, at = (v: number) => (v + size / 2) / step - .5, x0 = Math.max(0, Math.floor(at(Math.min(a.x, b.x) - reach))), x1 = Math.min(resolution - 1, Math.ceil(at(Math.max(a.x, b.x) + reach))), z0 = Math.max(0, Math.floor(at(Math.min(a.z, b.z) - reach))), z1 = Math.min(resolution - 1, Math.ceil(at(Math.max(a.z, b.z) + reach)));
      for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) { const x = (k + .5) * step - size / 2, z = (j + .5) * step - size / 2, raw = ((x - a.x) * dx + (z - a.z) * dz) / l, t = Math.max(0, Math.min(l, raw)), d = Math.hypot(x - a.x - dx / l * t, z - a.z - dz / l * t), o = (j * resolution + k) * 4;
        if (!paved) { data[o] = Math.max(data[o]!, byte(255 * (1 - d / 6))); continue; }
        const edge = byte((half - d + 3) / 7 * 255); if (edge <= data[o + 1]!) continue; const s = (i - 1) * 3 + t, open = Math.min((busy.get(road.ends[0]) ?? 0) > 2 ? s : 99, (busy.get(road.ends[1]) ?? 0) > 2 ? total - s : 99);
        data[o + 1] = edge; data[o + 2] = byte(127.5 + ((x - a.x) * -dz + (z - a.z) * dx) / l / 6 * 127.5); data[o + 3] = road.kind !== 'main' || open < 9 ? 0 : byte(165 + Math.cos(s / 9 * Math.PI * 2) * 85); } }); }
  const texture = new THREE.DataTexture(data, resolution, resolution, THREE.RGBAFormat); texture.magFilter = texture.minFilter = THREE.LinearFilter; texture.needsUpdate = true; return { texture, size, paved: true };
}
export function landscapeGroundMaterial(tex: GroundTextures, wetness: { value: number }, road?: RoadField, pool: { value: number } = wetness): GroundMaterialHandle {
  const m = new THREE.MeshStandardMaterial({ name: 'landscape ground', roughness: 1, metalness: 0 }), debug = { value: 0 }, albedo = { value: tex.albedo }, surface = { value: tex.surface };
  m.userData.surfaceWetness = wetness;
  m.onBeforeCompile = s => {
    bindSkyReflection(s); Object.assign(s.uniforms, { lsA: albedo, lsS: surface, lsWet: wetness, lsPool: pool, lsSteps: stepRings, lsDebug: debug, shaderStyle: styleUniforms.shaderStyle, lsRoad: { value: road?.texture ?? null }, lsRoadSize: { value: road?.size ?? 0 }, lsPaved: { value: road?.paved ? 1 : 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surfaceWeights;attribute vec4 surfaceClimate;varying vec3 vLP;varying vec3 vLN;varying vec3 vLW;varying vec4 vLC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;vLN=normal;vLW=surfaceWeights;vLC=surfaceClimate;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SKY_REFLECTION_GLSL}\n${HEAD}`).replace('#include <map_fragment>', BODY)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(sf.z,.05,1.);roughnessFactor=mix(roughnessFactor,.42,damp*.6);roughnessFactor=mix(roughnessFactor,.10,film*.85);roughnessFactor=mix(roughnessFactor,.04,pool);')
      .replace('#include <normal_fragment_maps>', 'float nk=mix(mix(mix(1.25,1.6,styled),2.,ultra),.35,smoothstep(12.,90.,viewD))*(1.-film*.9);vec3 wN=normalize(gN+pert*nk*(1.-pool)+vec3(rings.x,0.,rings.y)*mix(.16,.26,styled)*pool);normal=normalize(mat3(viewMatrix)*wN);')
      .replace('#include <opaque_fragment>', `{float k=clamp(film*.55+pool*mix(mix(.6,.8,styled),.95,ultra)+damp*.10,0.,1.);if(k>.012){vec3 V=normalize(cameraPosition-gp),R=reflect(-V,wN);float F=.03+.97*pow(1.-clamp(dot(wN,V),0.,1.),5.);outgoingLight=mix(outgoingLight,skyMirror(R,mix(.42,.03,max(pool,film*.7))),F*k);}}\n#include <opaque_fragment>`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=mix(.45,1.,damp);material.specularF90*=mix(.35,1.,damp);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(1.,ao,.6)*1.25;reflectedLight.indirectSpecular*=ao;');
    lightUnderSea(s, 'vLP', 'gN');
  };
  // Trodden ways and asphalt turn white last and thaw first, so they can be followed.
  snowExpression(m, '1.-max(.47*max(road,asphalt),min(.8,lsKeep))');
  m.customProgramCacheKey = () => 'landscape-ground-v8'; return { material: m, debug, use(next) { albedo.value = next.albedo; surface.value = next.surface; } };
}
