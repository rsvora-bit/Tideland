/** Partition the complete material registry without dropping profiles or
 * changing the default local all-material run. Shard notation is 1-based. */
export function materialShardIds(profiles,shard){
  if(!shard)return undefined;
  const match=/^([1-9]\d*)\/([1-9]\d*)$/.exec(shard);
  if(!match)throw new Error('Invalid material shard; expected index/count');
  const index=Number(match[1]),count=Number(match[2]);
  if(!Number.isSafeInteger(index)||!Number.isSafeInteger(count)||index>count||count>profiles.length)throw new Error('Material shard out of range');
  const ids=profiles.map(([id])=>id);
  if(new Set(ids).size!==ids.length)throw new Error('Duplicate material profile ID');
  return ids.filter((_,i)=>i%count===index-1);
}
