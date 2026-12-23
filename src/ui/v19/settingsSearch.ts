/** Words people type for a setting besides its own label, in both languages. Keys are `Settings` names or the row's own hook. */
const WORDS: Record<string, string> = {
  vsync: 'vsync vertical sync synchronizace tearing trhani obrazu refresh hz obnovovaci frekvence', fpsLimit: 'fps limit cap framerate frame rate max snimky omezeni', motionBlur: 'motion blur rozmazani pohybu rozmazavani sprint',
  quality: 'graphics preset profile quality graficky profil kvalita detaily low medium high ultra', textureQuality: 'textures ostrost rozliseni textur', textureFiltering: 'anisotropic filtering filtrovani textur anizotropni', modelQuality: 'models lod geometry modely', renderScale: 'render scale resolution rozliseni ostrost dlss',
  shaderStyle: 'shader shaders style look atmosphere colors colours original cinematic coast vibrant survival sunset god rays mist fog shadery styl vzhled atmosfera barvy filmove pobrezi zive preziti zapad paprsky mlha',
  brightness: 'brightness gamma jas', fov: 'fov field of view zorne pole', viewmodelFov: 'fov hands weapon ruce', shadows: 'shadows stiny', shadowQuality: 'shadows stiny', shadowDistance: 'shadows stiny vzdalenost', foliageDensity: 'grass foliage trava vegetace', foliageDistance: 'grass foliage distance trava dohled vzdalenost',
  waterQuality: 'water sea voda more', weatherEffectsQuality: 'rain weather dest pocasi', postProcessing: 'post processing effects efekty', ambientOcclusion: 'ao ssao occlusion', bloom: 'bloom glow zare', cameraShake: 'camera shake otresy', headBob: 'head bob kyvani hlavy', invertY: 'invert mouse obratit mys',
  sensitivityX: 'mouse sensitivity citlivost mys', sensitivityY: 'mouse sensitivity citlivost mys', showFps: 'fps counter pocitadlo snimku', menuBackdrop: 'menu background pozadi', menuMotion: 'menu motion animation pohyb', masterVolume: 'sound volume zvuk hlasitost', musicVolume: 'music volume hudba hlasitost', effectsVolume: 'effects sfx volume zvuky hlasitost', ambientVolume: 'ambient volume prostredi hlasitost', language: 'language jazyk cestina english',
};
/** Lower case without accents, dashes or repeated spaces, so "V-Sync", "vsync" and "stíny" are all found. */
export const plain = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
/** Every word of the query has to start a word of the entry; "motion blur" and "blur mot" both work. */
export function matchesSetting(query: string, name: string | null, text: string): boolean {
  const words = plain(query).split(' ').filter(Boolean); if (!words.length) return true; const entry = ` ${plain(text)} ${plain(WORDS[name ?? ''] ?? '')} ${plain(name ?? '')}`; return words.every(word => entry.includes(` ${word}`));
}
