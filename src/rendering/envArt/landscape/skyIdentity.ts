import * as THREE from 'three';
import { asset } from '../environmentArtOverhaul';
import { compressedSource } from '../compressedTextures';
import profiles from './skyProfiles.json';

/** Art proposal for the sky (QA/DEV). It only reads the uniforms of the live sky and swaps the material of the dome while enabled;
 * the atmosphere code itself is owned by the world-visuals package and is not modified. */
type RGB = [number, number, number];
export type SkyTone = Record<'zenith' | 'mid' | 'horizon' | 'glow' | 'sun' | 'cloudLit' | 'cloudShade' | 'fog' | 'fill' | 'ground', RGB>;
const FIELDS = ['zenith', 'mid', 'horizon', 'glow', 'sun', 'cloudLit', 'cloudShade', 'fog', 'fill', 'ground'] as const;
interface Key extends SkyTone { id: string; elevation: number; side?: string }
const KEYS = profiles.keys as unknown as Key[], WEATHER = profiles.weather as unknown as Record<'overcast' | 'storm', SkyTone>;
const lerp = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const blend = (a: SkyTone, b: SkyTone, t: number) => Object.fromEntries(FIELDS.map(f => [f, lerp(a[f], b[f], t)])) as SkyTone;
/** `elevation` = sin of the sun height, `setting` 0 morning .. 1 evening. Weather and storm are dimmed by the same daylight, so storms stay dark at night. */
export function skyTone(elevation: number, setting: number, weather: number, storm: number): SkyTone {
  const e = Number.isFinite(elevation) ? elevation : 0, line = (side: string) => { const k = KEYS.filter(x => !x.side || x.side === side); if (e <= k[0]!.elevation) return k[0]!; for (let i = 1; i < k.length; i++) if (e <= k[i]!.elevation) { const t = (e - k[i - 1]!.elevation) / (k[i]!.elevation - k[i - 1]!.elevation); return blend(k[i - 1]!, k[i]!, t * t * (3 - 2 * t)); } return k[k.length - 1]!; };
  let tone = blend(line('rise'), line('set'), clamp(setting)); const day = .05 + .95 * THREE.MathUtils.smoothstep(e, -.16, .26), dim = (t: SkyTone) => Object.fromEntries(FIELDS.map(f => [f, f === 'sun' || f === 'fill' || f === 'ground' ? lerp(tone[f], t[f], .7) : t[f].map(v => v * day)])) as SkyTone;
  tone = blend(tone, dim(WEATHER.overcast), clamp(weather) * .82); return blend(tone, dim(WEATHER.storm), clamp(storm) * .92);
}
export interface SkyHandle { material: THREE.ShaderMaterial; tone: SkyTone; bytes: number; update(sun: THREE.Vector3): SkyTone; dispose(): void }
export async function createSky(live: THREE.ShaderMaterial): Promise<SkyHandle> {
  let bytes = 0; const load = async (f: string, repeat: boolean) => { const rel = `textures-land/sky/${f}`, size = Number(/-(\d+)\./.exec(f)![1]), c = await (await compressedSource())?.load(rel, true); const t: THREE.Texture = c?.texture ?? await new THREE.TextureLoader().loadAsync(asset(rel)); bytes += c?.bytes ?? Math.round(size * size * 4 * 4 / 3); t.colorSpace = THREE.NoColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const [clouds, moon] = await Promise.all([load('clouds-512.webp', true), load('moon-256.webp', false)]), u = live.uniforms, tone = Object.fromEntries(['zenith', 'mid', 'horizon', 'glow', 'sun', 'cloudLit', 'cloudShade'].map(f => [`t_${f}`, { value: new THREE.Vector3() }]));
  const material = new THREE.ShaderMaterial({ name: 'landscape sky proposal', side: THREE.BackSide, depthWrite: false,
    uniforms: { sunDir: u.sunDir!, daylight: u.daylight!, clock: u.clock!, weather: u.weather!, storm: u.storm!, lightning: u.lightning!, mist: u.mist!, mistTint: u.mistTint!, cloudTex: { value: clouds }, moonTex: { value: moon }, ...tone },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform vec3 sunDir,mistTint;uniform float daylight,clock,weather,storm,lightning,mist;uniform sampler2D cloudTex,moonTex;uniform vec3 t_zenith,t_mid,t_horizon,t_glow,t_sun,t_cloudLit,t_cloudShade;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float body(vec2 p,float cov){float a=texture2D(cloudTex,p).r,b=texture2D(cloudTex,p*2.7+.31).r,d=texture2D(cloudTex,p*7.3-.17).g;float f=a*.66+b*.34;return smoothstep(1.-cov,1.-cov+.30,f-d*.13+.05);}
void main(){vec3 d=normalize(vD);float alt=clamp(d.y,0.,1.),al=dot(d,sunDir),low=1.-smoothstep(.02,.42,abs(sunDir.y-.02));vec2 az=normalize(d.xz+1e-5),saz=normalize(sunDir.xz+1e-5);float side=clamp(dot(az,saz)*.5+.5,0.,1.);
vec3 col=mix(t_horizon,t_mid,smoothstep(0.,.24,alt));col=mix(col,t_zenith,smoothstep(.12,.86,alt));
// warm band under the sun and the earth shadow opposite to it
float clear=1.-max(weather*.8,storm);col+=t_glow*pow(side,3.5)*exp(-alt*6.5)*low*.62*clear;col=mix(col,mix(t_mid,vec3(.30,.20,.26)*dot(t_mid,vec3(1.4)),.5),pow(1.-side,2.)*smoothstep(.03,.12,alt)*(1.-smoothstep(.12,.34,alt))*low*.5*clear);
float up=max(al,0.),vis=mix(1.,.05,max(weather*.86,storm)),above=smoothstep(-.07,.02,sunDir.y);col+=t_glow*pow(up,9.)*.30*vis*above;col+=t_sun*(pow(up,90.)*.22+pow(up,900.)*.75)*vis*above;
float night=1.-smoothstep(-.12,.10,sunDir.y);
if(night>.01){vec3 s=d*210.,c=floor(s);float r=h1(c);if(r>.9925){vec3 o=fract(s)-.5;float m=smoothstep(.34,.0,length(o))*(.25+.75*fract(r*913.));col+=mix(vec3(.75,.85,1.),vec3(1.,.88,.70),step(.7,fract(r*371.)))*m*night*smoothstep(.02,.30,d.y)*clear*.85;}
float band=exp(-pow(dot(d,normalize(vec3(.42,.55,-.72)))*4.2,2.));float dust=texture2D(cloudTex,d.xz/(abs(d.y)+.6)*.55).r;col+=vec3(.020,.026,.044)*band*smoothstep(.25,.8,dust)*night*clear*1.5;}
vec3 md=-sunDir,mr=normalize(cross(vec3(0.,1.,0.),md)),mu=cross(md,mr);float ma=dot(d,md);vec2 mp=vec2(dot(d,mr),dot(d,mu))/.034;float disc=0.;if(ma>0.&&dot(mp,mp)<1.){disc=smoothstep(1.,.93,length(mp));vec3 tx=texture2D(moonTex,mp*.5+.5).rgb;col=mix(col,tx*vec3(1.15,1.18,1.20),disc*night*clear);}col+=vec3(.10,.145,.225)*(pow(max(ma,0.),26.)*.16+pow(max(ma,0.),420.)*.55)*night*(1.-disc)*mix(.35,1.,clear);
float sd=smoothstep(.99958,.99972,al);col=mix(col,t_sun*mix(5.,9.,smoothstep(0.,.3,sunDir.y))*(.72+.28*smoothstep(.9995,1.,al)),sd*vis*above*(1.-smoothstep(.0,.35,weather)));
// high ice clouds, then the cumulus or storm deck. One extra tap towards the sun gives the lit rim and the shaded base
float hf=smoothstep(.015,.15,d.y);vec2 pl=d.xz/(d.y+.16),dr=vec2(clock*.00042,clock*.00012);float ci=texture2D(cloudTex,pl*.085+dr*.7).b*smoothstep(.15,.75,texture2D(cloudTex,pl*.03-dr*.5+.4).r);vec3 lit=t_cloudLit,sha=t_cloudShade;col=mix(col,mix(lit,t_mid,.25),smoothstep(.08,.70,ci)*.50*hf*(1.-max(weather,storm))*(.25+.75*smoothstep(-.2,.05,sunDir.y)));
float cov=mix(.50,.78,weather);cov=mix(cov,.97,storm);float sc=mix(.062,.050,storm);vec2 cp=pl*sc+dr;float c=body(cp,cov)*hf,ls=body(cp+saz*.014*(1.2-sunDir.y),cov);float thick=texture2D(cloudTex,cp*.5+.2).r;
float shade=clamp(ls*.62+(c-.35)*.45+storm*(.2+.65*smoothstep(.35,.72,thick)),0.,1.);vec3 cc=mix(lit,sha,shade);cc+=t_glow*pow(up,5.)*(1.-shade)*low*1.1*clear;cc+=lit*pow(up,26.)*(1.-c)*1.2*vis;cc+=vec3(.62,.72,.90)*lightning*(.25+.9*thick);
float aer=exp(-max(d.y,0.)*9.);cc=mix(cc,t_horizon,aer*.75);col=mix(col,cc,c*mix(.94,1.,storm));
col=mix(col,mix(t_horizon,mistTint,.6),pow(1.-alt,14.)*(.30+.35*storm));col+=vec3(.62,.72,.90)*lightning*.10;col=mix(col,mistTint,1.-exp(-mist*mist*48.*exp(-alt*8.)));gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const h: SkyHandle = { material, tone: skyTone(.6, 0, 0, 0), bytes, update(sun) { h.tone = skyTone(sun.y, THREE.MathUtils.smoothstep(sun.x, -.25, .25), u.weather!.value as number, u.storm!.value as number); for (const f of ['zenith', 'mid', 'horizon', 'glow', 'sun', 'cloudLit', 'cloudShade'] as const) (tone[`t_${f}`]!.value as THREE.Vector3).set(...h.tone[f]); return h.tone; }, dispose() { material.dispose(); clouds.dispose(); moon.dispose(); } };
  return h;
}
