import {describe,expect,it} from 'vitest';
import {demolitionReturn,RETURN_SECONDS} from '../../../src/building/grades';
import {PIECE_ORDER,PIECES} from '../../../src/building/rules';
import type {ItemId,PieceType,Structure} from '../../../src/core/types';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import {hammerText} from '../../../src/ui/v19/PanelsV19';

const at={x:900,y:0,z:900},piece=(pieceType:PieceType='foundation',createdAt=0,health=250):Structure=>({id:'a',pieceType,position:{x:0,y:0,z:0},rotation:0,health,currentHealth:health,maxHealth:250,grade:'wood',createdAt});
const wood=PIECES.foundation.cost.wood!,stone=PIECES.foundation.cost.stone!,part=(n:number)=>({wood:Math.floor(wood/n),stone:Math.floor(stone/n)});
describe('what the hammer gives back',()=>{
  it('half of the cost soon after placing, less for damage, nothing later',()=>{
    expect(demolitionReturn(piece(),RETURN_SECONDS)).toEqual(part(2));expect(demolitionReturn(piece('foundation',0,125),10)).toEqual(part(4));
    expect(demolitionReturn(piece(),RETURN_SECONDS+1)).toEqual({});
  });
  it('building and removing never gains anything',()=>{
    for(const type of PIECE_ORDER)for(const [item,amount] of Object.entries(demolitionReturn(piece(type),0)))expect(amount,`${type} ${item}`).toBeLessThanOrEqual(PIECES[type].cost[item as ItemId]!/2);
  });
  it('gives it once, also with a full pack: the rest lies on the ground',()=>{
    const game=new GameSimulation(9,at),{state}=game;state.inventory.fill(null);for(let i=0;i<state.inventory.length;i++)state.inventory[i]={itemId:'rock',count:1};
    state.structures.push(piece('foundation',state.elapsed));expect(game.demolishStructure('a').ok).toBe(true);expect(game.demolishStructure('a').ok).toBe(false);
    expect(state.drops.filter(d=>d.stack.itemId==='wood').reduce((n,d)=>n+d.stack.count,0)).toBe(Math.floor(wood/2));expect(validateGameState(state)).toBe(true);
  });
  it('an old piece can still be taken down',()=>{
    const game=new GameSimulation(9,at),before=game.count('wood');game.state.elapsed=RETURN_SECONDS*3;game.state.structures.push(piece());expect(game.demolishStructure('a').ok).toBe(true);expect(game.count('wood')).toBe(before);
  });
  it('says so in both languages',()=>{expect(hammerText('1 SECOND · RETURNS 25 WOOD',true)).toBe('Jedna vteřina, vrátí se 25 dřevo');expect(hammerText('1 SECOND · NOTHING COMES BACK',true)).toContain('nevrátí');});
});
