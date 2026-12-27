/** Copy of the settings and station panels of the v0.19 interface candidate: [English, Czech]. */
export const PANEL_COPY = {
  gInterface: ['Interface', 'Rozhraní'], gMenu: ['Main menu', 'Hlavní menu'], gData: ['Data and saves', 'Data a uložené hry'], gMouse: ['Mouse and camera', 'Myš a kamera'], gPreset: ['Overall quality', 'Celková kvalita'], gVolume: ['Volume', 'Hlasitost'],
  rebind: ['Click a key, then press the new one', 'Klikni na klávesu a stiskni novou'], rebindHelp: ['Click the key and press the new one. Esc cancels.', 'Klikni na klávesu a stiskni novou. Esc změnu zruší.'],
  deleteAll: ['Delete every saved world in this browser? This cannot be undone.', 'Smazat všechny uložené světy v tomto prohlížeči? Nejde to vrátit.'],
  low: ['Low', 'Nízká'], medium: ['Medium', 'Střední'], high: ['High', 'Vysoká'], ultra: ['Ultra', 'Ultra'],
  search: ['Search settings', 'Hledat nastavení'], searchClear: ['Clear search', 'Zrušit hledání'], searchNone: ['Nothing matches. Try another word, such as shadows, FOV or volume.', 'Nic neodpovídá. Zkus jiné slovo, třeba stíny, FOV nebo hlasitost.'],
  now: ['Now', 'Teď'], standard: ['Default', 'Výchozí'], restore: ['Restore default', 'Vrátit výchozí'], on: ['On', 'Zapnuto'], off: ['Off', 'Vypnuto'],
} as const satisfies Record<string, readonly [string, string]>;
export type PanelKey = keyof typeof PANEL_COPY;
const G: Record<string, string> = { WOOD: 'DŘEVO', STONE: 'KÁMEN', METAL: 'KOV', ARMORED: 'PANCÍŘ', TWIG: 'VĚTVE' }, P: Record<string, string> = { FOUNDATION: 'ZÁKLAD', WALL: 'STĚNA', DOORWAY: 'DVEŘNÍ RÁM', DOOR: 'DVEŘE', FLOOR: 'PODLAHA', ROOF: 'STŘECHA' };
/** Ordered replacements for the maintenance panel. */
export const HAMMER_CS: readonly (readonly [RegExp, string | ((m: string, ...g: string[]) => string)])[] = [
  [/^(FOUNDATION|WALL|DOORWAY|DOOR|FLOOR|ROOF)$/, m => P[m]!], [/^UPGRADE TO (\w+)$/, (_, g) => `VYLEPŠIT: ${G[g] ?? g}`], [/^MAX GRADE$/, 'NEJVYŠŠÍ STUPEŇ'], [/^NO HIGHER TIER$/, 'Vyšší stupeň není'], [/^REPAIR \+(\d+) HP$/, 'OPRAVIT +$1'], [/^FULL HEALTH$/, 'Bez poškození'],
  [/^YOU HAVE (\d+)$/, 'máš $1'], [/^(\d+) (WOOD|STONE|METAL) $/, (_, n, g) => `${n} ${G[g]} `], [/^(WOOD|STONE|METAL|TWIG)$/, m => G[m]!], [/^GRADE$/, 'MATERIÁL'], [/^INTEGRITY$/, 'STAV'], [/^ROTATE$/, 'OTOČIT'], [/^FLIP DOOR HINGE$/, 'Přehodí panty dveří'], [/^ROTATION NOT AVAILABLE$/, 'Tento díl nejde otočit'],
  [/^UNLOCK DOOR$/, 'ODEMKNOUT DVEŘE'], [/^LOCK DOOR$/, 'ZAMKNOUT DVEŘE'], [/^DOORS ONLY$/, 'Jen pro dveře'], [/^CLOSE THE DOOR FIRST$/, 'Nejdřív dveře zavři'], [/^PERSISTENT FIELD LOCK$/, 'Zámek se ukládá se světem'], [/^HOLD TO DEMOLISH$/, 'PODRŽ PRO ZBOŘENÍ'], [/^1 SECOND · RETURNS (.+)$/, (_m, what) => `Jedna vteřina, vrátí se ${what!.replace(/[A-Z]{3,}/g, w => (G[w] ?? w).toLowerCase())}`], [/^1 SECOND · NOTHING COMES BACK$/, 'Jedna vteřina, materiál se už nevrátí'], [/^ESC CLOSE · SUPPORTS REQUIRE DEPENDENTS REMOVED$/, 'Esc zavře. Nosný díl jde zbořit, až na něm nic nestojí.'],
];
