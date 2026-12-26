import {describe,expect,it} from 'vitest';
import {gradientNoise} from '../../../src/terrain/relief';
import {IslandTerrain} from '../../../src/terrain/island';

/** The noise as it was written first, without remembered slopes. */
function plain(n:IslandTerrain['noise'],x:number,z:number):number{
  const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,u=fx*fx*fx*(fx*(fx*6-15)+10),v=fz*fz*fz*(fz*(fz*6-15)+10);
  const dot=(i:number,j:number)=>{const a=n.hash(ix+i,iz+j)*Math.PI*2;return Math.cos(a)*(fx-i)+Math.sin(a)*(fz-j);};
  const top=dot(0,0)*(1-u)+dot(1,0)*u,bottom=dot(0,1)*(1-u)+dot(1,1)*u;return (top*(1-v)+bottom*v)*1.45;
}
describe('remembered slopes of the relief',()=>{
  it('give exactly the same ground, also when two islands take turns',()=>{
    const a=new IslandTerrain(731942,5,9).noise,b=new IslandTerrain(4021,5,9).noise;
    for(let k=0;k<20000;k++){const n=k%7<4?a:b,x=Math.sin(k*12.9898)*(k%3?40:900),z=Math.cos(k*78.233)*(k%5?60:700);expect(gradientNoise(n,x,z)).toBe(plain(n,x,z));}
  });
});
