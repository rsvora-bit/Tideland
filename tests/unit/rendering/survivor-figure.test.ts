// @ts-expect-error Vitest runs in Node; the application tsconfig intentionally omits Node typings.
import {readFileSync,readdirSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {ItemId,PlayerEquipment} from '../../../src/core/types';
import {EQUIPMENT} from '../../../src/combat/equipment';
import {BODY_PARTS,outfitParts} from '../../../src/rendering/survivorOutfit';
import {gaitOf,shadowDepth,shadowLamp,SHADOW_REACH} from '../../../src/rendering/playerShadow';
import {personLook} from '../../../src/combat/wildlife';

const DIR='public/assets/world-art/models-v21/',gltf=(file:string)=>{const b=readFileSync(`${DIR}${file}.glb`);return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8')) as {nodes:{name:string}[];animations?:{name:string}[];skins?:unknown[]};};
const survivor=new Set(gltf('survivor').nodes.map(n=>n.name.split('__')[3]).filter(Boolean));
const wearable=Object.keys(EQUIPMENT) as ItemId[];
describe('the figure of the inventory',()=>{
  it('has a model for the body and for every thing that can be worn',()=>{expect(BODY_PARTS.filter(p=>!survivor.has(p))).toEqual([]);expect(wearable.length).toBeGreaterThan(10);expect(wearable.filter(id=>!survivor.has(id))).toEqual([]);});
  it('is never bare: vest and shorts stay until something covers them',()=>{
    expect([...outfitParts(undefined)].sort()).toEqual([...BODY_PARTS].sort());
    for(const body of wearable.filter(id=>EQUIPMENT[id]!.slot==='body')){const p=outfitParts({body} as PlayerEquipment);expect(p.has(body)).toBe(true);expect(p.has('shorts')||body==='hazmatSuit').toBe(true);}
  });
  it('leaves out what lies under closed clothes',()=>{
    const p=outfitParts({head:'leatherCap',body:'warmJacket',legs:'pants'});expect([p.has('hair'),p.has('tank'),p.has('shorts'),p.has('wraps')]).toEqual([false,false,false,false]);expect(p.has('head')).toBe(true);
    const suit=outfitParts({head:'hazmatSuit',body:'hazmatSuit',legs:'hazmatSuit',feet:'hazmatSuit',back:'fieldPack'} as PlayerEquipment);expect([...suit].sort()).toEqual(['fieldPack','hazmatSuit']);
  });
});
describe('people of the island',()=>{
  it('keep their heads and use both',()=>{const looks=Array.from({length:40},(_,i)=>personLook(`scavenger-731942-${i}`));expect(personLook('scavenger-731942-3')).toBe(looks[3]);expect(new Set(looks).size).toBe(2);});
  it('have both heads for each role in every level',()=>{const names=gltf('islandScavenger').nodes.map(n=>n.name);for(const lod of [0,1,2])for(const role of ['scavenger','lookout','guard'])for(const look of ['1','2'])expect(names.some(n=>n.startsWith(`islandScavenger__lod${lod}__`)&&n.endsWith(`__${role}__${look}`)),`${lod} ${role} ${look}`).toBe(true);});
});
describe('the shadow of the player',()=>{
  const feet={x:0,y:0,z:0},lamp=(id:string,x:number,y=2.6,strength=1)=>({id,x,y,z:0,strength});
  it('comes from the lamp that shines most, and holds on to it between two alike',()=>{expect(shadowLamp(feet,[lamp('far',6),lamp('near',2)])!.id).toBe('near');expect(shadowLamp(feet,[lamp('a',2),lamp('b',1.95)],'a')!.id).toBe('a');expect(shadowLamp(feet,[lamp('dim',2,2.6,.1),lamp('strong',3)])!.id).toBe('strong');});
  it('needs a lamp above the floor and within reach',()=>{expect(shadowLamp(feet,[lamp('low',1,.1),lamp('away',SHADOW_REACH+1)])).toBeNull();expect(shadowDepth(SHADOW_REACH,1)).toBe(0);expect(shadowDepth(1,1)).toBeGreaterThan(.5);});
  it('has a clip for each way to stand and walk',()=>{const clips=(gltf('survivor_shadow').animations??[]).map(a=>a.name),used=[[0,false],[1,false],[4,false],[0,true],[1,true]].map(([v,c])=>gaitOf(v as number,c as boolean));expect(used).toEqual(['idle','walk','run','crouch','crouch_walk']);expect(used.filter(u=>!clips.includes(u))).toEqual([]);});
  it('stays light enough to be drawn each frame',()=>{expect(readdirSync(DIR)).toContain('survivor_shadow.glb');expect(readFileSync(`${DIR}survivor_shadow.glb`).length).toBeLessThan(200*1024);});
  it('never asks a point lamp for a shadow map',()=>{const s=readFileSync('src/rendering/playerShadow.ts','utf8');expect(s).not.toMatch(/PointLight|SpotLight/);});
});
