import {beforeAll,describe,expect,it} from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {PhysicsWorld} from '../../../src/physics/PhysicsWorld';
import {validateGameState} from '../../../src/save/storage';
import {CARGO,callCargo,cargoCrateId,cargoWay,hurryCargo,isCargoCrate,startCargoLock,updateCargo,validCargo,type CargoHost,type CargoNews} from '../../../src/survival/cargoShip';
import {ensureProgression} from '../../../src/survival/progression';
import {createStation} from '../../../src/survival/stations';
import {IslandTerrain} from '../../../src/terrain/island';
import {planLabs} from '../../../src/world/labPlan';
import {CARGO_SHIP,siteAnchor,siteSolids,type LandmarkSite} from '../../../src/world/landmarkSites';
import {planLargeRig,planRig} from '../../../src/world/rigPlan';
import {OCEAN_HALF} from '../../../src/world/seaFloor';
import {planBerth,SHIP,shipLocal,shipWorld,type ShipBerth} from '../../../src/world/shipLane';

const BERTH:ShipBerth={x:900,z:-120,yaw:.7,shore:{x:760,y:1.2,z:-100}};
const host=(more:Partial<CargoHost>={}):CargoHost=>({berth:BERTH,free:true,calm:true,crates:['crate0','crate1','safe'].map((name,i)=>({name,x:BERTH.x+i,y:4.4,z:BERTH.z,yaw:0})),...more});
const world=()=>{const s=new GameSimulation(42,{x:0,y:5,z:0}).state;s.worldGeneration=5;s.elapsed=CARGO.FIRST;ensureProgression(s).cargoShip={sequence:0,stage:'wait',nextAt:s.elapsed};return s;};
const run=(s:ReturnType<typeof world>,seconds:number,h=host(),step=.5)=>{const news:CargoNews[]=[];for(let i=0;i<seconds/step;i++){s.elapsed+=step;const n=updateCargo(s,h,step);if(n)news.push(n);}return news;};
describe('the berth of the freighter',()=>{
  for(const seed of [42,99,1234,4242,731942,314159,5,20261,77,900913])it(`has deep water and a clear lane on seed ${seed}`,()=>{
    const t=new IslandTerrain(seed,5,15),heightAt=(x:number,z:number)=>t.heightAt(x,z),{labs}=planLabs({seed,half:t.halfSize,heightAt,start:t.spawn,busy:[]}),ground={seed,half:t.halfSize,heightAt,labs,busy:[],start:t.spawn},small=planRig(ground),large=planLargeRig({...ground,half:OCEAN_HALF},small),rigs=[small,large].filter(r=>!!r);
    const sea={seed,half:OCEAN_HALF,land:t.halfSize,heightAt,labs,rigs,busy:[],start:t.spawn},b=planBerth(sea);expect(b).not.toBeNull();const at=b!;
    for(let s=-46;s<=46;s+=2)for(const w of [-9,0,9]){const p=shipWorld(at,w,s);expect(heightAt(p.x,p.z)).toBeLessThan(-SHIP.DRAFT-1);}
    for(let s=-SHIP.RUN;s<=SHIP.RUN;s+=6){const p=shipWorld(at,0,s);if(Math.abs(p.x)<OCEAN_HALF&&Math.abs(p.z)<OCEAN_HALF)expect(heightAt(p.x,p.z)).toBeLessThan(-SHIP.DRAFT);}
    expect(rigs.every(r=>Math.hypot(r.x-at.x,r.z-at.z)>=SHIP.RIGS)).toBe(true);expect(labs.every(l=>Math.hypot(l.x-at.x,l.z-at.z)>=SHIP.LABS)).toBe(true);expect(at.shore.y).toBeGreaterThan(.5);expect(planBerth(sea)).toEqual(at);
  });
  it('turns points to the hull and back',()=>{const p=shipWorld(BERTH,3,-20),l=shipLocal(BERTH,p);expect(l.x).toBeCloseTo(3);expect(l.z).toBeCloseTo(-20);});
});
describe('the call of the freighter',()=>{
  it('comes, lies at anchor, warns, leaves and rests',()=>{
    const s=world(),news=run(s,CARGO.SAIL+CARGO.STAY+CARGO.LEAVE+5);expect(news).toEqual(['coming','anchored','warn','warn','warn','leaving','gone']);const e=s.progression!.cargoShip!;expect(e.stage).toBe('wait');expect(e.nextAt!-s.elapsed).toBeGreaterThan(CARGO.REST-20);expect(ensureProgression(s).stations.some(x=>isCargoCrate(x.id))).toBe(false);
  });
  it('can be hurried to the berth and sent off from the console',()=>{const s=world();expect(hurryCargo(s,'dock')).toBe(false);callCargo(s);expect(hurryCargo(s,'leave')).toBe(false);expect(hurryCargo(s,'dock')).toBe(true);expect(run(s,13)).toEqual(['anchored']);expect(hurryCargo(s,'leave')).toBe(true);expect(run(s,2)).toEqual(['leaving']);});
  it('moves without a jump and ends at the berth',()=>{const s=world();callCargo(s);let last=cargoWay(s.progression!.cargoShip)!;expect(last).toBeCloseTo(-SHIP.RUN);while(s.progression!.cargoShip!.stage==='coming'){updateCargo(s,host(),1/60);const way=cargoWay(s.progression!.cargoShip)!;expect(way).toBeGreaterThanOrEqual(last);expect(way-last).toBeLessThan(.3);last=way;}expect(last).toBe(0);});
  it('waits for whoever is in its way, though not for ever',()=>{const s=world();callCargo(s);const h=host({free:false});run(s,CARGO.PATIENCE-1,h);expect(s.progression!.cargoShip!.t).toBe(0);run(s,10,h);expect(s.progression!.cargoShip!.t).toBeGreaterThan(5);});
  it('does not sail in a storm',()=>{const s=world();expect(run(s,60,host({calm:false}))).toEqual([]);expect(s.progression!.cargoShip!.stage).toBe('wait');});
  it('opens the chest once, three minutes after somebody starts its clock',()=>{
    const s=world();expect(startCargoLock(s)).toBe(false);callCargo(s);run(s,CARGO.SAIL+1);expect(startCargoLock(s)).toBe(true);expect(startCargoLock(s)).toBe(false);const id=cargoCrateId(1,'safe'),has=()=>ensureProgression(s).stations.some(x=>x.id===id);run(s,CARGO.LOCK-2);expect(has()).toBe(false);expect(run(s,4)).toEqual(['open']);expect(has()).toBe(true);expect(startCargoLock(s)).toBe(false);
  });
  it('has the same goods for the same call and never fills an emptied crate again',()=>{
    const goods=()=>{const s=world();callCargo(s);run(s,CARGO.SAIL+1);return{s,list:JSON.stringify(ensureProgression(s).stations.filter(x=>isCargoCrate(x.id)))};},a=goods(),b=goods();expect(a.list).toBe(b.list);const p=ensureProgression(a.s);p.stations=p.stations.filter(x=>x.id!==cargoCrateId(1,'crate0'));run(a.s,200);expect(ensureProgression(a.s).stations.some(x=>x.id===cargoCrateId(1,'crate0'))).toBe(false);
  });
});
describe('the freighter in a save',()=>{
  const none=new Set<string>();
  it('survives a real save in every stage and is missing from old ones',()=>{
    const s=world();const sound=()=>{const copy:unknown=JSON.parse(JSON.stringify(s));return validateGameState(copy)?copy:null;};{const {cargoShip:_,...old}=s.progression!;expect(validateGameState({...structuredClone(s),progression:old})).toBe(true);}expect(sound()).toBeTruthy();for(const seconds of [1,CARGO.SAIL,CARGO.STAY,CARGO.LEAVE]){run(s,seconds);const back=sound();expect(back,s.progression!.cargoShip!.stage).toBeTruthy();expect(back!.progression!.cargoShip).toEqual(s.progression!.cargoShip);}
  });
  it('still saves an island that is full of its own crates',()=>{const s=world(),p=ensureProgression(s);for(let i=0;i<64;i++)p.stations.push(createStation(`loot-${i}`,'loot',{x:i,y:4,z:0},0));callCargo(s);run(s,CARGO.SAIL+1);startCargoLock(s);run(s,CARGO.LOCK+1);expect(p.stations.length).toBeGreaterThan(65);expect(validateGameState(JSON.parse(JSON.stringify(s)))).toBe(true);});
  it('refuses broken fields and crates without a ship',()=>{
    expect(validCargo(undefined,none)).toBe(true);expect(validCargo(undefined,new Set([cargoCrateId(1,'crate0')]))).toBe(false);expect(validCargo({sequence:1,stage:'wait',nextAt:5},none)).toBe(true);
    for(const bad of [null,[],{},{sequence:-1,stage:'wait',nextAt:5},{sequence:1,stage:'sunk',t:1},{sequence:1,stage:'coming',t:NaN},{sequence:1,stage:'coming',t:1,lock:5},{sequence:1,stage:'anchored',t:1,lock:CARGO.LOCK+1},{sequence:1,stage:'wait'}])expect(validCargo(bad,none),JSON.stringify(bad)).toBe(false);
    expect(validCargo({sequence:2,stage:'anchored',t:4},new Set([cargoCrateId(2,'crate0')]))).toBe(true);expect(validCargo({sequence:2,stage:'anchored',t:4},new Set([cargoCrateId(1,'crate0')]))).toBe(false);
  });
});
describe('the decks of the freighter',()=>{
  beforeAll(async()=>{await RAPIER.init();});
  it('can be walked from the water to the bridge with the real physics, and every crate lies on a deck',()=>{
    const site:LandmarkSite={id:'ship',kind:CARGO_SHIP,x:0,y:0,z:0,yaw:0},soil=new THREE.PlaneGeometry(400,400,4,4);soil.rotateX(-Math.PI/2);soil.translate(0,-20,0);const physics=new PhysicsWorld(soil,[],{x:0,y:30,z:0});physics.setStructure('ship',siteSolids(site));physics.teleport({x:0,y:30,z:0});
    for(const name of ['crate0','crate1','crate2','crate3','crate4','crate5','crate6','safe'] as const){const a=siteAnchor(site,name)!;expect(a,name).not.toBeNull();const floor=physics.floorBelow({x:a.x,y:a.lift+.6,z:a.z},3);expect(floor,name).not.toBeNull();expect(Math.abs(floor!-a.lift),name).toBeLessThan(name==='safe'?.7:.12);expect(physics.insideSolid({x:a.x,y:a.lift+.05,z:a.z}),name).toBe(false);}
    const walk=(x:number,z:number)=>{for(let i=0;i<900;i++){const p=physics.position(),dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<.25)return;const k=Math.min(1,3.2/60/d);physics.move({x:dx*k,y:-.05,z:dz*k});}const p=physics.position();throw new Error(`stuck at ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)} on the way to ${x} ${z}`);};
    for(const side of [-1,1]){physics.teleport({x:side*8.06,y:-.6,z:-13});for(const [x,z] of [[side*8.06,-5],[side*7,-4.8],[side*5.7,-6],[side*5.7,-26],[6,-28.5],[6,-34.9],[6,-36.5],[6.1,-41.7],[-6,-41.7],[-6,-40.2],[-6,-35.6],[-5.7,-34],[-3.5,-34],[1.5,-34.6]] as const)walk(x,z);expect(Math.abs(physics.position().y-10)).toBeLessThan(.12);}
    physics.teleport({x:5.7,y:4.5,z:-6});for(const [x,z] of [[5.7,27],[3,27.6],[3,32.5],[0,38.5]] as const)walk(x,z);expect(Math.abs(physics.position().y-6.8)).toBeLessThan(.12);physics.dispose();
  });
  it('leaves the stations of the player alone',()=>{const s=world();ensureProgression(s).stations.push(createStation('station-1','storage',{x:0,y:4,z:0},0));callCargo(s);run(s,CARGO.SAIL+CARGO.STAY+3);expect(ensureProgression(s).stations.map(x=>x.id)).toContain('station-1');});
});
