import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { VegetationSuppressor } from '../../../src/rendering/envArt/vegetationSuppression';
import { mergePlant, withShadowLod } from '../../../src/rendering/envArt/worldArtMaterials';

const part = (n: number) => { const g = new THREE.PlaneGeometry(1, 1, n, 1); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 4).fill(1), 4)); return g; };
const batch = (xs: number[]) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), xs.length); xs.forEach((x, i) => { m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0)); m.setColorAt(i, new THREE.Color(i / 10, 0, 0)); }); return m; };
const args = [null, null, null, null, null, null] as unknown as Parameters<THREE.Scene['onBeforeRender']>;

describe('suppression of base scenery', () => {
  it('draws only instances outside the zones and leaves the source buffers alone', () => {
    const scene = new THREE.Scene(), keep = new THREE.Group(), mesh = batch([0, 100, 2, 200]), gone = batch([1, -1]); scene.add(mesh, gone, keep);
    const before = [...mesh.instanceMatrix.array], source = mesh.instanceMatrix, s = new VegetationSuppressor(scene, [{ id: 'z', x: 0, z: 0, radius: 10 }], keep);
    scene.onBeforeRender(...args);
    expect(mesh.count).toBe(2); expect([mesh.instanceMatrix.array[12], mesh.instanceMatrix.array[28]]).toEqual([100, 200]); expect(mesh.instanceColor!.array[3]).toBeCloseTo(.3); expect(gone.visible).toBe(false);
    scene.onAfterRender(...args as unknown as Parameters<THREE.Scene['onAfterRender']>);
    expect(mesh.count).toBe(4); expect(mesh.instanceMatrix).toBe(source); expect([...source.array]).toEqual(before); expect(gone.visible).toBe(true); expect(s.stats().hiddenInstances).toBe(4);
    s.dispose();
  });
  it('follows the game when it rewrites a batch', () => {
    const scene = new THREE.Scene(), keep = new THREE.Group(), mesh = batch([0, 100, 2, 200]); scene.add(mesh, keep); const s = new VegetationSuppressor(scene, [{ id: 'z', x: 0, z: 0, radius: 10 }], keep), after = args as unknown as Parameters<THREE.Scene['onAfterRender']>;
    scene.onBeforeRender(...args); scene.onAfterRender(...after); mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(50, 0, 0)); mesh.instanceMatrix.needsUpdate = true;
    scene.onBeforeRender(...args); expect(mesh.count).toBe(3); expect(mesh.instanceMatrix.array[12]).toBe(50); scene.onAfterRender(...after); s.dispose(); scene.onBeforeRender(...args); expect(mesh.count).toBe(4);
  });
});
describe('merged plants', () => {
  it('flags leaves and keeps LOD1 as a separate shadow range', () => {
    const near = mergePlant(part(4), part(2)), far = mergePlant(part(1), part(1)), leaf = near.getAttribute('leaf'); expect([leaf.getX(0), leaf.getX(leaf.count - 1)]).toEqual([0, 1]);
    const n = near.index!.count, g = withShadowLod(near, far); expect(g.drawRange).toEqual({ start: 0, count: n }); expect(g.userData.shadowRange).toEqual({ start: n, count: far.index!.count }); expect(g.index!.count).toBe(n + far.index!.count);
  });
});
