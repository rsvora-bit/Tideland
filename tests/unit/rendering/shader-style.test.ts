import {ShaderLib} from 'three';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {SHADER_STYLES,addLeafGlow,duskAmount,lowSun,setStyleUniforms,styleAir,styleIndex,styleLight,styleOcclusion,styleShafts,styleSkyTone,styleUniforms} from '../../../src/rendering/shaderStyle';
import {landscapeGroundMaterial,type GroundTextures} from '../../../src/rendering/envArt/landscape/landscapeGround';
import {evaluateSkyTone} from '../../../src/world/skyProfiles';
import {GRAPHICS_PRESETS} from '../../../src/ui/UI';
import {loadSettings,saveSettings} from '../../../src/save/storage';
import {DEFAULT_SETTINGS} from '../../../src/config/balance';

const sun=(hour:number)=>{const a=(hour-6)/24*Math.PI*2,x=-Math.cos(a)*.75,y=Math.sin(a),l=Math.hypot(x,y,.42);const t=Math.min(1,Math.max(0,(x/l+.25)/.5));return{y:y/l,setting:t*t*(3-2*t)};};
describe('shader styles',()=>{
  afterEach(()=>{setStyleUniforms('original');vi.unstubAllGlobals();});
  it('grades sunset as strongly as sunrise',()=>{expect(duskAmount(6)).toBe(1);expect(duskAmount(18)).toBe(1);expect(duskAmount(19.5)).toBeCloseTo(.5);expect(duskAmount(4.5)).toBeCloseTo(.5);expect(duskAmount(12)).toBe(0);expect(duskAmount(0)).toBe(0);expect(duskAmount(30)).toBe(1);});
  it('leaves Original exactly as the world makes it',()=>{const tone=evaluateSkyTone(.1,1,.2,0);expect(styleSkyTone('original',tone,.1,1,.2,0)).toBe(tone);expect(styleAir('original',.1,0,0,0).density).toBe(0);expect(styleShafts('original',.1)).toBe(0);expect(styleLight('original',.1,1,0,0)).toEqual({sun:1,fill:1,sunTint:[1,1,1],fillTint:[1,1,1],groundTint:[1,1,1]});setStyleUniforms('original');expect(styleUniforms.leafGlow.value+styleUniforms.shaderStyle.value).toBe(0);});
  it('changes no faster than twice the Original through a whole day, and never jumps into a storm',()=>{
    const fastest=(style:(typeof SHADER_STYLES)[number])=>{let last:number[]|null=null,most=0;for(let m=0;m<=24*60;m+=2){const{y,setting}=sun(m/60),t=styleSkyTone(style,evaluateSkyTone(y,setting,0,0),y,setting,0,0),now=[...t.horizon,...t.mid,...t.zenith,...t.glow,...t.cloudLit,...t.fog];expect(now.every(Number.isFinite)).toBe(true);if(last)for(let i=0;i<now.length;i++)most=Math.max(most,Math.abs(now[i]!-last[i]!));last=now;}return most;};
    const original=fastest('original');expect(fastest('cinematic')).toBeLessThan(original*2);expect(fastest('vibrant')).toBeLessThan(original*2);expect(fastest('ultra')).toBeLessThan(original*2);
    for(const style of ['cinematic','vibrant','ultra'] as const){let light:number|null=null,air:number|null=null;for(let m=0;m<=24*60;m+=2){const{y,setting}=sun(m/60),l=styleLight(style,y,setting,0,0).sun,a=styleAir(style,y,setting,0,0).density;if(light!==null){expect(Math.abs(l-light)).toBeLessThan(.03);expect(Math.abs(a-air!)).toBeLessThan(.0004);}light=l;air=a;}
      let prev:number|null=null;for(let s=0;s<=1;s+=.02){const v=styleLight(style,.1,1,s,s).sun;if(prev!==null)expect(Math.abs(v-prev)).toBeLessThan(.03);prev=v;}}
  });
  it('keeps the mist for mornings and the low sun for both ends of the day',()=>{const rise=sun(7),set=sun(17),noon=sun(12);for(const style of ['cinematic','vibrant','ultra'] as const){expect(styleAir(style,rise.y,rise.setting,0,0).density).toBeGreaterThan(styleAir(style,set.y,set.setting,0,0).density*2);expect(styleAir(style,noon.y,noon.setting,0,0).density).toBeLessThan(.0005);}expect(lowSun(sun(6.4).y,0,0)).toBeGreaterThan(.9);expect(lowSun(sun(17.6).y,0,0)).toBeGreaterThan(.9);expect(lowSun(noon.y,0,0)).toBe(0);expect(lowSun(sun(17.6).y,1,1)).toBeLessThan(.06);});
  it('is no part of a performance preset',()=>{for(const preset of Object.values(GRAPHICS_PRESETS))expect(preset).not.toHaveProperty('shaderStyle');});
  it('is saved, and older or damaged settings open with Original',()=>{
    const store=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)});
    expect(loadSettings().shaderStyle).toBe('original');saveSettings({...DEFAULT_SETTINGS,quality:'medium',shaderStyle:'vibrant'});expect(loadSettings()).toMatchObject({shaderStyle:'vibrant',quality:'medium'});
    const[key,value]=[...store][0]!,old=JSON.parse(value);delete old.shaderStyle;store.set(key,JSON.stringify(old));expect(loadSettings()).toMatchObject({shaderStyle:'original',quality:'medium'});old.shaderStyle='atmospheric-storm';store.set(key,JSON.stringify(old));expect(loadSettings().shaderStyle).toBe('original');
  });
  it('adds the leaf light once and shares its strength between materials',()=>{const shader={uniforms:{} as Record<string,{value:unknown}>,fragmentShader:'void main(){\n#include <lights_fragment_end>\n}'};addLeafGlow(shader);const once=shader.fragmentShader;addLeafGlow(shader);expect(shader.fragmentShader).toBe(once);expect(shader.uniforms.leafGlow).toBe(styleUniforms.leafGlow);expect(SHADER_STYLES.map(styleIndex)).toEqual([0,1,2,3]);});
  it('keeps every offered style over a restart',()=>{const store=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)});for(const shaderStyle of SHADER_STYLES){saveSettings({...DEFAULT_SETTINGS,shaderStyle});expect(loadSettings().shaderStyle).toBe(shaderStyle);}});
  it('deepens contact shadows in Ultra Atmosphere only',()=>{for(const style of ['original','cinematic','vibrant'] as const)expect(styleOcclusion(style)).toEqual({strength:1,darkest:1});expect(styleOcclusion('ultra').strength).toBeGreaterThan(1);});
  it('reaches the ground new islands really draw',()=>{const s={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader},t={albedo:null,surface:null} as unknown as GroundTextures;landscapeGroundMaterial(t,{value:0}).material.onBeforeCompile(s as never,null as never);expect(s.fragmentShader).toContain('ultra=step(2.5,shaderStyle)');expect(s.fragmentShader.match(/uniform float shaderStyle/g)).toHaveLength(1);});
});
