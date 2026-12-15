import * as THREE from 'three';

export interface SceneTextureMemoryEstimate {
  textureCount: number;
  estimatedBytes: number | null;
  knownBytes: number;
  decodedBytes: number;
  compressedPayloadBytes: number;
  unknownTextureCount: number;
  complete: boolean;
  scope: 'scene-material-textures';
}

type TextureImage = {
  width?: number;
  height?: number;
  depth?: number;
  naturalWidth?: number;
  naturalHeight?: number;
  videoWidth?: number;
  videoHeight?: number;
  data?: ArrayBuffer | ArrayBufferView;
};

function channelsForFormat(format: number): number | null {
  if (format === THREE.RedFormat || format === THREE.AlphaFormat) return 1;
  if (format === THREE.RGFormat) return 2;
  if (format === THREE.RGBFormat) return 3;
  if (format === THREE.RGBAFormat || format === THREE.RGBAIntegerFormat) return 4;
  if (format === THREE.RGBIntegerFormat) return 3;
  if (format === THREE.RGIntegerFormat) return 2;
  if (format === THREE.RedIntegerFormat) return 1;
  if (format === THREE.DepthFormat) return 2;
  if (format === THREE.DepthStencilFormat) return 4;
  return null;
}

function bytesPerComponent(type: number): number | null {
  if (type === THREE.UnsignedByteType || type === THREE.ByteType) return 1;
  if (type === THREE.UnsignedShortType || type === THREE.ShortType || type === THREE.HalfFloatType) return 2;
  if (type === THREE.UnsignedIntType || type === THREE.IntType || type === THREE.FloatType) return 4;
  return null;
}

function byteLength(data: ArrayBuffer | ArrayBufferView | undefined): number | null {
  if (!data) return null;
  return data instanceof ArrayBuffer ? data.byteLength : data.byteLength;
}

function imageDimensions(image: TextureImage | undefined): { width: number; height: number; depth: number } | null {
  const width = Number(image?.naturalWidth || image?.videoWidth || image?.width);
  const height = Number(image?.naturalHeight || image?.videoHeight || image?.height);
  const depth = Number(image?.depth || 1);
  if (![width, height, depth].every(Number.isFinite) || width < 1 || height < 1 || depth < 1) return null;
  return { width: Math.floor(width), height: Math.floor(height), depth: Math.floor(depth) };
}

function mipPixelCount(width: number, height: number, depth: number): number {
  let pixels = 0;
  while (true) {
    pixels += width * height * depth;
    if (width === 1 && height === 1 && depth === 1) return pixels;
    width = Math.max(1, Math.floor(width / 2));
    height = Math.max(1, Math.floor(height / 2));
    depth = Math.max(1, Math.floor(depth / 2));
  }
}

function estimateTextureBytes(texture: THREE.Texture): { bytes: number; compressed: boolean } | null {
  const mipmaps = (texture as THREE.Texture & { mipmaps?: Array<{ data?: ArrayBuffer | ArrayBufferView }> }).mipmaps ?? [];
  if (texture instanceof THREE.CompressedTexture || (texture as THREE.Texture & { isCompressedTexture?: boolean }).isCompressedTexture) {
    if (!mipmaps.length) return null;
    let total = 0;
    for (const mip of mipmaps) {
      const size = byteLength(mip.data);
      if (size === null) return null;
      total += size;
    }
    return { bytes: total, compressed: true };
  }

  const image = texture.image as TextureImage | TextureImage[] | undefined;
  const images = Array.isArray(image) ? image : [image];
  if (!images.length || images.some(item => !item)) return null;
  const channels = channelsForFormat(texture.format);
  const componentBytes = bytesPerComponent(texture.type);
  if (!channels || !componentBytes) return null;
  const bpp = channels * componentBytes;
  let total = 0;
  for (const item of images) {
    const dimensions = imageDimensions(item);
    if (!dimensions) return null;
    const sourceBytes = byteLength(item?.data);
    const baseBytes = sourceBytes ?? dimensions.width * dimensions.height * dimensions.depth * bpp;
    if (mipmaps.length) {
      for (const mip of mipmaps) {
        const size = byteLength(mip.data);
        if (size === null) return null;
        total += size;
      }
      continue;
    }
    const mipmapped = texture.generateMipmaps && texture.minFilter !== THREE.NearestFilter && texture.minFilter !== THREE.LinearFilter;
    total += mipmapped
      ? Math.round(baseBytes * mipPixelCount(dimensions.width, dimensions.height, dimensions.depth) / (dimensions.width * dimensions.height * dimensions.depth))
      : baseBytes;
  }
  return { bytes: total, compressed: false };
}

function collectTextures(value: unknown, visit: (texture: THREE.Texture) => void, seen: Set<object>): void {
  if (value instanceof THREE.Texture) {
    visit(value);
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) collectTextures(item, visit, seen);
    return;
  }
  for (const item of Object.values(value)) collectTextures(item, visit, seen);
}

/** Estimates unique scene material texture storage; excludes render targets and driver allocations. */
export function estimateSceneMaterialTextureMemory(scene: THREE.Object3D): SceneTextureMemoryEstimate {
  const textures = new Set<THREE.Texture>();
  scene.traverseVisible(object => {
    const materialValue = (object as THREE.Object3D & { material?: THREE.Material | THREE.Material[] }).material;
    if (!materialValue) return;
    for (const material of Array.isArray(materialValue) ? materialValue : [materialValue]) {
      const seen = new Set<object>();
      for (const value of Object.values(material)) collectTextures(value, texture => textures.add(texture), seen);
    }
  });
  let knownBytes = 0;
  let decodedBytes = 0;
  let compressedPayloadBytes = 0;
  let unknownTextureCount = 0;
  for (const texture of textures) {
    const estimate = estimateTextureBytes(texture);
    if (estimate === null) unknownTextureCount++;
    else {
      knownBytes += estimate.bytes;
      if (estimate.compressed) compressedPayloadBytes += estimate.bytes;
      else decodedBytes += estimate.bytes;
    }
  }
  const complete = unknownTextureCount === 0;
  return {
    textureCount: textures.size,
    estimatedBytes: complete ? knownBytes : null,
    knownBytes,
    decodedBytes,
    compressedPayloadBytes,
    unknownTextureCount,
    complete,
    scope: 'scene-material-textures',
  };
}
