// @ts-expect-error node types are not part of this project
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {brakePipe,CAB_PARTS,CABS,cabSway,DOOR_SLIDE,startSweep} from '../../../src/world/cabs';
import {STOCK,type EngineKind} from '../../../src/world/rollingStock';
import {cabPivots} from '../../../src/rendering/transport/trainStock';

const KINDS=Object.keys(CABS) as EngineKind[];
interface Gltf{nodes:{name?:string;mesh?:number;extras?:unknown}[]}
const built=JSON.parse(readFileSync('assets-qa/env-art/models-v21/trains_v21.json','utf8')) as Record<EngineKind,{pivots:Record<string,number[]>}>;
const pack=():Gltf=>{const b=readFileSync('public/assets/world-art/models-v21/trains_v21.glb');return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()) as Gltf;};

describe('cabs of the engines',()=>{
  it('every engine has a cab of its own with all moving parts in the model',()=>{
    expect(KINDS.sort()).toEqual((Object.keys(STOCK) as (keyof typeof STOCK)[]).filter(k=>STOCK[k].engine).sort());const names=pack().nodes.map(n=>n.name??'');
    for(const k of KINDS)for(const part of [...CAB_PARTS,'doorL','doorR','wiperL','wiperR'])expect(names.some(n=>n.startsWith(`${k}__lod0__`)&&n.endsWith(`__${part}`)),`${k} ${part}`).toBe(true);
    expect(new Set(KINDS.map(k=>JSON.stringify(CABS[k].dials))).size).toBe(KINDS.length);
  });
  it('pivots agree with the models',()=>{
    for(const k of KINDS)for(const [part,at] of Object.entries(cabPivots(k)))at.forEach((v,i)=>expect(v,`${k} ${part} ${'xyz'[i]}`).toBeCloseTo(built[k].pivots[part]![i]!,2));
    for(const k of KINDS)for(const d of CABS[k].dials)expect(Math.hypot(d.u,d.v)+d.r).toBeLessThan(.52);
  });
  it('a standing player fits through every doorway of a cab',()=>{
    for(const k of KINDS)for(const door of STOCK[k].doors.slice(0,2))for(const s of STOCK[k].solids){const x=door.side*(STOCK[k].width-.05),z=(door.from+door.to)/2;if(Math.abs(s.p[0]-x)<s.half[0]&&Math.abs(s.p[2]-z)<s.half[2]){const low=s.p[1]-s.half[1];expect(low>=door.y+1.9||s.p[1]+s.half[1]<=door.y+.01,`${k} ${low}`).toBe(true);}}
  });
  it('parts lie inside the walls and an open half door leaves its doorway free',()=>{
    for(const k of KINDS){const s=STOCK[k],cab=s.engine!.cab,at=cabPivots(k);for(const part of CAB_PARTS){const [x,y,z]=at[part]!;expect(Math.abs(x),`${k} ${part}`).toBeLessThan(s.width);expect(y).toBeGreaterThan(cab.floor);expect(z).toBeLessThan(cab.to);}
      const d=s.doors[0]!;expect(d.to-d.from-DOOR_SLIDE).toBeLessThan(.05);}
  });
  it('air leaves the pipe fast, comes back slowly and only with a running engine',()=>{
    let p=1;for(let i=0;i<60;i++)p=brakePipe(p,true,true,1/60);expect(p).toBeCloseTo(.32,5);expect(brakePipe(p,false,false,1)).toBe(p);const after=brakePipe(p,false,true,1);expect(after).toBeGreaterThan(p);expect(after).toBeLessThan(.6);expect(brakePipe(.99,false,true,5)).toBe(1);
  });
  it('needles sweep once at the start and rest at both ends',()=>{expect(startSweep(0)).toBe(0);expect(startSweep(1)).toBe(0);expect(startSweep(.5)).toBeCloseTo(1);});
  it('the eye never moves more than a few millimetres and rests in a parked, silent cab',()=>{
    for(const k of KINDS){const still=cabSway(CABS[k],12.3,0,0,0,0);expect(Math.abs(still.x)+Math.abs(still.y)+Math.abs(still.pitch)+Math.abs(still.roll)).toBeLessThan(1e-9);for(let t=0;t<40;t+=.037){const s=cabSway(CABS[k],t,40,1,1,9);expect(Math.abs(s.x)).toBeLessThan(.006);expect(Math.abs(s.y)).toBeLessThan(.006);expect(Math.abs(s.pitch)).toBeLessThanOrEqual(.007);expect(Math.abs(s.roll)).toBeLessThan(.003);}}
  });
});
