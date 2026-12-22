// Integration manifest for the v4 models and icons: node tools/world-art/make-manifest.mjs
import { createHash } from 'node:crypto'; import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const M = 'assets-qa/env-art/models-v4/', I = 'assets-qa/env-art/icons-v4/', sha = b => createHash('sha256').update(b).digest('hex'), files = {}, assets = {}; let bytes = 0;
for (const f of readdirSync(M).filter(f => f.endsWith('.glb')).sort()) {
  const b = readFileSync(M + f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); bytes += b.length; files[f] = { bytes: b.length, sha256: sha(b), clips: j.animations?.length ?? 0 };
  const metaPath = M + f.replace('.glb', '.json'), meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath)) : {};
  for (const n of j.nodes) { if (n.mesh === undefined) continue; const [a, lod, slot] = f.startsWith('held_') ? [n.name.split('__')[0], 'lod0', n.name.split('__')[1]] /* <item>__<slot>[__<part>], one level */ : n.name.split('__'); const key = `${f.replace('.glb', '')}/${lod ? a : f.replace('.glb', '')}`, e = assets[key] ??= { file: f, triangles: [0, 0, 0], slots: [] }; const lo = e.lo ??= [9e9, 9e9, 9e9], hi = e.hi ??= [-9e9, -9e9, -9e9]; if (!lod || lod === 'lod0') for (const p of j.meshes[n.mesh].primitives) { const q = j.accessors[p.attributes.POSITION], o = n.translation ?? [0, 0, 0]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q.min[i] + o[i]); hi[i] = Math.max(hi[i], q.max[i] + o[i]); } }
    const t = j.meshes[n.mesh].primitives.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0); e.triangles[lod ? +lod.slice(3) : 0] += t; if (slot && !e.slots.includes(slot)) e.slots.push(slot); const m = meta[a]; if (m?.collision) { e.size = m.size; e.contact = m.contact; e.collision = m.collision; } if (m?.height) { e.height = m.height; e.radius = m.radius; } }
}
// Assets without a hand-made proxy get one from the LOD0 bounds (rest pose), in the format {c: centre, h: half extents, yaw}.
const r3 = v => Math.round(v * 1000) / 1000, CREATURE = ['islandWolf', 'coastalBoar', 'islandDeer', 'islandScavenger'];
for (const [k, e] of Object.entries(assets)) {
  const { lo, hi } = e, size = lo.map((v, i) => r3(hi[i] - v)); delete e.lo; delete e.hi; const g = k.split('/')[0];
  e.size ??= size; if (/^(fp_|held_)/.test(g) || e.collision || e.height) continue; e.groundY = r3(lo[1]);
  if (CREATURE.includes(g)) { const length = size[2], r = r3(Math.min(size[0], size[1]) / 2); e.collision = g === 'islandScavenger' ? [{ shape: 'capsule', c: [0, r3(size[1] / 2), 0], radius: .32, height: size[1] }] : [{ c: [0, r3((lo[1] + hi[1]) / 2), r3((lo[2] + hi[2]) / 2)], h: [r, r3(size[1] / 2), r3(length / 2)], yaw: 0 }]; }
  else { e.collision = [{ c: lo.map((v, i) => r3((v + hi[i]) / 2)), h: size.map(v => r3(v / 2)), yaw: 0 }]; if (g.startsWith('building_')) e.collisionNote = 'visual bounds only; gameplay keeps StructureRenderer boxes (doorway opening, door swing)'; }
}
const icons = Object.fromEntries(readdirSync(I).filter(f => f.endsWith('.webp')).sort().map(f => { const b = readFileSync(I + f); return [f, { bytes: b.length, sha256: sha(b) }]; }));
writeFileSync(M + 'manifest.json', JSON.stringify({ set: 'world-art-v4', nodes: '<asset>__lod<k>__<slot>[__<part or archetype>]', units: 'metres, +Y up', license: 'Original Tideland work', sources: 'tools/world-art', files, assets }) + '\n'); writeFileSync(I + 'manifest.json', JSON.stringify({ set: 'icons-v4', size: 256, license: 'Original Tideland work', source: 'tools/world-art/render_icons_v4.py', icons }, null, 1) + '\n');
console.log('MANIFEST', Object.keys(files).length, 'glb', bytes, 'bytes', Object.keys(assets).length, 'assets', Object.keys(icons).length, 'icons');
