import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {LIGHTHOUSE,PETROL_STATION,POWER_PLACES,SUBSTATION,siteAnchor,siteSolids} from '../../../src/world/landmarkSites';
import {OUTPOSTS,onFoot,planOutposts} from '../../../src/world/outposts';
import {freshWaterDistance} from '../../../src/world/freshWater';
import {planTransport} from '../../../src/world/transport';
import {poiName} from '../../../src/crafting/craftingGuidance';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import {SUBSTATION_NEEDS,TANK,drawPetrol,lighthouseLit,restorePower,switchLighthouse,tankLeft} from '../../../src/survival/placePower';

function build(seed:number,revision:number){
  const t=new IslandTerrain(seed,5,11),layout=generateWorldLayout(t,t.spawn,[],seed,11),big=layout.pois.map(p=>({id:p.id,kind:p.kind,position:p.position})),fresh=t.fresh!;
  const out=planOutposts({halfSize:t.halfSize,heightAt:(x,z)=>t.heightAt(x,z),slopeAt:(x,z)=>t.slopeAt(x,z),biomeAt:(x,z)=>t.biomeAt(x,z),revision,wet:(x,z,m)=>freshWaterDistance(fresh,x,z)<=m},layout.pois.map(p=>p.position),layout.trails,t.spawn,seed);return{t,big,out,fresh};
}
describe('lighthouse, petrol station and substation',()=>{
  it('come with revision 12 on every island, within reach on foot, and move nothing older',()=>{
    for(const seed of [731942,4242,99,15]){
      const now=build(seed,12),before=build(seed,11),dry=onFoot(now.t,now.t.spawn);expect(now.out.filter(o=>!POWER_PLACES.includes(o.kind)&&o.kind!==18)).toEqual(before.out.filter(o=>o.kind!==18));
      for(const kind of POWER_PLACES){const at=now.out.find(o=>o.kind===kind);expect(at,`${seed} kind ${kind}`).toBeDefined();expect(dry(at!.position.x,at!.position.z),`${seed} reach ${kind}`).toBe(true);}
      const h=now.out.find(o=>o.kind===LIGHTHOUSE)!.position;let sea=0;for(let i=0;i<16;i++)if([60,90,120].some(d=>now.t.heightAt(h.x+Math.cos(i*Math.PI/8)*d,h.z+Math.sin(i*Math.PI/8)*d)<0))sea++;expect(sea,`${seed} sea around the lighthouse`).toBeGreaterThanOrEqual(5);
      const plan=planTransport({halfSize:now.t.halfSize,spawn:now.t.spawn,fresh:now.fresh,heightAt:(x,z)=>now.t.heightAt(x,z)},[...now.big,...now.out].map(p=>({id:p.id,kind:p.kind,x:p.position.x,z:p.position.z}))),petrol=now.out.find(o=>o.kind===PETROL_STATION)!.position;
      expect(Math.min(...plan.roads.flatMap(r=>r.points.map(p=>Math.hypot(p.x-petrol.x,p.z-petrol.z)))),`${seed} road to the petrol station`).toBeLessThan(45);
    }
  },60000);
  it('have names, notes, chests and something to work with',()=>{
    for(const kind of POWER_PLACES){const site={id:'x',kind,x:0,y:0,z:0,yaw:0};expect(poiName('cs',kind)).toBe(OUTPOSTS[kind]!.name[1]);for(const a of ['loot','cache','note'] as const)expect(siteAnchor(site,a),`${kind} ${a}`).not.toBeNull();expect(siteSolids(site).length).toBeGreaterThan(20);}
    expect(siteAnchor({id:'x',kind:SUBSTATION,x:0,y:0,z:0,yaw:0},'panel')).not.toBeNull();expect(siteAnchor({id:'x',kind:PETROL_STATION,x:0,y:0,z:0,yaw:0},'pump')).not.toBeNull();expect(siteAnchor({id:'x',kind:LIGHTHOUSE,x:0,y:0,z:0,yaw:0},'panel')).not.toBeNull();
  });
  it('get their power from the mended substation, and keep it in the save',()=>{
    const s=new GameSimulation(5,{x:0,y:5,z:0}).state,have=new Map<string,number>([['wiring',4],['machineParts',2]]),count=(i:string)=>have.get(i)??0,take=(i:string,n:number)=>have.set(i,count(i)-n);s.elapsed=100;
    expect(restorePower(s,count,take)).toBe(false);expect(count('wiring')).toBe(4);expect(switchLighthouse(s)).toBe(false);expect(drawPetrol(s,'p')).toBe(false);have.set('fuel',1);expect(restorePower(s,count,take)).toBe(true);for(const [i] of SUBSTATION_NEEDS)expect(count(i)).toBe(0);expect(restorePower(s,()=>99,take)).toBe(false);
    expect(switchLighthouse(s)).toBe(true);expect(lighthouseLit(s)).toBe(true);for(let i=0;i<TANK.FULL;i++)expect(drawPetrol(s,'p')).toBe(true);expect(drawPetrol(s,'p')).toBe(false);
    s.elapsed+=TANK.EVERY*1.5;expect(tankLeft(s,'p')).toBe(1);expect(drawPetrol(s,'p')).toBe(true);s.elapsed+=TANK.EVERY*.5;expect(tankLeft(s,'p')).toBe(1);s.elapsed+=TANK.EVERY*50;expect(tankLeft(s,'p')).toBe(TANK.FULL);
    expect(validateGameState(structuredClone(s))).toBe(true);const bad=structuredClone(s);bad.progression!.placePower!.tanks.p!.left=99;expect(validateGameState(bad)).toBe(false);
  });
});
