import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {SKY_REFLECTION,reflectSky,updateSkyReflection} from '../../../src/rendering/skyReflection';
import {FAR_RAIN,RainStreaks} from '../../../src/rendering/rainStreaks';
import {Atmosphere} from '../../../src/world/atmosphere';
import {Weather} from '../../../src/survival/Weather';
import {ensureProgression} from '../../../src/survival/progression';
import {GameSimulation} from '../../../src/simulation/GameSimulation';

const sky=()=>{const height=new THREE.DataTexture(new Uint8Array(64),4,4,THREE.RGBAFormat),scene=new THREE.Scene();return{scene,height,atmosphere:new Atmosphere(scene,height,1664,731942,7)};};
describe('sky seen in wet surfaces',()=>{
  it('follows the drawn sky from day to night and remembers falling rain',()=>{const {atmosphere,height}=sky(),eye=new THREE.Vector3();try{atmosphere.update(0,12,eye);updateSkyReflection(atmosphere,.7,eye);const day=SKY_REFLECTION.skZenith.value.b;expect(SKY_REFLECTION.skRain.value).toBe(.7);atmosphere.update(0,0,eye);updateSkyReflection(atmosphere,0,eye);expect(SKY_REFLECTION.skZenith.value.b).toBeLessThan(day*.5);}finally{atmosphere.dispose();height.dispose();}});
  it('adds the mirror once and keeps the shader of the material below it',()=>{const material=new THREE.MeshStandardMaterial();material.onBeforeCompile=shader=>{shader.fragmentShader+='//own';};reflectSky(material,'test','1.');const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <common>\n#include <opaque_fragment>'} as unknown as THREE.WebGLProgramParametersWithUniforms;material.onBeforeCompile(shader,undefined as never);expect(shader.fragmentShader).toContain('//own');expect(shader.fragmentShader.match(/vec3 skyMirror/g)).toHaveLength(1);expect(shader.uniforms.skHorizon).toBe(SKY_REFLECTION.skHorizon);expect(material.customProgramCacheKey()).toContain('sky-test');material.dispose();});
});
describe('rain streaks',()=>{
  it('draws the simulated drops without copying them and scales the far curtain by profile',()=>{const drops=new Float32Array(60),rain=new RainStreaks(drops);expect((rain.near.geometry.getAttribute('from') as THREE.InterleavedBufferAttribute).data.array).toBe(drops);rain.update(4,FAR_RAIN.high,1,0,0,.5,new THREE.Color(),0,new THREE.Vector3());expect(rain.near.geometry.instanceCount).toBe(4);expect(rain.far.visible).toBe(true);rain.update(4,FAR_RAIN.low,1,0,0,.5,new THREE.Color(),0,new THREE.Vector3());expect(rain.far.visible).toBe(false);rain.visible=false;expect(rain.near.visible).toBe(false);rain.dispose();});
  it('stops the rain around a player who stands under a roof',()=>{const {scene,atmosphere,height}=sky(),weather=new Weather(scene),state=new GameSimulation(1,{x:0,y:2,z:0}).state,eye=new THREE.Vector3(0,2,0);Object.assign(ensureProgression(state).weather,{kind:'rain',remaining:900,blend:1,rain:1,storm:0,mist:0});let roof=5;const surface=(x:number,z:number,point:THREE.Vector3,normal:THREE.Vector3)=>{point.set(x,roof,z);normal.set(0,1,0);return true;},shelter=()=>((scene.getObjectByName('Rain streaks') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>).material.uniforms.rainShelter!.value as number);
    try{for(let i=0;i<120;i++)weather.update(1/60,state,atmosphere,eye,'high',undefined,surface);expect(shelter()).toBeGreaterThan(.95);roof=.3;for(let i=0;i<120;i++)weather.update(1/60,state,atmosphere,eye,'high',undefined,surface);expect(shelter()).toBeLessThan(.05);}finally{weather.dispose();atmosphere.dispose();height.dispose();}});
});
