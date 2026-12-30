import {randomSource} from '../world/noise';
import {LIGHTHOUSE,NEW_PLACES,OUTPOST,PETROL_STATION,POWER_PLACES,SUBSTATION,SUNKEN_BOAT,siteAnchor,type LandmarkSite} from './landmarkSites';

/** Small abandoned places between the big landmarks. They exist only in worlds of revision 8 and newer. */
export interface OutpostGround{readonly halfSize:number;heightAt(x:number,z:number):number;slopeAt(x:number,z:number):number;biomeAt(x:number,z:number):string;/** Island revision; places of v0.20 come with 10. */revision?:number;wet?(x:number,z:number,margin:number):boolean}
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
  15:{name:['Roadside garage','Garáž u cesty'],note:['“The green pickup needs a wheel and a miracle. Everything that still turns went down to the boat shed.”','„Zelený pickup potřebuje kolo a zázrak. Všechno, co se ještě točí, odvezli dolů do loděnice.“']},
  16:{name:['Boat shed','Loděnice'],note:['“Two planks short. The other boat sailed for the clinic on Tuesday, heavy with crates. It never rang the bell.”','„Chybí dvě prkna. Druhá loď v úterý vyplula pro kliniku, plná beden. Zvonek už jsme neslyšeli.“']},
  17:{name:['Field clinic','Polní klinika'],note:['“No more medicine by road. If the boat went down off the coast, it is still out there with our crates.”','„Po cestě už léky nepřijdou. Jestli se loď potopila u pobřeží, leží tam i s našimi bednami.“']},
  18:{name:['Sunken boat','Potopená loď'],note:['','']},
  19:{name:['Lighthouse','Maják'],note:['“No current since the storm. When the light still turned, the supply pilots came in along it.”','„Od bouře nejde proud. Dokud se světlo točilo, piloti se zásobami podle něj létali.“']},
  20:{name:['Petrol station','Benzinka'],note:['“The tank still fills up drop by drop. Without the substation the pump is just furniture.”','„Nádrž se pořád po kapkách plní. Bez rozvodny je ale stojan jen nábytek.“']},
  22:{name:['Outpost','Outpost'],note:['“No shots inside the walls. No fire on the roofs. Nobody builds within forty metres. Break the first rule twice and the towers answer.”','„Uvnitř hradeb se nestřílí. Na střechách se nerozdělává oheň. Do čtyřiceti metrů nikdo nestaví. Kdo první pravidlo poruší dvakrát, tomu odpoví věže.“']},
  25:{name:['Broken coaster','Zlomený parník'],note:['','']},26:{name:['Sunken flying boat','Potopený hydroplán'],note:['','']},27:{name:['Tipped barge','Převrácený člun'],note:['','']},
  24:{name:['Harbor','Přístav'],note:['“She docks when the weather lets her and never longer than twenty-five minutes. The crane wants a fuse in the office before it lifts anything. Whatever it sets down on the quay is yours.”','„Připlouvá, když to počasí dovolí, a nikdy nestojí déle než dvacet pět minut. Jeřáb chce pojistku v kanceláři, jinak nezvedne nic. Co postaví na nábřeží, je tvoje.“']},
  21:{name:['Substation','Rozvodna'],note:['“One line fell, the rest holds. Wiring, two machine parts and a can of fuel for the starter, and the coast has light again.”','„Spadlo jedno vedení, zbytek drží. Dráty, dvě strojní součástky a kanystr paliva na rozběh a pobřeží zase svítí.“']},
};
/** The largest and pickiest places choose first. The camp and the guard post appear a second time, far from the first. */
const ORDER=[13,11,10,14,8,9,12,9,12] as const;
/** What revision 10 adds. These choose after all others, so the older places stand where they always did. */
const ADDED=[16,15,17] as const;
/** Sunken boats: how many, and the depth of the sea bed that lets a diver reach them with one breath. */
export const SUNKEN_BOATS={COUNT:2,SHALLOW:-3.9,DEEP:-6.4,APART:260} as const;
/** What revision 12 adds, again after all others. */
const POWERED=[LIGHTHOUSE,PETROL_STATION,SUBSTATION] as const;
export const APART=150;
/** Whether dry feet (or a wade) lead from the start to a point: a flood over a coarse grid, so nothing lands on an islet of its own. */
export function onFoot(ground:Pick<OutpostGround,'halfSize'|'heightAt'>,from:{x:number;z:number}):(x:number,z:number)=>boolean{
  const cell=10,n=Math.ceil(ground.halfSize*2/cell),index=(v:number)=>Math.max(0,Math.min(n-1,Math.floor((v+ground.halfSize)/cell))),seen=new Uint8Array(n*n),queue=[index(from.z)*n+index(from.x)];seen[queue[0]!]=1;
  while(queue.length){const at=queue.pop()!,cx=at%n,cz=(at-cx)/n;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const){const x=cx+dx,z=cz+dz,i=z*n+x;if(x<0||z<0||x>=n||z>=n||seen[i]||ground.heightAt((x+.5)*cell-ground.halfSize,(z+.5)*cell-ground.halfSize)<-.7)continue;seen[i]=1;queue.push(i);}}
  return(x,z)=>seen[index(z)*n+index(x)]===1;
}
export function planOutposts(ground:OutpostGround,taken:readonly {x:number;z:number}[],roads:readonly (readonly {x:number;z:number}[])[],spawn:{x:number;z:number},seed:number):Outpost[]{
  const rand=randomSource(seed+88013),span=ground.halfSize*.92,step=26,road=new Map<string,{x:number;z:number}[]>(),out:Outpost[]=[];
  for(const trail of roads)for(const p of trail){const key=`${Math.floor(p.x/40)},${Math.floor(p.z/40)}`,cell=road.get(key);if(cell)cell.push(p);else road.set(key,[p]);}
  const toRoad=(x:number,z:number)=>{let best=80;const cx=Math.floor(x/40),cz=Math.floor(z/40);for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const p of road.get(`${cx+i},${cz+j}`)??[])best=Math.min(best,Math.hypot(p.x-x,p.z-z));return best;};
  // Every dry, fairly level spot of the island is looked at once.
  const spots:{x:number;z:number;y:number;slope:number;rough:number;biome:string;road:number;rise:number;sea:number;luck:number}[]=[];
  for(let gz=-span;gz<=span;gz+=step)for(let gx=-span;gx<=span;gx+=step){
    const x=gx+(rand()-.5)*step*.8,z=gz+(rand()-.5)*step*.8,luck=rand(),y=ground.heightAt(x,z);if(y<1.5||y>62)continue;const slope=ground.slopeAt(x,z);if(slope>.34||ground.wet?.(x,z,26))continue;
    let low=y,high=y,around=0,sea=99;for(let i=0;i<8;i++){const c=Math.cos(i*Math.PI/4),s=Math.sin(i*Math.PI/4),h=ground.heightAt(x+c*11,z+s*11);low=Math.min(low,h);high=Math.max(high,h);around+=ground.heightAt(x+c*70,z+s*70)/8;for(const d of [18,24,32])if(ground.heightAt(x+c*d,z+s*d)<.1)sea=Math.min(sea,d);}
    if(high-low>4.2||low<.9)continue;spots.push({x,z,y,slope,rough:high-low,biome:ground.biomeAt(x,z),road:toRoad(x,z),rise:y-around,sea,luck});}
  const wooded=(b:string)=>b.includes('FOREST'),count=new Map<number,number>();
  const reach=(ground.revision??8)>=10?onFoot(ground,spawn):null;
  for(const kind of reach?[...ORDER,...ADDED,...(ground.revision??8)>=12?POWERED:[]]:ORDER){let best:typeof spots[number]|null=null,score=-Infinity;const twin=out.filter(o=>o.kind===kind);
    for(const s of spots){
      if(kind>14&&!reach!(s.x,s.z))continue;
      if(Math.hypot(s.x-spawn.x,s.z-spawn.z)<75||s.road<15)continue;if(taken.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<APART-30)||out.some(p=>Math.hypot(p.position.x-s.x,p.position.z-s.z)<APART)||twin.some(p=>Math.hypot(p.position.x-s.x,p.position.z-s.z)<420))continue;
      let v=-s.rough*.55-s.slope*2+s.luck*1.5;
      if(kind===11||kind===16){if(s.sea>24||s.y>5.5)continue;v+=s.sea<=18?1:0;}else if(kind===LIGHTHOUSE){/* A headland: sea on most sides, and well above the waves. */if(s.y<2.6||s.y>24)continue;const sea=seaAround(ground,s.x,s.z);if(sea<.3)continue;v+=sea*9+Math.min(12,s.y)*.12;}else{if(s.sea<99||s.y<3.4)continue;}
      if(kind===13)v+=Math.min(14,s.rise)*.55-Math.max(0,s.y-48)*.2;else if(s.y>46)v-=3;
      if(kind===8)v+=wooded(s.biome)?3.2:0;if(kind===14)v+=wooded(s.biome)?2.6:s.biome.includes('MARSH')?1.2:0;if(kind===12)v+=wooded(s.biome)?1.4:s.biome.includes('GRASSLAND')?1:0;if(kind===10)v+=s.biome.includes('GRASSLAND')||s.biome==='ARID'?2.2:0;
      if(kind===15)v+=s.biome.includes('GRASSLAND')||s.biome==='ARID'?1.4:0;if(kind===17)v+=s.biome.includes('GRASSLAND')||wooded(s.biome)?1.4:0;
      if(kind===PETROL_STATION||kind===SUBSTATION)v+=s.biome.includes('GRASSLAND')||s.biome==='ARID'?1:0;
      if(kind===9||kind===10||kind===15||kind===PETROL_STATION)v-=Math.abs(s.road-19)*.05;else if(kind!==11&&kind!==16)v+=Math.min(60,s.road)*.012;
      if(v>score){score=v;best=s;}}
    if(!best)continue;const n=count.get(kind)??0;count.set(kind,n+1);out.push({id:`outpost-${kind}${n?`-${n+1}`:''}`,name:OUTPOSTS[kind]!.name[0],position:{x:best.x,y:best.y,z:best.z},kind});}
  if((ground.revision??8)>=10)sinkBoats(ground,[...taken,...out.map(o=>o.position)],spawn,seed,out);
  return out;
}
/** Part of the directions in which open water lies near. */
function seaAround(ground:OutpostGround,x:number,z:number):number{let wet=0;for(let i=0;i<16;i++){const c=Math.cos(i*Math.PI/8),s=Math.sin(i*Math.PI/8);for(const d of [35,60,90])if(ground.heightAt(x+c*d,z+s*d)<-.6)wet++;}return wet/48;}
/** Boats on level sand within a short swim of dry land. */
function sinkBoats(ground:OutpostGround,taken:readonly {x:number;z:number}[],spawn:{x:number;z:number},seed:number,out:Outpost[]):void{
  const rand=randomSource(seed+77291),span=ground.halfSize*.95,spots:{x:number;y:number;z:number;score:number}[]=[];
  for(let i=0;i<9000;i++){
    const x=(rand()*2-1)*span,z=(rand()*2-1)*span,luck=rand(),y=ground.heightAt(x,z);if(y>SUNKEN_BOATS.SHALLOW||y<SUNKEN_BOATS.DEEP||taken.some(p=>Math.hypot(p.x-x,p.z-z)<70))continue;
    let low=y,high=y,shore=99;for(let k=0;k<12;k++){const c=Math.cos(k*Math.PI/6),s=Math.sin(k*Math.PI/6);for(const d of [3,6]){const h=ground.heightAt(x+c*d,z+s*d);low=Math.min(low,h);high=Math.max(high,h);}for(const d of [22,30,38,46])if(ground.heightAt(x+c*d,z+s*d)>.4){shore=Math.min(shore,d);break;}}
    if(shore>46||high-low>2.2)continue;spots.push({x,y,z,score:luck*2-(high-low)*1.6-shore*.03-Math.abs(Math.hypot(x-spawn.x,z-spawn.z)-420)*.0012});}
  spots.sort((a,b)=>b.score-a.score);const sunk:{x:number;z:number}[]=[];
  for(const s of spots){if(sunk.length>=SUNKEN_BOATS.COUNT)break;if(sunk.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<SUNKEN_BOATS.APART))continue;out.push({id:`outpost-${SUNKEN_BOAT}${sunk.length?`-${sunk.length+1}`:''}`,name:OUTPOSTS[SUNKEN_BOAT]!.name[0],position:{x:s.x,y:s.y,z:s.z},kind:SUNKEN_BOAT});sunk.push(s);}
}
const TRAIL=[...OUTPOST,...NEW_PLACES,...POWER_PLACES];
/** The paper in one place names another: following the notes leads through all of them. */
export function nextOutpost<T extends {kind:number;position:{x:number;z:number}}>(all:readonly T[],from:{kind:number;x:number;z:number}):T|null{
  for(let i=1;i<TRAIL.length;i++){const kind=TRAIL[(TRAIL.indexOf(from.kind)+i)%TRAIL.length]!,found=all.filter(o=>o.kind===kind).sort((a,b)=>Math.hypot(a.position.x-from.x,a.position.z-from.z)-Math.hypot(b.position.x-from.x,b.position.z-from.z))[0];if(found)return found;}
  return null;
}
export function notePlace(site:LandmarkSite):{x:number;y:number;z:number}|null{const at=siteAnchor(site,'note');return at?{x:at.x,y:site.y+at.lift,z:at.z}:null;}
