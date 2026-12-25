import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {APPEAR_NEAR,BIRD_KINDS,BirdLife,abroad,birdSpacing,perchingKind,singing,type BirdCall,type BirdFrame,type BirdWorld,type Perch} from '../../../src/world/birdLife';
import {AmbientBirds} from '../../../src/rendering/AmbientBirds';
import {CUES} from '../../../src/audio/cues';
import {VOCAL,WorldAudio,landSounds,type NatureMoment} from '../../../src/audio/worldAudio';
import type {AudioMixer} from '../../../src/audio/AudioMixer';
import {contourAt,loudness} from '../../../src/audio/synth';
import {runSynthRequest} from '../../../src/audio/synthJobs';
import {cueLevel} from '../../../src/audio/cues';

const trees:Perch[]=[];for(let x=-150;x<=150;x+=9)for(let z=-150;z<=150;z+=9)trees.push({id:`${x},${z}`,x:x+Math.sin(z)*2,y:9+Math.sin(x)*2,z});
const felled=new Set<string>();
const world:BirdWorld={heightAt:()=>2,biomeAt:()=>'TEMPERATE FOREST',perches:(x,z,reach)=>trees.filter(t=>!felled.has(t.id)&&Math.abs(t.x-x)<reach&&Math.abs(t.z-z)<reach),standing:id=>!felled.has(id)};
const view=(extra:Partial<BirdFrame>={}):BirdFrame=>({x:0,y:3.6,z:0,fx:0,fz:-1,hour:7,daylight:1,rain:0,storm:0,...extra});
const run=(life:BirdLife,seconds:number,frame:BirdFrame,calls:BirdCall[]=[])=>{for(let t=0;t<seconds;t+=1/30)life.update(1/30,frame,c=>calls.push(c));return calls;};

describe('birds of the island',()=>{
  it('appear away from the viewer, sit in trees and never go through the ground',()=>{
    const life=new BirdLife(5,300,world,[]);run(life,120,view());
    const out=life.birds.filter(b=>b.alive);expect(out.length).toBeGreaterThan(12);expect(life.stats.nearestAppearance).toBeGreaterThan(APPEAR_NEAR);
    expect(life.stats.lowest).toBeGreaterThan(1.5);for(const b of out)if(b.mode==='perch')expect(b.perch&&Math.hypot(b.perch.x-b.x,b.perch.y-b.y,b.perch.z-b.z)).toBeLessThan(.01);
  });
  it('fly smoothly: no jumps and no sudden turns in the air',()=>{
    const life=new BirdLife(8,300,world,[{x:20,y:18,z:10,radius:24,forest:false}]);run(life,20,view());
    const before=new Map(life.birds.map(b=>[b.id,{...b}]));let step=0,turn=0;
    for(let i=0;i<1800;i++){life.update(1/60,view());for(const b of life.birds){const old=before.get(b.id)!;if(b.alive&&old.alive){step=Math.max(step,Math.hypot(b.x-old.x,b.y-old.y,b.z-old.z));if(b.mode!=='perch')turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(b.yaw-old.yaw),Math.cos(b.yaw-old.yaw))));}before.set(b.id,{...b});}}
    expect(step).toBeLessThan(.6);expect(turn).toBeLessThan(.4);
  });
  it('never share a seat or sit in each other, also in a small grove and on the way to a tree',()=>{
    // Six trees with three seats each, two of them closer together than small birds need.
    const seats:Perch[]=[];for(let t=0;t<6;t++)for(let n=0;n<3;n++)seats.push({id:`t${t}#${n}`,tree:`t${t}`,x:56+t*6+n*(n===2?.18:.9),y:8+n*.1,z:-6+t*4});
    const gone=new Set<string>(),grove:BirdWorld={...world,perches:(x,z,reach)=>seats.filter(s=>!gone.has(s.tree!)&&Math.hypot(s.x-x,s.z-z)<reach),standing:id=>!gone.has(id)};
    let most=0;for(const seed of [3,11,27]){gone.clear();const life=new BirdLife(seed,300,grove,[]);
      for(let i=0;i<4800;i++){life.update(1/30,view());const s=life.seatingForTest();expect(s.shared).toBe(0);expect(s.tight).toBe(0);most=Math.max(most,s.sitting);
        if(i===2400){gone.add('t2');life.update(1/30,view());}if(i>=2400)expect(life.birds.some(b=>b.alive&&b.mode==='perch'&&b.perch?.tree==='t2')).toBe(false);}
    }
    expect(most).toBeGreaterThan(4);expect(birdSpacing('raven','raven')).toBeGreaterThan(birdSpacing('tit','tit'));
  });
  it('gulls on the beach keep their distance',()=>{const life=new BirdLife(4,300,{...world,heightAt:()=>.6},[{x:20,y:18,z:10,radius:24,forest:false}]),seats=life.birds.flatMap(b=>b.seat?[b.seat]:[]);expect(seats.length).toBe(3);for(const a of seats)for(const b of seats)if(a!==b)expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeGreaterThan(1.5);});
  it('take off when somebody comes close or their tree is felled',()=>{
    const life=new BirdLife(5,300,world,[]);run(life,60,view());const b=life.birds.find(x=>x.alive&&x.mode==='perch')!;b.wait=99;const calls=run(life,.1,view({x:b.x+2,z:b.z,y:b.y}));
    expect(b.mode).not.toBe('perch');expect(calls.some(c=>c.cue==='bird.flush')).toBe(true);
    const c=life.birds.find(x=>x.alive&&x.mode==='perch'&&x!==b)!;c.wait=99;felled.add(c.perch!.id);run(life,4,view());expect(c.mode==='perch'&&c.perch?.id!==undefined&&felled.has(c.perch.id)).toBe(false);felled.clear();
  });
  it('sing at dawn, rest at noon, shelter from storms; owls own the night',()=>{
    expect(singing('robin',6.4,.6,0,0)).toBeGreaterThan(singing('robin',13,1,0,0)*2);expect(singing('robin',1,0,0,0)).toBe(0);expect(singing('robin',7,1,.9,.8)).toBe(0);
    expect(singing('owl',1,0,0,0)).toBeGreaterThan(.5);expect(singing('owl',13,1,0,0)).toBe(0);expect(abroad('tit',1,0,.8)).toBe(0);expect(abroad('tit',1,.8,0)).toBeLessThan(.7);
    expect(perchingKind('TEMPERATE FOREST',true,.5)).toBe('owl');expect(perchingKind('ROCKY MOUNTAIN',false,.1)).toBe('raven');expect(perchingKind('COAST',true,.5)).toBeNull();
    const storm=new BirdLife(5,300,world,[]);run(storm,40,view());run(storm,90,view({storm:.9,rain:1}));expect(storm.birds.filter(b=>b.alive).length).toBeLessThan(4);
  });
  it('call from where they are, with silence in between',()=>{
    const life=new BirdLife(5,300,world,[{x:30,y:15,z:0,radius:20,forest:false}]);run(life,30,view());const calls=run(life,60,view()).filter(c=>c.cue!=='bird.flush');
    expect(calls.length).toBeGreaterThan(8);expect(calls.length).toBeLessThan(60);for(const c of calls)expect(CUES[c.cue]).toBeDefined();
    for(let i=0;i<900;i++)life.update(1/30,view(),c=>{const b=life.birds[c.id]!;expect([b.kind,b.x,b.y,b.z]).toEqual([c.kind,c.x,c.y,c.z]);});
    expect(run(new BirdLife(5,300,world,[]),60,view({hour:13})).filter(c=>c.cue!=='bird.flush').length).toBeLessThan(calls.length);
  });
  it('repeat exactly after a reset',()=>{
    const life=new BirdLife(5,300,world,[{x:30,y:15,z:0,radius:20,forest:false}]),shot=()=>life.birds.filter(b=>b.alive).map(b=>`${b.kind} ${b.x.toFixed(3)} ${b.y.toFixed(3)} ${b.z.toFixed(3)}`);
    life.reset();run(life,20,view());const a=shot();run(life,13,view());life.reset();run(life,20,view());expect(shot().length).toBe(a.length);
  });
  it('draw detailed birds near and simple ones far away',()=>{
    const scene=new THREE.Scene(),birds=new AmbientBirds(scene,5,300,world,[{x:20,y:14,z:0,radius:20,forest:false},{x:190,y:20,z:0,radius:20,forest:false}]);
    for(let i=0;i<900;i++)birds.update(1/30,view());expect(birds.shown.near).toBeGreaterThan(3);expect(birds.shown.far).toBeGreaterThan(8);expect(birds.shown.triangles).toBeLessThan(12000);
    birds.root.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const n=o.geometry.getAttribute('normal');for(let i=0;i<n.count;i++)expect(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))).toBeGreaterThan(.9);});birds.dispose();expect(scene.children).toHaveLength(0);
  });
});

describe('voices of the land',()=>{
  const moment=(m:Partial<NatureMoment>={}):NatureMoment=>({hour:23,daylight:0,rain:0,storm:0,wind:.2,biome:'TEMPERATE FOREST',...m});
  it('every species has its own cue and the hare stays silent',()=>{
    const own=Object.values(VOCAL).flatMap(v=>[v.alert,...(v.idle??[])]).filter(Boolean) as string[];for(const cue of own)expect(CUES[cue],cue).toBeDefined();expect(VOCAL.islandHare.idle).toBeUndefined();
    expect(VOCAL.brownBear.alert).toContain('bear');expect(VOCAL.mountainGoat.alert).toContain('goat');for(const kind of Object.values(BIRD_KINDS))for(const cue of [kind.song,kind.call])if(cue)expect(CUES[cue]).toBeDefined();
  });
  const listen=(actors:{id:string;species:string;x:number}[],minutes:number,m=moment())=>{
    const played:{cueId:string;position:{x:number}}[]=[],mixer={emit:(e:{cueId:string;position:{x:number}})=>{played.push(e);return true;},setShore(){},setEmitters(){}} as unknown as AudioMixer,audio=new WorldAudio(mixer);
    for(let t=0;t<minutes*60;t+=.1)audio.update({dt:.1,listener:{x:0,y:2,z:0},stations:[],actors:actors.map(a=>({id:a.id,species:a.species,state:'wander',position:{x:a.x,y:0,z:0}})) as never,heightAt:()=>2,torchLit:false,moment:m});return played;
  };
  it('an animal is heard only when one is there, from its own place and with long pauses',()=>{
    expect(listen([],20).some(p=>p.cueId.startsWith('wildlife'))).toBe(false);
    const wolves=listen([{id:'w',species:'islandWolf',x:120}],60).filter(p=>p.cueId.startsWith('wildlife'));expect(wolves.length).toBeGreaterThan(5);expect(wolves.length).toBeLessThan(40);for(const w of wolves){expect(w.cueId).toBe('wildlife.wolf.howl');expect(w.position.x).toBe(120);}
    expect(listen([{id:'b',species:'brownBear',x:300}],20).some(p=>p.cueId.includes('bear'))).toBe(false);
  });
  it('each landscape has its own sounds',()=>{
    expect(landSounds(moment())['nature.crickets']).toBeGreaterThan(0);expect(landSounds(moment({daylight:1}))['nature.crickets']).toBe(0);expect(landSounds(moment({rain:.8}))['nature.crickets']).toBe(0);
    expect(landSounds(moment({biome:'ROCKY MOUNTAIN'}))['nature.gust']).toBeGreaterThan(1);expect(landSounds(moment({biome:'WETLAND / MARSH'}))['nature.frog']).toBeGreaterThan(1);expect(landSounds(moment({biome:'COAST'}))['nature.creak']).toBe(0);
  });
  it('a pitch glides between the points of its contour',()=>{expect(contourAt([[0,200],[1,800]],.5)).toBeCloseTo(400);expect(contourAt([[0,200],[1,800]],3)).toBe(800);});
  it('no sound drowns the others: each one has its intended loudness',()=>{
    for(const id of Object.keys(CUES)){const wanted=cueLevel(id);expect(wanted,id).toBeDefined();const data=runSynthRequest({id:0,type:'cue',cueId:id,index:0,sampleRate:22050}).data!,got=20*Math.log10(loudness(data,22050));expect(got,id).toBeLessThan(wanted!+.5);expect(got,id).toBeGreaterThan(wanted!-5);}
    expect(cueLevel('wildlife.bear.growl')!).toBeGreaterThan(cueLevel('foley.step.grass')!+15);
  });
});
