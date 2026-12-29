import {describe,expect,it} from 'vitest';
import {VaultEvent} from '../../../src/app/VaultEvent';
import {tickWildlife,type WildlifeActor} from '../../../src/combat/wildlife';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import {accessMemory,insertFuse,tickAccess,validAccess} from '../../../src/survival/access';
import {LARGE_RIG as L,VAULT} from '../../../src/world/largeRigPlan';
import {rigLocal,rigLoot,rigWorld,type Rig} from '../../../src/world/rigPlan';

const rig:Rig={id:'rig-1',x:900,z:-300,yaw:.8,bed:[-34,-33],size:'large'},spot=rigLoot(rig).find(l=>l.lock)!;
function setup(){
  const state=new GameSimulation(5,{x:0,y:4,z:0}).state,actors:WildlifeActor[]=[],said:string[]=[],sounds:string[]=[],player=rigWorld(rig,-10.5,L.decks[5]!.y,-12);
  const event=new VaultEvent({state:()=>state,cs:()=>false,notify:(_,en)=>said.push(en),sound:c=>sounds.push(c),save:()=>{},enter:a=>actors.push(a),leave:a=>{const i=actors.indexOf(a);if(i>=0)actors.splice(i,1);}},rig,'rig-1-vault',spot.lock!,spot);
  const run=(seconds:number,dt=.05)=>{for(let t=0;t<seconds;t+=dt){const now=tickAccess(state,dt);if(now.ready?.includes(event.id))event.done();event.update(dt,player);for(const a of actors){tickWildlife(a,dt,player,()=>a.floor!(a.position),()=>{},false);a.position.y=a.floor!(a.position)+.05;}}};
  const power=()=>{state.inventory[0]={itemId:'electricFuse',count:1};expect(insertFuse(state,'rig-1-vault')).toBe('ok');};
  return{state,actors,said,sounds,player,event,run,power};
}
describe('the vault of the large rig',()=>{
  it('needs power, counts three minutes and then stays open for a while',()=>{
    const {state,event,run,power,said,sounds}=setup();expect(event.use()).toBe(false);expect(event.left).toBe(0);expect(event.prompt()!.action).toBe('NO POWER');power();expect(event.prompt()!.action).toBe('START UNLOCKING');
    expect(event.use()).toBe(false);expect(event.left).toBe(180);run(100);expect(event.open).toBe(false);const left=event.left;expect(event.use()).toBe(false);expect(event.left).toBe(left);expect(sounds).toContain('rig.alarm');expect(validateGameState(JSON.parse(JSON.stringify(state)))).toBe(true);
    run(81);expect(event.open).toBe(true);expect(event.prompt()).toBeNull();expect(event.use()).toBe(true);expect(said).toContain('The main chest is unlocked');expect(event.glow).toBe(0);run(VAULT.OPEN+1,.5);expect(event.open).toBe(false);
  });
  it('sends two groups of heavy guards over the flights to the vault',()=>{
    const {actors,event,run,power}=setup();power();event.use();run(VAULT.SECONDS-VAULT.WAVES[0]!+.2);expect(actors).toHaveLength(3);expect(actors.every(a=>a.maxHealth===VAULT.HEALTH&&a.archetype==='guard')).toBe(true);
    const heights=actors.map(a=>a.position.y-.05);expect(heights.some(y=>y<L.decks[5]!.y-3)).toBe(true);expect(heights.some(y=>y>L.decks[5]!.y+3)).toBe(true);
    run(25);for(const a of actors){const q=rigLocal(rig,a.position),w=L.walk[5]!;expect(q.y).toBeCloseTo(L.decks[5]!.y+.05,1);expect(q.x>=w.x0-.01&&q.x<=w.x1+.01&&q.z>=w.z0-.01&&q.z<=w.z1+.01,JSON.stringify(q)).toBe(true);}
    run(60);expect(actors).toHaveLength(6);
  });
  it('stops and calls the guards back when the player leaves',()=>{const {state,actors,player,event,run,power}=setup();power();event.use();run(20);expect(actors).toHaveLength(3);player.x+=VAULT.FORGET+40;run(.2);expect(actors).toHaveLength(0);expect(event.left).toBe(0);expect(accessMemory(state,event.id)).toEqual({});});
  it('sends the guards again after a load, for they are not in a save',()=>{const {state,actors,event,run}=setup();state.progression!.access={[event.id]:{clock:80}};run(.2);expect(actors).toHaveLength(6);});
  it('keeps old and broken memories apart ',()=>{expect(validAccess({'rig-0-control':{fuse:3,open:2}})).toBe(true);expect(validAccess({a:{clock:20}})).toBe(true);expect(validAccess({a:{clock:-1}})).toBe(false);expect(validAccess({a:{clock:'x'}})).toBe(false);expect(rigLoot(rig).filter(l=>l.lock)).toHaveLength(1);});
});
