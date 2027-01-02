import {randomSource} from './noise';
import type {ClimateSample} from '../terrain/island';
import {speciesAt,standAt,TREE,TREE_SPACING,type PlantedTree,type WoodsWorld} from './woods';
import type {RailLine} from './transport';

/** What somebody left beside a station on a small island: a hut of the line workers, a shelter for those who waited, a place where supplies came ashore. */
export type CampKind='hut'|'shelter'|'depot';
/** Ground an island is made of, as far as its camp, trees and animals care. */
export type IslandCharacter='arid'|'coast'|'forest'|'grass'|'snow'|'marsh';
export interface IslandCamp{id:string;/** Station it belongs to. */stop:string;kind:CampKind;character:IslandCharacter;x:number;y:number;z:number;yaw:number;/** 0 to 1, for small differences. */roll:number;/** Stakes from the door of the metro to the camp. */marks:{x:number;y:number;z:number}[]}
export interface CampGround{heightAt(x:number,z:number):number;biomeAt(x:number,z:number):string;wet(x:number,z:number,margin:number):boolean}
/** Nothing else is built or planted this near to the middle of a camp. */
export const CAMP_RADIUS=6.5;
export const characterOf=(biome:string):IslandCharacter=>biome.includes('SNOW')||biome.includes('ALPINE')?'snow':biome.includes('MARSH')?'marsh':biome.includes('ARID')?'arid':biome.includes('FOREST')?'forest':biome.includes('COAST')?'coast':'grass';
const FIRST:Record<IslandCharacter,readonly CampKind[]>={arid:['shelter','depot','hut'],coast:['depot','shelter','hut'],forest:['hut','shelter','depot'],grass:['hut','depot','shelter'],snow:['hut','shelter','depot'],marsh:['shelter','hut','depot']};

/** One camp for every small island with a station, on flat dry ground a short walk from its door. The same seed always gives the same places. */
export function planIslandCamps(line:RailLine|null|undefined,ground:CampGround,taken:readonly {x:number;z:number}[],seed:number):IslandCamp[]{
  const out:IslandCamp[]=[],used=new Map<CampKind,number>();
  for(const [k,stop] of (line?.stops??[]).entries()){const e=stop.entrance;if(!e||stop.link||stop.place==='harbor')continue;
    const random=randomSource((seed^Math.imul(k+1,0x6b43a9b5))>>>0),character=characterOf(ground.biomeAt(e.x,e.z)),kind=[...FIRST[character]].sort((a,b)=>(used.get(a)??0)-(used.get(b)??0))[0]!,start=random()*Math.PI*2,roll=random(),s=Math.sin(e.yaw),c=Math.cos(e.yaw);
    let best:{x:number;z:number;y:number}|null=null,least=.95;
    for(const far of [18,21,25,30])for(let i=0;i<20;i++){const a=start+i/20*Math.PI*2,x=e.x+Math.cos(a)*far,z=e.z+Math.sin(a)*far,dx=x-e.x,dz=z-e.z,/* the way before the door stays open */ahead=-(dx*s+dz*c),aside=Math.abs(dx*c-dz*s);if(ahead>0&&aside<7||taken.some(t=>Math.hypot(t.x-x,t.z-z)<24)||ground.wet(x,z,CAMP_RADIUS))continue;
      let low=Infinity,high=-Infinity;for(let q=0;q<9;q++){const r=q?4.6:0,h=ground.heightAt(x+Math.cos(q*Math.PI/4)*r,z+Math.sin(q*Math.PI/4)*r);low=Math.min(low,h);high=Math.max(high,h);}
      const uneven=high-low+(far-18)*.012;if(low<2.2||uneven>=least)continue;least=uneven;best={x,z,y:high};}
    if(!best)continue;used.set(kind,(used.get(kind)??0)+1);const dx=e.x-best.x,dz=e.z-best.z,/* the door of the metro */px=e.x-s*8,pz=e.z-c*8,marks=[.3,.62].map(t=>{const x=px+(best!.x-px)*t,z=pz+(best!.z-pz)*t;return{x,y:ground.heightAt(x,z),z};}).filter(m=>Math.abs((m.x-e.x)*c-(m.z-e.z)*s)>5.4||Math.abs((m.x-e.x)*s+(m.z-e.z)*c)>8.6);
    out.push({id:`camp-${stop.id}`,stop:stop.id,kind,character,...best,yaw:Math.atan2(dx,dz)+(random()-.5)*.7,roll,marks});}
  return out;
}

/** Trees a small island should have round its station, and how far away they may stand. */
const WANTED=16,REACH=62;
/** Groves of the island leave these small ones almost bare. A few trees that suit the ground stand round every station; where enough grow already, none is added. */
export function plantIslands(world:WoodsWorld,seed:number,spots:readonly {x:number;z:number}[],kept:readonly {x:number;z:number}[]):PlantedTree[]{
  const out:PlantedTree[]=[];spots.forEach((spot,k)=>{const rand=randomSource((seed^Math.imul(k+7,0x2f8a1c53))>>>0),near=(x:number,z:number,r:number,list:readonly {x:number;z:number}[])=>list.filter(t=>Math.hypot(t.x-x,t.z-z)<r).length;let left=WANTED-near(spot.x,spot.z,REACH,kept);
    /* small groups, with open ground between them */const groups=Array.from({length:5},()=>{const a=rand()*Math.PI*2,r=20+Math.sqrt(rand())*(REACH-22);return{x:spot.x+Math.cos(a)*r,z:spot.z+Math.sin(a)*r};});
    for(let i=0;i<900&&left>0;i++){const g=groups[Math.floor(rand()*groups.length)]!,a=rand()*Math.PI*2,r=rand()*11,x=g.x+Math.cos(a)*r,z=g.z+Math.sin(a)*r,roll=rand(),own=rand(),size=rand(),turn=rand()*Math.PI*2,h=world.heightAt(x,z);if(h<2.8||h>58||world.slopeAt(x,z)>.5||!world.clear(x,z,4.4)||near(x,z,TREE_SPACING+1,kept)||near(x,z,TREE_SPACING+1,out))continue;
      const slope=world.slopeAt(x,z),climate:ClimateSample=world.climateAt(x,z,h),species=speciesAt(world,x,z,h,slope,climate,standAt(world,x,z,h,slope,climate),roll,own),wind=species===TREE.DUNE_PINE||species===TREE.WIND_PINE;
      out.push({x,z,scale:(wind?.70:.66)+size*.42,rotation:turn,species});left--;}});
  return out;
}
