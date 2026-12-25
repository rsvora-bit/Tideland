import type {CollisionBox} from '../physics/PhysicsWorld';

const CELL=16;
/** Tells whether a spot is inside a rock that never goes away (ores and trees belong to a node and can). Seen from above, by the box around each rock. */
export function rockTest(colliders:readonly CollisionBox[]):(x:number,z:number,margin:number)=>boolean{
  const cells=new Map<string,CollisionBox[]>();
  for(const box of colliders){
    if(box.nodeId)continue;const reach=Math.hypot(box.halfExtents.x,box.halfExtents.z)+2;
    for(let i=Math.floor((box.position.x-reach)/CELL);i<=Math.floor((box.position.x+reach)/CELL);i++)for(let k=Math.floor((box.position.z-reach)/CELL);k<=Math.floor((box.position.z+reach)/CELL);k++){const key=`${i},${k}`,list=cells.get(key);if(list)list.push(box);else cells.set(key,[box]);}
  }
  /** `margin` up to 2 m. */
  return(x,z,margin)=>(cells.get(`${Math.floor(x/CELL)},${Math.floor(z/CELL)}`)??[]).some(box=>{
    const c=Math.cos(box.rotation??0),s=Math.sin(box.rotation??0),dx=x-box.position.x,dz=z-box.position.z;return Math.abs(dx*c-dz*s)<box.halfExtents.x+margin&&Math.abs(dx*s+dz*c)<box.halfExtents.z+margin;});
}
