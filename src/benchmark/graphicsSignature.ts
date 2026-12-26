import type {Settings} from '../core/types';

/** Stable, requested graphics signature; never infer GPU throughput from callback intervals. */
export function graphicsSignature(settings:Settings){
  return {
    quality:settings.quality,shaderStyle:settings.shaderStyle,renderScale:settings.renderScale,vsync:settings.vsync,fpsLimit:settings.fpsLimit,
    shadows:settings.shadows,shadowQuality:settings.shadowQuality,shadowDistance:settings.shadowDistance,
    foliageDensity:settings.foliageDensity,foliageDistance:settings.foliageDistance,vegetationDistance:settings.vegetationDistance,
    waterQuality:settings.waterQuality,weatherEffectsQuality:settings.weatherEffectsQuality,
    postProcessing:settings.postProcessing,ambientOcclusion:settings.ambientOcclusion,bloom:settings.bloom,
    textureQuality:settings.textureQuality,textureFiltering:settings.textureFiltering,modelQuality:settings.modelQuality,
    brightness:settings.brightness,fov:settings.fov,viewmodelFov:settings.viewmodelFov,motionBlur:settings.motionBlur,
    callbackSource:settings.vsync?'animation-frame':'message-channel',pacing:settings.vsync?'display':'display+gpu-fence'
  };
}
