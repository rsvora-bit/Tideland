import {describe,expect,it} from 'vitest';
import {boxTowards,layoutTechTree,treeBoxes} from '../../../src/crafting/techTreeLayout';

const WAYS=[[1,0],[-1,0],[0,1],[0,-1]] as const,layout=layoutTechTree(),boxes=treeBoxes(layout);
describe('walking through the research tree with the arrows',()=>{
  it('reaches every research and every item from the first one',()=>{
    const seen=new Set([boxes[0]!]),open=[boxes[0]!];while(open.length){const from=open.pop()!;for(const [x,y] of WAYS){const next=boxTowards(from,boxes,x,y);if(next&&!seen.has(next)){seen.add(next);open.push(next);}}}
    expect(boxes.filter(box=>!seen.has(box))).toEqual([]);
  });
  it('goes the way the arrow points',()=>{
    for(const from of boxes)for(const [x,y] of WAYS){const next=boxTowards(from,boxes,x,y);if(!next)continue;const dx=next.x+next.w/2-from.x-from.w/2,dy=next.y+next.h/2-from.y-from.h/2;expect(dx*x+dy*y).toBeGreaterThan(0);}
  });
  it('moves to the neighbour in a row of items and stops at the edge',()=>{
    const [a,b]=layout.start;expect(boxTowards(a!,boxes,1,0)).toBe(b);expect(boxTowards(a!,boxes,-1,0)).toBeNull();
  });
});
