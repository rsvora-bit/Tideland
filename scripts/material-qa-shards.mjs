/**
 * Canonical Development Island material QA catalog, matched-view mapping,
 * and deterministic cost-balanced sharding.
 *
 * Kept as the single source of truth shared by scripts/development-island-qa.mjs
 * and automated coverage tests (tests/unit/world/material-qa-coverage.test.ts).
 */

export const MATERIAL_QA_QUALITIES = Object.freeze([
  ['low', 512],
  ['medium', 1024],
  ['high', 2048],
  ['ultra', 2048],
]);

export const MATERIAL_EXTRA_CHANNEL_IDS = Object.freeze([
  'ground-025',
  'ground-061',
  'bark-004',
  'metal-037',
]);

export const MATERIAL_WET_CAPTURE_IDS = Object.freeze([
  'rock-01',
  'ground-085',
  'ground-056',
]);

/**
 * Complete 61-profile runtime registry mirror:
 * [id, maxResolution, surface, aspectRatio = 1]
 */
export const MATERIAL_QA_PROFILES = Object.freeze([
  ['rock-01', 2048, 'rock'],
  ['ground-085', 2048, 'terrain'],
  ['grass-001', 1024, 'terrain'],
  ['ground-056', 1024, 'terrain'],
  ['bark-014', 1024, 'bark'],
  ['rock-boulder-dry', 1024, 'rock'],
  ['rock-face', 1024, 'rock'],
  ['mossy-rock', 1024, 'rock'],
  ['seaside-rock', 1024, 'rock'],
  ['rock-boulder-cracked', 1024, 'rock'],
  ['rock-ground', 1024, 'rock'],
  ['aerial-rocks-02', 1024, 'terrain'],
  ['soil-dirt', 1024, 'terrain'],
  ['mud-forest', 1024, 'terrain'],
  ['forest-floor', 1024, 'terrain'],
  ['rock-path', 1024, 'terrain'],
  ['gravel-ground-01', 1024, 'terrain'],
  ['dirt-aerial-03', 1024, 'terrain'],
  ['sand-01', 1024, 'terrain'],
  ['coast-sand-01', 1024, 'terrain'],
  ['aerial-beach-01', 1024, 'terrain'],
  ['sparse-grass', 1024, 'terrain'],
  ['withered-grass', 1024, 'terrain'],
  ['grass-path-2', 1024, 'terrain'],
  ['aerial-grass-rock', 1024, 'terrain'],
  ['forrest-ground-01', 1024, 'terrain'],
  ['snow-02', 1024, 'terrain'],
  ['snow-03', 1024, 'terrain'],
  ['snow-field-aerial', 1024, 'terrain'],
  ['pine-bark', 1024, 'bark'],
  ['knotted-pine-bark', 1024, 'bark'],
  ['jolcham-oak-bark-01', 1024, 'bark', 0.5],
  ['tree-bark-03', 1024, 'bark'],
  ['wood-planks', 1024, 'structure'],
  ['raw-wooden-floor-01', 1024, 'structure'],
  ['wooden-rough-planks', 1024, 'structure'],
  ['rough-wood', 1024, 'structure'],
  ['medieval-wood', 1024, 'structure'],
  ['worn-planks', 1024, 'structure'],
  ['concrete', 1024, 'structure'],
  ['concrete-floor', 1024, 'structure'],
  ['damaged-concrete-floor', 1024, 'structure'],
  ['brick-wall-09', 1024, 'structure'],
  ['stone-brick-wall-001', 1024, 'structure'],
  ['corrugated-iron', 1024, 'structure'],
  ['rusty-metal-sheet', 1024, 'structure'],
  ['rusty-corrugated-iron', 1024, 'structure'],
  ['blue-metal-plate', 1024, 'structure'],
  ['rust-coarse-01', 1024, 'structure'],
  ['green-metal-rust', 1024, 'structure'],
  ['metal-plate-03', 1024, 'structure'],
  ['rough-linen', 1024, 'equipment', 1022 / 1024],
  ['fabric-leather-01', 1024, 'equipment'],
  ['ground-025', 1024, 'terrain'],
  ['ground-061', 1024, 'terrain', 2],
  ['ice-002', 1024, 'terrain'],
  ['bark-004', 1024, 'bark'],
  ['fabric-001', 1024, 'equipment', 0.70703125],
  ['rope-003', 1024, 'equipment', 2],
  ['plastic-018b', 1024, 'equipment'],
  ['metal-037', 1024, 'structure'],
]);

const EXTRA_CHANNEL_SET = new Set(MATERIAL_EXTRA_CHANNEL_IDS);
const WET_CAPTURE_SET = new Set(MATERIAL_WET_CAPTURE_IDS);

export const MATERIAL_MATCHED_CAPTURE_SPECS = Object.freeze({
  rock: Object.freeze({ viewName: 'rock', prefix: '23' }),
  terrain: Object.freeze({ viewName: 'ground', prefix: '31' }),
  bark: Object.freeze({ viewName: 'forest', prefix: '41' }),
  structure: Object.freeze({ viewName: 'construction', prefix: '51' }),
  equipment: Object.freeze({ viewName: 'equipment', prefix: '61' }),
});

export function matchedCaptureSpecForSurface(surface) {
  const spec = MATERIAL_MATCHED_CAPTURE_SPECS[surface];
  if (!spec) throw new Error(`Unknown material surface for matched capture: ${surface}`);
  return spec;
}

export function expectedMapCountForMaterial(id) {
  return 3 + (EXTRA_CHANNEL_SET.has(id) ? 1 : 0);
}

/** Highest source-derived runtime resolution; never assumes 2K is universal. */
export function maxAvailableMaterialResolution(id) {
  const profile = MATERIAL_QA_PROFILES.find(([profileId]) => profileId === id);
  if (!profile) throw new Error(`Unknown material QA profile: ${id}`);
  const resolution = profile[1] ?? 1024;
  if (!Number.isSafeInteger(resolution) || resolution < 512) {
    throw new Error(`Invalid maximum material resolution for ${id}: ${resolution}`);
  }
  return resolution;
}

/**
 * Relative execution-cost heuristic used for deterministic LPT shard balancing:
 * - base 10: 4 preset checks (low/medium/high/ultra) + 1 matched Ultra A/B capture
 * - +10: 2048 px max tier (4x pixel decode/upload at High/Ultra and Ultra matched A/B)
 * - +2: extra 4th PBR map channel (ao or metalness)
 * - +4: additional clear/storm wet capture pair
 * - +1: terrain or rock real-world shader compile / large patch rasterization overhead
 */
export function materialProfileCost(profile) {
  const [id, maxResolution = 1024, surface = 'structure'] = profile;
  let cost = 10;
  if (maxResolution >= 2048) cost += 10;
  if (EXTRA_CHANNEL_SET.has(id)) cost += 2;
  if (WET_CAPTURE_SET.has(id)) cost += 4;
  if (surface === 'terrain' || surface === 'rock') cost += 1;
  return cost;
}

/**
 * Partition profiles into `count` deterministic cost-balanced buckets using
 * Longest-Processing-Time-first (LPT) greedy assignment. Preserves every profile
 * exactly once and breaks ties deterministically by lowest bucket index.
 */
export function partitionMaterialShards(profiles, count) {
  if (!Number.isSafeInteger(count) || count < 1 || count > profiles.length) {
    throw new Error('Material shard out of range');
  }
  const ids = profiles.map(([id]) => id);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate material profile ID');

  const indexed = profiles.map((profile, order) => ({
    id: profile[0],
    cost: materialProfileCost(profile),
    order,
  }));
  indexed.sort((a, b) => b.cost - a.cost || a.order - b.order);

  const buckets = Array.from({ length: count }, () => ({ ids: [], cost: 0 }));
  for (const item of indexed) {
    let target = 0;
    for (let i = 1; i < buckets.length; i++) {
      if (buckets[i].cost < buckets[target].cost) target = i;
    }
    buckets[target].ids.push(item.id);
    buckets[target].cost += item.cost;
  }

  const orderMap = new Map(ids.map((id, i) => [id, i]));
  return buckets.map(bucket => ({
    ids: bucket.ids.sort((a, b) => orderMap.get(a) - orderMap.get(b)),
    cost: bucket.cost,
  }));
}

/**
 * Partition the complete material registry without dropping profiles or
 * changing the default local all-material run. Shard notation is 1-based.
 */
export function materialShardIds(profiles, shard) {
  if (!shard) return undefined;
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(shard);
  if (!match) throw new Error('Invalid material shard; expected index/count');
  const index = Number(match[1]);
  const count = Number(match[2]);
  if (!Number.isSafeInteger(index) || !Number.isSafeInteger(count) || index > count || count > profiles.length) {
    throw new Error('Material shard out of range');
  }
  return partitionMaterialShards(profiles, count)[index - 1].ids;
}
