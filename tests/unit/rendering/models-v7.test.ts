// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {existsSync,readFileSync,statSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {ITEMS} from '../../../src/items/definitions';
import {ICONS_V7,worldArtIcon} from '../../../src/items/iconSet';
import {replaceModels} from '../../../src/rendering/envArt/modelsV6';
import {PROP_SLOT} from '../../../src/rendering/envArt/worldArtCatalog';

const DIR='public/assets/world-art/';
const nodes=(file:string)=>{const b=readFileSync(`${DIR}models-v7/${file}.glb`),n=b.readUInt32LE(12);return (JSON.parse(b.subarray(20,20+n).toString()).nodes as {name:string;mesh?:number}[]).filter(node=>node.mesh!==undefined).map(node=>node.name);};
describe('models and icons of v0.20',()=>{
  it('have three levels of detail and only known surfaces',()=>{
    for(const file of ['items_v7','stations_v7']){const names=nodes(file),assets=new Set(names.map(name=>name.split('__')[0]!));expect(assets.size).toBeGreaterThan(10);
      for(const asset of assets)for(const lod of [0,1,2])expect(names.some(name=>name.startsWith(`${asset}__lod${lod}__`)),`${asset} lod${lod}`).toBe(true);
      expect([...new Set(names.map(name=>name.split('__')[2]!))].filter(slot=>!(slot in PROP_SLOT)&&!['glow','fire','glass','enamel'].includes(slot))).toEqual([]);}
    expect([...new Set(nodes('held_v7').map(name=>name.split('__')[1]!))].filter(slot=>!(slot in PROP_SLOT)&&!['glow','fire','glass','enamel'].includes(slot))).toEqual([]);
  });
  it('stay inside the download budget of 12 MB',()=>{expect(['items_v7','stations_v7','held_v7'].reduce((sum,file)=>sum+statSync(`${DIR}models-v7/${file}.glb`).size,0)).toBeLessThan(12*1024*1024);});
  it('give every item of the game an icon file that exists',()=>{
    for(const id of Object.keys(ITEMS)){expect(existsSync(`${DIR}${worldArtIcon(id)}`),id).toBe(true);expect(statSync(`${DIR}${worldArtIcon(id)}`).size,id).toBeLessThan(60_000);}
    for(const id of ICONS_V7)expect(id in ITEMS,id).toBe(true);
  });
  it('take the place of older models of the same name and leave the others',()=>{
    const base=new THREE.Group(),newer=new THREE.Group(),mesh=(name:string)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());m.name=name;return m;};
    base.add(mesh('hide__lod0__hide'),mesh('wood__lod0__bark'));const fresh=mesh('hide__lod0__fur');newer.add(fresh);replaceModels(base,newer);
    const names:string[]=[];base.traverse(object=>{if(object instanceof THREE.Mesh)names.push(object.name);});expect(names.sort()).toEqual(['hide__lod0__fur','wood__lod0__bark']);
  });
});
