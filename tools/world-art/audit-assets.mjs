// Consistency audit of the v4 set (exit 1 on a problem): node tools/world-art/audit-assets.mjs
import { createHash } from 'node:crypto'; import { existsSync, readdirSync, readFileSync } from 'node:fs';
const M = 'assets-qa/env-art/models-v4/', T = 'assets-qa/env-art/', sha = b => createHash('sha256').update(b).digest('hex'), man = JSON.parse(readFileSync(M + 'manifest.json')), bad = [], src = readFileSync('src/rendering/envArt/worldArtCatalog.ts', 'utf8') + readFileSync('src/rendering/envArt/worldArtMaterials.ts', 'utf8') + readFileSync('src/rendering/envArt/worldArtShowcase.ts', 'utf8'), seen = new Map(), slots = new Set();
for (const f of readdirSync(M).filter(f => f.endsWith('.glb'))) {
  const b = readFileSync(M + f), l = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + l)), bin = b.subarray(28 + l);
  if (man.files[f]?.sha256 !== sha(b)) bad.push(`${f}: manifest hash is stale`); if (j.images?.length) bad.push(`${f}: embeds textures`);
  for (const n of j.nodes) if (n.mesh !== undefined && n.name.includes('__lod0')) { const h = sha(Buffer.concat(j.meshes[n.mesh].primitives.map(p => { const a = j.accessors[p.attributes.POSITION], v = j.bufferViews[a.bufferView], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return bin.subarray(o, o + a.count * 12); }))), a = n.name.split('__')[0]; if (seen.has(h) && seen.get(h) !== a && j.accessors[j.meshes[n.mesh].primitives[0].indices].count > 600) bad.push(`${f}: ${a} duplicates the geometry of ${seen.get(h)}`); seen.set(h, a); }
  if (j.animations) for (const a of j.animations) { const t = a.samplers.map(s => j.accessors[s.input]); if (Math.max(...t.map(x => x.max[0])) <= 0) bad.push(`${f}: empty clip ${a.name}`); }
}
for (const [k, a] of Object.entries(man.assets)) { a.slots.forEach(s => slots.add(s)); if (k.startsWith('fp_arms')) continue; const t = a.triangles;
  if (!(t[0] >= t[1] && t[1] >= t[2] && t[2] > 0)) bad.push(`${k}: LOD triangles ${t}`); if (!a.collision && !a.height) bad.push(`${k}: no collision or height`); if (!a.size?.every(v => v > 0)) bad.push(`${k}: no size`); if (Math.abs(a.groundY ?? 0) > .06 && !k.startsWith('building_') && !k.startsWith('stations/')) bad.push(`${k}: ground offset ${a.groundY}`); }
for (const s of slots) if (s !== 'rock' /* biome dependent: rockFamily() */ && !new RegExp(`['"\\s{,]${s}['"]?\\s*[:,\\]]|'${s}'`).test(src)) bad.push(`slot ${s} has no material mapping`);
for (const m of new Set([...src.matchAll(/textures-(?:v2|v3|v4|ind)\/[a-z0-9-]+/g)].map(x => x[0]))) if (!existsSync(T + m)) bad.push(`missing texture family ${m}`);
console.log('AUDIT', Object.keys(man.files).length, 'files', Object.keys(man.assets).length, 'assets', slots.size, 'slots', bad.length, 'problems'); bad.forEach(x => console.log(' -', x)); process.exit(bad.length ? 1 : 0);
