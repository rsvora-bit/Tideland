import * as THREE from 'three';

export type VisualPrototypeVariant =
  | 'baseline'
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
  };
  setToneMapping(profile: 'aces' | 'agx'): void;
  setPostProfile(kind: 'ao' | 'color', profile: 'original' | 'candidate'): void;
  setWindStrength?(strength: number): void;
  camera: THREE.PerspectiveCamera;
}

/**
 * Isolated QA/DEV-only visual research prototypes for Roman's visual review.
 * Never enabled in production builds.
 */
export function applyVisualPrototypeVariant(
  host: VisualPrototypeHost,
  variant: VisualPrototypeVariant,
): { variant: VisualPrototypeVariant; notes: string } {
  // Reset to clean baseline first
  host.atmosphere.setLightingPreview('original');
  host.atmosphere.setShadowPreview('original');
  host.atmosphere.setAtmospherePreview('original');
  host.atmosphere.setWaterPreview('original');
  host.atmosphere.setHorizonShowcase(false);
  host.setToneMapping('aces');
  host.setPostProfile('ao', 'original');
  host.setPostProfile('color', 'original');
  host.setWindStrength?.(1.0);

  switch (variant) {
    case 'baseline':
      return { variant, notes: 'Original production baseline (ACES + original lighting/water/horizon).' };
    case 'lighting-aces-candidate':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setShadowPreview('candidate');
      host.atmosphere.setAtmospherePreview('candidate');
      host.setPostProfile('ao', 'candidate');
      host.setPostProfile('color', 'candidate');
      return { variant, notes: 'Candidate lighting + contact shadow bias + DepthAO + candidate color grading (ACES).' };
    case 'lighting-agx-warm':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setShadowPreview('candidate');
      host.atmosphere.setAtmospherePreview('candidate');
      host.setPostProfile('ao', 'candidate');
      host.setPostProfile('color', 'candidate');
      host.setToneMapping('agx');
      return { variant, notes: 'Candidate lighting/AO/shadows with AgX tone mapping for softer highlight roll-off.' };
    case 'water-nordic':
      host.atmosphere.setAtmospherePreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      return { variant, notes: 'Schlick Fresnel + depth absorption + foam masks.' };
    case 'water-storm-swell':
      host.atmosphere.setAtmospherePreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      host.setWindStrength?.(1.85);
      return { variant, notes: 'Stormy coastal swell + boosted wind strength (1.85x) for waves and foliage.' };
    case 'horizon-gullies':
      host.atmosphere.setAtmospherePreview('candidate');
      host.atmosphere.setHorizonShowcase(true);
      return { variant, notes: 'Distant massif altitude-zoned vegetation/rock gullies + base mist.' };
    case 'live-menu-orbit':
      host.atmosphere.setLightingPreview('candidate');
      host.atmosphere.setAtmospherePreview('candidate');
      host.atmosphere.setWaterPreview('candidate');
      host.atmosphere.setHorizonShowcase(true);
      host.setToneMapping('agx');
      return { variant, notes: 'Live 3D coastal camera proposal (AgX + candidate atmosphere/water/horizon).' };
  }
}
