import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {freshLevelAt,freshWaterDistance,lakeEdge,mouthLevel,streamAt,tideAt} from '../../../src/world/freshWater';
import {drawnSeaAt,OCEAN_SQUARES,seaHeightAt} from '../../../src/world/oceanSurface';

const SIZE=4400,STORM={weather:1,storm:1,revision6:1};
/** The highest and lowest sea at a place within a few minutes of storm. */
const range=(x:number,z:number)=>{let low=9,high=-9;for(let clock=0;clock<240;clock+=4){const y=drawnSeaAt(x,z,SIZE,{clock,...STORM});low=Math.min(low,y);high=Math.max(high,y);}return{low,high};};
describe('levels of sea, rivers and lakes',()=>{
  it('the drawn sea meets the waves at the corners of its mesh and is flat between them',()=>{
    const cell=SIZE/OCEAN_SQUARES,sea={clock:77,...STORM};for(const [i,k] of [[0,0],[3,-7],[-12,5]] as const)expect(drawnSeaAt(i*cell,k*cell,SIZE,sea)).toBeCloseTo(seaHeightAt(i*cell,k*cell,sea),6);
    expect(drawnSeaAt(cell/2,0,SIZE,sea)).toBeCloseTo((seaHeightAt(0,0,sea)+seaHeightAt(cell,0,sea))/2,6);
  });
  for(const [seed,revision] of [[731942,10],[731942,11],[1,11],[42,11],[4242,11],[20260101,11]] as const)it(`island ${seed} of revision ${revision} keeps the sea out of its lakes and lets it into the mouths`,()=>{
    const t=new IslandTerrain(seed,5,revision),plan=t.fresh!;expect(plan.lakes.length).toBe(3);
    for(const l of plan.lakes){const {high,low}=range(l.x,l.z);for(let a=0;a<12;a++)for(const f of [0,.5,.9]){const x=l.x+Math.cos(a)*l.rx*f,z=l.z+Math.sin(a)*l.rz*f;if(lakeEdge(l,x,z)>0)continue;expect(tideAt(plan,x,z)).toBe(0);for(const sea of [low,high])expect(mouthLevel(freshLevelAt(plan,x,z)!,sea,0)).toBe(freshLevelAt(plan,x,z));}}
    for(const s of plan.streams.filter(s=>s.at(-1)!.level<-.3)){
      const end=s.at(-1)!;expect(tideAt(plan,end.x,end.z)).toBe(1);let before=0;
      for(let i=1;i<s.length;i++){const p=s[i]!,tide=tideAt(plan,p.x,p.z);expect(tide).toBeGreaterThanOrEqual(before-.06);before=tide;
        // The sea is not drawn where it could not stand on land; where it is alone, the river has its level.
        if(p.level>1.45)expect(tide).toBe(0);const {low,high}=range(p.x,p.z);for(const sea of [low,high]){const y=mouthLevel(p.level,sea,tide);if(tide>=1)expect(y).toBeCloseTo(sea,6);if(tide<.8)expect(y).toBeCloseTo(Math.max(p.level,sea),6);}}
    }
  },30000);
  for(const seed of [731942,1,42,4242])it(`island ${seed} has even banks: the waterline of the ground follows the plan`,()=>{
    // Distance between the planned edge and the place where the ground crosses the level, along the banks of the lakes.
    const off=(revision:10|11)=>{const t=new IslandTerrain(seed,5,revision),list:number[]=[];for(const l of t.fresh!.lakes)for(let a=0;a<240;a++){const c=Math.cos(a*Math.PI/120),s=Math.sin(a*Math.PI/120);let r=l.rx*.6;while(r<60&&t.heightAt(l.x+c*r,l.z+s*r)<l.level)r+=.1;const x=l.x+c*r,z=l.z+s*r;if(t.fresh!.streams.some(q=>streamAt(q,x,z).edge<9))continue;const e=lakeEdge(l,x,z);/* The ray left through the outflow. */if(e<5)list.push(e);}const mean=list.reduce((n,v)=>n+v,0)/list.length;return Math.sqrt(list.reduce((n,v)=>n+(v-mean)**2,0)/list.length);};
    const old=off(10),now=off(11);console.log(seed,'waterline deviation m',old.toFixed(3),now.toFixed(3));expect(now).toBeLessThan(.16);expect(now).toBeLessThan(old*.6);
  },30000);
  it('rivers of revision 11 stay in their beds, with water in the middle and dry banks',()=>{
    for(const seed of [731942,1,42,99,20260101,7,4242]){const t=new IslandTerrain(seed,5,11),plan=t.fresh!;expect(plan.streams.length).toBeGreaterThanOrEqual(3);let dry=0,open=0,n=0;
      for(const s of plan.streams)for(let i=1;i<s.length-1;i++){const a=s[i-1]!,b=s[i]!;if(b.level<.3)continue;n++;if(t.heightAt(b.x,b.z)>b.level-.2)dry++;const l=Math.hypot(b.x-a.x,b.z-a.z)||1;for(const side of [-1,1]){const x=b.x-(b.z-a.z)/l*side*(b.half+3.4),z=b.z+(b.x-a.x)/l*side*(b.half+3.4);if(freshWaterDistance(plan,x,z)>2.6&&t.heightAt(x,z)<b.level+.15)open++;}}
      expect(dry/n,`${seed} dry`).toBeLessThan(.02);expect(open/n,`${seed} open`).toBeLessThan(.04);}
  },30000);
});
