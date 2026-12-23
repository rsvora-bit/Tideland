export interface WebGpuCapabilityReport {
  supported: boolean;
  adapterName: string | null;
  reason: string;
}

/**
 * Experimental WGSL compute kernel design for future WebGPU volumetric clouds & god-rays pass.
 * Not executed on WebGL2; serves as compatibility & architecture probe.
 */
export const WEBGPU_VOLUMETRIC_CLOUDS_WGSL = /* wgsl */ `
struct Params {
  resolution: vec2<f32>,
  sunUv: vec2<f32>,
  time: f32,
  storm: f32,
};
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var outTex: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let uv = vec2<f32>(gid.xy) / params.resolution;
  let dist = length(uv - params.sunUv);
  let shaft = exp(-dist * 4.5) * (1.0 - params.storm * 0.65);
  textureStore(outTex, vec2<i32>(gid.xy), vec4<f32>(shaft, shaft * 0.85, shaft * 0.6, 1.0));
}
`;

export async function probeWebGpuSupport(): Promise<WebGpuCapabilityReport> {
  const nav = globalThis.navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ info?: { device?: string; architecture?: string } } | null> } };
  if (!nav?.gpu) {
    return { supported: false, adapterName: null, reason: 'navigator.gpu is unavailable in this browser/context' };
  }
  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) return { supported: false, adapterName: null, reason: 'WebGPU adapter request returned null' };
    const info = adapter.info;
    return {
      supported: true,
      adapterName: info?.device || info?.architecture || 'WebGPU Adapter',
      reason: 'WebGPU compute shaders available',
    };
  } catch (err) {
    return { supported: false, adapterName: null, reason: err instanceof Error ? err.message : String(err) };
  }
}
