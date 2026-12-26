import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {OCEAN_HALF} from '../../../src/world/seaFloor';
import {SEA_CELL,seaCell} from '../../../src/world/seaLife';
import {LATEST_WORLD_REVISION,newWorldRevision} from '../../../src/core/types';

const SEEDS=[42,731942];
describe('deep sea of revision 13',()=>{
  for(const seed of SEEDS)it(`keeps the land of seed ${seed} and deepens only the sea`,()=>{
    const old=new IslandTerrain(seed,5,12),now=new IslandTerrain(seed,5,13);expect(old.sea).toBeNull();expect(old.seaHalf).toBe(832);expect(now.seaHalf).toBeCloseTo(OCEAN_HALF,6);
    let land=0,changed=0,deepest=0;for(let i=0;i<old.heights.length;i++){const a=old.heights[i]!,b=now.heights[i]!;const c=i%501,r=Math.floor(i/501);/* the hem takes the line of the coarse bed */if(a>-4.9&&c>0&&r>0&&c<500&&r<500){land++;if(Math.abs(a-b)>1e-6)changed++;}deepest=Math.min(deepest,b);}expect(land).toBeGreaterThan(50000);expect(changed).toBe(0);expect(deepest).toBeLessThan(-24);expect(deepest).toBeGreaterThan(-48);
    expect(now.spawn).toEqual(old.spawn);
  });
  it('joins the fine and the coarse bed without a step and is the same every time',()=>{
    const a=new IslandTerrain(42,5,13),b=new IslandTerrain(42,5,13),e=a.halfSize;
    for(let v=-e+3;v<e;v+=7.3)for(const [x,z,dx,dz] of [[-e,v,-1,0],[e,v,1,0],[v,-e,0,-1],[v,e,0,1]] as const)expect(Math.abs(a.heightAt(x-dx*.01,z-dz*.01)-a.heightAt(x+dx*.01,z+dz*.01))).toBeLessThan(.06);
    for(let i=0;i<400;i++){const x=Math.sin(i*1.7)*OCEAN_HALF,z=Math.cos(i*2.3)*OCEAN_HALF,h=a.heightAt(x,z);expect(Number.isFinite(h)).toBe(true);expect(b.heightAt(x,z)).toBe(h);}
  });
  it('draws the ring on the same triangles that are solid and asked for heights',()=>{
    const t=new IslandTerrain(42,5,13),tiles=t.sea!.tiles();expect(tiles.length).toBeGreaterThan(8);let n=0;
    for(const tile of tiles)for(let i=0;i<tile.index.length;i+=33){const k=i-i%3,p=[0,1,2].map(c=>tile.index[k+c]!*3),mid=(a:number)=>(tile.positions[p[0]!+a]!+tile.positions[p[1]!+a]!+tile.positions[p[2]!+a]!)/3;expect(Math.abs(t.heightAt(mid(0),mid(2))-mid(1))).toBeLessThan(1e-3);n++;}expect(n).toBeGreaterThan(500);
  });
  it('is solid from the start where it is drawn later, and shows only shallow ground through the surface',()=>{
    const t=new IslandTerrain(42,5,13),sea=t.sea!,solid=sea.solids(),drawn=sea.tiles(),count=(list:readonly {index:Uint32Array}[])=>list.reduce((n,p)=>n+p.index.length,0);expect(count(solid)).toBe(count(drawn));
    for(const p of solid)for(let i=0;i<p.index.length;i+=97){const o=p.index[i]!*3;expect(Math.abs(t.heightAt(p.positions[o]!,p.positions[o+2]!)-p.positions[o+1]!)).toBeLessThan(1e-3);}
    for(const p of sea.shallows(-3.2))for(let i=0;i<p.index.length;i+=3)expect(Math.max(...[0,1,2].map(k=>p.positions[p.index[i+k]!*3+1]!))).toBeGreaterThan(-3.2);
  });
  it('grows plants by depth, keeps clear places clear and repeats itself',()=>{
    const t=new IslandTerrain(42,5,13),bed={noise:t.noise,heightAt:(x:number,z:number)=>t.heightAt(x,z)},seen=new Map<string,number>();
    for(let i=-100;i<100;i+=3)for(let k=-100;k<100;k+=3){const list=seaCell(bed,i,k);for(const s of list){seen.set(s.kind,(seen.get(s.kind)??0)+1);expect(s.y).toBeLessThan(-1);if(s.kind==='grass')expect(s.y).toBeGreaterThan(-12.5);if(s.kind==='kelp')expect(s.y+s.tall).toBeLessThan(-.9);if(s.kind.startsWith('boulder'))expect(s.y+s.size).toBeLessThan(-2);}}
    for(const kind of ['grass','kelp','wrack','fan','sponge','anemone','urchin','star','shell','boulder0'])expect(seen.get(kind)??0,kind).toBeGreaterThan(5);
    expect(seaCell(bed,60,10)).toEqual(seaCell(bed,60,10));expect(seaCell({...bed,free:()=>false},60,10)).toEqual([]);expect(SEA_CELL).toBe(8);
  });
  it('is part of every new world; a test build can still make the island before it',()=>{expect(LATEST_WORLD_REVISION).toBe(13);expect(newWorldRevision('?world=12',true)).toBe(12);expect(newWorldRevision('?world=12',false)).toBe(13);});
});
