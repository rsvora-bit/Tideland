/** The player's own named places on the island map. They live in the saved progression. */
export const MARKER_ICONS = ['flag', 'home', 'ore', 'wood', 'water', 'chest', 'danger', 'star'] as const;
export type MarkerIcon = typeof MARKER_ICONS[number];
export interface MapMarker { id: number; x: number; z: number; name: string; icon: MarkerIcon }
export const MARKER_LIMIT = 24, MARKER_NAME = 28;

/** One line of plain text without control characters. */
export const markerName = (value: unknown): string => typeof value === 'string' ? [...value.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()].slice(0, MARKER_NAME).join('').trim() : '';

/** Keeps every marker that can be read and leaves out the rest, so a damaged marker never costs the player a world. */
export function cleanMarkers(value: unknown, half: number): MapMarker[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<number>(), out: MapMarker[] = [];
  for (const entry of value.slice(0, 400)) {
    if (out.length >= MARKER_LIMIT) break;
    if (!entry || typeof entry !== 'object') continue;
    const { id, x, z, name, icon } = entry as Record<string, unknown>;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1 || ids.has(id)) continue;
    if (typeof x !== 'number' || typeof z !== 'number' || !(Math.abs(x) <= half) || !(Math.abs(z) <= half)) continue;
    ids.add(id); out.push({ id, x, z, name: markerName(name), icon: MARKER_ICONS.includes(icon as MarkerIcon) ? icon as MarkerIcon : 'flag' });
  }
  return out;
}
export function addMarker(list: readonly MapMarker[], at: { x: number; z: number }, icon: MarkerIcon = 'flag'): { list: MapMarker[]; added: MapMarker | null } {
  if (list.length >= MARKER_LIMIT) return { list: [...list], added: null };
  const added: MapMarker = { id: list.reduce((most, m) => Math.max(most, m.id), 0) + 1, x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10, name: '', icon };
  return { list: [...list, added], added };
}
