import {describe,expect,it,vi} from 'vitest';
import {createWildlifePopulation,wildlifeDefinition,wildlifeFeathers,wildlifeShape,wildlifeYield,type WildlifeActor,type WildlifeSpawnContext,type WildlifeSpecies} from '../../../src/combat/wildlife';
import {CROCODILE,SHARK,tickOwnWay,VIPER,type FaunaGround} from '../../../src/combat/fauna/behaviour';
import {blowTime,turnTowards} from '../../../src/combat/fauna/pose';
import {turretEnemy} from '../../../src/survival/defence';
import {deathCauseText} from '../../../src/survival/deathCause';
import {GameSimulation} from '../../../src/simulation/GameSimulation';

// The sea begins at x = -400; the north is snow, the east dry, the shore marsh.
const height=(x:number,z:number)=>x<-400?Math.max(-22,(x+400)*.3):x<-380?.6:z>250?44:12,biome=(x:number,z:number)=>x<-370?'WETLAND / MARSH':z>250?'SNOW / ALPINE':x>200?'ARID':'TEMPERATE GRASSLAND';
const base:WildlifeSpawnContext={seed:731942,generation:5,spawn:{x:0,y:3,z:0},halfSize:800,heightAt:height,biomeAt:biome,temperatureAt:()=>.6,moistureAt:()=>.5,slopeAt:()=>.1,seaSites:[{x:-620,z:0},{x:-560,z:300}]};
const make=(extra:Partial<WildlifeSpawnContext>={})=>createWildlifePopulation({...base,fauna:'all',...extra}),of=(actors:WildlifeActor[],species:WildlifeSpecies)=>actors.filter(actor=>actor.species===species);
const land:FaunaGround={heightAt:()=>3,surfaceAt:()=>-1e3,swimming:()=>false},sea:FaunaGround={heightAt:()=>-20,surfaceAt:()=>0,swimming:()=>true};
const only=(species:WildlifeSpecies)=>of(make(),species)[0]!;
const run=(a:WildlifeActor,player:{x:number;y:number;z:number},ground:FaunaGround,seconds:number,strike=vi.fn())=>{for(let t=0;t<seconds;t+=1/30)tickOwnWay(a,1/30,player,ground,strike,true);return strike;};

describe('animals of v0.22',()=>{
  it('join every island without moving anybody, and keep away from what is built',()=>{
    const before=make({fauna:'varied-with-bears'}),all=make();for(const species of ['polarBear','snake','crocodile','shark'] as const){expect(of(before,species),species).toHaveLength(0);expect(of(all,species).length,species).toBeGreaterThan(0);}
    expect(of(before,'chicken').length).toBeGreaterThan(3);for(const a of before)expect(all.find(b=>b.id===a.id)?.home).toEqual(a.home);expect(new Set(all.map(a=>a.id)).size).toBe(all.length);expect(all.map(a=>a.id)).toEqual(make().map(a=>a.id));
    const croc=of(all,'crocodile')[0]!,built=make({homes:[croc.home]});expect(built.some(a=>a.id===croc.id)).toBe(false);expect(built.filter(a=>a.species==='snake').map(a=>a.id)).toEqual(of(all,'snake').map(a=>a.id));expect(of(all,'shark').length).toBeLessThanOrEqual(4);expect(of(all,'crocodile').length).toBeLessThanOrEqual(4);expect(of(all,'polarBear').length).toBeLessThanOrEqual(2);
  });
  it('live where they belong',()=>{const all=make();for(const a of of(all,'polarBear'))expect(biome(a.home.x,a.home.z)).toContain('SNOW');for(const a of of(all,'crocodile'))expect(a.home.y).toBeLessThan(3.2);for(const a of of(all,'shark')){expect(height(a.home.x,a.home.z)).toBeLessThan(-7);expect(a.home.y).toBeLessThan(-.7);}});
  it('are remembered as killed or wounded',()=>{const shark=only('shark'),again=make({nodeChanges:{[shark.id]:0},keepDefeated:true});expect(again.find(a=>a.id===shark.id)?.state).toBe('dead');expect(make({nodeChanges:{[shark.id]:50}}).find(a=>a.id===shark.id)?.health).toBe(50);});
  it('lets a viper warn first, spares who steps back and poisons who stays',()=>{
    const a=only('snake'),p={x:a.position.x+1.5,y:a.position.y,z:a.position.z},strike=run(a,p,land,VIPER.WARNING*.9);expect(a.state).toBe('warn');expect(strike).not.toHaveBeenCalled();
    run(a,{...p,x:p.x+8},land,5,strike);expect(strike).not.toHaveBeenCalled();expect(a.state).toBe('wander');
    const b=only('snake');run(b,{...p},land,VIPER.WARNING+1,strike);expect(strike).toHaveBeenCalledWith(8,b.id,'toxic');
  });
  it('lets a crocodile lie on water, stay by its bank and miss who gets away',()=>{
    const a=only('crocodile'),strike=vi.fn(),near={x:a.position.x+5,y:a.position.y,z:a.position.z};run(a,{...near,x:near.x+4.5},land,.5,strike);expect(a.state).toBe('warn');run(a,near,land,4,strike);expect(strike).toHaveBeenCalled();
    const b=only('crocodile');for(let i=0;i<900;i++)tickOwnWay(b,1/30,{x:b.position.x+4,y:3,z:b.position.z},land,()=>{},true);expect(Math.hypot(b.position.x-b.home.x,b.position.z-b.home.z)).toBeLessThan(CROCODILE.LAND+1);
    const c=only('crocodile');run(c,{x:c.position.x+60,y:0,z:c.position.z},sea,1);expect(c.afloat).toBe(true);expect(c.position.y).toBeCloseTo(-CROCODILE.DRAUGHT+.05,3);
  });
  it('lets a shark circle before it bites, never leave the water and give up on land',()=>{
    const a=only('shark'),player={x:a.position.x+9,y:-1,z:a.position.z},strike=run(a,player,sea,SHARK.CIRCLE-1);expect(a.state).toBe('warn');expect(strike).not.toHaveBeenCalled();
    for(let i=0;i<30*25;i++){tickOwnWay(a,1/30,player,sea,strike,true);expect(a.position.y).toBeLessThanOrEqual(-SHARK.ROOF+.001);expect(a.position.y).toBeGreaterThanOrEqual(-20);}expect(strike).toHaveBeenCalled();
    strike.mockClear();run(a,player,{...sea,swimming:()=>false},6,strike);expect(strike).not.toHaveBeenCalled();expect(['wander','return']).toContain(a.state);
    const shoal:FaunaGround={heightAt:x=>x>a.home.x+10?-1:-20,surfaceAt:()=>0,swimming:()=>true};Object.assign(a.position,a.home);for(let i=0;i<900;i++){tickOwnWay(a,1/30,{x:a.home.x+20,y:-.8,z:a.home.z},shoal,strike,true);expect(a.position.x).toBeLessThanOrEqual(a.home.x+10.001);}expect(strike).not.toHaveBeenCalled();
  });
  it('gives sensible yields, shapes and causes of death, and turrets leave hens alone',()=>{
    for(const species of ['polarBear','snake','crocodile','chicken','shark'] as const){expect(wildlifeYield(species).rawMeat).toBeGreaterThan(0);expect(wildlifeShape(species).isEmpty()).toBe(false);const a=only(species);if(wildlifeDefinition(species).damage)expect(deathCauseText(a.id,[a],'cs')).not.toBe('');}
    expect(wildlifeFeathers('chicken')).toBe(3);expect(wildlifeFeathers('islandFox')).toBe(0);expect(turretEnemy(only('chicken'))).toBe(false);expect(turretEnemy(only('polarBear'))).toBe(true);expect(turretEnemy(only('snake'))).toBe(false);
  });
  it('winds a blow up before it lands and turns the short way',()=>{expect(blowTime(.9,0,1.35)).toBeCloseTo(.342);expect(blowTime(.9,.2,1.35)).toBeCloseTo(.142);expect(blowTime(.9,1.25,1.35)).toBeCloseTo(.442);expect(blowTime(.9,.7,1.35)).toBe(0);expect(turnTowards(3,-3,10,9)).toBeCloseTo(Math.PI*2-3,3);});
  it('lets venom weaken but not kill, and detox pills end it',()=>{const simulation=new GameSimulation(1,{x:0,y:2,z:0}),state=simulation.state;state.player.venom=60;state.player.stats.health=20;for(let i=0;i<90*10;i++)simulation.tick(.1,false);expect(state.player.stats.health).toBeGreaterThanOrEqual(5);expect(state.player.venom).toBeUndefined();});
});
