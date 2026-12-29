// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {existsSync,readFileSync,statSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {ITEMS} from '../../../src/items/definitions';
import {ICONS_WEAPONS_V21,worldArtIcon} from '../../../src/items/iconSet';
import {PROP_SLOT} from '../../../src/rendering/envArt/worldArtCatalog';
import {GUNS} from '../../../src/rendering/envArt/heldGuns';
import {ACCEPTS,ATTACHMENT_IDS} from '../../../src/combat/attachments';

const DIR='public/assets/world-art/',KNOWN=slot=>slot in PROP_SLOT||['glass','enamel','glow'].includes(slot);
const gltf=file=>{const b=readFileSync(`${DIR}models-v21/${file}.glb`),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());return g.nodes.filter(n=>n.mesh!==undefined).map(n=>({name:n.name,at:n.translation??[0,0,0],triangles:g.meshes[n.mesh].primitives.reduce((t,p)=>t+g.accessors[p.indices].count/3,0),boxes:g.meshes[n.mesh].primitives.map(p=>g.accessors[p.attributes.POSITION])}));};
describe('weapons, parts and armour of v0.21',()=>{
  const items=gltf('weapons_v21'),held=gltf('held_weapons_v21'),ids=[...new Set(items.map(n=>n.name.split('__')[0]))];
  it('bring one model and one picture each, in three levels that get lighter',()=>{
    expect(ids.sort()).toEqual([...ICONS_WEAPONS_V21].sort());expect(items.map(n=>n.name.split('__')[2]).filter(slot=>!KNOWN(slot))).toEqual([]);
    for(const id of ids){const at=[0,1,2].map(lod=>items.filter(n=>n.name.startsWith(`${id}__lod${lod}__`)).reduce((t,n)=>t+n.triangles,0));expect(at[0],id).toBeGreaterThan(at[1]);expect(at[1],id).toBeGreaterThan(at[2]);expect(at[2],id).toBeGreaterThan(0);expect(id in ITEMS,id).toBe(true);expect(existsSync(`${DIR}${worldArtIcon(id)}`),id).toBe(true);
      expect(Math.abs(Math.min(...items.filter(n=>n.name.startsWith(`${id}__lod0__`)).flatMap(n=>n.boxes.map(b=>b.min[1]+n.at[1])))),id).toBeLessThan(.005);}
  });
  it('have a model in the hand for each gun and a place for each part it takes',()=>{
    const names=new Set(held.map(n=>n.name.split('__')[0]));for(const id of Object.keys(GUNS))expect(names.has(id),id).toBe(true);for(const part of ATTACHMENT_IDS)expect(names.has(`mount_${part}`),part).toBe(true);
    for(const [id,parts] of Object.entries(ACCEPTS))expect(Object.keys(GUNS[id].mounts).sort(),id).toEqual([...parts].sort());expect(held.map(n=>n.name.split('__')[1]).filter(slot=>!KNOWN(slot))).toEqual([]);
  });
  it('stay small',()=>expect(['weapons_v21','held_weapons_v21'].reduce((sum,file)=>sum+statSync(`${DIR}models-v21/${file}.glb`).size,0)).toBeLessThan(2.6*1024*1024));
});
