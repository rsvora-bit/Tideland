import {RECIPES} from '../../../src/crafting/recipes';
import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {drawnSeaAt,oceanSizeFor} from '../../../src/world/oceanSurface';
import {ITEMS} from '../../../src/items/definitions';
import {CRAFT,CRAFT_KINDS,CRAFT_MOST,CRAFT_SPOTS,DEEPEST,REST,RENEW,craftSpeed,newCraftMemory,planCraft,renewCraft,spawnCraft,stepCraft,still,validCraft,type Craft,type CraftKind,type CraftWater} from '../../../src/world/craft';

const DT=1/60,isItem=(id:string)=>id in ITEMS;
const boat=(kind:CraftKind,part:Partial<Craft>={}):Craft=>({id:'craft-1',kind,x:0,y:0,z:0,yaw:0,fuel:CRAFT[kind].tank,hull:100,cargo:{},...part});
const calm=(depth=30):CraftWater=>({level:()=>0,bed:()=>-depth,blocked:()=>false});
const run=(c:Craft,w:CraftWater,seconds:number,input=REST,m=still())=>{let bump=0;for(let i=0;i<seconds*60;i++)bump=Math.max(bump,stepCraft(c,m,input,w,DT).bump);return{m,bump};};

describe('boats and the submarine',()=>{
  for(const kind of CRAFT_KINDS){
    it(`${kind} lies still on calm water`,()=>{const c=boat(kind,{y:.3});run(c,calm(),8);const a={...c};run(c,calm(),4);expect(Math.abs(c.y)).toBeLessThan(.02);expect(Math.hypot(c.x-a.x,c.y-a.y,c.z-a.z)).toBeLessThan(1e-4);expect(c.yaw).toBe(a.yaw);});
    it(`${kind} gathers way, reaches its speed, stops and goes astern`,()=>{const c=boat(kind),m=still(),go={drive:1,steer:0,rise:0,paddle:true};run(c,calm(),.5,go,m);const early=craftSpeed(c,m);run(c,calm(),30,go,m);const full=craftSpeed(c,m);expect(early).toBeLessThan(full*.45);expect(full).toBeGreaterThan(CRAFT[kind].top*.8);expect(full).toBeLessThanOrEqual(CRAFT[kind].top*1.01);run(c,calm(),40,REST,m);expect(Math.abs(craftSpeed(c,m))).toBeLessThan(.12);run(c,calm(),12,{...go,drive:-1},m);expect(craftSpeed(c,m)).toBeLessThan(-.3);expect(-craftSpeed(c,m)).toBeLessThan(full*.8);});
    it(`${kind} turns to the side it is steered`,()=>{const c=boat(kind);run(c,calm(),2,{drive:1,steer:1,rise:0,paddle:true});expect(c.yaw).toBeLessThan(-.1);});
    it(`${kind} never enters the ground`,()=>{const s=CRAFT[kind],w:CraftWater={level:()=>0,bed:(_x,z)=>Math.min(3,-8-z*.25),blocked:()=>false},c=boat(kind,{z:20}),m=still();for(let i=0;i<60*60;i++){stepCraft(c,m,{drive:1,steer:0,rise:0,paddle:true},w,DT);for(const k of [-.8,0,.8])expect(c.y-s.draft-w.bed(0,c.z-s.half*k)).toBeGreaterThan(-.03);}run(c,w,20,{drive:-1,steer:0,rise:0,paddle:true},m);expect(c.z).toBeGreaterThan(-40);});
  }
  it('stops at a wall, slides along it and reports the blow',()=>{const w:CraftWater={...calm(),blocked:(_c,_x,_y,z)=>z<-40},c=boat('speedBoat'),{bump}=run(c,w,12,{drive:1,steer:0,rise:0});expect(c.z).toBeGreaterThanOrEqual(-40);expect(bump).toBeGreaterThan(5);const d=boat('motorBoat',{yaw:-.9});run(d,w,14,{drive:1,steer:0,rise:0});expect(d.x).toBeGreaterThan(20);});
  it('burns fuel only while it works and stops without it',()=>{const c=boat('motorBoat',{fuel:.05});run(c,calm(),20);expect(c.fuel).toBe(.05);const m=still();run(c,calm(),30,{drive:1,steer:0,rise:0},m);expect(c.fuel).toBe(0);run(c,calm(),40,{drive:1,steer:0,rise:0},m);expect(Math.abs(craftSpeed(c,m))).toBeLessThan(.1);});
  it('carries cargo lower and slower',()=>{const a=boat('motorBoat'),b=boat('motorBoat',{cargo:{wood:600}}),w=calm();run(a,w,3,{drive:1,steer:0,rise:0});run(b,w,3,{drive:1,steer:0,rise:0});expect(b.y).toBeLessThan(a.y-.05);expect(b.z).toBeGreaterThan(a.z+1);});
  it('dives, holds its depth, keeps the limit and comes up by itself without fuel',()=>{const c=boat('submarine'),m=still(),w=calm(90);run(c,w,8,{drive:0,steer:0,rise:-1},m);expect(c.y).toBeLessThan(-5);run(c,w,3,REST,m);const y=c.y;run(c,w,10,REST,m);expect(Math.abs(c.y-y)).toBeLessThan(.02);run(c,w,80,{drive:0,steer:0,rise:-1},m);expect(c.y).toBeGreaterThan(-DEEPEST-1);c.fuel=0;run(c,w,120,REST,m);expect(Math.abs(c.y)).toBeLessThan(.1);});
  it('does not shake at rest in a storm',()=>{const sea={clock:0,weather:1,storm:1,revision6:1},size=oceanSizeFor(1500),w:CraftWater={level:(x,z)=>drawnSeaAt(x,z,size,sea),bed:()=>-30,blocked:()=>false};for(const kind of CRAFT_KINDS){const c=boat(kind,{y:drawnSeaAt(0,0,size,sea)}),m=still();let was=0,jerk=0;for(let i=0;i<1800;i++){sea.clock=i*DT;stepCraft(c,m,REST,w,DT);if(i>240)jerk=Math.max(jerk,Math.abs(m.vy-was)/DT);was=m.vy;}expect(jerk).toBeLessThan(1.2);expect(Math.abs(c.y-drawnSeaAt(c.x,c.z,size,sea))).toBeLessThan(.25);}});
});
describe('landings of the craft',()=>{
  for(const seed of [42,99,1234,4242,731942,314159])it(`finds safe water for seed ${seed}`,()=>{
    const t=new IslandTerrain(seed,5,13),fresh=(x:number,z:number)=>{const f=t.fresh as unknown as {surfaceAt?(x:number,z:number,sea:number):number|null}|undefined;const y=f?.surfaceAt?.(x,z,-.12);return typeof y==='number'&&y>-.1;},g={seed,half:t.halfSize,heightAt:(x:number,z:number)=>t.heightAt(x,z),fresh,busy:[],landings:[],start:t.spawn},spots=planCraft(g);
    expect(planCraft(g)).toEqual(spots);for(const k of CRAFT_KINDS)expect(spots.filter(s=>s.kind===k).length,k).toBe(CRAFT_SPOTS[k]);
    for(const s of spots){expect(-t.heightAt(s.x,s.z)).toBeGreaterThan(CRAFT[s.kind].draft+.4);const c=boat(s.kind,{x:s.x,z:s.z,yaw:s.yaw}),m=still(),w:CraftWater={level:()=>-.12,bed:(x,z)=>t.heightAt(x,z),blocked:()=>false};run(c,w,25,{drive:1,steer:0,rise:0,paddle:true},m);expect(Math.hypot(c.x-s.x,c.z-s.z),`${s.kind} ${s.id}`).toBeGreaterThan(CRAFT[s.kind].top*12);}
  });
  it('fills a landing once and again only long after its craft was taken away',()=>{const spots=[{id:0,kind:'kayak' as const,x:0,z:0,yaw:0}],m=newCraftMemory(),far={x:500,z:0};expect(renewCraft(m,spots,0,{x:0,z:0},0)).toHaveLength(1);expect(renewCraft(m,spots,1e6,far,0)).toHaveLength(0);m.list[0]!.x=300;expect(renewCraft(m,spots,1e6+60,far,0)).toHaveLength(0);expect(renewCraft(m,spots,1e6+RENEW.SECONDS+1,{x:20,z:0},0)).toHaveLength(0);expect(renewCraft(m,spots,1e6+RENEW.SECONDS+1,far,0)).toHaveLength(1);for(let i=0;i<40;i++)spawnCraft(m,'kayak',{x:i,y:0,z:900,yaw:0},0);expect(m.list.length).toBe(CRAFT_MOST);});
  it('survives a save and refuses a broken one',()=>{const m=newCraftMemory();spawnCraft(m,'motorBoat',{x:1,y:0,z:2,yaw:1},5);m.list[0]!.cargo={wood:20};const copy=JSON.parse(JSON.stringify(m)) as typeof m;expect(validCraft(copy,isItem)).toBe(true);expect(copy).toEqual(m);for(const bad of [{x:NaN},{fuel:99},{kind:'raft'},{cargo:{wood:9999}},{cargo:{nothing:1}},{id:'x'}])expect(validCraft({...copy,list:[{...copy.list[0],...bad}]},isItem)).toBe(false);});
});

describe('boat items',()=>{
  it('a paddle needs no bench, a folding kayak needs the field workshop',()=>{
    expect(RECIPES.paddle?.resultItemId).toBe('paddle');expect(RECIPES.paddle?.requiredWorkbenchLevel).toBeUndefined();
    expect(RECIPES.folding_kayak).toMatchObject({resultItemId:'foldingKayak',requiredWorkbenchLevel:1,requiredTech:'fieldWorkshop'});
    expect(ITEMS.foldingKayak.maxStack).toBe(1);expect(ITEMS.paddle.maxStack).toBe(1);
  });
});
