/**
 * Read tightly packed or interleaved glTF accessor values without losing the
 * integer precision required by UNSIGNED_INT index buffers.
 */
export function readGltfAccessorValues(buffer, {count, componentType, components, byteOffset = 0, stride}) {
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(components) || components < 1) {
    throw new TypeError('Invalid glTF accessor dimensions');
  }

  const componentBytes = componentType === 5126 || componentType === 5125 ? 4
    : componentType === 5123 ? 2
      : componentType === 5121 ? 1
        : 0;
  if (!componentBytes) throw new TypeError(`Unsupported glTF component type ${componentType}`);

  const rowBytes = componentBytes * components;
  const rowStride = stride ?? rowBytes;
  if (!Number.isSafeInteger(byteOffset) || byteOffset < 0 || !Number.isSafeInteger(rowStride) || rowStride < rowBytes) {
    throw new TypeError('Invalid glTF accessor byte layout');
  }
  const data = new DataView(buffer.buffer,buffer.byteOffset,buffer.byteLength);
  const requiredBytes = count === 0 ? byteOffset : byteOffset + (count - 1) * rowStride + rowBytes;
  if (requiredBytes > data.byteLength) throw new RangeError('glTF accessor extends beyond its buffer');

  // Float32 is correct for positions; Uint32 is essential for indices above
  // 2^24, which Float32 cannot represent exactly.
  const values = componentType === 5125 ? new Uint32Array(count * components) : new Float32Array(count * components);
  for (let row = 0; row < count; row++) {
    for (let component = 0; component < components; component++) {
      const offset = byteOffset + row * rowStride + component * componentBytes;
      const value = componentType === 5125 ? data.getUint32(offset,true)
        : componentType === 5123 ? data.getUint16(offset,true)
          : componentType === 5121 ? data.getUint8(offset)
            : data.getFloat32(offset,true);
      values[row * components + component] = value;
    }
  }
  return {values, componentBytes, byteOffset, stride: rowStride};
}
