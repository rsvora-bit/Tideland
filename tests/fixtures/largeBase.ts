import {findBuildCandidate,getSockets,validateStructurePlacement} from '../../src/building/rules';
import {supportOf} from '../../src/building/support';
import type {PieceType,Structure,StructureGrade,Vec3} from '../../src/core/types';

export {findBuildCandidate,supportOf};
/**
 * A base of exactly 400 pieces: eight by six foundations, two storeys with rooms, doors and shutters, and a roof. Every piece is put on a
 * socket of a standing one and passes the rules of the game, so a changed rule shows here.
 */
export function largeBase(origin:Vec3,wanted=400):Structure[]{
  const list:Structure[]=[],used=new Set<string>(),grades:StructureGrade[]=['wood','stone','metal'];
  const add=(pieceType:PieceType,position:Vec3,rotation:number,parentId?:string,socketId?:string):Structure|null=>{
    if(list.length>=wanted||socketId&&used.has(socketId))return null;
    const piece={pieceType,position:{...position},rotation,...parentId?{parentId,socketId}:{}},problem=validateStructurePlacement({...piece,valid:true,reason:'',snapped:!!parentId},list);if(problem||supportOf(piece,list)<.12)return null;
    const grade=grades[Math.floor(list.length/12)%3]!,health={wood:250,stone:600,metal:1000,armored:2000}[grade],made:Structure={id:`base-${list.length}`,...piece,health,currentHealth:health,maxHealth:health,grade,createdAt:0};
    if(socketId)used.add(socketId);list.push(made);return made;
  };
  const on=(owner:Structure,type:PieceType,name:RegExp)=>{for(const socket of getSockets(owner))if(socket.accepts.includes(type)&&name.test(socket.id)){const made=add(type,socket.position,socket.rotation,socket.parentId,socket.id);if(made)return made;}return null;};
  const rows:Structure[][]=[];
  for(let z=0;z<6;z++){const row:Structure[]=[];for(let x=0;x<8;x++){const beside=x?row[x-1]!:rows[z-1]?.[0];const made=beside?on(beside,'foundation',x?/adjacent:1$/:/adjacent:2$/):add('foundation',origin,0);if(made)row.push(made);}rows.push(row);}
  let decks=rows.flat();
  for(let storey=0;storey<2;storey++){
    const walls:Structure[]=[];
    decks.forEach((deck,i)=>{const x=i%8,z=Math.floor(i/8);for(let edge=0;edge<4;edge++){const outer=edge===0&&z===0||edge===2&&z===5||edge===3&&x===0||edge===1&&x===7;if(!outer&&(edge===0||edge===3||(x*3+z*5+edge+storey)%3===0))continue;
      const type:PieceType=(x+z+edge)%7===0?'doorway':outer&&(x+z)%2===0?'window':'wall',wall=on(deck,type,new RegExp(`edge:${edge}$`));if(!wall)continue;walls.push(wall);if(type==='doorway')on(wall,'door',/door$/);else if(type==='window')on(wall,'shutter',/shutter$/);}});
    const next:Structure[]=[],above=(deck:Structure)=>next.find(n=>Math.hypot(n.position.x-deck.position.x,n.position.z-deck.position.z)<.1);
    for(let pass=0;pass<8;pass++)for(const deck of decks){if(above(deck))continue;
      for(const owner of [...walls,...next])for(const socket of getSockets(owner))if(!above(deck)&&socket.accepts.includes('floor')&&/ceiling$|adjacent/.test(socket.id)&&Math.hypot(socket.position.x-deck.position.x,socket.position.z-deck.position.z)<.1){const made=add('floor',socket.position,0,socket.parentId,socket.id);if(made)next.push(made);}}
    decks=decks.map(above).filter(d=>!!d);
  }
  // Low walls around the roof until the number is right.
  for(const deck of decks)for(let edge=0;edge<4;edge++)on(deck,'lowWall',new RegExp(`edge:${edge}$`));
  return list;
}
