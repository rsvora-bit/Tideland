import * as THREE from 'three';
import {beforeEach,describe,expect,it} from 'vitest';
import {TrackMarks,TRACKS,TRACK_LOOKS,wearOf} from '../../../src/rendering/TrackMarks';
import {SPECIES} from '../../../src/combat/fauna/species';

const flat=()=>1,snow=()=>'snow' as const;let t:TrackMarks;beforeEach(()=>{t=new TrackMarks(new THREE.Scene());});
const walk=(id:string,species:keyof typeof TRACK_LOOKS,metres:number,ground:()=>'snow'|'mud'|'sand'|null=snow)=>{for(let x=0;x<=metres;x+=.1)t.walk(id,species,{x,y:1,z:0},ground,flat);};
describe('tracks of animals',()=>{
  it('every animal that walks has its own print',()=>{const legs=Object.keys(SPECIES).filter(s=>s!=='shark'&&s!=='islandScavenger');expect(legs.filter(s=>!(s in TRACK_LOOKS))).toEqual([]);const seen=Object.values(TRACK_LOOKS).map(l=>`${l!.shape}:${l!.long}`);expect(new Set(seen).size).toBeGreaterThanOrEqual(seen.length-1);});
  it('prints follow the way and point along it',()=>{walk('w','islandWolf',10);const n=t.nearest(10,0,3)!;expect(n.species).toBe('islandWolf');expect(n.yaw).toBeCloseTo(Math.PI/2);expect(n.age).toBe(0);expect(t.count).toBeGreaterThan(20);expect(t.count).toBeLessThan(26);});
  it('the pool never grows',()=>{for(let i=0;i<40;i++)walk(`a${i}`,'islandDeer',30);expect(t.count).toBe(TRACKS.PLACES);expect(t.mesh.count).toBe(TRACKS.PLACES);});
  it('hard ground keeps nothing, and a jump in the place leaves no line of prints',()=>{walk('a','islandFox',5,()=>null);expect(t.count).toBe(0);t.walk('b','islandFox',{x:0,y:1,z:0},snow,flat);t.walk('b','islandFox',{x:50,y:1,z:0},snow,flat);expect(t.count).toBe(0);});
  it('weather wears them away sooner',()=>{walk('a','brownBear',6);for(let i=0;i<60;i++)t.update(1,1,wearOf(0,0,1));expect(t.count).toBeGreaterThan(0);for(let i=0;i<60;i++)t.update(1,1,wearOf(1,0,1));expect(t.count).toBe(0);expect(t.mesh.visible).toBe(false);});
});
