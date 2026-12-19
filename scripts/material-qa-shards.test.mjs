import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  MATERIAL_QA_PROFILES,
  materialProfileCost,
  materialShardIds,
  partitionMaterialShards,
} from './qa/rendering/material-qa-shards.mjs';

test('six cost-balanced material shards cover all 61 profiles exactly once', () => {
  const buckets = partitionMaterialShards(MATERIAL_QA_PROFILES, 6);
  const allIds = buckets.flatMap(bucket => bucket.ids);
  const expectedIds = MATERIAL_QA_PROFILES.map(([id]) => id);

  assert.equal(MATERIAL_QA_PROFILES.length, 61);
  assert.equal(buckets.length, 6);
  assert.equal(new Set(allIds).size, 61);
  assert.equal(allIds.length, 61);
  assert.deepEqual(allIds.slice().sort(), expectedIds.slice().sort());

  // Heavy 2048 px + wet profiles must never collide in the same shard.
  const shardOf = id => buckets.findIndex(bucket => bucket.ids.includes(id));
  assert.notEqual(shardOf('rock-01'), shardOf('ground-085'));
  assert.notEqual(shardOf('rock-01'), shardOf('ground-056'));
  assert.notEqual(shardOf('ground-085'), shardOf('ground-056'));

  // Cost spread across shards must stay tight (<= single profile cost).
  const costs = buckets.map(bucket => bucket.cost);
  const spread = Math.max(...costs) - Math.min(...costs);
  const maxSingleCost = Math.max(...MATERIAL_QA_PROFILES.map(materialProfileCost));
  assert.ok(spread <= maxSingleCost, `Expected cost spread <= ${maxSingleCost}, got ${spread} (${costs.join(', ')})`);

  // Public 1-based helper matches partition buckets exactly.
  for (let i = 0; i < 6; i++) {
    assert.deepEqual(materialShardIds(MATERIAL_QA_PROFILES, `${i + 1}/6`), buckets[i].ids);
  }
});

test('cost-balanced partition handles legacy 59-profile fixture cleanly too', () => {
  const profiles = Array.from({ length: 59 }, (_, i) => [`material-${i}`, 1024, 'structure']);
  const shards = Array.from({ length: 6 }, (_, i) => materialShardIds(profiles, `${i + 1}/6`));
  assert.equal(new Set(shards.flat()).size, 59);
  assert.equal(shards.flat().length, 59);
  assert.deepEqual(shards.map(s => s.length), [10, 10, 10, 10, 10, 9]);
  assert.deepEqual(shards.flat().sort(), profiles.map(([id]) => id).sort());
});

test('default full coverage and invalid shard configurations', () => {
  const profiles = [['a', 1024, 'rock'], ['b', 1024, 'terrain']];
  assert.equal(materialShardIds(profiles, ''), undefined);
  for (const shard of ['0/2', '3/2', '1/3', '1/0', 'a/b', '1.5/2']) {
    assert.throws(() => materialShardIds(profiles, shard));
  }
  assert.throws(() => materialShardIds([['a', 1024, 'rock'], ['a', 1024, 'rock']], '1/2'), /Duplicate/);
});
