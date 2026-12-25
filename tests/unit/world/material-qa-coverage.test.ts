// @ts-nocheck — imports runtime JS QA modules and reads local manifests in Node.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEVELOPMENT_MATERIAL_VARIANTS } from '../../../src/rendering/developmentMaterialVariants';
import {
  MATERIAL_EXTRA_CHANNEL_IDS,
  MATERIAL_QA_PROFILES,
  MATERIAL_QA_QUALITIES,
  MATERIAL_WET_CAPTURE_IDS,
  expectedMapCountForMaterial,
  maxAvailableMaterialResolution,
  matchedCaptureSpecForSurface,
  partitionMaterialShards,
} from '../../../scripts/qa/rendering/material-qa-shards.mjs';

const AMBIENTCG_OVERRIDE_IDS = [
  'ground-025',
  'ground-061',
  'ice-002',
  'bark-004',
  'fabric-001',
  'rope-003',
  'plastic-018b',
  'metal-037',
];

function loadManifestVariants() {
  const root = path.resolve('public/assets/development-island/materials');
  const files = fs.readdirSync(root).filter(file => file.endsWith('.json')).sort();
  const byDir = new Map();
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    if (data.materials) {
      for (const [id, entry] of Object.entries(data.materials)) {
        byDir.set(id, entry.variants);
      }
    } else if (data.assets) {
      for (const asset of data.assets) {
        byDir.set(asset.directory, asset.variants);
      }
    }
  }
  return byDir;
}

describe('Development Island material QA completeness (all 61 profiles)', () => {
  it('matches DEVELOPMENT_MATERIAL_VARIANTS 1:1 with zero missing or duplicate profiles', () => {
    const registryIds = Object.keys(DEVELOPMENT_MATERIAL_VARIANTS);
    const qaIds = MATERIAL_QA_PROFILES.map(([id]) => id);

    expect(registryIds).toHaveLength(61);
    expect(qaIds).toHaveLength(61);
    expect(new Set(qaIds).size).toBe(61);
    expect([...qaIds].sort()).toEqual([...registryIds].sort());

    // Explicitly verify previously missing equipment & ambientCG profiles.
    for (const id of ['rough-linen', 'fabric-leather-01', ...AMBIENTCG_OVERRIDE_IDS]) {
      expect(qaIds, `${id} must be present in MATERIAL_QA_PROFILES`).toContain(id);
    }
  });

  it('aligns resolutions, surfaces, extra channels, aspect ratios, and manifest dimensions', () => {
    const manifests = loadManifestVariants();
    expect(manifests.size).toBe(64); // 61 surface profiles + foam-001, foam-003, surface-imperfections-001

    const expectedExtraIds = Object.values(DEVELOPMENT_MATERIAL_VARIANTS)
      .filter(profile => (profile.extraChannels?.length ?? 0) > 0)
      .map(profile => profile.id)
      .sort();
    expect([...MATERIAL_EXTRA_CHANNEL_IDS].sort()).toEqual(expectedExtraIds);

    for (const [id, maxResolution, surface, aspectRatio = 1] of MATERIAL_QA_PROFILES) {
      const profile = DEVELOPMENT_MATERIAL_VARIANTS[id];
      expect(profile, `Missing TS profile for ${id}`).toBeDefined();
      expect(surface, `${id} surface mismatch`).toBe(profile.surface);
      expect(maxResolution, `${id} maxResolution mismatch`).toBe(Math.max(...profile.availableResolutions));

      const mapCount = expectedMapCountForMaterial(id);
      expect(mapCount, `${id} expected map count`).toBe(3 + (profile.extraChannels?.length ?? 0));

      const variants = manifests.get(profile.directory);
      expect(variants, `Missing manifest variants for ${id}`).toBeDefined();
      expect(Object.keys(variants).length, `${id} variant count`).toBe(mapCount * profile.availableResolutions.length);

      for (const [, requested] of MATERIAL_QA_QUALITIES) {
        const res = Math.min(requested, maxResolution);
        const variant = variants[`albedo-${res}`];
        expect(variant, `${id} missing albedo-${res}`).toBeDefined();
        const expectedW = Math.round(res * Math.min(1, aspectRatio));
        const expectedH = Math.round(res * Math.min(1, 1 / aspectRatio));
        if (variant.width !== undefined && variant.height !== undefined) {
          expect(variant.width, `${id} ${res} width`).toBe(expectedW);
          expect(variant.height, `${id} ${res} height`).toBe(expectedH);
        }
      }
    }
  });

  it('assigns every profile (all 61) a valid matched Ultra A/B capture spec and covers all 244 preset checks', () => {
    const shards = partitionMaterialShards(MATERIAL_QA_PROFILES, 6);
    const coveredPairs = new Set();
    const coveredMatched = new Set();

    for (const shard of shards) {
      for (const id of shard.ids) {
        const entry = MATERIAL_QA_PROFILES.find(([profileId]) => profileId === id);
        expect(entry).toBeDefined();
        const [, , surface] = entry;
        const spec = matchedCaptureSpecForSurface(surface);
        expect(spec.viewName).toMatch(/^(rock|ground|forest|construction|equipment)$/);
        expect(coveredMatched.has(id), `Duplicate matched capture for ${id}`).toBe(false);
        coveredMatched.add(id);

        for (const [preset] of MATERIAL_QA_QUALITIES) {
          const pair = `${id}:${preset}`;
          expect(coveredPairs.has(pair), `Duplicate preset pair ${pair}`).toBe(false);
          coveredPairs.add(pair);
        }
      }
    }

    expect(coveredMatched.size).toBe(61);
    expect(coveredPairs.size).toBe(61 * 4);
    for (const wetId of MATERIAL_WET_CAPTURE_IDS) {
      expect(coveredMatched.has(wetId)).toBe(true);
    }
  });

  it('uses each wet material’s highest source-derived resolution instead of assuming 2K', () => {
    expect(MATERIAL_WET_CAPTURE_IDS.map(id => [id, maxAvailableMaterialResolution(id)])).toEqual([
      ['rock-01', 2048],
      ['ground-085', 2048],
      ['ground-056', 1024],
    ]);
    for (const id of MATERIAL_WET_CAPTURE_IDS) {
      const runtime = DEVELOPMENT_MATERIAL_VARIANTS[id];
      expect(maxAvailableMaterialResolution(id), `${id} wet capture max`).toBe(Math.max(...runtime.availableResolutions));
    }
  });

  it('wires material-shared and all 6 shards into development-island-qa without dropping assertions', () => {
    const qaScript = fs.readFileSync(path.resolve('scripts/qa/rendering/development-island-qa.mjs'), 'utf8');
    expect(qaScript).toContain("MATERIAL_QA_PROFILES");
    expect(qaScript).toContain("'material-shared'");
    expect(qaScript).toContain('matchedCaptureSpecForSurface');
    expect(qaScript).toContain('material-family-review-all-candidates');
    expect(qaScript).toContain('missing KTX2 channel releases partial compressed maps');
    expect(qaScript).toContain('rapid variant switching keeps only the last async candidate selected');
    expect(qaScript).toContain('SurfaceImperfections001 loads its source-derived detail maps');
    // Ensure old hardcoded 59-profile array is gone.
    expect(qaScript).not.toContain('const allMaterialProfiles=[[');
  });
});
