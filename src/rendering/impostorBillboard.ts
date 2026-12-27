import * as THREE from 'three';
import {snowUniforms,SNOW_LYING_GLSL} from './snowCover';

export const TREE_IMPOSTOR_SPEC = {
  atlasWidth: 1024,
  atlasHeight: 1024,
  cellWidth: 256,
  cellHeight: 512,
  paddingPixels: 4,
  planeWidth: 2.9,
  planeHeight: 4.52,
  enterMeters: 26,
  exitMeters: 22,
  viewCount: 8,
} as const;

export interface TreeImpostorPlacement {
  x: number;
  y: number;
  z: number;
  rotation: number;
  scale: number;
}

export interface TreeImpostorLightingInputs {
  cameraPosition: THREE.Vector3;
  sunDirection: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  fillColor: THREE.Color;
  groundColor: THREE.Color;
  fillIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  wetness: number;
}

/** Deterministic distance hysteresis matching the verified CP03 26 m / 22 m threshold. */
export function resolveImpostorHysteresis(
  active: boolean,
  distanceMeters: number,
  enterMeters: number = TREE_IMPOSTOR_SPEC.enterMeters,
  exitMeters: number = TREE_IMPOSTOR_SPEC.exitMeters,
): boolean {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return false;
  if (!active && distanceMeters >= enterMeters) return true;
  if (active && distanceMeters <= exitMeters) return false;
  return active;
}

/** Select the closest discrete 45-degree atlas view for an upright Y-axis billboard. */
export function selectImpostorViewIndex(
  objectX: number,
  objectZ: number,
  objectRotationY: number,
  cameraX: number,
  cameraZ: number,
  viewCount: number = TREE_IMPOSTOR_SPEC.viewCount,
): number {
  const dx = cameraX - objectX;
  const dz = cameraZ - objectZ;
  if (Math.hypot(dx, dz) < 1e-5) return 0;
  const relativeAzimuth = Math.atan2(dx, dz) - objectRotationY;
  const step = (Math.PI * 2) / viewCount;
  return ((Math.round(relativeAzimuth / step) % viewCount) + viewCount) % viewCount;
}

/** Compute inset normalized UV bounds within one 4x2 padded atlas cell. */
export function impostorCellUv(
  viewIndex: number,
  u: number,
  v: number,
  paddingPixels: number = TREE_IMPOSTOR_SPEC.paddingPixels,
): { u: number; v: number } {
  const index = ((Math.round(viewIndex) % TREE_IMPOSTOR_SPEC.viewCount) + TREE_IMPOSTOR_SPEC.viewCount) % TREE_IMPOSTOR_SPEC.viewCount;
  const col = index % 4;
  const row = 1 - Math.floor(index / 4);
  const insetX = (paddingPixels + 0.5) / TREE_IMPOSTOR_SPEC.cellWidth;
  const insetY = (paddingPixels + 0.5) / TREE_IMPOSTOR_SPEC.cellHeight;
  const contentX = 1 - 2 * insetX;
  const contentY = 1 - 2 * insetY;
  return {
    u: (col + insetX + u * contentX) / 4,
    v: (row + insetY + v * contentY) / 2,
  };
}

export class TreeImpostorLayer {
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.PlaneGeometry;
  private readonly viewAttribute: THREE.InstancedBufferAttribute;
  private readonly placements: TreeImpostorPlacement[];
  lastPrimaryViewIndex = 0;

  constructor(
    placements: readonly TreeImpostorPlacement[],
    albedoAlpha: THREE.Texture,
    normalAtlas: THREE.Texture,
  ) {
    this.placements = placements.map(p => ({ ...p }));
    albedoAlpha.colorSpace = THREE.SRGBColorSpace;
    albedoAlpha.generateMipmaps = true;
    albedoAlpha.minFilter = THREE.LinearMipmapLinearFilter;
    albedoAlpha.magFilter = THREE.LinearFilter;
    albedoAlpha.wrapS = albedoAlpha.wrapT = THREE.ClampToEdgeWrapping;
    albedoAlpha.anisotropy = 4;
    albedoAlpha.needsUpdate = true;

    normalAtlas.colorSpace = THREE.NoColorSpace;
    normalAtlas.generateMipmaps = true;
    normalAtlas.minFilter = THREE.LinearMipmapLinearFilter;
    normalAtlas.magFilter = THREE.LinearFilter;
    normalAtlas.wrapS = normalAtlas.wrapT = THREE.ClampToEdgeWrapping;
    normalAtlas.anisotropy = 4;
    normalAtlas.needsUpdate = true;

    this.geometry = new THREE.PlaneGeometry(TREE_IMPOSTOR_SPEC.planeWidth, TREE_IMPOSTOR_SPEC.planeHeight);
    this.geometry.translate(0, TREE_IMPOSTOR_SPEC.planeHeight * 0.5, 0);
    const viewIndices = new Float32Array(this.placements.length);
    this.viewAttribute = new THREE.InstancedBufferAttribute(viewIndices, 1);
    this.viewAttribute.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aViewIndex', this.viewAttribute);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: albedoAlpha },
        uNormalAtlas: { value: normalAtlas },
        uCameraPos: { value: new THREE.Vector3() },
        uPaddingPixels: { value: TREE_IMPOSTOR_SPEC.paddingPixels },
        uSunDir: { value: new THREE.Vector3(-0.5, 0.72, 0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xffffff) },
        uSunIntensity: { value: 2.2 },
        uFillColor: { value: new THREE.Color(0xcfe8e2) },
        uGroundColor: { value: new THREE.Color(0x423e34) },
        uFillIntensity: { value: 1.4 },
        uFogColor: { value: new THREE.Color(0xb1c6cf) },
        uFogDensity: { value: 0.00145 },
        uWetness: { value: 0 },
        tideSnow: snowUniforms.tideSnow,
        tideSnowBands: snowUniforms.tideSnowBands,
      },
      vertexShader: `
        attribute float aViewIndex;
        uniform vec3 uCameraPos;
        varying vec2 vUv;
        varying float vViewIndex;
        varying vec3 vRight;
        varying vec3 vForward;
        varying float vFogDepth;
        varying float vSnow;
        ${SNOW_LYING_GLSL}
        void main() {
          vUv = uv;
          vViewIndex = aViewIndex;
          vec3 instanceOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float sx = length((modelMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          float sy = length((modelMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vSnow = tideSnow.x > .004 ? tideLying(instanceOrigin) : 0.;
          vec2 toCam = uCameraPos.xz - instanceOrigin.xz;
          float len = length(toCam);
          vec3 forward = len > 0.0001 ? vec3(toCam.x / len, 0.0, toCam.y / len) : vec3(0.0, 0.0, 1.0);
          vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
          vRight = right;
          vForward = forward;
          vec3 worldPos = instanceOrigin + right * (position.x * sx) + vec3(0.0, position.y * sy, 0.0);
          vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
          vFogDepth = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform sampler2D uNormalAtlas;
        uniform float uPaddingPixels;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunIntensity;
        uniform vec3 uFillColor;
        uniform vec3 uGroundColor;
        uniform float uFillIntensity;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uWetness;
        varying vec2 vUv;
        varying float vViewIndex;
        varying vec3 vRight;
        varying vec3 vForward;
        varying float vFogDepth;
        varying float vSnow;
        void main() {
          float idx = floor(vViewIndex + 0.5);
          float col = mod(idx, 4.0);
          float row = 1.0 - floor(idx / 4.0);
          vec2 texel = vec2(1.0 / 256.0, 1.0 / 512.0);
          vec2 inset = (uPaddingPixels + 0.5) * texel;
          vec2 content = 1.0 - 2.0 * inset;
          vec2 cellMin = (vec2(col, row) + inset) / vec2(4.0, 2.0);
          vec2 cellMax = (vec2(col, row) + inset + content) / vec2(4.0, 2.0);
          vec2 cellUv = clamp((vec2(col, row) + inset + vUv * content) / vec2(4.0, 2.0), cellMin, cellMax);
          vec4 albedo = texture2D(uAtlas, cellUv);
          if (albedo.a < 0.35) discard;
          vec3 viewN = normalize(texture2D(uNormalAtlas, cellUv).rgb * 2.0 - 1.0);
          vec3 worldN = normalize(vRight * viewN.x + vec3(0.0, 1.0, 0.0) * viewN.y + vForward * viewN.z);
          float ndotl = max(dot(worldN, uSunDir), 0.0);
          float wrapped = clamp((dot(worldN, uSunDir) + 0.45) / 1.45, 0.0, 1.0);
          float hemi = clamp(worldN.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 ambient = mix(uGroundColor, uFillColor, hemi) * (0.28 + uFillIntensity * 0.22);
          vec3 direct = uSunColor * (uSunIntensity * (ndotl * 0.32 + wrapped * 0.14));
          vec3 baseRgb = albedo.rgb * mix(1.0, 0.72, uWetness);
          /* Snow lies on the upper side of the leaves, as on the trees near by. */
          baseRgb = mix(baseRgb, vec3(.66, .70, .745), smoothstep(mix(.95, .05, vSnow), mix(1.1, .5, vSnow), worldN.y + (albedo.g - .25) * .4) * .9 * step(.01, vSnow));
          vec3 lit = baseRgb * (ambient + direct);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 1.0));
          gl_FragColor = vec4(lit, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `.replace('#include <tonemapping_fragment>', '\n#include <tonemapping_fragment>'),
      transparent: false,
      depthTest: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    this.material.userData.textures = [albedoAlpha, normalAtlas];
    this.material.userData.tidelandImpostor = true;

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.placements.length);
    this.mesh.name = 'Development tree_small_02 Candidate Impostor (8-view atlas)';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = true;
    this.mesh.visible = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.placements.length; i++) {
      const p = this.placements[i]!;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
    if (this.mesh.boundingSphere) {
      this.mesh.boundingSphere.radius += TREE_IMPOSTOR_SPEC.planeWidth * 0.6;
    }
  }

  private disposed = false;

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mesh.visible = false;
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
    const textures = Array.isArray(this.material.userData.textures) ? this.material.userData.textures : [];
    for (const tex of new Set<THREE.Texture>(textures)) tex.dispose();
    this.material.dispose();
  }

  update(inputs: TreeImpostorLightingInputs): void {
    if (this.disposed) return;
    const u = this.material.uniforms;
    u.uCameraPos.value.copy(inputs.cameraPosition);
    u.uSunDir.value.copy(inputs.sunDirection).normalize();
    u.uSunColor.value.copy(inputs.sunColor);
    u.uSunIntensity.value = inputs.sunIntensity;
    u.uFillColor.value.copy(inputs.fillColor);
    u.uGroundColor.value.copy(inputs.groundColor);
    u.uFillIntensity.value = inputs.fillIntensity;
    u.uFogColor.value.copy(inputs.fogColor);
    u.uFogDensity.value = inputs.fogDensity;
    u.uWetness.value = THREE.MathUtils.clamp(inputs.wetness, 0, 1);

    let changed = false;
    for (let i = 0; i < this.placements.length; i++) {
      const p = this.placements[i]!;
      const view = selectImpostorViewIndex(p.x, p.z, p.rotation, inputs.cameraPosition.x, inputs.cameraPosition.z);
      if (this.viewAttribute.getX(i) !== view) {
        this.viewAttribute.setX(i, view);
        changed = true;
      }
      if (i === Math.floor(this.placements.length / 2)) this.lastPrimaryViewIndex = view;
    }
    if (changed) this.viewAttribute.needsUpdate = true;
  }
}
