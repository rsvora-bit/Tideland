// @ts-expect-error Node types are not part of the project.
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {CROPS,CROP_IDS,GARDEN,harvestOf,isRipe,newGarden,plotAt,plotCount,pour,sow,stageOf,tickGarden,tickGardens,validGarden,wildSeed} from '../../../src/survival/garden';
import {createStation,validateStations} from '../../../src/survival/stations';
import {GATHERING} from '../../../src/config/gameplay';
import {DRINK} from '../../../src/survival/rainCollectors';

const open={roof:false,frost:false},at={x:0,y:0,z:0};
describe('the garden',()=>{
  it('ripens a watered plant in the time of its crop',()=>{
    for(const id of CROP_IDS){const g=newGarden('smallPlanter');sow(g,0,id);for(let t=0;t<CROPS[id].seconds-5;t+=5){g.water=1;tickGarden(g,5,0,open);}expect(isRipe(g.plots[0]!),id).toBe(false);g.water=1;tickGarden(g,11,0,open);expect(isRipe(g.plots[0]!),id).toBe(true);expect(stageOf(g.plots[0]!.growth)).toBe(3);}
  });
  it('gives the same after one long step as after many short ones',()=>{
    const a=newGarden('planterBox'),b=newGarden('planterBox');for(const g of [a,b]){g.water=.4;sow(g,0,'flax');sow(g,4,'herbs');}
    tickGarden(a,1100,0,open);for(let i=0;i<1100;i++)tickGarden(b,1,0,open);
    expect(a.water).toBeCloseTo(b.water,5);expect(a.plots[0]!.growth).toBeCloseTo(b.plots[0]!.growth,2);expect(a.plots[4]!.health).toBeCloseTo(b.plots[4]!.health,2);
  });
  it('stops a dry plant and weakens it without killing it',()=>{
    const g=newGarden('smallPlanter');sow(g,1,'berries');tickGarden(g,1e6,0,open);expect(g.plots[1]).toEqual({crop:'berries',growth:0,health:GARDEN.WEAK});expect(harvestOf({...g.plots[1]!,growth:1})[0]!.count).toBeGreaterThan(0);
    g.water=1;tickGarden(g,GARDEN.RECOVER,0,open);expect(g.plots[1]!.health).toBe(1);
  });
  it('rests in frost, and a roof keeps the rain out',()=>{
    const g=newGarden('smallPlanter');g.water=.5;sow(g,0,'herbs');tickGarden(g,600,0,{roof:false,frost:true});expect(g).toMatchObject({water:.5,plots:[{growth:0,health:1},null,null]});
    tickGarden(g,60,1,{roof:true,frost:true});expect(g.water).toBe(.5);tickGarden(g,60,1,open);expect(g.water).toBeGreaterThan(.6);
  });
  it('ignores a clock that jumps or stands',()=>{const g=newGarden('smallPlanter');g.water=1;sow(g,0,'herbs');for(const dt of [0,-5,NaN,Infinity])tickGarden(g,dt,0,open);expect(g.plots[0]!.growth).toBe(0);expect(g.water).toBe(1);});
  it('is watered by a rain collector nearby, and only by one with water',()=>{
    const bed=createStation('bed','planterBox',at,0),near=createStation('near','rainCollector',{x:4,y:0,z:0},0),far=createStation('far','rainCollector',{x:20,y:0,z:0},0);sow(bed.garden!,0,'flax');near.level=DRINK;far.level=1;
    tickGardens([bed,near,far],1,0,()=>open);expect(near.level).toBeCloseTo(0);expect(bed.garden!.water).toBeCloseTo(GARDEN.POUR,2);bed.garden!.water=0;tickGardens([bed,near,far],1,0,()=>open);expect(far.level).toBe(1);expect(bed.garden!.water).toBe(0);
  });
  it('takes three pours, then no more',()=>{const g=newGarden('planterBox');expect(pour(g,9)).toBe(3);expect(pour(g,9)).toBe(0);});
  it('gives twice a wild plant and the seed back, less from a weak one',()=>{
    for(const [id,kind] of [['berries','berries'],['herbs','herbs'],['flax','fiber']] as const)expect(CROPS[id].amount).toBe(GATHERING[kind].amount*2);
    expect(harvestOf({crop:'herbs',growth:1,health:1})).toEqual([{itemId:'herbs',count:6},{itemId:'herbSeeds',count:2}]);expect(harvestOf({crop:'herbs',growth:1,health:.35})).toEqual([{itemId:'herbs',count:2},{itemId:'herbSeeds',count:1}]);
  });
  it('finds seeds in about one wild plant of four, the same on a second look',()=>{
    let found=0;for(let i=0;i<4000;i++){const node={id:`plant-${i}`,kind:'berries' as const};if(wildSeed(node,50))found++;expect(wildSeed(node,50)).toBe(wildSeed(node,51));}expect(found/4000).toBeGreaterThan(.21);expect(found/4000).toBeLessThan(.29);expect(wildSeed({id:'a',kind:'tree'},0)).toBeNull();
  });
  it('is saved with its station, and damaged data are refused',()=>{
    const s=createStation('bed','planterBox',at,0);sow(s.garden!,8,'flax');const copy=JSON.parse(JSON.stringify(s));expect(validateStations([copy])).toBe(true);
    for(const garden of [{water:2,plots:s.garden!.plots},{water:0,plots:[null]},{water:0,plots:Array(9).fill({crop:'constructor',growth:0,health:1})},{water:0,plots:Array(9).fill({crop:'flax',growth:NaN,health:1})},null])expect(validateStations([{...copy,garden}])).toBe(false);
    expect(validGarden('storage',newGarden('planterBox'))).toBe(false);expect(validateStations([{...copy,garden:undefined}])).toBe(true);
  });
  it('has a model for every plot, crop and stage',()=>{
    const b=readFileSync('public/assets/world-art/models-v22/garden_v22.glb'),names=(JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()).nodes as {name:string}[]).map(n=>n.name);
    for(const id of ['Berries','Herbs','Flax'])for(let stage=1;stage<=GARDEN.STAGES;stage++)for(let lod=0;lod<3;lod++)expect(names.some(n=>n.startsWith(`crop${id}${stage}__lod${lod}__`)),`${id} ${stage} ${lod}`).toBe(true);
    for(const kind of ['planterBox','smallPlanter'] as const)for(let i=0;i<plotCount(kind);i++){const p=plotAt(kind,i);expect(Math.abs(p.x)+.26).toBeLessThan(.9);expect(Math.abs(p.z)+.26).toBeLessThan(.9);}
  });
});
