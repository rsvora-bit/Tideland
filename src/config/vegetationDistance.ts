export type VegetationDistance='low'|'medium'|'high'|'ultra';
export const VEGETATION_DISTANCES:readonly VegetationDistance[]=['low','medium','high','ultra'];
/** Metres up to which plants are drawn: herbs and grass planned around the player, the tufts of the meadow, and bushes. */
export interface VegetationReach{readonly cover:number;readonly meadow:number;readonly shrubs:number}
export const VEGETATION_REACH:Readonly<Record<VegetationDistance,VegetationReach>>={
  low:{cover:34,meadow:90,shrubs:110},medium:{cover:52,meadow:130,shrubs:160},high:{cover:80,meadow:180,shrubs:230},ultra:{cover:115,meadow:260,shrubs:320},
};
/** The level next to an older numeric setting, for players who had chosen one. */
export const vegetationDistanceFrom=(scale:number):VegetationDistance=>scale<.73?'low':scale<.9?'medium':scale<1.15?'high':'ultra';
