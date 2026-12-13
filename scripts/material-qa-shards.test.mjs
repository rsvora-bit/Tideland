import test from 'node:test';
import assert from 'node:assert/strict';
import {materialShardIds} from './material-qa-shards.mjs';

test('six material shards cover each input exactly once, including remainder',()=>{
  const profiles=Array.from({length:59},(_,i)=>['material-'+i,1024]);
  const shards=Array.from({length:6},(_,i)=>materialShardIds(profiles,`${i+1}/6`));
  assert.equal(new Set(shards.flat()).size,profiles.length);
  assert.equal(shards.flat().length,profiles.length);
  assert.deepEqual(shards.map(s=>s.length),[10,10,10,10,10,9]);
  assert.deepEqual(shards.flat().sort(),profiles.map(([id])=>id).sort());
});
test('default full coverage and invalid shard configurations',()=>{
  const profiles=[['a'],['b']];
  assert.equal(materialShardIds(profiles,''),undefined);
  for(const shard of ['0/2','3/2','1/3','1/0','a/b','1.5/2'])assert.throws(()=>materialShardIds(profiles,shard));
  assert.throws(()=>materialShardIds([['a'],['a']],'1/2'),/Duplicate/);
});
