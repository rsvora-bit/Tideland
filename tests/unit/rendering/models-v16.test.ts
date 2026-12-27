// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {existsSync,readFileSync,statSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {ITEMS} from '../../../src/items/definitions';
import {ICONS_V16,worldArtIcon} from '../../../src/items/iconSet';
import {PROP_SLOT} from '../../../src/rendering/envArt/worldArtCatalog';

const DIR='public/assets/world-art/',KNOWN=slot=>slot in PROP_SLOT||['glass','enamel'].includes(slot);
const gltf=file=>{const b=readFileSync(`${DIR}models-v16/${file}.glb`),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());return g.nodes.filter(n=>n.mesh!==undefined).map(n=>({name:n.name,at:n.translation??[0,0,0],triangles:g.meshes[n.mesh].primitives.reduce((t,p)=>t+g.accessors[p.indices].count/3,0),boxes:g.meshes[n.mesh].primitives.map(p=>g.accessors[p.attributes.POSITION])}));};
describe('models and icons of the item review',()=>{
  const items=gltf('items_v16'),ids=[...new Set(items.map(n=>n.name.split('__')[0]))];
  it('replace 25 items, each with three levels that get lighter, on known surfaces, standing on the ground',()=>{
    expect(ids.filter(id=>id in ITEMS)).toHaveLength(25);expect(ids.filter(id=>!(id in ITEMS))).toEqual(['arrowShaft']);
    for(const id of ids){const at=[0,1,2].map(lod=>items.filter(n=>n.name.startsWith(`${id}__lod${lod}__`)).reduce((t,n)=>t+n.triangles,0));expect(at[0],id).toBeGreaterThan(at[1]);expect(at[1],id).toBeGreaterThan(at[2]);expect(at[2],id).toBeGreaterThan(0);
      expect(Math.abs(Math.min(...items.filter(n=>n.name.startsWith(`${id}__lod0__`)).flatMap(n=>n.boxes.map(b=>b.min[1]+n.at[1])))),id).toBeLessThan(.005);}
    expect(items.map(n=>n.name.split('__')[2]).filter(slot=>!KNOWN(slot))).toEqual([]);
  });
  it('bring the hand models the grips look for',()=>{
    const names=file=>[...new Set(gltf(file).map(n=>n.name.split('__')[0]))].sort();expect(names('held_tools_v16')).toEqual(['hammer','hatchet','pickaxe','torch']);expect(names('held_v16')).toEqual(['cannedFood','canteen','clothHeadwrap','docksideCleaver','emptyCanteen','rawMeat']);
    for(const file of ['held_tools_v16','held_v16'])expect(gltf(file).map(n=>n.name.split('__')[1]).filter(slot=>!KNOWN(slot))).toEqual([]);
  });
  it('tell the full water pouch from the empty one, and an arrow in flight from the bundle',()=>{
    const size=id=>{const boxes=items.filter(n=>n.name.startsWith(`${id}__lod0__`)).flatMap(n=>n.boxes);return [0,1,2].map(i=>Math.max(...boxes.map(b=>b.max[i]))-Math.min(...boxes.map(b=>b.min[i])));};
    expect(size('canteen')[1]).toBeGreaterThan(3*size('emptyCanteen')[1]);expect(size('arrow')[2]).toBeGreaterThan(1.5*size('arrowShaft')[2]);
  });
  it('have an icon each and stay small',()=>{
    for(const id of ICONS_V16){expect(id in ITEMS,id).toBe(true);expect(worldArtIcon(id)).toBe(`icons-v16/${id}.webp`);expect(existsSync(`${DIR}${worldArtIcon(id)}`),id).toBe(true);}
    expect(['items_v16','held_v16','held_tools_v16'].reduce((sum,file)=>sum+statSync(`${DIR}models-v16/${file}.glb`).size,0)).toBeLessThan(4*1024*1024);
  });
});
