import * as THREE from 'three';

export type VisualPrototypeVariant =
  | 'baseline'
  | 'cinematic-coast'
  | 'vibrant-survival'
  | 'atmospheric-storm'
  | 'lighting-aces-candidate'
  | 'lighting-agx-warm'
  | 'water-nordic'
  | 'water-storm-swell'
  | 'horizon-gullies'
  | 'live-menu-orbit';

export interface VisualPrototypeHost {
  atmosphere: {
    setLightingPreview(profile: 'original' | 'candidate'): boolean;
    setShadowPreview(profile: 'original' | 'candidate'): boolean;
    setAtmospherePreview(profile: 'original' | 'candidate'): boolean;
    setWaterPreview(profile: 'original' | 'candidate'): boolean;
    setHorizonShowcase(enabled: boolean): void;
    setShaderPack(pack: 0 | 1 | 2 | 3): void;
  };
  setShaderPack(pack: 0 | 1 | 2 | 3): void;
  setToneMapping(profile: 'aces' | 'agx'): void;
  setPostProfile(kind: 'ao' | 'color', profile: 'original' | 'candidate'): void;
  camera: THREE.PerspectiveCamera;
}

/**
 * Isolated QA/DEV-only shader & atmosphere overhaul prototypes.
 * Never enabled in production builds.
 */
export function applyVisualPrototypeVariant(
  host: VisualPrototypeHost,
  variant: VisualPrototypeVariant,
): { variant: VisualPrototypeVariant; shaderPack: 0 | 1 | 2 | 3; notes: string } {
  host.atmosphere.setLightingPreview('original');
  host.atmosphere.setShadowPreview('original');
  host.atmosphere.setAtmospherePreview('original');
  host.atmosphere.setWaterPreview('original');
  host.atmosphere.setHorizonShowcase(false);
  host.atmosphere.setShaderPack(0);
  host.setShaderPack(0);
  host.setToneMapping('aces');
  host.setPostProfile('ao', 'original');
  host.setPostProfile('color', 'original');

  switch (variant) {
    case 'baseline':
      return { variant, shaderPack: 0, notes: 'Original production baseline (shaderPack=0).' };

    case 'cinematic-coast':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setShadowPreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      host.atmosphere.setHorizonShowcase(true);
      host.atmosphere.setShaderPack(1);
      host.setShaderPack(1);
      host.setToneMapping('agx');
      host.setPostProfile('ao', 'candidate');
      host.setPostProfile('color', 'candidate');
      return { variant, shaderPack: 1, notes: 'Profile 1: Realisticke filmove pobrezi (AgX, God Rays, split-toning, silver-lining clouds, coastal water).' };

    case 'vibrant-survival':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setShadowPreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      host.atmosphere.setHorizonShowcase(true);
      host.atmosphere.setShaderPack(2);
      host.setShaderPack(2);
      host.setToneMapping('aces');
      host.setPostProfile('ao', 'candidate');
      host.setPostProfile('color', 'candidate');
      return { variant, shaderPack: 2, notes: 'Profile 2: Vyrazny slunecny survival svet (rich saturation, bright foliage midtones, crisp sky & water).' };

    case 'atmospheric-storm':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setShadowPreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      host.atmosphere.setHorizonShowcase(true);
      host.atmosphere.setShaderPack(3);
      host.setShaderPack(3);
      host.setToneMapping('agx');
      host.setPostProfile('ao', 'candidate');
      host.setPostProfile('color', 'candidate');
      return { variant, shaderPack: 3, notes: 'Profile 3: Atmosfericky les a bourkove pocasi (steel-blue contrast, dense cloud cover, misty god rays).' };

    case 'lighting-aces-candidate':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setShadowPreview('candidate');
      host.atmosphere.setAtmospherePreview('candidate');
      host.setPostProfile('ao', 'candidate');
      host.setPostProfile('color', 'candidate');
      return { variant, shaderPack: 0, notes: 'Candidate lighting + AO + ACES.' };

    case 'lighting-agx-warm':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setShadowPreview('candidate');
      host.atmosphere.setAtmospherePreview('candidate');
      host.setPostProfile('ao', 'candidate');
      host.setPostProfile('color', 'candidate');
      host.setToneMapping('agx');
      return { variant, shaderPack: 0, notes: 'Candidate lighting + AO + AgX.' };

    case 'water-nordic':
      host.atmosphere.setAtmospherePreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      return { variant, shaderPack: 0, notes: 'Schlick Fresnel + depth absorption + foam.' };

    case 'water-storm-swell':
      host.atmosphere.setAtmospherePreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      host.atmosphere.setShaderPack(3);
      return { variant, shaderPack: 3, notes: 'Stormy coastal swell + boosted wave normals.' };

    case 'horizon-gullies':
      host.atmosphere.setAtmospherePreview('candidate');
      host.atmosphere.setHorizonShowcase(true);
      return { variant, shaderPack: 0, notes: 'Distant massif gullies + base mist.' };

    case 'live-menu-orbit':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      host.atmosphere.setHorizonShowcase(true);
      host.atmosphere.setShaderPack(1);
      host.setShaderPack(1);
      host.setToneMapping('agx');
      return { variant, shaderPack: 1, notes: 'Live 3D coastal camera proposal (Cinematic Coast).' };
  }
}
