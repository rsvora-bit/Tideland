/**
 * Resolve ambientCG's reported physical tile dimensions without inventing a
 * missing axis. Dimensions from the provider are centimetres; owner-approved
 * design scales are already metres and remain explicitly labelled as such.
 */
export function resolveAmbientCGScale(providerDimensions, override, overrideVersion) {
  const width = providerDimensions?.width;
  const height = providerDimensions?.height;
  const hasProviderScale = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
  const providerPhysicalWidthMeters = Number.isFinite(width) && width > 0 ? width / 100 : null;
  const providerPhysicalHeightMeters = Number.isFinite(height) && height > 0 ? height / 100 : null;

  if (hasProviderScale) {
    return {
      providerPhysicalWidthMeters,
      providerPhysicalHeightMeters,
      designScaleMeters: { width: providerPhysicalWidthMeters, height: providerPhysicalHeightMeters },
      scaleSource: 'ambientCG API provider dimensions',
      scaleOverrideVersion: null,
    };
  }

  const scale = override?.designScaleMeters;
  if (Number.isFinite(scale?.width) && scale.width > 0 && Number.isFinite(scale?.height) && scale.height > 0) {
    return {
      providerPhysicalWidthMeters,
      providerPhysicalHeightMeters,
      designScaleMeters: { width: scale.width, height: scale.height },
      scaleSource: `owner-approved ${overrideVersion} material-scale-overrides.json`,
      scaleOverrideVersion: overrideVersion,
    };
  }

  return {
    providerPhysicalWidthMeters,
    providerPhysicalHeightMeters,
    designScaleMeters: null,
    scaleSource: null,
    scaleOverrideVersion: null,
  };
}
