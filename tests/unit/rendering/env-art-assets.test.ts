// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';

const root = path.resolve(__dirname, '../../../assets-qa/env-art');
function glb(file: string, dir = 'models') {
  const b = fs.readFileSync(path.join(root, dir, file)), len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString()) as { nodes: { name: string; mesh?: number }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; accessors: { count: number }[] };
}
describe('v0.19 environment-art exports', () => {
  for (const [dir, file] of [['models', 'vegetation.glb'], ['models', 'rocks.glb'], ['models-v2', 'vegetation.glb'], ['models-v2', 'rocks.glb'], ['models-v3', 'vegetation.glb'], ['models-v3', 'rocks.glb'], ['models-v3', 'industrial.glb'], ['models-ind', 'harbor.glb'], ['models-ind', 'warehouse.glb'], ['models-ind', 'scrapyard.glb']]) {
    it(`${dir}/${file}: every part has position, normal, colour (and UVs unless rock)`, () => {
      const j = glb(file, dir); const parts = j.nodes.filter(n => n.mesh !== undefined);
      expect(parts.length).toBeGreaterThan(10);
      for (const n of parts) for (const p of j.meshes[n.mesh!]!.primitives) {
        const need = ['POSITION', 'NORMAL', 'COLOR_0', ...(['rock', 'wood', 'plastic', 'concrete', 'paint', 'rust', 'metal'].includes(n.name.split('__')[2]!) ? [] : ['TEXCOORD_0'])];
        for (const k of need) expect(p.attributes[k], `${n.name} ${k}`).toBeDefined();
      }
    });
    it(`${dir}/${file}: three LODs per asset with non-increasing triangles`, () => {
      const j = glb(file, dir), tris = new Map<string, number[]>();
      for (const n of j.nodes) { if (n.mesh === undefined) continue; const [asset, lod] = n.name.split('__'); const t = j.meshes[n.mesh]!.primitives.reduce((s, p) => s + j.accessors[p.indices]!.count / 3, 0); const a = tris.get(asset!) ?? [0, 0, 0]; a[Number(lod!.slice(3))]! += t; tris.set(asset!, a); }
      for (const [asset, [l0, l1, l2]] of tris) { expect(l0, asset).toBeGreaterThan(0); expect(l1, asset).toBeLessThanOrEqual(l0!); expect(l2, asset).toBeLessThanOrEqual(l1!); expect(l2, asset).toBeGreaterThan(0); }
    });
  }
  it('texture manifest matches files on disk', () => {
    const m = JSON.parse(fs.readFileSync(path.join(root, 'textures/manifest.json'), 'utf8')) as { materials: Record<string, { files: Record<string, { bytes: number; sha256: string }> }> };
    expect(Object.keys(m.materials).sort()).toEqual(['bark', 'coastal-rock', 'coastal-sand', 'foliage-atlas', 'forest-soil', 'gravel', 'moss', 'wet-sand']);
    for (const mat of Object.values(m.materials)) for (const [rel, f] of Object.entries(mat.files)) {
      const b = fs.readFileSync(path.join(root, 'textures', rel)); expect(b.length, rel).toBe(f.bytes); expect(crypto.createHash('sha256').update(b).digest('hex'), rel).toBe(f.sha256);
    }
  });
  it('v2 integration set: packed 512 maps and a 512/256 atlas match their manifest', () => {
    const m = JSON.parse(fs.readFileSync(path.join(root, 'textures-v2/manifest.json'), 'utf8')) as { materials: Record<string, { files: Record<string, { bytes: number; sha256: string }> }> };
    for (const [name, mat] of Object.entries(m.materials)) {
      const files = Object.keys(mat.files).sort();
      expect(files, name).toEqual(name === 'foliage-atlas' ? ['foliage-atlas/albedo-alpha-256.webp', 'foliage-atlas/albedo-alpha-512.webp'] : [`${name}/albedo-512.webp`, `${name}/nr-512.webp`]);
      for (const [rel, f] of Object.entries(mat.files)) { const b = fs.readFileSync(path.join(root, 'textures-v2', rel)); expect(b.length, rel).toBe(f.bytes); expect(crypto.createHash('sha256').update(b).digest('hex'), rel).toBe(f.sha256); }
    }
  });
  it('v3 overhaul set: every family has albedo + packed nr at 1024 and 512, v1 families only a derived nr-1024', () => {
    const m = JSON.parse(fs.readFileSync(path.join(root, 'textures-v3/manifest.json'), 'utf8')) as { materials: Record<string, { group: string; files: Record<string, { bytes: number; sha256: string }> }> };
    const families = Object.keys(m.materials);
    for (const f of ['dirt', 'dry-grass', 'green-grass', 'snow', 'ice', 'cliff-rock', 'conifer-bark', 'birch-bark', 'rust-metal', 'painted-metal', 'concrete', 'old-wood', 'plastic', 'building-wood', 'building-stone', 'building-metal']) expect(families, f).toContain(f);
    for (const [name, mat] of Object.entries(m.materials)) {
      const files = Object.keys(mat.files).sort();
      expect(files, name).toEqual(mat.group === 'v1-derived' ? [`${name}/nr-1024.webp`] : [`${name}/albedo-1024.webp`, `${name}/albedo-512.webp`, `${name}/nr-1024.webp`, `${name}/nr-512.webp`]);
      for (const [rel, f] of Object.entries(mat.files)) { const b = fs.readFileSync(path.join(root, 'textures-v3', rel)); expect(b.length, rel).toBe(f.bytes); expect(crypto.createHash('sha256').update(b).digest('hex'), rel).toBe(f.sha256); }
    }
  });
  it('industrial set: every part has UVs, every asset has a collision entry, textures-ind matches its manifest', () => {
    const coll = JSON.parse(fs.readFileSync(path.join(root, 'models-ind/collision.json'), 'utf8')) as { assets: Record<string, { c: number[]; h: number[]; yaw: number }[]> };
    const names = new Set<string>();
    for (const file of ['harbor.glb', 'warehouse.glb', 'scrapyard.glb']) {
      const b = fs.readFileSync(path.join(root, 'models-ind', file)), len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
      for (const n of j.nodes) { if (n.mesh === undefined) continue; names.add(n.name.split('__')[0]); for (const p of j.meshes[n.mesh].primitives) expect(Object.keys(p.attributes), n.name).toContain('TEXCOORD_0'); }
    }
    const props = new Set(['cleat', 'tyre_fender']); // decorative, no collider by design
    for (const n of names) if (!props.has(n)) { expect(coll.assets[n], n).toBeDefined(); for (const box of coll.assets[n]!) expect(box.h.every(v => v > 0), n).toBe(true); }
    const m = JSON.parse(fs.readFileSync(path.join(root, 'textures-ind/manifest.json'), 'utf8')) as { materials: Record<string, { files: Record<string, { bytes: number; sha256: string }> }> };
    expect(Object.keys(m.materials).sort()).toEqual(['concrete-old', 'concrete-wet', 'peeled-paint-metal', 'plastic-dark', 'rubble', 'steel-sheet-rust', 'wood-weathered', 'wood-wet']);
    for (const [name, mat] of Object.entries(m.materials)) {
      expect(Object.keys(mat.files).sort(), name).toEqual([`${name}/albedo-1024.webp`, `${name}/albedo-512.webp`, `${name}/nr-1024.webp`, `${name}/nr-512.webp`]);
      for (const [rel, f] of Object.entries(mat.files)) { const b = fs.readFileSync(path.join(root, 'textures-ind', rel)); expect(b.length, rel).toBe(f.bytes); expect(crypto.createHash('sha256').update(b).digest('hex'), rel).toBe(f.sha256); }
    }
  });
});
