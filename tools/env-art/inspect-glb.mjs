// Export check: every primitive has POSITION+NORMAL, vegetation bark/foliage has TEXCOORD_0, every part has COLOR_0.
// node tools/env-art/inspect-glb.mjs <file.glb>...   (exit 1 on failure)
import fs from 'node:fs';
let fail = 0;
for (const file of process.argv.slice(2)) {
  const b = fs.readFileSync(file), jsonLen = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jsonLen).toString());
  const byName = {}; let tris = 0;
  for (const node of j.nodes ?? []) { if (node.mesh === undefined) continue; for (const p of j.meshes[node.mesh].primitives) { const a = p.attributes, slot = node.name.split('__')[2]; const need = ['POSITION', 'NORMAL', 'COLOR_0', ...(['rock', 'wood', 'plastic', 'concrete', 'paint', 'rust', 'metal'].includes(slot) ? [] : ['TEXCOORD_0'])]; const miss = need.filter(k => a[k] === undefined); const t = j.accessors[p.indices].count / 3; tris += t; byName[node.name] = t; if (miss.length) { fail++; console.log('FAIL', file, node.name, 'missing', miss.join(',')); } } }
  console.log(file, Object.keys(byName).length, 'parts', tris, 'triangles', b.length, 'bytes');
}
process.exit(fail ? 1 : 0);
