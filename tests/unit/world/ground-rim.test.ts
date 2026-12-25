import {describe,expect,it} from 'vitest';
import {groundRim,openGround,type GroundHole} from '../../../src/world/underground';

/** A level grid like the ground of the island, 8 × 8 squares of 3 m. */
function grid(){const n=8,step=3,half=12,x:number[]=[],z:number[]=[],index:number[]=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){x.push(i*step-half);z.push(j*step-half);}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;index.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}
  return{n,step,half,positions:{getX:(i:number)=>x[i]!,getY:(i:number)=>x[i]!*.5,getZ:(i:number)=>z[i]!},index:{count:index.length,getX:(i:number)=>index[i]!,setX:(i:number,v:number)=>void(index[i]=v)}};}
const area=(p:readonly {x:number;z:number}[])=>{let sum=0;for(let i=0;i<p.length;i+=3){const [a,b,c]=[p[i]!,p[i+1]!,p[i+2]!];sum+=((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))/2;}return sum;};
describe('edge of the ground round a hole',()=>{
  const at=(g:ReturnType<typeof grid>,rim:ReturnType<typeof groundRim>)=>rim.map(p=>({x:p.share.reduce((s,w,i)=>s+w*g.positions.getX(p.corner[i]!),0),z:p.share.reduce((s,w,i)=>s+w*g.positions.getZ(p.corner[i]!),0)}));
  it('closes everything but the hole itself',()=>{
    for(const yaw of [0,.4,1.3,-2.2]){const g=grid(),hole:GroundHole={x:.7,z:-1.1,yaw,hx:2.75,hz:3.6},taken:number[]=[];const gone=openGround(g.index,g.positions,g.half,g.step,g.n,[hole],taken);expect(taken).toHaveLength(gone*3);
      const corners=at(g,groundRim(taken,g.positions,[hole]));expect(Math.abs(area(corners))).toBeCloseTo(gone*4.5-4*hole.hx*hole.hz,5);
      for(const p of corners){const x=p.x-hole.x,z=p.z-hole.z,c=Math.cos(yaw),s=Math.sin(yaw);expect(Math.max(Math.abs(x*c-z*s)-hole.hx,Math.abs(x*s+z*c)-hole.hz)).toBeGreaterThan(-1e-6);}}
  });
  it('leaves the ground that lies above the roof of a tunnel mouth',()=>{
    const g=grid(),hole:GroundHole={x:0,z:0,yaw:0,hx:3,hz:2,roof:.5},taken:number[]=[];const gone=openGround(g.index,g.positions,g.half,g.step,g.n,[hole],taken);
    /* the ground rises by half a metre per metre along x, so the hole ends at x = 1 */expect(-area(at(g,groundRim(taken,g.positions,[hole])))).toBeCloseTo(gone*4.5-4*4,5);
  });
  it('cuts only what hangs into the way when the bed is to stay',()=>{
    const g=grid(),hole:GroundHole={x:0,z:0,yaw:0,hx:3,hz:2,roof:.5,floor:-.5},taken:number[]=[];const gone=openGround(g.index,g.positions,g.half,g.step,g.n,[hole],taken);
    /* the cut runs from x = -1 to x = 1 */expect(-area(at(g,groundRim(taken,g.positions,[hole])))).toBeCloseTo(gone*4.5-2*4,5);
  });
  it('keeps the front of the ground up, also between two holes',()=>{
    const g=grid(),holes:GroundHole[]=[{x:-2,z:0,yaw:.3,hx:1.5,hz:2},{x:2.5,z:.5,yaw:-.5,hx:1.4,hz:1.4}],taken:number[]=[];const gone=openGround(g.index,g.positions,g.half,g.step,g.n,holes,taken),corners=at(g,groundRim(taken,g.positions,holes));
    for(let i=0;i<corners.length;i+=3)expect(area(corners.slice(i,i+3))).toBeLessThan(1e-9);expect(-area(corners)).toBeCloseTo(gone*4.5-12-7.84,5);
  });
});
