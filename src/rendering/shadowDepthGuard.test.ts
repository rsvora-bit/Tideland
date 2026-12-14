import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { attachShadowDepthGuards, releaseShadowDepthTextures } from './shadowDepthGuard';

function fakeRenderer() {
  const table = new WeakMap<object, { uniforms?: Record<string, { value: unknown }> }>();
  const renderer = {
    properties: {
      get(key: object) {
        let entry = table.get(key);
        if (!entry) {
          entry = {};
          table.set(key, entry);
        }
        return entry;
      },
    },
  } as unknown as THREE.WebGLRenderer;
  return renderer;
}

describe('shadowDepthGuard', () => {
  it('clears stale opaque map uniform retained on shared MeshDepthMaterial', () => {
    const renderer = fakeRenderer();
    const leaked = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.map = leaked;
    const props = renderer.properties.get(depth) as { uniforms?: Record<string, { value: unknown }> };
    props.uniforms = { map: { value: leaked }, alphaMap: { value: null }, displacementMap: { value: null } };

    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff }),
    );
    expect(attachShadowDepthGuards(marker)).toBe(1);
    expect(attachShadowDepthGuards(marker)).toBe(0);

    marker.onBeforeShadow(
      renderer,
      new THREE.Scene(),
      new THREE.PerspectiveCamera(),
      new THREE.PerspectiveCamera(),
      marker.geometry,
      depth,
      null as unknown as THREE.Group,
    );

    expect(depth.map).toBeNull();
    expect(props.uniforms.map!.value).toBeNull();

    // Simulate another opaque material writing its map before world disposal.
    depth.map = leaked;
    props.uniforms.map!.value = leaked;
    expect(releaseShadowDepthTextures(renderer)).toBe(1);
    expect(depth.map).toBeNull();
    expect(props.uniforms.map!.value).toBeNull();
  });

  it('preserves map and alphaMap references for alpha-tested foliage casters', () => {
    const renderer = fakeRenderer();
    const cutoutMap = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const alphaDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    alphaDepth.map = cutoutMap;
    const props = renderer.properties.get(alphaDepth) as { uniforms?: Record<string, { value: unknown }> };
    props.uniforms = { map: { value: cutoutMap } };

    const foliage = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ map: cutoutMap, alphaTest: 0.5 }),
    );
    attachShadowDepthGuards(foliage);
    foliage.onBeforeShadow(
      renderer,
      new THREE.Scene(),
      new THREE.PerspectiveCamera(),
      new THREE.PerspectiveCamera(),
      foliage.geometry,
      alphaDepth,
      null as unknown as THREE.Group,
    );

    expect(alphaDepth.map).toBe(cutoutMap);
    expect(props.uniforms.map!.value).toBe(cutoutMap);
    expect(releaseShadowDepthTextures(renderer)).toBe(0);
  });

  it('preserves the selected custom depth material but clears the shared distance fallback', () => {
    const renderer = fakeRenderer();
    const leaked = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const distance = new THREE.MeshDistanceMaterial();
    distance.map = leaked;
    const props = renderer.properties.get(distance) as { uniforms?: Record<string, { value: unknown }> };
    props.uniforms = { map: { value: leaked } };

    const custom = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ color: 0x999999 }),
    );
    custom.customDepthMaterial = distance;
    attachShadowDepthGuards(custom);
    custom.onBeforeShadow(
      renderer,
      new THREE.Scene(),
      new THREE.PerspectiveCamera(),
      new THREE.PerspectiveCamera(),
      custom.geometry,
      distance,
      null as unknown as THREE.Group,
    );
    expect(distance.map).toBe(leaked);

    const sharedDistance = new THREE.MeshDistanceMaterial();
    sharedDistance.map = leaked;
    const sharedProps = renderer.properties.get(sharedDistance) as { uniforms?: Record<string, { value: unknown }> };
    sharedProps.uniforms = { map: { value: leaked } };
    custom.onBeforeShadow(
      renderer,
      new THREE.Scene(),
      new THREE.PerspectiveCamera(),
      new THREE.PerspectiveCamera(),
      custom.geometry,
      sharedDistance,
      null as unknown as THREE.Group,
    );
    expect(sharedDistance.map).toBeNull();
    expect(sharedProps.uniforms.map!.value).toBeNull();

    const ordinary = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ map: leaked }),
    );
    attachShadowDepthGuards(ordinary);
    ordinary.onBeforeShadow(
      renderer,
      new THREE.Scene(),
      new THREE.PerspectiveCamera(),
      new THREE.PerspectiveCamera(),
      ordinary.geometry,
      distance,
      null as unknown as THREE.Group,
    );
    expect(distance.map).toBeNull();
    expect(props.uniforms.map!.value).toBeNull();
  });
});
