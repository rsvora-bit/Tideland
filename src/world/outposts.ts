import {randomSource} from '../world/noise';
import {OUTPOST,siteAnchor,type LandmarkSite} from './landmarkSites';

/** Small abandoned places between the big landmarks. They exist only in worlds of revision 8 and newer. */
export interface OutpostGround{readonly halfSize:number;heightAt(x:number,z:number):number;slopeAt(x:number,z:number):number;biomeAt(x:number,z:number):string}
export interface Outpost{id:string;name:string;position:{x:number;y:number;z:number};kind:number}
type Text=readonly [en:string,cs:string];
export const OUTPOSTS:Readonly<Record<number,{name:Text;note:Text}>>={
  8:{name:['Forest cabin','Lesní chata'],note:['“The stove still draws. If the roof goes, go to the guard post by the old road, Marek keeps the spare key.”','„Kamna ještě táhnou. Kdyby povolila střecha, jdi na strážnici u staré cesty, Marek má náhradní klíč.“']},
  9:{name:['Old guard shelter','Starý strážní přístřešek'],note:['“Shift 41. Nobody has come through for nine days. The warehouse stopped answering.”','„Směna 41. Devět dní nikdo neprojel. Sklad se přestal hlásit.“']},
  10:{name:['Collapsed warehouse','Rozpadlý sklad'],note:['“Two crates for the coast station, never collected. The roof will not last another winter.”','„Dvě bedny pro pobřežní stanici, nikdo si je nevyzvedl. Střecha další zimu nevydrží.“']},
  11:{name:['Coast station','Pobřežní stanice'],note:['“Boat stays up until the swell drops. The campers were told to leave. They laughed.”','„Člun zůstane nahoře, dokud vlny neopadnou. Táborníkům jsme řekli, ať odejdou. Smáli se.“']},
  12:{name:['Abandoned camp','Opuštěný kemp'],note:['“We saw a light on the lookout again. In the morning we go and ask who lives there.”','„Na pozorovatelně zase svítilo. Ráno se půjdeme zeptat, kdo tam bydlí.“']},
  13:{name:['Abandoned lookout','Opuštěná pozorovatelna'],note:['“From up here you can see how fast the green takes the old house. First the wall, then the roof.”','„Odsud je vidět, jak rychle zeleň pohlcuje starý dům. Nejdřív zeď, potom střechu.“']},
  14:{name:['Overgrown house','Zarostlý dům'],note:['“I moved the useful things to the cabin in the forest. Leave the tree alone, it was here first.”','„Užitečné věci jsem odnesl do chaty v lese. Strom nech být, byl tu dřív.“']},
};
/** The largest and pickiest places choose first. The camp and the guard post appear a second time, far from the first. */
const ORDER=[13,11,10,14,8,9,12,9,12] as const;
export const APART=150;
export function planOutposts(ground:OutpostGround,taken:readonly {x:number;z:number}[],roads:readonly (readonly {x:number;z:number}[])[],spawn:{x:number;z:number},seed:number):Outpost[]{
  const rand=randomSource(seed+88013),span=ground.halfSize*.92,step=26,road=new Map<string,{x:number;z:number}[]>(),out:Outpost[]=[];
  for(const trail of roads)for(const p of trail){const key=`${Math.floor(p.x/40)},${Math.floor(p.z/40)}`,cell=road.get(key);if(cell)cell.push(p);else road.set(key,[p]);}
  const toRoad=(x:number,z:number)=>{let best=80;const cx=Math.floor(x/40),cz=Math.floor(z/40);for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const p of road.get(`${cx+i},${cz+j}`)??[])best=Math.min(best,Math.hypot(p.x-x,p.z-z));return best;};
  // Every dry, fairly level spot of the island is looked at once.
  const spots:{x:number;z:number;y:number;slope:number;rough:number;biome:string;road:number;rise:number;sea:number;luck:number}[]=[];
  for(let gz=-span;gz<=span;gz+=step)for(let gx=-span;gx<=span;gx+=step){
    const x=gx+(rand()-.5)*step*.8,z=gz+(rand()-.5)*step*.8,luck=rand(),y=ground.heightAt(x,z);if(y<1.5||y>62)continue;const slope=ground.slopeAt(x,z);if(slope>.34)continue;
    let low=y,high=y,around=0,sea=99;for(let i=0;i<8;i++){const c=Math.cos(i*Math.PI/4),s=Math.sin(i*Math.PI/4),h=ground.heightAt(x+c*11,z+s*11);low=Math.min(low,h);high=Math.max(high,h);around+=ground.heightAt(x+c*70,z+s*70)/8;for(const d of [18,24,32])if(ground.heightAt(x+c*d,z+s*d)<.1)sea=Math.min(sea,d);}
    if(high-low>4.2||low<.9)continue;spots.push({x,z,y,slope,rough:high-low,biome:ground.biomeAt(x,z),road:toRoad(x,z),rise:y-around,sea,luck});}
  const wooded=(b:string)=>b.includes('FOREST'),count=new Map<number,number>();
  for(const kind of ORDER){let best:typeof spots[number]|null=null,score=-Infinity;const twin=out.filter(o=>o.kind===kind);
    for(const s of spots){
      if(Math.hypot(s.x-spawn.x,s.z-spawn.z)<75||s.road<15)continue;if(taken.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<APART-30)||out.some(p=>Math.hypot(p.position.x-s.x,p.position.z-s.z)<APART)||twin.some(p=>Math.hypot(p.position.x-s.x,p.position.z-s.z)<420))continue;
      let v=-s.rough*.55-s.slope*2+s.luck*1.5;
      if(kind===11){if(s.sea>24||s.y>5.5)continue;v+=s.sea<=18?1:0;}else{if(s.sea<99||s.y<3.4)continue;}
      if(kind===13)v+=Math.min(14,s.rise)*.55-Math.max(0,s.y-48)*.2;else if(s.y>46)v-=3;
      if(kind===8)v+=wooded(s.biome)?3.2:0;if(kind===14)v+=wooded(s.biome)?2.6:s.biome.includes('MARSH')?1.2:0;if(kind===12)v+=wooded(s.biome)?1.4:s.biome.includes('GRASSLAND')?1:0;if(kind===10)v+=s.biome.includes('GRASSLAND')||s.biome==='ARID'?2.2:0;
      if(kind===9||kind===10)v-=Math.abs(s.road-19)*.05;else if(kind!==11)v+=Math.min(60,s.road)*.012;
      if(v>score){score=v;best=s;}}
    if(!best)continue;const n=count.get(kind)??0;count.set(kind,n+1);out.push({id:`outpost-${kind}${n?`-${n+1}`:''}`,name:OUTPOSTS[kind]!.name[0],position:{x:best.x,y:best.y,z:best.z},kind});}
  return out;
}
/** The paper in one place names another: following the notes leads through all of them. */
export function nextOutpost<T extends {kind:number;position:{x:number;z:number}}>(all:readonly T[],from:{kind:number;x:number;z:number}):T|null{
  for(let i=1;i<OUTPOST.length;i++){const kind=OUTPOST[(OUTPOST.indexOf(from.kind)+i)%OUTPOST.length]!,found=all.filter(o=>o.kind===kind).sort((a,b)=>Math.hypot(a.position.x-from.x,a.position.z-from.z)-Math.hypot(b.position.x-from.x,b.position.z-from.z))[0];if(found)return found;}
  return null;
}
export function notePlace(site:LandmarkSite):{x:number;y:number;z:number}|null{const at=siteAnchor(site,'note');return at?{x:at.x,y:site.y+at.lift,z:at.z}:null;}
