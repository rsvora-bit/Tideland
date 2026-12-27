import {describe,expect,it} from 'vitest';
import type {ItemId,PieceType,Structure} from '../../../src/core/types';
import {damageStructure,demolishStructure} from '../../../src/building/grades';
import {findBuildCandidate,getSockets,PIECE_ORDER,PIECES,validateStructurePlacement} from '../../../src/building/rules';
import {outline,solidBoxes} from '../../../src/building/shapes';
import {MIN_SUPPORT,supportOf,supportValues} from '../../../src/building/support';
import {settleStations} from '../../../src/survival/settle';
import {createStation} from '../../../src/survival/stations';
import {GameSimulation} from '../../../src/simulation/GameSimulation';

const far={x:900,y:0,z:900};
const piece=(id:string,pieceType:PieceType,x=0,y=0,z=0,rotation=0):Structure=>({id,pieceType,position:{x,y,z},rotation,health:250,createdAt:0});
/** Puts a piece on the first free matching socket of a parent, with the same checks as the game. */
function attach(list:Structure[],parent:string,pieceType:PieceType,pick:(name:string)=>boolean=()=>true):Structure{
  const owner=list.find(s=>s.id===parent)!,socket=getSockets(owner).find(s=>s.accepts.includes(pieceType)&&pick(s.id.slice(parent.length+1))&&!list.some(o=>o.socketId===s.id))!;
  const made:Structure={...piece(`p${list.length}`,pieceType),position:socket.position,rotation:socket.rotation,parentId:parent,socketId:socket.id};
  expect(validateStructurePlacement({...made,valid:true,reason:'',snapped:true},list,far),`${pieceType} on ${owner.pieceType}`).toBeNull();
  list.push(made);return made;
}
const corners=(s:Structure)=>outline(s.pieceType).map(([a,b])=>[s.position.x+a*Math.cos(s.rotation)+b*Math.sin(s.rotation),s.position.z-a*Math.sin(s.rotation)+b*Math.cos(s.rotation)] as const);

describe('building pieces of v0.20',()=>{
  it('offers every piece once in the building plan',()=>{expect([...PIECE_ORDER].sort()).toEqual(Object.keys(PIECES).sort());});
  it('closes a hexagon from six triangles within a millimetre',()=>{
    const list=[piece('p0','triFoundation')];let last='p0';
    for(let i=0;i<5;i++)last=attach(list,last,'triFoundation',name=>name==='corner:1').id;
    const centre=corners(list[0]!).find(c=>list.every(s=>corners(s).some(q=>Math.hypot(q[0]-c[0],q[1]-c[1])<.001)));
    expect(centre).toBeTruthy();
    const open=getSockets(list[5]!).find(s=>s.id==='p5:corner:1')!;expect(Math.hypot(open.position.x-list[0]!.position.x,open.position.z-list[0]!.position.z)).toBeLessThan(.001);
  });
  it('joins squares and triangles both ways',()=>{
    const list=[piece('p0','foundation')],tri=attach(list,'p0','triFoundation'),square=attach(list,tri.id,'foundation',name=>name!=='adjacent:0'); // edge 0 is the one the square already holds
    const shared=(a:Structure,b:Structure)=>corners(a).filter(p=>corners(b).some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.001)).length;
    expect(shared(list[0]!,tri)).toBe(2);expect(shared(tri,square)).toBe(2);
  });
  it('stacks two half walls to the height of a full one and carries a floor on them',()=>{
    const list=[piece('p0','foundation')],lower=attach(list,'p0','halfWall'),upper=attach(list,lower.id,'halfWall'),floor=attach(list,upper.id,'floor');
    const wall=attach([piece('p0','foundation')],'p0','wall');expect(floor.position.y).toBeCloseTo(getSockets(wall).find(s=>s.id.endsWith(':ceiling'))!.position.y);
    expect(getSockets(lower).some(s=>s.accepts.includes('floor'))).toBe(false);
  });
  it('hangs a shutter in a window and a hatch in its floor, and both open and close',()=>{
    const g=new GameSimulation(5,far),list=g.state.structures;list.push(piece('p0','foundation'));
    const window=attach(list,'p0','window'),shutter=attach(list,window.id,'shutter'),deck=attach(list,window.id,'hatchFloor'),hatch=attach(list,deck.id,'hatch');
    for(const leaf of [shutter,hatch]){expect(g.toggleDoor(leaf.id)).toBe(true);expect(leaf.open).toBe(true);expect(g.toggleDoor(leaf.id)).toBe(true);expect(leaf.open).toBe(false);}
  });
  it('turns stairs with the player and refuses a floor that would close them',()=>{
    const list=[piece('p0','foundation')],have=()=>999;
    for(const turn of [0,Math.PI/2,Math.PI,-Math.PI/2])expect(Math.cos(findBuildCandidate('stairs',{x:0,y:.48,z:0},turn,list,()=>0,have,{x:0,y:.5,z:4}).rotation-turn)).toBeCloseTo(1);
    attach(list,'p0','stairs');const wall=attach(list,'p0','wall'),socket=getSockets(wall).find(s=>s.id.endsWith(':ceiling'))!;
    expect(validateStructurePlacement({pieceType:'floor',position:socket.position,rotation:socket.rotation,valid:true,reason:'',snapped:true,parentId:wall.id,socketId:socket.id},list,far)).toBe('Another structure occupies this space');
  });
  it('keeps every step of stairs and ramps below what the player walks over',()=>{
    for(const type of ['stairs','ramp'] as const){const tops=solidBoxes(type).map(b=>b[1]+b[4]/2);for(let i=1;i<tops.length;i++)expect(tops[i]!-tops[i-1]!).toBeLessThan(.3);}
    expect(solidBoxes('stairs').at(-1)![1]+solidBoxes('stairs').at(-1)![4]/2).toBeCloseTo(2.96);
  });
  it('stands piles in shallow water and on slopes, clear of the waves, and refuses deep water',()=>{
    const at=(ground:(x:number,z:number)=>number)=>findBuildCandidate('pileFoundation',{x:0,y:ground(0,0),z:0},0,[],ground,()=>999,{x:0,y:.5,z:4});
    const shallow=at(()=>-1.5);expect(shallow.valid,shallow.reason).toBe(true);expect(shallow.position.y).toBeGreaterThan(.5);
    expect(at(x=>3+x*.6).valid).toBe(true);expect(at(()=>-4).reason).toBe('Ground is too deep for the piles');
  });
});
describe('support',()=>{
  /** A row of floors reaching out from one wall. */
  const overhang=(n:number)=>{const list=[piece('p0','foundation')];let last=attach(list,'p0','wall').id;for(let i=0;i<n;i++)last=attach(list,last,'floor',name=>name==='ceiling'||name==='adjacent:2').id;return list;};
  it('gives the same values in any order',()=>{
    const list=overhang(3),shuffled=[...list].reverse(),a=supportValues(list),b=supportValues(shuffled);expect(a.size).toBe(list.length);for(const [id,value] of a)expect(b.get(id)).toBeCloseTo(value,9);
  });
  it('weakens with every floor that hangs in the air until the next is refused',()=>{
    const list=overhang(1),reasons:string[]=[];
    for(let i=0;i<6;i++){const last=list.at(-1)!,socket=getSockets(last).find(s=>s.id.endsWith(':adjacent:2'))!;const c=findBuildCandidate('floor',socket.position,0,list,()=>-50,()=>999,{x:socket.position.x+2,y:socket.position.y,z:socket.position.z});reasons.push(c.valid?'ok':c.reason);if(!c.valid)break;list.push({...piece(`p${list.length}`,'floor'),position:c.position,rotation:c.rotation,parentId:c.parentId!,socketId:c.socketId!});}
    expect(reasons.at(-1)).toBe('Not enough support below');expect(reasons.length).toBeGreaterThan(1);
    for(const value of supportValues(list).values())expect(value).toBeGreaterThanOrEqual(MIN_SUPPORT);
  });
  it('lets a floor on two walls stay when one of them is destroyed, and drops it with the last',()=>{
    const g=new GameSimulation(6,far),list=g.state.structures;list.push(piece('p0','foundation'));
    const first=attach(list,'p0','wall',n=>n==='edge:0'),second=attach(list,'p0','wall',n=>n==='edge:2'),floor=attach(list,first.id,'floor');
    // The second wall faces the other way, so its own ceiling holds the same place turned by half a circle.
    expect(supportOf(floor,list.filter(s=>s!==first))).toBeGreaterThan(MIN_SUPPORT);
    const gone=damageStructure(g.state,second.id,9999).removedIds!;expect(gone).toEqual([second.id]);expect(g.state.structures).toContain(floor);
    expect(damageStructure(g.state,first.id,9999).removedIds!.sort()).toEqual([first.id,floor.id].sort());expect(g.state.structures.map(s=>s.id)).toEqual(['p0']);
  });
  it('refuses to take down what holds something else and names it',()=>{
    const g=new GameSimulation(7,far),list=g.state.structures;list.push(piece('p0','foundation'));const wall=attach(list,'p0','wall');
    expect(demolishStructure(g.state,'p0')).toMatchObject({ok:false,reason:'has-dependents',removedIds:[wall.id]});expect(g.state.structures).toHaveLength(2);
  });
  it('keeps floating pieces of an older base until their own hold is taken away',()=>{
    const list=overhang(8),g=new GameSimulation(8,far);g.state.structures=list;const n=list.length;expect([...supportValues(list).values()].some(v=>v<MIN_SUPPORT)).toBe(true);
    g.state.structures.push(piece('other','foundation',40));damageStructure(g.state,'other',9999);expect(g.state.structures).toHaveLength(n);
    damageStructure(g.state,'p1',9999);expect(g.state.structures.map(s=>s.id)).toEqual(['p0']);
  });
  it('never pays back more than half of what a piece cost',()=>{
    for(const type of PIECE_ORDER.filter(t=>t.endsWith('oundation'))){const g=new GameSimulation(9,far);g.state.structures.push(piece('a',type));const count=(id:ItemId)=>g.count(id),before=Object.keys(PIECES[type].cost).map(id=>count(id as ItemId));g.demolishStructure('a');Object.entries(PIECES[type].cost).forEach(([id,cost],i)=>expect(count(id as ItemId)-before[i]!).toBeLessThanOrEqual(cost!/2));}
  });
  it('brings a chest down with its contents when the floor under it goes, and leaves the others',()=>{
    const list=[piece('p0','foundation')],wall=attach(list,'p0','wall'),floor=attach(list,wall.id,'floor'),y=floor.position.y+.16,up=createStation('up','storage',{x:floor.position.x,y,z:floor.position.z}),away=createStation('away','storage',{x:30,y:5,z:0});up.inventory[0]={itemId:'wood',count:7};
    expect(settleStations([up,away],[floor],list.filter(s=>s!==floor),()=>0)).toEqual(['up']);expect(up.position.y).toBeCloseTo(.48);expect(up.inventory[0]).toEqual({itemId:'wood',count:7});expect(away.position.y).toBe(5);
    expect(settleStations([up],[wall],[list[0]!],()=>0)).toEqual([]);
  });
  it('checks a place in a base of 400 pieces in well under a frame',()=>{
    const list:Structure[]=[];for(let x=0;x<10;x++)for(let z=0;z<10;z++){const f=piece(`f${x}-${z}`,'foundation',x*3,0,z*3);list.push(f);for(const [i,socket] of getSockets(f).filter(s=>s.accepts.includes('wall')).slice(0,3).entries())list.push({...piece(`w${x}-${z}-${i}`,'wall'),position:socket.position,rotation:socket.rotation,parentId:f.id,socketId:socket.id});}
    expect(list).toHaveLength(400);const run=()=>findBuildCandidate('floor',{x:13,y:3.2,z:13},0,list,()=>0,()=>999,{x:13,y:.5,z:13});run();const start=performance.now();for(let i=0;i<100;i++)run();const each=(performance.now()-start)/100;console.info('placement check',each.toFixed(3),'ms');expect(each).toBeLessThan(5);
  });
});
