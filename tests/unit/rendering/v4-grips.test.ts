// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ITEMS } from '../../../src/items/definitions';
import type { ItemId } from '../../../src/core/types';
import { WEAPONS_CP03, loadHeld } from './v4-grips-fixture';
import { BARE_ITEMS, HELD_SETS } from '../../../src/rendering/envArt/heldItemsV4';

const pose = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 };
beforeEach(() => { vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {} }) }) }); vi.stubGlobal('self', globalThis); });

describe('v4 grips', () => {
  it('cover every item of the game exactly once', () => {
    const covered = [...WEAPONS_CP03, ...Object.keys(HELD_SETS), ...BARE_ITEMS];
    expect(new Set(covered).size).toBe(covered.length); expect([...covered].sort()).toEqual(Object.keys(ITEMS).sort());
  });
  it('share the CP03 skeleton of the v4 gloves and leave no item without a pose', async () => {
    const { rig, grips, arms } = await loadHeld(readFile, new GLTFLoader());
    for (const bone of ['Root', 'UpperArm_R', 'Hand_R', 'GripR', 'Hand_L', 'GripL', 'Index1_R', 'Thumb3_L']) { const a = arms.getObjectByName(bone)!, b = grips.scene.getObjectByName(bone)!; expect(a.position.distanceTo(b.position)).toBeLessThan(1e-5); expect(Math.abs(a.quaternion.dot(b.quaternion))).toBeGreaterThan(.99999); }
    for (const item of [null, ...Object.keys(ITEMS)] as (ItemId | null)[]) {
      expect(rig.supports(item)).toBe(true); rig.setItem(item); rig.swing(); for (let i = 0; i < 90; i++) rig.update(1 / 60, pose);
      const visible: string[] = []; rig.root.traverse((o: THREE.Object3D) => { if (o.parent?.name === 'GripR' && o.visible && o.children.length) visible.push(o.name); });
      expect(rig.root.visible).toBe(true); if (item && item in HELD_SETS) expect(visible).toEqual([`v4 held ${item}`]); if (!item || BARE_ITEMS.includes(item)) expect(visible).toEqual([]);
    }
  });
  it('strike and shot clips fit the cooldowns of the game', async () => {
    const { info } = await loadHeld(readFile, new GLTFLoader()), t = (s: string, ...c: string[]) => c.reduce((n, k) => n + info.clips[`${s}_${k}`]!.duration, 0);
    expect(t('cleaver', 'swing', 'impact', 'recovery')).toBeLessThanOrEqual(.7); expect(t('maul', 'swing', 'impact', 'recovery')).toBeLessThanOrEqual(.96); expect(t('shotgun', 'swing', 'impact', 'recovery')).toBeLessThanOrEqual(.92); expect(t('hold', 'swing', 'impact', 'recovery')).toBeLessThanOrEqual(.7);
  });
  it('shotgun barrels open during the reload and close again', async () => {
    const { rig } = await loadHeld(readFile, new GLTFLoader()); rig.setItem('fieldShotgun'); for (let i = 0; i < 40; i++) rig.update(1 / 60, pose);
    const barrel = rig.root.getObjectByName('fieldShotgun__steel__barrel')!, closed = barrel.quaternion.clone(); rig.setHold(.5); for (let i = 0; i < 20; i++) rig.update(1 / 60, pose); expect(barrel.quaternion.angleTo(closed)).toBeGreaterThan(.35);
    rig.setHold(.95); rig.update(1 / 60, pose); expect(barrel.quaternion.angleTo(closed)).toBeLessThan(.01); rig.setHold(0); rig.fire(); rig.update(1 / 60, pose); rig.dispose();
  });
});
