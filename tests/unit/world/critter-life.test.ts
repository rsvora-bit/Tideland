import {describe,expect,it} from 'vitest';
import {CRITTER_KINDS,CRITTER_LIMIT,CRITTER_NEAR,CritterLife,alarmDistance,critterAbroad,croaking,type CritterCall,type CritterFrame,type CritterKind,type CritterWorld} from '../../../src/world/critterLife';
import {barkOf} from '../../../src/rendering/critterWorld';
import {critterGeometry} from '../../../src/rendering/Critters';
import {CUES,cueLevel} from '../../../src/audio/cues';
import * as THREE from 'three';

const KINDS=Object.keys(CRITTER_KINDS) as CritterKind[];
/** West is sea and beach, the middle a wood with a rock, the east a wet meadow with pools and flowers. */
const height=(x:number,z:number)=>x<-20?(x+34)*.09:1.26+(x+20)*.04+Math.sin(z*.3)*.05;
const rocks=[{x:6,z:4,r:1.6},{x:-26,z:3,r:1},{x:26,z:-6,r:1.4}];let felled:string|null=null;
const trees=Array.from({length:40},(_,i)=>({id:`t${i}`,x:-14+(i%8)*4.1,z:-20+Math.floor(i/8)*9}));
const pools=Array.from({length:12},(_,i)=>({x:24+(i%3)*7,z:-20+Math.floor(i/3)*11})).map(p=>({...p,y:height(p.x,p.z)})),flowers=Array.from({length:60},(_,i)=>({x:18+(i*7%26),z:-26+(i*13%52)})).map(p=>({...p,y:height(p.x,p.z)+.35}));
const near=<T extends {x:number;z:number}>(list:T[],x:number,z:number,reach:number)=>list.filter(p=>Math.hypot(p.x-x,p.z-z)<reach);
const world:CritterWorld={
  heightAt:height,biomeAt:x=>x<-20?'COAST':x<18?'TEMPERATE FOREST':'WETLAND / MARSH',seaAt:()=>0,standing:id=>id!==felled,
  free:(x,z,r)=>!rocks.some(k=>Math.hypot(k.x-x,k.z-z)<k.r+r)&&!trees.some(t=>Math.hypot(t.x-x,t.z-z)<.25+r),
  trunks:(x,z,reach)=>near(trees,x,z,reach).filter(t=>t.id!==felled).map(t=>({...t,y:height(t.x,t.z),top:3,at:h=>({x:t.x,z:t.z,r:.3-h*.03})})),flowers:(x,z,reach)=>near(flowers,x,z,reach),pools:(x,z,reach)=>near(pools,x,z,reach),
};
const frame=(o:Partial<CritterFrame>={}):CritterFrame=>({x:0,y:3,z:0,fx:0,fz:-1,hour:12,daylight:1,rain:0,storm:0,speed:0,sneaking:false,...o});
const run=(life:CritterLife,seconds:number,view:CritterFrame,each?:()=>void,calls?:CritterCall[])=>{for(let t=0;t<seconds;t+=1/30){life.update(1/30,view,call=>calls?.push(call));each?.();}};
const of=(life:CritterLife,kind:CritterKind)=>life.critters.filter(c=>c.alive&&c.kind===kind);
const place:Record<CritterKind,number>={squirrel:0,crab:-24,frog:30,butterfly:30,dragonfly:30};

describe('small animals',()=>{
  it('the same seed and the same way give the same animals',()=>{
    const a=new CritterLife(42,world),b=new CritterLife(42,world);run(a,40,frame());run(b,25,frame({x:20}));b.reset();run(b,40,frame());const list=(l:CritterLife)=>l.critters.filter(c=>c.alive).map(c=>[c.id,c.mode,c.x,c.y,c.z,c.yaw]);expect(list(b)).toEqual(list(a));expect(a.visible).toBeGreaterThan(0);
  });
  it('each lives in its own place',()=>{
    for(const kind of KINDS){const life=new CritterLife(7,world);let most=0;run(life,50,frame({x:place[kind]}),()=>{most=Math.max(most,of(life,kind).length);});expect(most,kind).toBeGreaterThan(0);expect(most).toBeLessThanOrEqual(CRITTER_KINDS[kind].count);}
    expect(KINDS.reduce((n,k)=>n+CRITTER_KINDS[k].count,0)).toBe(CRITTER_LIMIT);
  });
  it('none appears in front of the player',()=>{
    for(const x of [-24,0,30]){const life=new CritterLife(11,world),seen=new Set<number>(),view=frame({x});run(life,90,view,()=>{for(const c of life.critters){if(!c.alive){seen.delete(c.id);continue;}if(seen.has(c.id))continue;seen.add(c.id);const dx=c.x-view.x,dz=c.z-view.z,d=Math.hypot(dx,dz);expect(d).toBeGreaterThan(CRITTER_NEAR-1);if(d<CRITTER_KINDS[c.kind].seen-1)expect(dz*view.fz+dx*view.fx).toBeLessThan(0);expect(c.size).toBeLessThan(.1);}});}
  });
  it('feet stay on the ground and nobody stands in a rock',()=>{
    for(const kind of ['squirrel','crab','frog'] as const){const life=new CritterLife(5,world),view=frame({x:place[kind]});life.wish(kind);let steps=0,low=9,high=-9,inside=0,bent=0;run(life,80,view,()=>{for(const c of of(life,kind)){if(c.mode==='climb'||c.mode==='hide'||c.mode==='dig'||c.mode==='swim')continue;steps++;const over=c.y-height(c.x,c.z);low=Math.min(low,over);high=Math.max(high,over);if(rocks.some(r=>Math.hypot(r.x-c.x,r.z-c.z)<r.r-.05))inside++;bent=Math.max(bent,Math.abs(Math.hypot(c.nx,c.ny,c.nz)-1));}});expect(low,kind).toBeGreaterThanOrEqual(-1e-6);expect(high,kind).toBeLessThan(.5);expect(inside,`${kind} in a rock`).toBe(0);expect(bent).toBeLessThan(.001);expect(steps,kind).toBeGreaterThan(500);}
  });
  it('butterflies and dragonflies fly clear of the ground',()=>{for(const kind of ['butterfly','dragonfly'] as const){const life=new CritterLife(9,world);let rested=0,low=9,high=0;run(life,90,frame({x:30}),()=>{for(const c of of(life,kind)){const over=c.y-height(c.x,c.z);low=Math.min(low,over);high=Math.max(high,over);if(c.mode==='sit')rested++;}});expect(low).toBeGreaterThan(.1);expect(high).toBeLessThan(4);if(kind==='butterfly')expect(rested).toBeGreaterThan(50);}});
  it('sneaking comes closer than walking, and running scares from afar',()=>{for(const kind of KINDS){expect(alarmDistance(kind,1.4,true)).toBeLessThan(alarmDistance(kind,3,false));expect(alarmDistance(kind,6,false)).toBeGreaterThan(alarmDistance(kind,3,false));}});
  it('a scared squirrel climbs a trunk and hides on its far side',()=>{
    const life=new CritterLife(3,world);life.wish('squirrel');run(life,4,frame());const c=of(life,'squirrel').find(s=>s.mode!=='climb')!;expect(c).toBeDefined();
    const view=frame({x:c.x+2,z:c.z+2,speed:5});let hid=false;run(life,12,view,()=>{if(c.alive&&c.mode==='hide')hid=true;});expect(hid).toBe(true);if(c.alive&&c.mode==='hide'){const t=trees.find(k=>k.id===c.trunk!.id)!;expect(Math.hypot(c.x-view.x,c.z-view.z)).toBeGreaterThan(Math.hypot(t.x-view.x,t.z-view.z));expect(Math.hypot(c.x-t.x,c.z-t.z)).toBeCloseTo(.3-c.height*.03+.015,2);}
  });
  it('a squirrel leaves a tree that falls',()=>{const life=new CritterLife(3,world);life.wish('squirrel');run(life,4,frame());const c=of(life,'squirrel')[0]!;run(life,10,frame({x:c.x+2,z:c.z+2,speed:5}));const up=life.critters.find(s=>s.alive&&s.trunk);expect(up).toBeDefined();felled=up!.trunk!.id;run(life,.1,frame());felled=null;expect(up!.mode==='climb'||up!.mode==='hide').toBe(false);});
  it('a scared crab digs in or reaches the water, and a frog jumps away',()=>{
    const beach=new CritterLife(4,world);beach.wish('crab');run(beach,3,frame({x:-24}));const crab=of(beach,'crab')[0]!,modes=new Set<string>();run(beach,14,frame({x:crab.x+1.5,z:crab.z,speed:3}),()=>{if(crab.alive)modes.add(crab.mode);});expect(modes.has('dig')||modes.has('swim')).toBe(true);
    const marsh=new CritterLife(4,world);marsh.wish('frog');run(marsh,3,frame({x:30}));const frog=of(marsh,'frog')[0]!,view=frame({x:frog.x+1,z:frog.z,speed:3});let far=0;run(marsh,5,view,()=>{if(frog.alive)far=Math.max(far,Math.hypot(frog.x-view.x,frog.z-view.z));});expect(far).toBeGreaterThan(1.8);
  });
  it('crabs walk sideways',()=>{const life=new CritterLife(8,world);life.wish('crab');let across=0,total=0;const last=new Map<number,[number,number]>();run(life,40,frame({x:-24}),()=>{for(const c of of(life,'crab')){const p=last.get(c.id);if(p&&c.mode==='run'&&c.gait>.8){const dx=c.x-p[0],dz=c.z-p[1],d=Math.hypot(dx,dz);if(d>.002){total++;if(Math.abs((dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw))/d)<.5)across++;}}last.set(c.id,[c.x,c.z]);}});expect(total).toBeGreaterThan(20);expect(across/total).toBeGreaterThan(.85);});
  it('hour and weather decide who is about',()=>{
    for(const kind of ['squirrel','butterfly','dragonfly'] as const){expect(critterAbroad(kind,0,0,0)).toBe(0);expect(critterAbroad(kind,1,.5,.8)).toBe(0);expect(critterAbroad(kind,1,0,0)).toBe(1);}
    expect(critterAbroad('frog',0,0,0)).toBe(1);expect(critterAbroad('crab',1,0,1)).toBe(0);expect(critterAbroad('butterfly',1,.4,0)).toBe(0);
    expect(croaking(19.5,.4,0,0)).toBeGreaterThan(croaking(12,1,0,0)*4);expect(croaking(12,1,1,0)).toBeGreaterThan(.7);expect(croaking(20,.3,1,1)).toBe(0);
    const life=new CritterLife(2,world);run(life,40,frame({x:30}));expect(of(life,'butterfly').length).toBeGreaterThan(0);run(life,60,frame({x:30,daylight:0,hour:0}));expect(of(life,'butterfly').length+of(life,'dragonfly').length).toBe(0);
  });
  it('frogs call at dusk, with known and quiet sounds',()=>{const life=new CritterLife(6,world),dusk:CritterCall[]=[],noon:CritterCall[]=[];run(life,120,frame({x:30,hour:19.5,daylight:.4}),undefined,dusk);const other=new CritterLife(6,world);run(other,120,frame({x:30}),undefined,noon);const croak=(l:CritterCall[])=>l.filter(c=>c.cue==='critter.frog.croak').length;expect(croak(dusk)).toBeGreaterThan(8);expect(croak(dusk)).toBeGreaterThan(croak(noon)*2);for(const cue of Object.keys(CUES).filter(id=>id.startsWith('critter.')))expect(cueLevel(cue)!).toBeLessThanOrEqual(-35);for(const c of [...dusk,...noon])expect(c.cue in CUES).toBe(true);});
  it('lower quality keeps fewer',()=>{const full=new CritterLife(13,world),few=new CritterLife(13,world);few.setShare(.5);run(full,60,frame({x:30}));run(few,60,frame({x:30}));expect(few.visible).toBeLessThan(full.visible);});
  it('every model has four matching shapes, a small size and nothing below its feet',()=>{
    for(const kind of KINDS){const g=critterGeometry(kind),n=g.getAttribute('position').count;for(const name of ['poseA','poseB','poseC','normalA','normalB'])expect(g.getAttribute(name).count).toBe(n);expect(g.index!.count/3).toBeLessThan(2600);for(const name of ['position','poseA','poseB','poseC']){const p=g.getAttribute(name);let low=9,far=0;for(let i=0;i<n;i++){low=Math.min(low,p.getY(i));far=Math.max(far,Math.hypot(p.getX(i),p.getY(i),p.getZ(i)));expect(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i))).toBe(true);}if(kind!=='butterfly'&&kind!=='dragonfly')expect(low,`${kind} ${name}`).toBeGreaterThan(-.006);expect(far).toBeLessThan(.45);}}
  });
  it('bark is measured on the trunk, not on a branch',()=>{const g=new THREE.CylinderGeometry(.2,.3,4,12,4);g.translate(0,2,0);const b=barkOf(g,3);expect(b.levels).toBe(16);expect(b.rings[2]!).toBeCloseTo(.3,1);expect(b.rings[15*3+2]!).toBeCloseTo(.225,1);});
});
