// @ts-expect-error The browser-focused app config intentionally omits Node typings.
import fs from 'node:fs';
import {describe,expect,it} from 'vitest';
import {PROP_SLOT,SKIN_SLOT} from '../../../src/rendering/envArt/worldArtCatalog';
import {surfaceFiles} from '../../../src/rendering/envArt/worldArtMaterials';
import {v4Slot} from '../../../src/rendering/envArt/v4SurfaceLibrary';

const root='public/assets/world-art/',meshNames=(file:string)=>{const data=fs.readFileSync(`${root}models-v4/${file}.glb`),json=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString()) as {nodes:{name:string;mesh?:number}[]};return json.nodes.filter(node=>node.mesh!==undefined).map(node=>node.name);};
const plain=new Set(['glow','fire','glass','eye']);

describe('V4 model surfaces in the ordinary game',()=>{
  it.each([['stations',PROP_SLOT],['building_wood',PROP_SLOT],['building_stone',PROP_SLOT],['building_metal',PROP_SLOT],['islandWolf',SKIN_SLOT],['coastalBoar',SKIN_SLOT],['islandDeer',SKIN_SLOT],['islandScavenger',SKIN_SLOT]] as const)('%s: every mesh names a known surface whose shipped textures exist',(file,table)=>{
    const slots=new Set(meshNames(file).map(name=>v4Slot(name)));expect(slots.size).toBeGreaterThan(0);
    for(const slot of slots){if(plain.has(slot!))continue;const entry=(table as Record<string,string|{family:string}>)[slot!];expect(entry,`${file} slot ${slot}`).toBeDefined();for(const path of Object.values(surfaceFiles(typeof entry==='string'?entry:entry!.family)))expect(fs.existsSync(root+path),path).toBe(true);}
  });
});
