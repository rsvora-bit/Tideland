import {describe,expect,it} from 'vitest';
import {layoutTechTree,type TreeBox} from '../../../src/crafting/techTreeLayout';
import {TECH_NODES,TECH_NODE_IDS} from '../../../src/crafting/techTree';
import {RECIPES} from '../../../src/crafting/recipes';
import {ITEMS} from '../../../src/items/definitions';

const layout=layoutTechTree(),overlap=(a:TreeBox,b:TreeBox)=>a.x<b.x+b.w-1e-6&&b.x<a.x+a.w-1e-6&&a.y<b.y+b.h-1e-6&&b.y<a.y+a.h-1e-6;
describe('picture of the research tree',()=>{
  it('shows every recipe of the game exactly once and nothing that does not exist',()=>{
    const shown=[...layout.start,...layout.research.flatMap(node=>node.items)].map(item=>item.recipe);expect([...shown].sort()).toEqual(Object.keys(RECIPES).sort());
    for(const id of shown)expect(ITEMS[RECIPES[id]!.resultItemId].icon).toMatch(/\.webp$/);expect(layout.research.map(node=>node.id).sort()).toEqual([...TECH_NODE_IDS].sort());
  });
  it('puts each recipe under the research it really needs, and that research at a table that is good enough',()=>{
    for(const node of layout.research)for(const item of node.items){const recipe=RECIPES[item.recipe]!;expect(recipe.requiredTech,item.recipe).toBe(node.id);expect(recipe.requiredWorkbenchLevel??0).toBeLessThanOrEqual(Math.max(TECH_NODES[node.id].requiredWorkbenchLevel,1));}
    for(const item of layout.start)expect(RECIPES[item.recipe]!.requiredTech).toBeUndefined();
  });
  it('draws one line for every real dependency, always from a level down to the next one',()=>{
    const wanted=TECH_NODE_IDS.flatMap(id=>TECH_NODES[id].prerequisites.map(from=>`${from}>${id}`));expect(layout.edges.map(edge=>`${edge.from}>${edge.to}`).sort()).toEqual(wanted.sort());
    const at=new Map(layout.research.map(node=>[node.id,node]));for(const edge of layout.edges){const from=at.get(edge.from)!.group,to=at.get(edge.to)!.group;expect(from.y+from.h).toBeLessThan(to.y);}
  });
  it('holds each research with its items in a frame of its own, inside the band of its level',()=>{
    const inside=(a:TreeBox,b:TreeBox)=>a.x>=b.x-1e-6&&a.y>=b.y-1e-6&&a.x+a.w<=b.x+b.w+1e-6&&a.y+a.h<=b.y+b.h+1e-6;
    for(const node of layout.research){for(const box of [node,...node.items])expect(inside(box,node.group),node.id).toBe(true);expect(inside(node.group,layout.bands.find(band=>band.tier===TECH_NODES[node.id].tier)!),node.id).toBe(true);}
    layout.research.forEach((a,i)=>layout.research.slice(i+1).forEach(b=>expect(overlap(a.group,b.group)).toBe(false)));
  });
  it('keeps every box apart and inside the picture',()=>{
    const boxes:TreeBox[]=[...layout.start,...layout.research,...layout.research.flatMap(node=>node.items)];
    boxes.forEach((a,i)=>{expect(a.x).toBeGreaterThanOrEqual(0);expect(a.x+a.w).toBeLessThanOrEqual(layout.width);expect(a.y+a.h).toBeLessThanOrEqual(layout.height);for(const b of boxes.slice(i+1))expect(overlap(a,b)).toBe(false);});
  });
});
