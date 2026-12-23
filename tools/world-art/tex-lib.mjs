// Tileable noise helpers and the PBR writer shared by the world-art texture generators (same format as textures-v3/-ind).
// Output per family: albedo-{1024,512}.webp (sRGB), nr-{1024,512}.webp (RGB OpenGL normal, A linear roughness).
import sharp from 'sharp';import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';
export const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const smooth = t => t * t * (3 - 2 * t);
// periodic value noise: coordinates in [0,1), frequency f (integer) => tileable
export function vnoise(u, v, f, s) { const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y), tx = smooth(x - xi), ty = smooth(y - yi); const g = (a, b) => hash(((a % f) + f) % f, ((b % f) + f) % f, s); const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1); return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty; }
export function fbm(u, v, f, oct, s, gain = .5) { let sum = 0, amp = 1, norm = 0; for (let o = 0; o < oct; o++) { sum += vnoise(u, v, f << o, s + o * 17) * amp; norm += amp; amp *= gain; } return sum / norm; }
// periodic voronoi (F1, F2, cell id)
export function voronoi(u, v, f, s) { const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = xi + i, cy = yi + j, wx = ((cx % f) + f) % f, wy = ((cy % f) + f) % f, px = cx + hash(wx, wy, s), py = cy + hash(wx, wy, s + 9), d = Math.hypot(px - x, py - y); if (d < f1) { f2 = f1; f1 = d; id = hash(wx, wy, s + 31); } else if (d < f2) f2 = d; } return { f1, f2, id }; }
export const mix = (a, b, t) => a + (b - a) * t, clamp = t => Math.max(0, Math.min(1, t)), sst = (a, b, t) => smooth(clamp((t - a) / (b - a)));
export const srgb = c => Math.round(clamp(c) * 255);


const record = async (out, files, f) => { const b = await fs.readFile(f); files[path.relative(out, f).split(path.sep).join('/')] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }; };
export async function write(out, name, meta, fn, { normalStrength = 2, size = 1024 } = {}) {
  const H = new Float32Array(size * size), A = Buffer.alloc(size * size * 3), R = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const r = fn(x / size, y / size), i = y * size + x; H[i] = r.h; A[i * 3] = srgb(r.c[0]); A[i * 3 + 1] = srgb(r.c[1]); A[i * 3 + 2] = srgb(r.c[2]); R[i] = r.r; }
  const NR = Buffer.alloc(size * size * 4), at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * normalStrength * size / 256, dy = (at(x, y + 1) - at(x, y - 1)) * normalStrength * size / 256, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4; NR[i] = srgb((-dx / l) * .5 + .5); NR[i + 1] = srgb((dy / l) * .5 + .5); NR[i + 2] = srgb((1 / l) * .5 + .5); NR[i + 3] = srgb(R[y * size + x]); }
  const dir = path.join(out, name); await fs.mkdir(dir, { recursive: true }); const files = {};
  for (const s of [1024, 512]) {
    const a = path.join(dir, `albedo-${s}.webp`); await sharp(A, { raw: { width: size, height: size, channels: 3 } }).resize(s, s, { kernel: 'lanczos3' }).webp({ quality: 90 }).toFile(a); await record(out, files, a);
    const n = path.join(dir, `nr-${s}.webp`); await sharp(NR, { raw: { width: size, height: size, channels: 4 } }).resize(s, s, { kernel: 'lanczos3' }).webp({ quality: 92, alphaQuality: 100, smartSubsample: true }).toFile(n); await record(out, files, n);
  }
  return { ...meta, files };
}
export const grey = (v, t) => [v * t[0], v * t[1], v * t[2]];

