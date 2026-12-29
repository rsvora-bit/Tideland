// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {existsSync,readFileSync,statSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {ITEMS} from '../../../src/items/definitions';
import {ICONS_V21,worldArtIcon} from '../../../src/items/iconSet';
import {PROP_SLOT} from '../../../src/rendering/envArt/worldArtCatalog';
import {STATIONS} from '../../../src/survival/stations';

const DIR='public/assets/world-art/',KNOWN=slot=>slot in PROP_SLOT||['glass','enamel','glow'].includes(slot);
const gltf=file=>{const b=readFileSync(`${DIR}models-v21/${file}.glb`),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());return g.nodes.filter(n=>n.mesh!==undefined).map(n=>({name:n.name,at:n.translation??[0,0,0],triangles:g.meshes[n.mesh].primitives.reduce((t,p)=>t+g.accessors[p.indices].count/3,0),boxes:g.meshes[n.mesh].primitives.map(p=>g.accessors[p.attributes.POSITION])}));};
describe('models and icons of v0.21',()=>{
  const items=gltf('items_v21'),stations=[...gltf('stations_v21'),...gltf('stations_defence_v21')],all=[...items,...stations],ids=[...new Set(all.map(n=>n.name.split('__')[0]))];
  it('bring one model for each new item, in three levels that get lighter, on known surfaces, standing on the ground',()=>{
    expect(ids.sort()).toEqual([...ICONS_V21].sort());expect(all.map(n=>n.name.split('__')[2]).filter(slot=>!KNOWN(slot))).toEqual([]);
    for(const id of ids){const at=[0,1,2].map(lod=>all.filter(n=>n.name.startsWith(`${id}__lod${lod}__`)).reduce((t,n)=>t+n.triangles,0));expect(at[0],id).toBeGreaterThan(at[1]);expect(at[1],id).toBeGreaterThan(at[2]);expect(at[2],id).toBeGreaterThan(0);
      expect(Math.abs(Math.min(...all.filter(n=>n.name.startsWith(`${id}__lod0__`)).flatMap(n=>n.boxes.map(b=>b.min[1]+n.at[1])))),id).toBeLessThan(.005);}
  });
  it('keep the stations inside the space the game reserves for them',()=>{
    for(const kind of ['electricFurnace','mixingTable'] as const){const boxes=stations.filter(n=>n.name.startsWith(`${kind}__lod0__`)).flatMap(n=>n.boxes.map(b=>[b.min[0]+n.at[0],b.max[0]+n.at[0]])),[w]=STATIONS[kind].size;expect(Math.max(...boxes.map(b=>b[1]))-Math.min(...boxes.map(b=>b[0])),kind).toBeLessThanOrEqual(w+.05);}
  });
  it('bring the four tools into the hand',()=>{const held=gltf('held_v21');expect([...new Set(held.map(n=>n.name.split('__')[0]))].sort()).toEqual(['chainsaw','jackhammer','salvagedAxe','salvagedIcepick']);expect(held.map(n=>n.name.split('__')[1]).filter(slot=>!KNOWN(slot))).toEqual([]);});
  it('have an icon each and stay small',()=>{
    for(const id of ICONS_V21){expect(id in ITEMS,id).toBe(true);expect(worldArtIcon(id)).toBe(`icons-v21/${id}.webp`);expect(existsSync(`${DIR}${worldArtIcon(id)}`),id).toBe(true);}
    expect(['items_v21','stations_v21','stations_defence_v21','held_v21'].reduce((sum,file)=>sum+statSync(`${DIR}models-v21/${file}.glb`).size,0)).toBeLessThan(3*1024*1024);
  });
  it('fit out rigs and laboratories in three levels on known surfaces and stay small',()=>{
    for(const [file,count] of [['rig_props_v21',14],['lab_props_v21',10]] as const){const nodes=gltf(file),names=[...new Set(nodes.map(n=>n.name.split('__')[0]))];expect(names.length,file).toBe(count);expect(nodes.map(n=>n.name.split('__')[2]).filter(slot=>!KNOWN(slot))).toEqual([]);
      for(const id of names){const at=[0,1,2].map(lod=>nodes.filter(n=>n.name.startsWith(`${id}__lod${lod}__`)).reduce((t,n)=>t+n.triangles,0));expect(at[0],id).toBeGreaterThan(at[1]);expect(at[1],id).toBeGreaterThan(at[2]);expect(at[2],id).toBeGreaterThan(0);expect(at[0],id).toBeLessThan(10000);}
      expect(statSync(`${DIR}models-v21/${file}.glb`).size).toBeLessThan(1.2*1024*1024);}
  });
});
