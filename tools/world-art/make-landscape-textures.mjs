// Landscape ground set (v0.19 island identity): 12 tileable terrain layers drawn as real scattered elements
// (blades, leaves, needles, twigs, pebbles) into one height buffer, so albedo, normal, height and AO always agree.
// Own procedural work, no third-party images. Deterministic.
// Usage: node tools/world-art/make-landscape-textures.mjs [--only=grass,moss] [--png]   (--png also writes lossless 1024 sources for KTX2 into test-results/)
// Output per layer in assets-qa/env-art/textures-land/<layer>/: albedo-{1024,512}.webp (sRGB), nrm-*.webp (R,G = OpenGL normal xy, B = linear roughness), ha-*.webp (R = height, G = AO)
import sharp from 'sharp';import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';
import { fbm, vnoise, voronoi, mix, clamp, sst } from './tex-lib.mjs';
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const OUT = 'assets-qa/env-art/textures-land', N = 1024;
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

class Canvas {
  constructor(seed) { this.H = new Float32Array(N * N); this.C = new Float32Array(N * N * 3); this.R = new Float32Array(N * N); this.r = rng(seed); }
  /** Base ground: fn(u,v) => {h, c, r}. Heights are in pixels (1 px = tile/1024). */
  base(fn) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, s = fn(x / N, y / N); this.H[i] = s.h; this.C.set(s.c, i * 3); this.R[i] = s.r; } }
  px(x, y, h, c, k, rough) { const i = ((y % N + N) % N) * N + ((x % N + N) % N); if (h <= this.H[i]) return; this.H[i] = h; const j = i * 3; this.C[j] = c[0] * k; this.C[j + 1] = c[1] * k; this.C[j + 2] = c[2] * k; this.R[i] = rough; }
  ground(x, y) { return this.H[((Math.round(y) % N + N) % N) * N + ((Math.round(x) % N + N) % N)]; }
  /** Curved tapering blade or needle. lift = how far the middle rises above the ground at the root. */
  blade(x, y, a, len, w, bend, lift, c0, c1, rough = .8, taper = .85) {
    const g = this.ground(x, y), n = Math.ceil(len * 1.4); let px = x, py = y;
    for (let s = 0; s <= n; s++) { const t = s / n, A = a + bend * t, hw = w * (1 - Math.pow(t, 2.2) * taper) * .5, dx = Math.cos(A), dy = Math.sin(A), h = g + lift * Math.sin(Math.min(1, t * 1.15) * 2.6) + 1.2, c = lerp3(c0, c1, t);
      for (let q = -Math.ceil(hw); q <= Math.ceil(hw); q++) { const e = Math.abs(q) / (hw + .5); if (e > 1) continue; this.px(Math.round(px - dy * q), Math.round(py + dx * q), h - e * e * hw * .8, c, (e < .22 ? 1.1 : 1) - e * .16, rough); }
      px += dx * len / n; py += dy * len / n; }
  }
  /** Fallen leaf: kind 'oval' | 'lobed'. */
  leaf(x, y, a, L, W, c, kind, curl) {
    const g = this.ground(x, y), ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(L * .6), tilt = (this.r() - .5) * .5;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = (i * ca + j * sa) / (L * .5), v = (-i * sa + j * ca) / (W * .5); if (Math.abs(u) > 1) continue;
      let half = Math.pow(1 - u * u, .72) * (1 - u * .28); if (kind === 'lobed') half *= .74 + .3 * Math.abs(Math.sin(u * 7.2 + .6)); const e = Math.abs(v) / Math.max(.02, half); if (e > 1) continue;
      const rib = Math.abs(v) < .045 ? 1 : Math.abs(((Math.abs(v) * 1.1 - u * 1.4) * 3.4 % 1 + 1) % 1 - .5) < .07 ? .5 : 0;
      this.px(Math.round(x + i), Math.round(y + j), g + 2 + curl * (v * v * 5 + u * u * 3) + tilt * (u * L * .12) + (rib ? .5 : 0), lerp3(c, [c[0] * 1.25, c[1] * 1.2, c[2] * 1.05], rib * .55), .86 + (1 - e) * .2 + (vnoise((x + i) / N, (y + j) / N, 128, 3) - .5) * .22, .72); }
  }
  twig(x, y, a, len, w, c, bend = .4) { const n = Math.ceil(len), g = this.ground(x, y); let px = x, py = y, A = a; for (let s = 0; s <= n; s++) { const t = s / n, hw = w * (1 - t * .5) * .5; if (s % 23 === 0) A += (this.r() - .5) * bend; for (let q = -Math.ceil(hw); q <= Math.ceil(hw); q++) { const e = Math.abs(q) / (hw + .3); if (e > 1) continue; this.px(Math.round(px - Math.sin(A) * q), Math.round(py + Math.cos(A) * q), g + 1 + hw + Math.sqrt(1 - e * e) * hw, c, .72 + .34 * Math.sqrt(1 - e * e) + (vnoise(((px / N) % 1 + 1) % 1, ((py / N) % 1 + 1) % 1, 200, 9) - .5) * .35, .85); } px += Math.cos(A); py += Math.sin(A); } }
  /** Stone: rounded (p=2) to angular (facets>0), partly sunk into the ground. */
  stone(x, y, rad, c, { flat = .55, facets = 0, sink = .25, rough = .82, ecc = .35 } = {}) {
    const r = this.r, a = r() * 6.283, ex = 1, ey = 1 - r() * ecc, g = this.ground(x, y), ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(rad * 1.25), planes = []; for (let k = 0; k < facets; k++) { const t = (k + r() * .7) / facets * 6.283; planes.push([Math.cos(t), Math.sin(t), .62 + r() * .3]); }
    const s1 = r() * 9, tx = (r() - .5) * .5, ty = (r() - .5) * .5;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = (i * ca + j * sa) / rad / ex, v = (-i * sa + j * ca) / rad / ey; let d = Math.hypot(u, v); d *= 1 + .04 * Math.sin(Math.atan2(v, u) * 3 + s1) + .02 * Math.sin(Math.atan2(v, u) * 5 - s1);
      let top; if (facets) { let m = 0; for (const [nx, ny, o] of planes) m = Math.max(m, (u * nx + v * ny) / o); if (m > 1) continue; top = Math.min(1, (1 - m) * 2.6) * (.8 + tx * u + ty * v); } else { if (d > 1) continue; top = Math.pow(1 - d * d, .5) * (1 + (tx * u + ty * v) * .4); }
      const U = (((x + i) / N) % 1 + 1) % 1, V = (((y + j) / N) % 1 + 1) % 1, sp = vnoise(U, V, 256, 5), md = vnoise(U, V, 48, 6);
      this.px(Math.round(x + i), Math.round(y + j), g + rad * flat * (top - sink), c, .8 + sp * .22 + (md - .5) * .22 + top * .07, rough + (sp - .5) * .1); }
  }
  finish() { // AO from two blurred height fields, normal from height
    const box = (src, r) => { const o = new Float32Array(N * N), t = new Float32Array(N * N), w = 2 * r + 1; for (let y = 0; y < N; y++) { let s = 0; for (let k = -r; k <= r; k++) s += src[y * N + ((k + N) % N)]; for (let x = 0; x < N; x++) { t[y * N + x] = s / w; s += src[y * N + ((x + r + 1) % N)] - src[y * N + ((x - r + N) % N)]; } } for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[((k + N) % N) * N + x]; for (let y = 0; y < N; y++) { o[y * N + x] = s / w; s += t[((y + r + 1) % N) * N + x] - t[((y - r + N) % N) * N + x]; } } return o; };
    const b1 = box(box(this.H, 3), 3), b2 = box(box(this.H, 14), 14), AO = new Float32Array(N * N); for (let i = 0; i < N * N; i++) AO[i] = clamp(1 - Math.max(0, b1[i] - this.H[i]) * .085 - Math.max(0, b2[i] - this.H[i]) * .035); return AO; }
}
const jitter = (r, c, k, warm = .5) => { const v = 1 + (r() - .5) * k, h = (r() - .5) * k * warm; return [c[0] * v * (1 + h), c[1] * v, c[2] * v * (1 - h)]; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const earth = (c0, c1, s, amp = 9) => (u, v) => { const a = fbm(u, v, 5, 6, s), b = fbm(u, v, 36, 4, s + 40), d = voronoi(u, v, 70, s + 9); return { h: a * amp + b * 5 + (1 - d.f1) * 2.2, c: lerp3(c0, c1, clamp(a * .6 + b * .7 - .12)).map(x => x * (.82 + b * .36)), r: .95 }; };
const GREY = [0x7c7f7c, 0x8c8a82, 0x6d7274, 0x9a958a, 0x7d766c, 0x5e6467, 0xa39f96].map(hex), BEACH = [0x8a8f90, 0x6f777a, 0xa7a296, 0x596164, 0x9a8b7c, 0xb9b3a6, 0x7f8a86, 0x867267, 0xc6c2b8].map(hex);

const LAYERS = {
  grass: { tile: 2.4, normal: 1.5, draw(k) { const r = k.r; k.base(earth(hex(0x3a3324), hex(0x54492f), 11, 7));
    const G = [0x5c6b36, 0x6b7a3f, 0x4c5c2e, 0x74793f, 0x59703a].map(hex), S = hex(0x9a8a55);
    for (let p = 0; p < 3; p++) for (let i = 0; i < 7600; i++) { const x = r() * N, y = r() * N, d = fbm(x / N, y / N, 4, 3, 71); if (r() > .45 + d) continue; const c = r() < .09 ? jitter(r, S, .3) : jitter(r, pick(r, G), .42, .35); k.blade(x, y, r() * 6.283, 26 + r() * 46, 2.4 + r() * 2.4, (r() - .5) * 1.9, 5 + p * 4 + r() * 5, c.map(q => q * .55), c.map(q => q * 1.12)); }
    for (let i = 0; i < 230; i++) { const x = r() * N, y = r() * N; if (fbm(x / N, y / N, 5, 2, 31) < .52) continue; const a = r() * 6.28, c = jitter(r, hex(0x567240), .3); for (let q = 0; q < 3; q++) { const t = a + q * 2.094; k.leaf(x + Math.cos(t) * 7, y + Math.sin(t) * 7, t, 15, 13, c, 'oval', .5); } } } },
  drygrass: { tile: 2.4, normal: 1.5, draw(k) { const r = k.r; k.base(earth(hex(0x6a5637), hex(0x8f7650), 23, 7));
    const G = [0xb39a62, 0xa08a55, 0xc2ab74, 0x8f7d4c, 0x8a8a52].map(hex); for (let p = 0; p < 3; p++) for (let i = 0; i < 5600; i++) { const x = r() * N, y = r() * N; if (r() > .25 + fbm(x / N, y / N, 4, 3, 77) * 1.15) continue; const c = jitter(r, pick(r, G), .4, .3); k.blade(x, y, r() * 6.283, 30 + r() * 60, 1.9 + r() * 1.7, (r() - .5) * 1.5, 4 + p * 3 + r() * 5, c.map(q => q * .66), c); }
    for (let i = 0; i < 90; i++) k.stone(r() * N, r() * N, 3 + r() * r() * 11, jitter(r, pick(r, GREY), .25, .15), { sink: .35 }); } },
  litter: { tile: 2.4, normal: 1.4, draw(k) { const r = k.r; k.base(earth(hex(0x2e2319), hex(0x4b3a28), 31, 9));
    const ND = [0x7a5a36, 0x6b4c2c, 0x8c6a40, 0x594128].map(hex), L = [0x75593b, 0x5f4831, 0x86704c, 0x554534, 0x7a5636, 0x6d6246, 0x4b3d2e, 0x8b7a58].map(hex);
    for (let i = 0; i < 5200; i++) k.blade(r() * N, r() * N, r() * 6.283, 12 + r() * 16, 1.5, (r() - .5) * .5, 1.5 + r() * 3, jitter(r, pick(r, ND), .4), jitter(r, pick(r, ND), .4), .85, .4);
    for (let i = 0; i < 620; i++) { const s = 24 + r() * 26, lob = r() < .42; k.leaf(r() * N, r() * N, r() * 6.283, s * (lob ? 1.25 : 1), s * (lob ? .72 : .6), jitter(r, pick(r, L), .4, .25), lob ? 'lobed' : 'oval', (r() - .3) * 1.7); }
    for (let i = 0; i < 46; i++) k.twig(r() * N, r() * N, r() * 6.283, 50 + r() * 190, 3 + r() * 5, jitter(r, hex(0x6d5a45), .35));
    for (let i = 0; i < 2600; i++) k.blade(r() * N, r() * N, r() * 6.283, 12 + r() * 16, 1.4, (r() - .5) * .5, 3 + r() * 5, jitter(r, pick(r, ND), .5), jitter(r, pick(r, ND), .5), .85, .4);
    for (let i = 0; i < 150; i++) k.leaf(r() * N, r() * N, r() * 6.283, 26 + r() * 20, 16 + r() * 9, jitter(r, pick(r, L), .5, .25), r() < .5 ? 'lobed' : 'oval', r() * 1.8); } },
  moss: { tile: 2, normal: 1.3, draw(k) { const r = k.r, D = hex(0x2c3018), M = [0x55652a, 0x647434, 0x46572a, 0x74803f, 0x5a6b38].map(hex); k.base((u, v) => { const w = .05 * (fbm(u, v, 4, 3, 5) - .5), a = voronoi(u + w + 1, v + w + 1, 7, 41), b = voronoi(u + 1, v + 1, 17, 43), f = fbm(u, v, 24, 4, 7), h = (1 - a.f1 * a.f1) * 24 + (1 - b.f1 * b.f1) * 9; return { h: h + f * 4, c: lerp3(D, hex(0x4c5a28), clamp(h / 34 - .15 + f * .3)), r: .97 }; });
    for (let i = 0; i < 26000; i++) { const x = r() * N, y = r() * N, t = r() * 6.283, tone = fbm(x / N, y / N, 5, 3, 91), c = jitter(r, lerp3(pick(r, M), hex(0x7f7d3e), clamp(tone * 1.7 - .75)), .3, .3); for (let q = 0; q < 4; q++) k.blade(x, y, t + q * 1.57 + r() * .5, 5 + r() * 6, 2.2, (r() - .5), 2 + r() * 3, c.map(z => z * .72), c.map(z => z * 1.12), .95); } } },
  soil: { tile: 2.4, normal: 1.5, draw(k) { const r = k.r; k.base(earth(hex(0x4b3a29), hex(0x786049), 47, 14)); for (let i = 0; i < 5200; i++) { const s = 1.6 + Math.pow(r(), 3) * 9; k.stone(r() * N, r() * N, s, jitter(r, lerp3(hex(0x5e4a36), hex(0x826a50), r()), .28), { facets: s > 4 ? 5 : 0, sink: .3, flat: .6, rough: .95 }); }
    for (let i = 0; i < 170; i++) k.stone(r() * N, r() * N, 4 + Math.pow(r(), 2.4) * 17, jitter(r, pick(r, GREY), .22, .15), { sink: .42, facets: r() < .4 ? 6 : 0 }); for (let i = 0; i < 260; i++) k.blade(r() * N, r() * N, r() * 6.28, 20 + r() * 50, 1.4, (r() - .5) * 2, 2, hex(0x8b7350), hex(0xa08a62)); } },
  mud: { tile: 2.6, normal: 1.1, draw(k) { const r = k.r; k.base((u, v) => { const a = fbm(u, v, 9, 5, 53), b = fbm(u, v, 22, 4, 57), pool = sst(.47, .38, a); return { h: mix(a * 34 + b * 7, 15, pool), c: lerp3(lerp3(hex(0x3f362a), hex(0x5b4f3c), b), hex(0x2a2820), pool * .8), r: mix(.62, .16, pool) }; });
    for (let i = 0; i < 1500; i++) k.blade(r() * N, r() * N, r() * 6.28, 18 + r() * 60, 1.6 + r() * 2, (r() - .5) * 1.2, 2 + r() * 2, jitter(r, hex(0x5c5136), .4), jitter(r, hex(0x7a6c47), .4), .7); for (let i = 0; i < 420; i++) k.leaf(r() * N, r() * N, r() * 6.28, 14 + r() * 14, 8 + r() * 5, jitter(r, hex(0x4d5a30), .5), 'oval', .5); } },
  sand: { tile: 3, normal: 1.5, draw(k) { const r = k.r; k.base((u, v) => { const w = fbm(u, v, 3, 4, 61), m = fbm(u, v, 9, 4, 63), g = vnoise(u, v, 512, 65), g2 = vnoise(u, v, 341, 66), ph = (v * 15 + (w - .5) * 2.1 + Math.sin(u * 6.283) * .25) * 6.283, rip = Math.pow(.5 + .5 * Math.sin(ph), 1.4) * sst(.36, .6, fbm(u, v, 4, 3, 67)); return { h: rip * 6 + m * 9 + g * 1.5, c: lerp3(hex(0xa3947a), hex(0xc9bb9e), clamp(m * .55 + rip * .16 + w * .3)).map(x => x * (.86 + g * .16 + (g2 > .93 ? .16 : g2 < .06 ? -.24 : 0) + g2 * .06)), r: .93 }; });
    for (let i = 0; i < 420; i++) { const s = 1.6 + Math.pow(r(), 4) * 8; k.stone(r() * N, r() * N, s, jitter(r, r() < .45 ? hex(0xe0d8c8) : pick(r, BEACH), .2), { sink: .35 }); } } },
  shingle: { tile: 2.2, normal: 1.25, draw(k) { const r = k.r; k.base(earth(hex(0x5e574a), hex(0x857b68), 73, 5)); for (const [n, a, b] of [[4200, 5, 11], [1500, 12, 20], [520, 20, 31], [120, 30, 44], [260, 4, 8]]) for (let i = 0; i < n; i++) k.stone(r() * N, r() * N, a + r() * (b - a), jitter(r, pick(r, BEACH), .2, .15).map(z => z * .86), { flat: .5, sink: .3 + r() * .25, rough: .62, ecc: .45 }); } },
  scree: { tile: 2.8, normal: 1.25, draw(k) { const r = k.r, P = [0x7b7b76, 0x8b8880, 0x686a68, 0x96907f, 0x75706a].map(hex); k.base(earth(hex(0x4d473d), hex(0x6f675a), 83, 6)); for (const [n, a, b] of [[3000, 5, 14], [900, 14, 26], [280, 26, 44], [60, 44, 68], [300, 4, 10]]) for (let i = 0; i < n; i++) k.stone(r() * N, r() * N, a + r() * (b - a), jitter(r, pick(r, P), .24, .15), { facets: 5 + Math.floor(r() * 3), flat: .6, sink: .25 + r() * .3, rough: .9 }); } },
  cliff: { tile: 5, normal: 1.0, draw(k) { const BEDS = [0, .11, .17, .31, .38, .52, .60, .69, .83, .90, 1], hh = (a, b) => vnoise(((a * .1379) % 1 + 1) % 1, ((b * .2713) % 1 + 1) % 1, 97, 93); k.base((u, v) => { // tilted joint blocks in beds of uneven thickness; most joints fade out, so it reads as rock, not as tiles
      const wx = (fbm(u, v, 3, 6, 91) - .5) * .22 + (fbm(u, v, 13, 3, 90) - .5) * .035, wy = (fbm(u, v, 2, 6, 92) - .5) * .20 + (fbm(u, v, 11, 3, 89) - .5) * .03, U = u + wx + 1, V = ((v + wy) % 1 + 1) % 1; let bi = 0; while (V >= BEDS[bi + 1]) bi++; const th = BEDS[bi + 1] - BEDS[bi], bf = (V - BEDS[bi]) / th;
      const cols = 2 + Math.floor(hh(bi, 1) * 4), X = (U + hh(bi, 2)) * cols, ci = ((Math.floor(X) % cols) + cols) % cols, cf = X - Math.floor(X), id = hh(bi * 7 + 3, ci + 5), tx = hh(bi + 11, ci) - .5, ty = hh(bi, ci + 13) - .5;
      const f = fbm(u, v, 9, 7, 96), f2 = fbm(u, v, 60, 3, 97), fine = Math.abs(fbm(u + wx, v + wy * .5, 18, 5, 88) * 2 - 1), fade = sst(.38, .62, fbm(u, v, 6, 3, 87)), jw = Math.min(cf, 1 - cf) / cols, bw = Math.min(bf, 1 - bf) * th, joint = 1 - (1 - sst(0, .012, jw)) * fade, seam = 1 - (1 - sst(0, .011, bw)) * (.35 + .65 * fade), split = 1 - (1 - sst(0, .05, fine)) * sst(.62, .8, fbm(u, v, 7, 3, 85));
      const h = id * 34 + tx * (cf - .5) * 46 + ty * (bf - .5) * 40 + hh(bi, 21) * 22 + f * 44 + f2 * 5 + (joint - 1) * 12 + (seam - 1) * 14 + (split - 1) * 5;
      const lich = sst(.58, .70, fbm(u, v, 9, 5, 98)) * sst(.42, .6, f2 + .05), iron = sst(.52, .78, fbm(u, v, 3, 5, 99)), streak = fbm(u * 1, v, 30, 2, 86); let c = lerp3(hex(0x5f5f5c), hex(0x98948b), clamp(f * .85 + id * .28 - .1 + (streak - .5) * .2)); c = lerp3(c, hex(0x86705a), iron * .34); c = lerp3(c, hex(0x9d9e88), lich * .5); const s = (.7 + .3 * joint) * (.66 + .34 * seam) * (.84 + .16 * split) * (.88 + f2 * .24); return { h, c: c.map(x => x * s), r: .84 + f2 * .12 }; }); } },
  snow: { tile: 4, normal: 1.0, draw(k) { k.base((u, v) => { const w = fbm(u, v, 2, 4, 101), a = fbm(u + (w - .5) * .0, v, 5, 4, 102), ph = (v * 6 + u * 2 + (w - .5) * 2.4) * 6.283, sas = Math.pow(.5 + .5 * Math.sin(ph), 2.2) * sst(.42, .66, a), g = vnoise(u, v, 512, 103), c2 = fbm(u, v, 40, 3, 104); return { h: a * 26 + sas * 8 + c2 * 3 + g * .7, c: lerp3(hex(0xc3cfdc), hex(0xeef2f5), clamp(.25 + a * .55 + sas * .22 + c2 * .2)).map(x => x * (.95 + g * .06)), r: g > .985 ? .25 : .66 + c2 * .14 }; }); } },
  alpine: { tile: 2.4, normal: 1.4, draw(k) { const r = k.r; k.base(earth(hex(0x4d4635), hex(0x6e6650), 113, 9)); const G = [0x7a7a4a, 0x8b8455, 0x676d42, 0x8f7e58, 0x6f6a4c].map(hex);
    for (let i = 0; i < 240; i++) k.stone(r() * N, r() * N, 6 + Math.pow(r(), 2) * 30, jitter(r, pick(r, GREY), .22, .15), { facets: r() < .6 ? 6 : 0, sink: .45 }); for (let i = 0; i < 9000; i++) { const x = r() * N, y = r() * N; if (fbm(x / N, y / N, 6, 3, 117) < .44 + r() * .14) continue; const c = jitter(r, pick(r, G), .4); k.blade(x, y, r() * 6.283, 12 + r() * 22, 1.8 + r() * 1.4, (r() - .5) * 1.4, 4 + r() * 5, c.map(q => q * .6), c); }
    for (let i = 0; i < 2300; i++) { const x = r() * N, y = r() * N; if (fbm(x / N, y / N, 7, 3, 119) < .56) continue; k.leaf(x, y, r() * 6.28, 7 + r() * 5, 5 + r() * 3, jitter(r, r() < .22 ? hex(0x7d5560) : hex(0x515b38), .4), 'oval', .6); } } },
};
export const LAYER_ORDER = Object.keys(LAYERS);

const manifestFile = path.join(OUT, 'manifest.json'), only = args.only?.split(',') ?? LAYER_ORDER;
if (args.merge) { const layers = {}; for (const n of LAYER_ORDER) layers[n] = JSON.parse(await fs.readFile(path.join(OUT, n, 'layer.json'), 'utf8')); await fs.writeFile(manifestFile, JSON.stringify({ schema: 1, set: 'landscape', order: LAYER_ORDER, generator: 'tools/world-art/make-landscape-textures.mjs', licence: 'original procedural work', channels: { albedo: 'sRGB colour', nrm: 'RG OpenGL normal xy, B linear roughness', ha: 'R height, G ambient occlusion' }, layers }, null, 2) + '\n'); process.exit(0); }
for (const [i, name] of LAYER_ORDER.entries()) { if (!only.includes(name)) continue;
  const L = LAYERS[name], k = new Canvas(7000 + i * 131); L.draw(k); const AO = k.finish(), dir = path.join(OUT, name); await fs.mkdir(dir, { recursive: true });
  const s = [...k.H].filter((_, q) => q % 97 === 0).sort((a, b) => a - b), lo = s[Math.floor(s.length * .01)], hi = s[Math.floor(s.length * .99)];
  const A = Buffer.alloc(N * N * 3), B = Buffer.alloc(N * N * 3), D = Buffer.alloc(N * N * 3), at = (x, y) => k.H[((y + N) % N) * N + ((x + N) % N)], sum = [0, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = y * N + x, j = q * 3, ao = AO[q], shade = .55 + .45 * ao; for (let c = 0; c < 3; c++) { const v = clamp(k.C[j + c] * shade); A[j + c] = Math.round(v * 255); sum[c] += Math.pow(v, 2.2); }
    const dx = (at(x - 1, y) - at(x + 1, y)) * .5 * L.normal * .55, dy = (at(x, y + 1) - at(x, y - 1)) * .5 * L.normal * .55, l = Math.hypot(dx, dy, 1); B[j] = Math.round((dx / l * .5 + .5) * 255); B[j + 1] = Math.round((dy / l * .5 + .5) * 255); B[j + 2] = Math.round(clamp(k.R[q]) * 255);
    D[j] = Math.round(clamp((k.H[q] - lo) / (hi - lo)) * 255); D[j + 1] = Math.round(ao * 255); D[j + 2] = 0; }
  const files = {}, raw = { raw: { width: N, height: N, channels: 3 } };
  for (const [tag, buf, q] of [['albedo', A, 88], ['nrm', B, 90], ['ha', D, 86]]) { for (const size of [1024, 512]) { const f = path.join(dir, `${tag}-${size}.webp`); await sharp(buf, raw).resize(size, size, { kernel: 'lanczos3' }).webp({ quality: q, smartSubsample: true }).toFile(f); const b = await fs.readFile(f); files[path.basename(f)] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }; } if (args.png) { await fs.mkdir('test-results/ktx-src', { recursive: true }); await sharp(buf, raw).png().toFile(`test-results/ktx-src/${name}-${tag}.png`); } }
  await fs.writeFile(path.join(dir, 'layer.json'), JSON.stringify({ index: i, tileMeters: L.tile, reliefMeters: +((hi - lo) / N * L.tile).toFixed(4), meanLinear: sum.map(v => +(v / N / N).toFixed(4)), files }, null, 2) + '\n'); console.log(name, 'ok');
}
