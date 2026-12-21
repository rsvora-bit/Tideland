// Integration manifest for the v4 models and icons: node tools/world-art/make-manifest.mjs
import { createHash } from 'node:crypto'; import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const M = 'assets-qa/env-art/models-v4/', I = 'assets-qa/env-art/icons-v4/', sha = b => createHash('sha256').update(b).digest('hex'), files = {}, assets = {}; let bytes = 0;
for (const f of readdirSync(M).filter(f => f.endsWith('.glb')).sort()) {
  const b = readFileSync(M + f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); bytes += b.length; files[f] = { bytes: b.length, sha256: sha(b), clips: j.animations?.length ?? 0 };
  const metaPath = M + f.replace('.glb', '.json'), meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath)) : {};
  for (const n of j.nodes) { if (n.mesh === undefined) continue; const [a, lod, slot] = n.name.split('__'); const key = `${f.replace('.glb', '')}/${lod ? a : f.replace('.glb', '')}`, e = assets[key] ??= { file: f, triangles: [0, 0, 0], slots: [] }; const t = j.meshes[n.mesh].primitives.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0); e.triangles[lod ? +lod.slice(3) : 0] += t; if (slot && !e.slots.includes(slot)) e.slots.push(slot); const m = meta[a]; if (m?.collision) { e.size = m.size; e.contact = m.contact; e.collision = m.collision; } if (m?.height) { e.height = m.height; e.radius = m.radius; } }
}
const icons = Object.fromEntries(readdirSync(I).filter(f => f.endsWith('.webp')).sort().map(f => { const b = readFileSync(I + f); return [f, { bytes: b.length, sha256: sha(b) }]; }));
writeFileSync(M + 'manifest.json', JSON.stringify({ set: 'world-art-v4', nodes: '<asset>__lod<k>__<slot>[__<part or archetype>]', units: 'metres, +Y up', license: 'Original Tideland work', sources: 'tools/world-art', files, assets }) + '\n'); writeFileSync(I + 'manifest.json', JSON.stringify({ set: 'icons-v4', size: 256, license: 'Original Tideland work', source: 'tools/world-art/render_icons_v4.py', icons }, null, 1) + '\n');
console.log('MANIFEST', Object.keys(files).length, 'glb', bytes, 'bytes', Object.keys(assets).length, 'assets', Object.keys(icons).length, 'icons');
