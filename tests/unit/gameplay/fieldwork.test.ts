import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {noteAnimal,noteFish,noteOres,radioNews,roseTo,SURVEY,surveyOres,validNotebook} from '../../../src/survival/fieldwork';
import {ensureProgression} from '../../../src/survival/progression';
import {seamsBeside} from '../../../src/rendering/nature/oreSeams';
import type {ResourceNode} from '../../../src/core/types';

const node=(id:string,kind:ResourceNode['kind'],x:number,z:number,remaining=100)=>({id,kind,position:{x,y:0,z},remaining}),world=()=>new GameSimulation(42,{x:0,y:0,z:0}).state;
describe('the prospecting kit',()=>{
  it('names the nearest deposit of each ore that still holds something',()=>{
    const r=surveyOres([node('a','sulfur',50,0),node('b','sulfur',20,0,0),node('c','metal',0,-41),node('d','stone',400,0),node('e','tree',2,0)],{x:0,z:0});
    expect(r.map(o=>o.id)).toEqual(['a','c']);expect(r[1]).toMatchObject({metres:40,rose:0});expect(r[0]!.rose).toBe(2);
  });
  it('only looks: no ore comes, goes or moves',()=>{
    const nodes=[node('a','sulfur',50,0),node('c','metal',0,-41)],before=structuredClone(nodes),s=world(),pack=structuredClone(s.inventory);for(let i=0;i<50;i++)noteOres(s,surveyOres(nodes,{x:i,z:0}));
    expect(nodes).toEqual(before);expect(s.inventory).toEqual(pack);expect(s.nodeChanges).toEqual({});expect(s.progression!.notebook!.ores).toHaveLength(2);
  });
  it('knows the compass',()=>{expect([[0,-9],[9,-9],[9,0],[0,9],[-9,0]].map(([x,z])=>roseTo({x:0,z:0},{x:x!,z:z!}))).toEqual([0,1,2,4,6]);});
  it('veins are drawn only beside a deposit at a rock',()=>{const forms=[{x:0,y:0,z:0,radius:4}];expect(seamsBeside([node('a','metal',8,0),node('b','sulfur',30,0),node('c','stone',2,0)],forms).map(s=>s.id)).toEqual(['a']);});
});
describe('the notebook',()=>{
  it('says which kind is new and keeps a bounded list',()=>{
    const s=world();expect(noteAnimal(s,'islandWolf')).toBe(true);expect(noteAnimal(s,'islandWolf')).toBe(false);expect(noteFish(s,'eel')).toBe(true);
    for(let i=0;i<90;i++)noteOres(s,[{id:`n${i}`,kind:'metal',x:i,z:0,metres:5,rose:0}]);
    const n=s.progression!.notebook!;expect(n.ores).toHaveLength(SURVEY.KEPT);expect(n.ores![0]!.id).toBe('n89');expect(validNotebook(n,900)).toBe(true);
  });
  it('a save without one is sound, a broken one is refused',()=>{
    expect(validNotebook(undefined,900)).toBe(true);
    for(const bad of [null,[],{animals:{dragon:1}},{animals:{islandWolf:0}},{fish:{eel:1.5}},{ores:[{id:'a',kind:'gold',x:0,z:0}]},{ores:[{id:'a',kind:'metal',x:9999,z:0}]},{ores:Array.from({length:99},(_,i)=>({id:`${i}`,kind:'metal',x:0,z:0}))}])expect(validNotebook(bad,900),JSON.stringify(bad).slice(0,60)).toBe(false);
  });
});
describe('the radio',()=>{
  it('reads what is planned and changes nothing',()=>{
    const s=world(),p=ensureProgression(s);s.elapsed=100;p.cargoShip={sequence:0,stage:'wait',nextAt:400};p.airDrop={sequence:0,stage:'wait',nextAt:160};const before=JSON.stringify(s),n=radioNews(s);
    expect(n.ship).toEqual({stage:'wait',in:300});expect(n.plane!.in).toBe(60);expect(JSON.stringify(s)).toBe(before);
  });
});
