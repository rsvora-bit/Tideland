export interface GltfAccessorLayout {
  count: number;
  componentType: number;
  components: number;
  byteOffset?: number;
  stride?: number;
}

export function readGltfAccessorValues(buffer: Uint8Array, layout: GltfAccessorLayout): {
  values: Float32Array | Uint32Array;
  componentBytes: number;
  byteOffset: number;
  stride: number;
};
