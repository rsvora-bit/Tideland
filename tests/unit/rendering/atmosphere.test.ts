import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {Atmosphere} from '../../../src/world/atmosphere';
import {coastalAtmospherePalette} from '../../../src/world/coastalAtmospherePalette';

describe('world atmosphere coordinates',()=>{
  it('uses a bounded shared coastal palette across day, dusk, night and storms',()=>{
    for(const day of [0,.5,1,NaN])for(const elevation of [-1,0,.2,1,NaN])for(const weather of [0,.5,1,NaN])for(const storm of [0,.5,1,NaN]){
      const p=coastalAtmospherePalette(day,elevation,weather,storm);
      expect([...p.horizon,...p.zenith,p.sunVisibility,p.dusk].every(v=>Number.isFinite(v)&&v>=0&&v<=1)).toBe(true);
      expect(p.fogScale).toBeGreaterThanOrEqual(.92);expect(p.fogScale).toBeLessThanOrEqual(1.15);
    }
    const clear=coastalAtmospherePalette(1,.8,0,0),storm=coastalAtmospherePalette(1,.8,1,1);
    expect(storm.fogScale).toBeGreaterThan(clear.fogScale);expect(storm.sunVisibility).toBeLessThan(.2);
  });
  it('isolates R4/R5, shares palette uniforms, keeps lighting and water geometry and restores Original',()=>{
    const h=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),camera=new THREE.Vector3(2,14,3);
    const ordinary=new Atmosphere(new THREE.Scene(),h,720,731942,6),island=new Atmosphere(new THREE.Scene(),h,320,731942,6,true),legacy=new Atmosphere(new THREE.Scene(),h,320,731942,5,true);
    const sample=(a:Atmosphere)=>({fog:a.fog.density,tint:a.fog.color.toArray(),sun:a.sun.intensity,fill:a.fill.intensity,water:a.ocean.position.y});
    try{
      ordinary.update(0,12,camera);island.update(0,12,camera);
      const original=sample(island),geo=island.ocean.geometry,vertex=island.ocean.material.vertexShader;
      expect(sample(ordinary)).toEqual(original);
      expect(ordinary.setAtmospherePreview('candidate')).toBe(false);expect(ordinary.setWaterPreview('candidate')).toBe(false);expect(legacy.setAtmospherePreview('candidate')).toBe(false);expect(legacy.setWaterPreview('candidate')).toBe(false);
      expect(island.setAtmospherePreview('candidate')).toBe(true);island.update(0,12,camera);
      expect(island.fog.density).toBeLessThan(original.fog);expect(island.sun.intensity).toBe(original.sun);expect(island.fill.intensity).toBe(original.fill);
      expect(island.sky.material.uniforms.atmosphereHorizon).toBe(island.ocean.material.uniforms.atmosphereHorizon);
      expect(island.previewDiagnostics().water.shaderEnabled).toBe(false);
      expect(island.setWaterPreview('candidate')).toBe(true);island.update(0,12,camera);
      expect(island.previewDiagnostics().water.shaderEnabled).toBe(true);expect(island.ocean.geometry).toBe(geo);expect(island.ocean.material.vertexShader).toBe(vertex);
      island.setWaterQuality('low');expect(island.previewDiagnostics().water.detail).toBe(.35);expect(island.ocean.position.y).toBe(original.water);
      expect(island.setAtmospherePreview('original')).toBe(true);island.update(0,12,camera);expect(sample(island)).toEqual(original);
      expect(island.setWaterPreview('original')).toBe(true);island.update(0,12,camera);expect(island.previewDiagnostics().water.shaderEnabled).toBe(false);expect(sample(island)).toEqual(original);
    }finally{ordinary.dispose();island.dispose();legacy.dispose();h.dispose();}
  });
  it('keeps the original light profile as default and permits reversible candidate light only on revision-six fixtures',()=>{
    const height=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),camera=new THREE.Vector3(3,14,2);
    const ordinary=new Atmosphere(new THREE.Scene(),height,720,731942,6),island=new Atmosphere(new THREE.Scene(),height,320,731942,6,true),legacy=new Atmosphere(new THREE.Scene(),height,320,731942,5,true);
    const sample=(a:Atmosphere)=>({sun:a.sun.intensity,fill:a.fill.intensity,sunColor:a.sun.color.toArray(),fillColor:a.fill.color.toArray(),groundColor:a.fill.groundColor.toArray(),fog:a.fog.density,direction:a.sunDirection.toArray()});
    try{
      ordinary.update(0,12,camera);island.update(0,12,camera);
      const original=sample(ordinary);expect(sample(island)).toEqual(original);
      expect(ordinary.setLightingPreview('candidate')).toBe(false);expect(legacy.setLightingPreview('candidate')).toBe(false);
      expect(island.lightingPreview).toBe('original');expect(island.setLightingPreview('candidate')).toBe(true);island.update(0,12,camera);
      expect(island.appliedLightingPreview).toBe('candidate');expect(island.sun.intensity).not.toBe(original.sun);expect(island.fill.intensity).toBeLessThan(original.fill);
      expect(island.fog.density).toBe(original.fog);expect(island.sunDirection.toArray()).toEqual(original.direction);
      expect(island.setLightingPreview('original')).toBe(true);island.update(0,12,camera);expect(sample(island)).toEqual(original);expect(island.appliedLightingPreview).toBe('original');
      ordinary.update(0,12,camera);expect(sample(ordinary)).toEqual(original);
    }finally{ordinary.dispose();island.dispose();legacy.dispose();height.dispose();}
  });
  it('isolates R2 contact bias, respects shadow-off and preserves map allocation and projection',()=>{
    const height=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),ordinary=new Atmosphere(new THREE.Scene(),height,720,731942,6),island=new Atmosphere(new THREE.Scene(),height,320,731942,6,true);
    const shadow=island.sun.shadow,projection=()=>({size:shadow.mapSize.toArray(),left:shadow.camera.left,right:shadow.camera.right,near:shadow.camera.near,far:shadow.camera.far});
    try{
      island.setShadowSettings(true,'medium',72);const original=projection();
      expect(ordinary.setShadowPreview('candidate')).toBe(false);expect(island.setShadowPreview('candidate')).toBe(true);
      expect(shadow.normalBias).toBeLessThan(.055);expect(Math.abs(shadow.bias)).toBeLessThan(.00016);expect(projection()).toEqual(original);expect(shadow.map).toBeNull();
      island.setShadowSettings(false,'low',45);expect(island.sun.castShadow).toBe(false);expect(island.shadowPreview).toBe('candidate');
      expect(island.setShadowPreview('original')).toBe(true);expect(shadow.bias).toBe(-.00016);expect(shadow.normalBias).toBe(.055);expect(island.sun.castShadow).toBe(false);
      expect(ordinary.sun.shadow.normalBias).toBe(.055);
    }finally{ordinary.dispose();island.dispose();height.dispose();}
  });
  it('evaluates the water height and camera distance in world space',()=>{
    const heightMap=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),atmosphere=new Atmosphere(new THREE.Scene(),heightMap,720,731942,6);
    try{
      expect(atmosphere.ocean.position.y).toBe(-.12);
      expect(atmosphere.ocean.material.vertexShader).toContain('vWorld=(modelMatrix*vec4(p,1.)).xyz;');
      expect(atmosphere.ocean.material.fragmentShader).toContain('float shore=abs(terrain-vWorld.y)');
      expect(atmosphere.ocean.material.fragmentShader).toContain('length(cameraPos-vWorld)');
    }finally{atmosphere.dispose();heightMap.dispose();}
  });
  it('derives water shading normals from the same animated wave field as the vertex displacement',()=>{
    const heightMap=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),atmosphere=new Atmosphere(new THREE.Scene(),heightMap,720,731942,6);
    try{
      const vertex=atmosphere.ocean.material.vertexShader,fragment=atmosphere.ocean.material.fragmentShader;
      for(const wave of ['p.x*.095+p.z*.043+clock*.55','p.z*.077-p.x*.023+clock*.38','p.x*.037-p.z*.12-clock*.46','weather*sin(p.x*.06+p.z*.04+clock)','storm*sin(p.x*.014-p.z*.021+clock*.28)','sin(p.x*.024+p.z*.017+clock*.21)','sin(p.z*.018-p.x*.009-clock*.17)','sin(p.x*.032+p.z*.009+clock*.18)','sin(p.z*.019-p.x*.014-clock*.13)'])expect(vertex).toContain(wave);
      for(const wave of ['p.x*.095+p.y*.043+clock*.55','p.y*.077-p.x*.023+clock*.38','p.x*.037-p.y*.12-clock*.46','weather*sin(p.x*.06+p.y*.04+clock)','storm*sin(p.x*.014-p.y*.021+clock*.28)','sin(p.x*.024+p.y*.017+clock*.21)','sin(p.y*.018-p.x*.009-clock*.17)','sin(p.x*.032+p.y*.009+clock*.18)','sin(p.y*.019-p.x*.014-clock*.13)'])expect(fragment).toContain(wave);
      expect(fragment).not.toContain('swellNormal');
      expect(fragment).toContain('float near=1.-smoothstep(55.,270.,length(cameraPos.xz-p)),w=storm>.001?waves(p):0.');
      expect(fragment).toContain('if(normalScale>.025)normal=normalize');
    }finally{atmosphere.dispose();heightMap.dispose();}
  });
  it('uses the rain ring for both water shading and its subtle ripple highlight',()=>{
    const heightMap=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),atmosphere=new Atmosphere(new THREE.Scene(),heightMap,720,731942,6);
    try{
      const fragment=atmosphere.ocean.material.fragmentShader;
      expect(fragment).toContain('float rainDerivative=rainBand>.012&&rainBand<.055?');
      expect(fragment).toContain('rainGradient.x*(2.*eps)');expect(fragment).toContain('rainGradient.y*(2.*eps)');
      expect(fragment).toContain('rainRing=(1.-smoothstep(.012,.055,rainBand))*rainFade');
      expect(fragment.match(/vec2 rainCell=floor\(p\*\.31\)/g)).toHaveLength(1);
    }finally{atmosphere.dispose();heightMap.dispose();}
  });
  it('keeps revision-six shoreline foam close to the waterline with restrained contrast',()=>{
    const heightMap=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),atmosphere=new Atmosphere(new THREE.Scene(),heightMap,720,731942,6);
    try{
      const fragment=atmosphere.ocean.material.fragmentShader;
      expect(fragment).toContain('foamEdge=shore+(foamNoise-.5)*.14+sin(p.x*.34+p.y*.27+clock*.55)*.04');
      expect(fragment).toContain('smoothstep(.04,.52,foamEdge)');
      expect(fragment).toContain('smoothstep(.54,.82,foamNoise+sin(shore*7.-clock*1.4)*.06)');
      expect(fragment).toContain('foam*(.38+.12*waterDetail)');
      expect(fragment).not.toContain('smoothstep(-.12,1.05,foamEdge)');
    }finally{atmosphere.dispose();heightMap.dispose();}
  });
  it('approximates directional sky, cloud and sun reflections for revision-six water',()=>{
    const heightMap=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),atmosphere=new Atmosphere(new THREE.Scene(),heightMap,720,731942,6);
    try{
      const fragment=atmosphere.ocean.material.fragmentShader;
      expect(fragment).toContain('vec3 reflectedDirection=reflect(-view,normal)');
      expect(fragment).toContain('float reflectedAltitude=smoothstep(-.16,.52,reflectedDirection.y)');
      expect(fragment).toContain('float reflectedCloud=waterDetail>.4&&near>.015?n(reflectedUv+vec2(clock*.002,-clock*.001)):0.');
      expect(fragment).toContain('dot(reflectedDirection,sunDir)');
      expect(fragment).toContain('skyReflect=mix(skyReflect,reflectedSky,revision6)');
    }finally{atmosphere.dispose();heightMap.dispose();}
  });
  it('limits fine wave normals, rain ripples and cloud reflections to nearby water',()=>{
    const heightMap=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),atmosphere=new Atmosphere(new THREE.Scene(),heightMap,720,731942,6);
    try{
      const fragment=atmosphere.ocean.material.fragmentShader;
      expect(fragment).toContain('vec3 normal=vec3(0.,1.,0.);if(normalScale>.025)');
      expect(fragment).toContain('if(near>.015&&weather>.001){vec2 rainCell');
      expect(fragment).toContain('float reflectedCloud=waterDetail>.4&&near>.015?');
    }finally{atmosphere.dispose();heightMap.dispose();}
  });
  it('adds Beer-Lambert water absorption, animated surf swash inside the shoreline band, and Mie sun scattering only for candidate profiles',()=>{
    const heightMap=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat),atmosphere=new Atmosphere(new THREE.Scene(),heightMap,720,731942,6);
    try{
      const oceanFragment=atmosphere.ocean.material.fragmentShader;
      const skyFragment=atmosphere.sky.material.fragmentShader;
      expect(oceanFragment).toContain('vec3 absorption=exp(-waterDepth*vec3(.42,.14,.11))');
      expect(oceanFragment).toContain('float swash=sin(waterDepth*3.8-clock*1.65+p.x*.09+p.y*.07)*.5+.5;');
      expect(skyFragment).toContain('vec3 scatterTint=mix(vec3(.95,.66,.38),vec3(.76,.86,.98)');
    }finally{atmosphere.dispose();heightMap.dispose();}
  });
});
