import type {Language} from '../core/types';

const phases = [
  {key:'engine',max:14,en:'ENGINE',cs:'ENGINE'},
  {key:'terrain',max:23,en:'TERRAIN',cs:'TERÉN'},
  {key:'world',max:81,en:'WORLD',cs:'SVĚT'},
  {key:'physics',max:83,en:'PHYSICS',cs:'FYZIKA'},
  {key:'systems',max:90,en:'SYSTEMS',cs:'SYSTÉMY'},
  {key:'gpu',max:100,en:'GPU WARM-UP',cs:'PŘÍPRAVA GPU'}
] as const;
const czech:Record<string,string>={
  'Preparing engine':'Příprava enginu',
  'Starting the world pipeline':'Spouštění přípravy světa',
  'Working through the world pipeline':'Probíhá příprava světa',
  'Bootstrapping renderer':'Spouštění rendereru',
  'Creating the WebGL pipeline and interface':'Příprava WebGL a rozhraní',
  'Starting physics engine':'Spouštění fyzikálního enginu',
  'Loading Rapier and preparing collision workers':'Načítání Rapieru a příprava kolizí',
  'Preparing preview island':'Příprava ostrova pro náhled',
  'Generating a ready-to-play world behind the main menu':'Generování světa na pozadí hlavního menu',
  'Shaping terrain heightfield':'Tvarování terénu',
  'Generating beaches, valleys, slopes and the player spawn':'Generování pláží, údolí, svahů a místa zrození',
  'Growing coastal forest':'Růst pobřežního lesa',
  'Placing harvestable trees and preparing canopy batches':'Umístění stromů a příprava korun',
  'Scattering rock fields':'Rozmístění skal',
  'Building stone outcrops and metal deposits':'Příprava skal a ložisek kovu',
  'Planting ground resources':'Rozmístění surovin',
  'Adding fiber, berries and shoreline pickups':'Přidávání vláken, bobulí a předmětů na pobřeží',
  'Layering forest understory':'Příprava lesního podrostu',
  'Adding ferns, fallen logs, broken twigs and dry meadow tufts':'Přidávání kapradin, padlých stromů, větví a travin',
  'Growing wetland reeds':'Příprava mokřadů',
  'Planting climate-aware marsh cover':'Rozmístění mokřadní vegetace podle klimatu',
  'Seeding windblown grass':'Příprava trávy',
  'Preparing vegetation chunks and distance culling':'Příprava vegetace a vykreslovací vzdálenosti',
  'Finishing the shoreline':'Dokončování pobřeží',
  'Placing pebbles, driftwood and tidal seaweed':'Rozmístění oblázků, dřeva a řas',
  'Painting terrain detail':'Přidávání detailů terénu',
  'Scattering low-cost soil, leaf-litter and rock decals':'Rozmístění detailů půdy, listí a skal',
  'World vegetation ready':'Vegetace připravena',
  'Terrain resources are ready for gameplay systems':'Suroviny jsou připravené pro herní systémy',
  'Applying landscape materials':'Příprava povrchů krajiny',
  'Preparing biome-aware PBR ground on the existing terrain':'Příprava povrchu země podle biomů',
  'Setting stone and fallen trees':'Umístění skal a padlých stromů',
  'Placing crags, ledges, sea stacks and boulders with their colliders':'Umístění útesů, skalních věží a balvanů i s kolizemi',
  'Restoring resource state':'Obnova stavu surovin',
  'Applying depleted nodes and saved world mutations':'Obnova vytěžených surovin a změn světa',
  'Preparing environment assets':'Příprava 3D modelů',
  'Preparing original trees, rocks, landmarks and physical world bounds':'Příprava stromů, skal, lokací a hranic světa',
  'Placing landmarks':'Umístění významných lokací',
  'Populating survival points of interest and weather systems':'Příprava lokací a počasí',
  'Building collision world':'Příprava kolizí světa',
  'Creating proxies from the final rendered trees, rocks and landmarks':'Tvorba kolizních modelů stromů, skal a lokací',
  'Preparing map and stations':'Příprava mapy a stanic',
  'Building navigation, station renderers and interaction data':'Příprava navigace, vykreslování stanic a interakcí',
  'Finalizing gameplay systems':'Dokončování herních systémů',
  'Syncing structures, held items, saves and the first simulation frame':'Synchronizace staveb, předmětů, uložených dat a simulace',
  'Preparing the sea and vehicles':'Příprava moře a vozidel',
  'Laboratories, boats, trains and their shaders':'Laboratoře, lodě, vlaky a jejich shadery',
  'Using prepared island':'Použití připraveného ostrova',
  'The menu preview already contains this seed, so the world can be reused':'Ostrov v náhledu už má požadovaný seed',
  'Compiling GPU shaders':'Kompilace GPU shaderů',
  'Preparing terrain, foliage, lighting and first-person materials before gameplay':'Příprava materiálů terénu, vegetace, světla a nástrojů',
  'Uploading visible geometry':'Načítání geometrie do GPU',
  'Rendering the island from multiple headings so buffers are resident on the GPU':'Vykreslení ostrova z více směrů pro přípravu GPU',
  'Stabilizing frame pacing':'Stabilizace snímků',
  'Waiting for startup shader compilation and asset uploads to leave the live frame budget':'Dokončení přípravy shaderů a modelů mimo samotnou hru',
  'Ready':'Připraveno',
  'Renderer warm-up complete · entering the island with clean FPS timing':'Renderer připraven · vstup na ostrov'
};
export function loadingText(language:Language,text:string):string{
  if(language==='en')return text;
  if(Object.hasOwn(czech,text))return czech[text];
  return text.replace(/^Warm-up view (\d+ \/ \d+)$/,'Přípravný pohled $1').replace(/^Stable frames (\d+ \/ \d+) · last (.* ms)$/,'Stabilní snímky $1 · poslední $2');
}
export function loadingPresentation(language:Language,progress:number,status:string,detail:string){
  const value=Number.isFinite(progress)?Math.max(0,Math.min(100,progress)):0;
  const index=status==='Using prepared island'?4:phases.findIndex(p=>value<=p.max);
  const cs=language==='cs';
  return {value,percent:Math.round(value),status:loadingText(language,status),detail:loadingText(language,detail),
    phaseLabel:value===100?(cs?'HOTOVO':'READY'):`${cs?'FÁZE':'PHASE'} ${index+1} / ${phases.length}`,
    phases:phases.map((p,i)=>{
      const state=value===100||i<index?'done':i===index?'active':'pending';
      return {key:p.key,label:p[language],state,status:state==='done'?(cs?'HOTOVO':'READY'):state==='active'?(cs?'NAČÍTÁNÍ':'LOADING'):(cs?'ČEKÁ':'WAITING')};
    })};
}
