import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {planOutposts} from '../../../src/world/outposts';
import {freshWaterDistance} from '../../../src/world/freshWater';
import {planTransport,RAIL_STEP} from '../../../src/world/transport';
import {Underground} from '../../../src/world/underground';
import {IslandTransport} from '../../../src/rendering/transport/IslandTransport';
import {roomBox} from '../../../src/rendering/transport/metroRooms';

function island(seed:number){
  const t=new IslandTerrain(seed,5,11),layout=generateWorldLayout(t,t.spawn,[],seed,11),fresh=t.fresh!,places=[...layout.pois,...planOutposts({halfSize:t.halfSize,heightAt:(x,z)=>t.heightAt(x,z),slopeAt:(x,z)=>t.slopeAt(x,z),biomeAt:(x,z)=>t.biomeAt(x,z),revision:11,wet:(x,z,m)=>freshWaterDistance(fresh,x,z)<=m},layout.pois.map(p=>p.position),layout.trails,t.spawn,seed)].map(p=>({id:p.id,kind:p.kind,x:p.position.x,z:p.position.z}));
  const land={halfSize:t.halfSize,spawn:t.spawn,fresh,heightAt:(x:number,z:number)=>t.heightAt(x,z)};return{t,fresh,places,land,plan:planTransport(land,places)};
}
function metro(seed:number){
  const {t,plan,places,land}=island(seed),works=new IslandTransport(plan,new Map(places.map(p=>[p.id,p.kind])),{...land,slopeAt:(x,z)=>t.slopeAt(x,z),free:()=>true,water:()=>null},seed),under=new Underground(plan.rail!,[]);
  under.rooms=works.rail!.rooms.map(roomBox);return{plan,works,rail:works.rail!,under};
}
describe.each([731942,12345,4242,1])('metro of island %i',seed=>{
  const {plan,rail,under,works}=metro(seed),stops=plan.rail!.stops.filter(s=>s.under);
  it('has rooms with doors at every station, a store under its stairs and niches in the tunnels',()=>{
    for(const kind of ['technical','store','stairs'] as const)expect(rail.rooms.filter(r=>r.kind===kind).length,kind).toBe(stops.length);expect(rail.rooms.some(r=>r.kind==='niche')).toBe(true);
    expect(rail.doors.map(d=>d.id).sort()).toEqual(rail.rooms.map(r=>r.id).sort());for(let zone=1;zone<=stops.length;zone++)expect(rail.switches.filter(s=>s.zone===zone).length).toBeGreaterThanOrEqual(2);
  });
  it('is never the sea: every step of the way from the house to the rails lies inside',()=>{
    const wet:string[]=[],look=(what:string,p:{x:number;y:number;z:number})=>{for(const up of [.05,.9,1.7]){const q={x:p.x,y:p.y+up,z:p.z};if(q.y<.6&&under.depthAt(q)<0)wet.push(`${what} ${JSON.stringify(q)}`);}};
    for(const s of stops){const e=s.entrance!,c=Math.cos(e.yaw),n=Math.sin(e.yaw),floor=plan.rail!.points[Math.round(s.at/RAIL_STEP)%plan.rail!.points.length]!.y;
      for(let y=e.y;y>floor;y-=.4)for(const x of [-1.9,-1,0,1,1.9])for(const z of [-2.6,-1.3,0,1.3,2.6])look('stairs',{x:e.x+x*c+z*n,y,z:e.z-x*n+z*c});}
    for(const r of rail.rooms)for(const x of [-.9,0,.9])for(const z of [-1.6,-.8,-.2]){const p=new THREE.Vector3(x,0,z).applyMatrix4(r.m);look(`room ${r.id}`,p);}
    for(const [i,p] of plan.rail!.points.entries())if(plan.rail!.bed[i]==='tunnel'&&plan.rail!.bed[(i+1)%plan.rail!.points.length]==='tunnel')look('tunnel',p);
    expect(wet.slice(0,5)).toEqual([]);
  });
  it('gives every drawn corner of a zone the number of a station',()=>{works.under.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const z=(o.geometry as THREE.BufferGeometry).getAttribute('zone');if(!z)return;for(let i=0;i<z.count;i+=17)expect(Math.floor(z.getX(i)+.001)).toBeLessThanOrEqual(stops.length);});});
});
