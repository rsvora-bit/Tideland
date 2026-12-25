import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { evaluateSkyTone } from '../../../src/world/skyProfiles';
import { Atmosphere,landscapeHorizonHaze } from '../../../src/world/atmosphere';
import { ensureProgression } from '../../../src/survival/progression';
import { GameSimulation } from '../../../src/simulation/GameSimulation';
import { Weather } from '../../../src/survival/Weather';

describe('skyProfiles and Atmosphere integration', () => {
  it('damps horizon scattering in darkness while retaining a bounded storm response',()=>{
    expect(landscapeHorizonHaze(0,1,1,1)).toBeLessThan(landscapeHorizonHaze(1,1,1,1));
    expect(landscapeHorizonHaze(.5,.2,.9,.1)).toBeGreaterThan(landscapeHorizonHaze(.5,0,0,0));
    expect(landscapeHorizonHaze(1,5,5,5)).toBe(1);
  });
  it('interpolates coherent linear sky tones across rise, set, night, overcast, and storm without NaN', () => {
    const night = evaluateSkyTone(-0.34, 0.5, 0, 0);
    const dawn = evaluateSkyTone(0.04, 0, 0, 0);
    const sunset = evaluateSkyTone(0.04, 1, 0, 0);
    const day = evaluateSkyTone(0.62, 0.5, 0, 0);
    const stormDay = evaluateSkyTone(0.62, 0.5, 1, 1);
    const stormNight = evaluateSkyTone(-0.34, 0.5, 1, 1);
    const invalid = evaluateSkyTone(Number.NaN, Number.POSITIVE_INFINITY, -1, Number.NaN);

    for (const tone of [night, dawn, sunset, day, stormDay, stormNight, invalid]) {
      for (const rgb of Object.values(tone) as readonly (readonly [number, number, number])[]) {
        expect(rgb).toHaveLength(3);
        expect(rgb.every((c: number) => Number.isFinite(c) && c >= 0)).toBe(true);
      }
    }

    // Sunset carries warmer copper-orange horizon/glow than rising dawn or clear midday
    expect(sunset.horizon[0]).toBeGreaterThan(sunset.horizon[2]);
    expect(sunset.glow[0]).toBeGreaterThan(dawn.glow[0]);
    expect(sunset.horizon[0]).toBeGreaterThan(day.horizon[0]);
    // Storm stays darker than clear day, and night storms stay dark
    expect(stormDay.zenith[2]).toBeLessThan(day.zenith[2]);
    expect(stormNight.zenith[2]).toBeLessThan(stormDay.zenith[2]);
    expect(night.horizon[2]).toBeLessThan(0.1);
  });

  it('wires skyProfile uniforms into sky and ocean without leaving turquoise glow in night water shader', () => {
    const heightMap = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    const camera = new THREE.Vector3(0, 12, 0);
    const atmosphere = new Atmosphere(new THREE.Scene(), heightMap, 720, 731942, 6);
    try {
      atmosphere.update(0.016, 18.0, camera);
      const skyUniforms = atmosphere.sky.material.uniforms;
      const oceanUniforms = atmosphere.ocean.material.uniforms;
      expect(skyUniforms.skyHorizon).toBe(oceanUniforms.skyHorizon);
      expect(skyUniforms.skyZenith).toBe(oceanUniforms.skyZenith);
      expect(skyUniforms.skySun).toBe(oceanUniforms.skySun);
      expect(skyUniforms.skyCloudLit).toBe(oceanUniforms.skyCloudLit);
      expect(skyUniforms.skyCloudShade).toBe(oceanUniforms.skyCloudShade);

      // Sunset sky horizon should be warmer than zenith
      const sunsetHor = (skyUniforms.skyHorizon!.value as THREE.Color);
      expect(sunsetHor.r).toBeGreaterThan(sunsetHor.b);

      // Water fragment includes dimmed night ambient factor instead of fixed 0.35 floor and moon glint
      const oceanFrag = atmosphere.ocean.material.fragmentShader;
      expect(oceanFrag).toContain('float oceanAmbient=mix(.05,1.,daylight)');
      expect(oceanFrag).toContain('float moonSpec=pow(max(0.,dot(reflect(-moonDir,normal),view)),110.)');
      expect(atmosphere.sky.material.fragmentShader).toContain('cloudBody');
    } finally {
      atmosphere.dispose();
      heightMap.dispose();
    }
  });
  it('keeps storm/sunset and night fog dark on rev6 coastal worlds without bright Weather fog tint washout', () => {
    const scene = new THREE.Scene();
    const heightMap = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    const atmosphere = new Atmosphere(scene, heightMap, 720, 731942, 6);
    const weather = new Weather(scene);
    const state = new GameSimulation(731942, { x: 0, y: 4, z: 0 }).state;
    const progressionWeather = ensureProgression(state).weather;
    const camera = new THREE.Vector3(0, 8, 0);
    try {
      Object.assign(progressionWeather, { kind: 'storm', blend: 1, rain: 1, storm: 1, mist: 0, remaining: 300 });
      weather.update(0.016, state, atmosphere, camera, 'high');
      atmosphere.update(0.016, 17.75, camera);
      const beforeWeatherFog = atmosphere.fog.color.clone();
      weather.update(0.016, state, atmosphere, camera, 'high');
      // Storm fog in rev6 must not wash out toward daylight grey 0x89989a
      expect(atmosphere.fog.color.r).toBeCloseTo(beforeWeatherFog.r, 5);
      expect(atmosphere.fog.color.g).toBeCloseTo(beforeWeatherFog.g, 5);
      expect(atmosphere.fog.color.b).toBeCloseTo(beforeWeatherFog.b, 5);
      expect(atmosphere.fog.color.b).toBeLessThan(0.20);

      // Night dry fog remains dark instead of shifting toward daylight grey 0x89989a
      Object.assign(progressionWeather, { kind: 'fog', blend: 1, rain: 0, storm: 0, mist: 1, remaining: 300 });
      atmosphere.sky.material.uniforms.storm.value = 0;
      atmosphere.update(0.016, 0.0, camera);
      weather.update(0.016, state, atmosphere, camera, 'high');
      expect(atmosphere.fog.color.b).toBeLessThan(0.08);
    } finally {
      weather.dispose();
      atmosphere.dispose();
      heightMap.dispose();
    }
  });
});
