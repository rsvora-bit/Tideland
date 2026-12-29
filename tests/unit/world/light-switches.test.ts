import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {LightSwitches} from '../../../src/app/LightSwitches';
import type {Interactable} from '../../../src/entities/InteractionSystem';
import {RIG_ZONES} from '../../../src/rendering/sea/rigMaterial';
import {underZones,zoneLit} from '../../../src/rendering/transport/underMaterial';
import {validateGameState} from '../../../src/save/storage';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {LARGE_RIG} from '../../../src/world/largeRigPlan';
import {SMALL_RIG} from '../../../src/world/rigPlan';

const board=()=>{let dark:string[]=[];const sounds:string[]=[],things=new Map<string,Interactable>(),b=new LightSwitches({interactions:{register:(i:Interactable)=>things.set(i.id,i),remove:(id:string)=>things.delete(id)} as never,feet:()=>({x:0,y:0,z:0}),cs:()=>false,key:()=>'E',dark:()=>dark,keep:d=>{dark=d;},sound:cue=>sounds.push(cue)});return{b,things,sounds,dark:()=>dark};};
describe('light switches',()=>{
  it('turn the light of one place off and on, with a click, together with every switch of that place',()=>{
    const {b,things,sounds,dark}=board(),parent=new THREE.Group(),m=new THREE.Matrix4();b.add(parent,[{id:'a',name:'hall',m,title:['hala','hall']},{id:'b',name:'hall',m,title:['hala','hall']},{id:'c',name:'room',m,title:['kumbál','room']}]);
    expect(things.get('light-a')!.info().action).toBe('TURN OFF');b.use('a');expect(dark()).toEqual(['hall']);expect(b.lit('hall')).toBe(false);expect(b.lit('room')).toBe(true);expect(things.get('light-b')!.info().action).toBe('TURN ON');b.use('b');expect(dark()).toEqual([]);expect(sounds).toEqual(['device.breaker','device.breaker']);
    b.dispose();expect(things.size).toBe(0);expect(parent.children).toHaveLength(0);
  });
  it('have a zone of light for every deck and room of both rigs',()=>{for(const rig of [SMALL_RIG,LARGE_RIG]){expect(RIG_ZONES.DECK+rig.decks.length).toBeLessThanOrEqual(RIG_ZONES.ROOM);expect(RIG_ZONES.ROOM+rig.rooms.length).toBeLessThanOrEqual(RIG_ZONES.ALL);for(const post of rig.switchPosts)expect(rig.decks[post.level]).toBeDefined();}});
  it('leave a fifth station lit instead of failing',()=>{underZones.value.set(1,0,1,0);expect([0,1,2,3,4,5,9,-1].map(zoneLit)).toEqual([true,true,false,true,false,true,true,true]);underZones.value.set(1,1,1,1);});
  it('are remembered by a save, and saves from before need nothing',()=>{const s=new GameSimulation(5,{x:0,y:4,z:0}).state;expect(validateGameState(s)).toBe(true);s.progression!.darkStations=Array.from({length:40},(_,i)=>`place-${i}`);expect(validateGameState(s)).toBe(true);delete s.progression!.darkStations;expect(validateGameState(s)).toBe(true);});
});
