import { randomSource } from './noise';
import type { CollisionBox } from '../physics/PhysicsWorld';

export type CoastalSiteKind = 'industrial-pier' | 'wreck-yard' | 'container-depot' | 'rocky-cove' | 'overgrown-works';
export type CoastalProp = 'container' | 'fueltank' | 'barriers' | 'drums' | 'pallet' | 'rock' | 'boulder' | 'driftwood' | 'tree';
export interface CoastalPoint { x: number; z: number }
export interface CoastalPlacement extends CoastalPoint { kind: CoastalProp; y: number; yaw: number; scale: number; radius: number }
export interface CoastalSite extends CoastalPoint {
  kind: CoastalSiteKind; yaw: number; anchor: string; placements: CoastalPlacement[]; access: CoastalPoint[];
}
export interface CoastalTerrain {
  seed: number;
  heightAt(x: number, z: number): number;
  biomeAt(x: number, z: number): string;
  colliders: readonly CollisionBox[];
}
export interface CoastalLandmark { id?: string; kind: number; position: CoastalPoint }

// Local x runs along the shore, local z points inland. The central corridor stays open.
type Recipe = readonly [CoastalProp, number, number, number, number][];
const recipes: Record<CoastalSiteKind, Recipe> = {
  'industrial-pier': [
    ['container', -8, 3, 0, 1], ['fueltank', 9, 4, .2, 1], ['barriers', -7, 11, 1.57, 1],
    ['pallet', -4, 5, .3, 1], ['drums', 11, 9, .8, 1], ['rock', -13, -3, .4, 1.4],
  ],
  'wreck-yard': [
    ['container', 9, 1, -.65, 1], ['barriers', -9, 5, .9, 1], ['drums', 8, 7, .4, 1],
    ['pallet', 5, 10, -.5, 1], ['driftwood', -7, -4, .2, 1.4], ['rock', -13, -1, .6, 1.5],
  ],
  'container-depot': [
    ['container', -8, 0, 0, 1], ['container', 8, 1, .12, 1], ['fueltank', 11, 10, 1.57, 1],
    ['barriers', -7, 9, 1.57, 1], ['pallet', -5, 4, .2, 1], ['drums', 6, 8, .2, 1],
  ],
  'rocky-cove': [
    ['boulder', -9, 0, .4, 3.1], ['boulder', 9, -3, 1.1, 2.7],
    ['rock', -6, -6, 1, 1.8], ['rock', 12, 4, .5, 1.8],
    ['driftwood', 4, 5, 1, 1.2], ['rock', -9, 9, 0, 1.4], ['boulder', -15, 5, .2, 1.8],
  ],
  'overgrown-works': [
    ['barriers', -8, 2, .6, 1], ['pallet', -7, 6, .3, 1], ['drums', 8, 3, .7, 1],
    ['tree', -11, 8, .5, .85], ['tree', 11, 9, 1.2, 1], ['tree', 15, 5, .3, .7],
    ['tree', -15, 12, .8, 1], ['tree', 8, 15, .2, .9],
    ['rock', -12, 0, .2, 1.2], ['driftwood', 5, -3, .4, 1],
  ],
};
const radii: Record<CoastalProp, number> = {
  container: 3.5, fueltank: 3.3, barriers: 3.3, drums: 1.7, pallet: 1.1,
  rock: 2, boulder: 2.5, driftwood: 1.8, tree: 1.8,
};
const distance = (a: CoastalPoint, b: CoastalPoint) => Math.hypot(a.x - b.x, a.z - b.z);

/** Circle against the actual yaw-oriented footprint of a world collider. */
export function coastalClearOfBox(p: CoastalPoint, radius: number, box: CollisionBox): boolean {
  const dx = p.x - box.position.x, dz = p.z - box.position.z, a = box.rotation ?? 0;
  const x = dx * Math.cos(a) - dz * Math.sin(a), z = dx * Math.sin(a) + dz * Math.cos(a);
  return Math.hypot(Math.max(0, Math.abs(x) - box.halfExtents.x), Math.max(0, Math.abs(z) - box.halfExtents.z)) >= radius;
}

/** QA-only dressing. Existing POI coordinates, generation and saved state are never modified. */
export function planCoastalComposition(terrain: CoastalTerrain, pois: readonly CoastalLandmark[], trails: readonly (readonly CoastalPoint[])[], structures: readonly CollisionBox[]): CoastalSite[] {
  const random = randomSource(terrain.seed ^ 0x43ac19), sites: CoastalSite[] = [];
  const obstacles = [...terrain.colliders, ...structures];
  const cells = new Map<string, CollisionBox[]>(), cellSize = 32;
  for (const box of obstacles) {
    const r = Math.hypot(box.halfExtents.x, box.halfExtents.z);
    for (let x = Math.floor((box.position.x - r) / cellSize); x <= Math.floor((box.position.x + r) / cellSize); x++)
      for (let z = Math.floor((box.position.z - r) / cellSize); z <= Math.floor((box.position.z + r) / cellSize); z++) {
        const key = x + ':' + z, list = cells.get(key) ?? []; list.push(box); cells.set(key, list);
      }
  }
  const clearOfObstacles = (p: CoastalPoint, r: number) => {
    for (let x = Math.floor((p.x - r) / cellSize); x <= Math.floor((p.x + r) / cellSize); x++)
      for (let z = Math.floor((p.z - r) / cellSize); z <= Math.floor((p.z + r) / cellSize); z++)
        for (const box of cells.get(x + ':' + z) ?? []) if (!coastalClearOfBox(p, r, box)) return false;
    return true;
  };
  const clear = (p: CoastalPoint, r: number) => !pois.some(q => distance(p, q.position) < r + 8)
    && clearOfObstacles(p, r + .35)
    && !sites.some(s => s.placements.some(q => distance(p, q) < r + q.radius + .5));
  const requests: readonly [CoastalSiteKind, number, number, number][] = [
    ['industrial-pier', 6, 17, 29], ['wreck-yard', 5, 17, 29],
    ['container-depot', 6, 53, 105], ['rocky-cove', 5, 53, 105], ['overgrown-works', 6, 105, 165],
  ];
  for (const [kind, anchorKind, min, max] of requests) {
    const anchor = pois.find(p => p.kind === anchorKind);
    if (!anchor) continue;
    let sea = 0, low = Infinity;
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16, h = terrain.heightAt(anchor.position.x + Math.cos(a) * 40, anchor.position.z + Math.sin(a) * 40);
      if (h < low) { low = h; sea = a; }
    }
    let best: (CoastalPoint & { score: number }) | undefined;
    // Sample along the coastal contour, with deterministic variation in distance.
    for (let i = 0; i < 240; i++) {
      const side = i % 2 ? 1 : -1, primary = kind === 'industrial-pier' || kind === 'wreck-yard';
      const along = side * (primary ? 3 + random() * 10 : min + random() * (max - min));
      const inland = primary ? 14 + random() * 15 : 3 + random() * (kind === 'overgrown-works' ? 45 : 24);
      const x = anchor.position.x - Math.sin(sea) * along - Math.cos(sea) * inland;
      const z = anchor.position.z + Math.cos(sea) * along - Math.sin(sea) * inland;
      const y = terrain.heightAt(x, z), biome = terrain.biomeAt(x, z), point = { x, z };
      if (y < 1.25 || y > 18 || !['COAST', 'TEMPERATE GRASSLAND', 'TEMPERATE FOREST'].includes(biome)) continue;
      if (sites.some(s => distance(s, point) < 30) || !clear(point, 2)) continue;
      const relief = Math.max(...[0, 1, 2, 3].map(j => Math.abs(terrain.heightAt(x + Math.cos(j * Math.PI / 2) * 4, z + Math.sin(j * Math.PI / 2) * 4) - y)));
      if (relief > 1.3) continue;
      const score = relief * 5 + Math.abs(y - (kind === 'rocky-cove' ? 1.9 : 3.2)) + inland * .025;
      if (!best || score < best.score) best = { x, z, score };
    }
    if (!best) continue;
    const yaw = -sea - Math.PI / 2, c = Math.cos(yaw), s = Math.sin(yaw);
    const site: CoastalSite = { kind, x: best.x, z: best.z, yaw, anchor: anchor.id ?? 'poi-' + anchorKind, placements: [], access: [] };
    for (const [prop, lx, lz, turn, scale] of recipes[kind]) {
      const radius = radii[prop] * scale;
      for (let attempt = 0; attempt < 9; attempt++) {
        const ox = lx + (attempt ? (random() - .5) * 7 : 0), oz = lz + (attempt ? (random() - .5) * 7 : 0);
        const p = { x: site.x + c * ox + s * oz, z: site.z - s * ox + c * oz };
        const y = terrain.heightAt(p.x, p.z);
        if (y < .85 || !clear(p, radius) || site.placements.some(q => distance(p, q) < radius + q.radius + .35)) continue;
        const relief = Math.max(...[0, 1, 2, 3].map(j => Math.abs(terrain.heightAt(p.x + Math.cos(j * Math.PI / 2) * radius, p.z + Math.sin(j * Math.PI / 2) * radius) - y)));
        if (relief > 1.35) continue;
        site.placements.push({ ...p, kind: prop, y: y - .06 - relief * .2, yaw: yaw + turn + (random() - .5) * .12, scale, radius });
        break;
      }
    }
    if (kind === 'overgrown-works') {
      // Small, thinning groves on the inland side soften the coast-to-meadow edge.
      for (const [cx, cz] of [[-18, 19], [19, 22]] as const) {
        for (let i = 0; i < 12; i++) {
          const angle = random() * Math.PI * 2, spread = Math.sqrt(random()) * 8;
          const lx = cx + Math.cos(angle) * spread, lz = cz + Math.sin(angle) * spread;
          const p = { x: site.x + c * lx + s * lz, z: site.z - s * lx + c * lz };
          const biome = terrain.biomeAt(p.x, p.z), y = terrain.heightAt(p.x, p.z);
          const scale = .65 + random() * .35, radius = radii.tree * scale;
          if (!['TEMPERATE GRASSLAND', 'TEMPERATE FOREST'].includes(biome) || y < 2.8 || !clear(p, radius)
            || site.placements.some(q => distance(p, q) < radius + q.radius + .5)) continue;
          const relief = Math.max(...[0, 1, 2, 3].map(j =>
            Math.abs(terrain.heightAt(p.x + Math.cos(j * Math.PI / 2) * radius, p.z + Math.sin(j * Math.PI / 2) * radius) - y)));
          if (relief > .7) continue;
          site.placements.push({ ...p, kind: 'tree', y: y - .08, yaw: random() * Math.PI * 2, scale, radius });
        }
      }
    }
    // Try nearby trail connections and gentle curves, retaining only dry, unobstructed routes.
    const candidates = trails.flatMap(trail => trail.filter((_, i) => i % 4 === 0))
      .map(p => ({ p, d: distance(p, site) })).filter(q => q.d > 2 && q.d < 110).sort((a, b) => a.d - b.d).slice(0, 24);
    route: for (const { p: start, d } of candidates) for (const bend of [0, 6, -6, 12, -12]) {
      const count = Math.ceil(d / 2), path: CoastalPoint[] = [];
      const dx = (site.x - start.x) / d, dz = (site.z - start.z) / d;
      let previous = terrain.heightAt(start.x, start.z), valid = true;
      for (let i = 0; i <= count; i++) {
        const t = i / count, curve = Math.sin(t * Math.PI) * bend;
        const p = { x: start.x + (site.x - start.x) * t - dz * curve, z: start.z + (site.z - start.z) * t + dx * curve };
        const h = terrain.heightAt(p.x, p.z);
        if (h < .85 || Math.abs(h - previous) > 1.2 || !clearOfObstacles(p, 1)
          || site.placements.some(q => distance(p, q) < q.radius + 1)) { valid = false; break; }
        path.push(p); previous = h;
      }
      if (valid) { site.access = path; break route; }
    }
    sites.push(site);
  }
  return sites;
}
