import {smoothstep,type Noise} from './noise';
import {seaGround,seaRocky} from './seaFloor';

/** What grows and lies on the bed of a deep sea. Everything follows from the seed and the place, so nothing is saved. */
export type SeaKind='grass'|'kelp'|'wrack'|'fan'|'sponge'|'anemone'|'urchin'|'star'|'shell'|'boulder0'|'boulder1'|'boulder2';
export const SEA_KINDS:readonly SeaKind[]=['grass','kelp','wrack','fan','sponge','anemone','urchin','star','shell','boulder0','boulder1','boulder2'];
export const SEA_CELL=8;
export interface SeaThing{kind:SeaKind;x:number;y:number;z:number;yaw:number;/** Lean with the ground. */nx:number;nz:number;size:number;tall:number;shade:number}
export interface SeaBed{readonly noise:Noise;heightAt(x:number,z:number):number;/** Kept clear: buildings and the way to their entrances. */free?(x:number,z:number):boolean}
/** Share of each plant at a depth of `d` metres: light ends the grass first, then the kelp. */
export const grows={grass:(d:number)=>smoothstep(1.6,2.8,d)*(1-smoothstep(7.5,11.5,d)),kelp:(d:number)=>smoothstep(5,7.5,d)*(1-smoothstep(17,23,d)),wrack:(d:number)=>smoothstep(1.2,2.2,d)*(1-smoothstep(9,14,d)),cold:(d:number)=>smoothstep(9,15,d)};
const hash=(seed:number,x:number,z:number,n:number)=>{let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(n,1274126177)^seed;h=Math.imul(h^h>>>13,1103515245);h=Math.imul(h^h>>>15,1597334677);return((h^h>>>16)>>>0)/4294967296;};
/** Everything on one square of the bed; `only` stops after the rocks, which come first. */
export function seaCell(bed:SeaBed,cx:number,cz:number,only?:'rocks'):SeaThing[]{
  const {noise}=bed,out:SeaThing[]=[],mx=(cx+.5)*SEA_CELL,mz=(cz+.5)*SEA_CELL;if(bed.heightAt(mx,mz)>-1)return out;
  let n=0;const roll=()=>hash(noise.seed,cx,cz,n++),spot=()=>{const x=(cx+roll())*SEA_CELL,z=(cz+roll())*SEA_CELL;return{x,z,y:bed.heightAt(x,z)};};
  const put=(kind:SeaKind,p:{x:number;y:number;z:number},size:number,tall=size):void=>{const e=.7;out.push({kind,...p,yaw:roll()*Math.PI*2,nx:(bed.heightAt(p.x-e,p.z)-bed.heightAt(p.x+e,p.z))/(2*e),nz:(bed.heightAt(p.x,p.z-e)-bed.heightAt(p.x,p.z+e))/(2*e),size,tall,shade:.78+roll()*.44});};
  const free=(p:{x:number;z:number})=>!bed.free||bed.free(p.x,p.z),rocky=seaRocky(noise,mx,mz);
  // Rocks first; what grows on stone stands round and on them.
  const stones=rocky>.15?Math.floor(rocky*3.2+roll()):roll()<.05?1:0,rocks:{x:number;z:number;y:number;r:number}[]=[];
  for(let k=0;k<stones;k++){const p=spot();if(p.y>-4.5||!free(p))continue;const big=roll(),size=.55+big*big*big*(1.2+rocky*2.4);if(p.y+size*1.25>-2.2)continue;put(`boulder${Math.floor(roll()*3)}` as SeaKind,{...p,y:p.y-size*.22},size,size*(.65+roll()*.5));rocks.push({...p,r:size});}
  // Below the kelp the light is gone and sand would lie bare: small groups of stones carry the life of the deep. Their dice are their own, so the shallows stay as they were.
  const deep=smoothstep(14,19,-bed.heightAt(mx,mz)),kept=n,first=rocks.length;n=900;
  if(deep>0&&rocky<=.35&&roll()<deep*(.10+.42*smoothstep(.40,.60,noise.fbm(mx*.016+90,mz*.016-210,2)))){const c=spot(),many=2+Math.floor(roll()*3);for(let k=0;k<many;k++){const a=roll()*Math.PI*2,far=k?.9+roll()*1.6:0,x=c.x+Math.cos(a)*far,z=c.z+Math.sin(a)*far,p={x,z,y:bed.heightAt(x,z)},size=(k?.45:.8)+roll()*(k?.5:.9);if(p.y>-13||!free(p))continue;put(`boulder${Math.floor(roll()*3)}` as SeaKind,{...p,y:p.y-size*.24},size,size*(.6+roll()*.45));rocks.push({...p,r:size});}}
  if(only)return out;
  n=2000;for(const r of rocks.slice(first))for(let j=0;j<3;j++){const b=roll()*Math.PI*2,far=r.r*(1+roll()*.7),x=r.x+Math.cos(b)*far,z=r.z+Math.sin(b)*far,g={x,z,y:bed.heightAt(x,z)},t=roll();if(free(g))put(t<.38?'fan':t<.72?'sponge':t<.9?'anemone':'star',g,.55+roll()*.75);}
  n=kept;
  for(let k=0;k<46;k++){const p=spot(),d=-p.y;if(d<1.4||!free(p))continue;const g=seaGround(noise,p.x,p.z,p.y,0),stone=Math.max(g.rock,rocky*.8,...rocks.map(r=>1-smoothstep(r.r*.8,r.r*1.7,Math.hypot(r.x-p.x,r.z-p.z)))),inside=rocks.some(r=>Math.hypot(r.x-p.x,r.z-p.z)<r.r*.75),q=roll();
    if(inside)continue;
    const meadow=smoothstep(.42,.54,noise.fbm(p.x*.028+301,p.z*.028-77,2)),forest=smoothstep(.45,.60,noise.fbm(p.x*.019-140,p.z*.019+260,2));
    if(q<meadow*grows.grass(d)*(1-stone)*.95){/* tufts stand close together */const high=.45+roll()*.6;for(let q=0;q<3;q++){const x=p.x+(q?(roll()-.5)*1.1:0),z=p.z+(q?(roll()-.5)*1.1:0);put('grass',{x,z,y:bed.heightAt(x,z)},.75+roll()*.6,high*(.8+roll()*.4));}continue;}
    if(q>.62&&q<.62+forest*grows.kelp(d)*(.07+.15*stone)){put('kelp',p,.8+roll()*.5,Math.min(d-1.1,3.2+roll()*5.4));continue;}
    if(q>.40&&q<.40+stone*grows.wrack(d)*.42){put('wrack',p,.6+roll()*.7);continue;}
    const cold=grows.cold(d);if(q<stone*cold*.10){put('fan',p,.5+roll()*.8);continue;}if(q<stone*cold*.17){put('sponge',p,.45+roll()*.7);continue;}if(q<stone*(.17+.1*cold)*smoothstep(3,6,d)){put('anemone',p,.6+roll()*.6);continue;}
    if(q>.955){const r=roll();put(r<.34?'star':r<.62&&stone>.3?'urchin':'shell',p,.7+roll()*.7);}}
  return out;
}
/** Top of the highest rock on the bed within `reach` metres, or -Infinity. */
export function rockTop(bed:SeaBed,x:number,z:number,reach:number):number{
  let top=-Infinity;const n=(v:number)=>Math.floor(v/SEA_CELL);for(let i=n(x-reach-3);i<=n(x+reach+3);i++)for(let k=n(z-reach-3);k<=n(z+reach+3);k++)for(const r of seaCell(bed,i,k,'rocks'))if(Math.hypot(r.x-x,r.z-z)<reach+r.size)top=Math.max(top,r.y+r.tall*1.25);return top;
}
