/** QA asset delivery contract. Change the profile when a new export is approved;
 * placement names, world seeds and collision rules remain independent of files. */
export interface EnvironmentAssetProfile {
  id: string;
  encoding: 'webp' | 'ktx2';
  packedNormalRoughness: boolean;
  models: { vegetation: string; rocks: string };
  textures: {
    rock: { albedo: string; normal: string; roughness?: string };
    moss: { albedo: string; normal: string; roughness?: string };
    bark: { albedo: string; normal: string; roughness?: string };
    foliage: string;
  };
}

export const ENVIRONMENT_ASSET_PROFILE: EnvironmentAssetProfile = {
  id: 'claude-v2-ktx2-512', encoding: 'ktx2', packedNormalRoughness: true,
  models: { vegetation: 'models-v2/vegetation.glb', rocks: 'models-v2/rocks.glb' },
  textures: {
    rock: { albedo: 'textures-v2/coastal-rock/albedo-512.ktx2', normal: 'textures-v2/coastal-rock/nr-512.ktx2' },
    moss: { albedo: 'textures-v2/moss/albedo-512.ktx2', normal: 'textures-v2/moss/nr-512.ktx2' },
    bark: { albedo: 'textures-v2/bark/albedo-512.ktx2', normal: 'textures-v2/bark/nr-512.ktx2' },
    foliage: 'textures-v2/foliage-atlas/albedo-alpha-512.ktx2',
  },
};
