import {randomSource,smoothstep,type Noise} from './noise';
import {palmShore,palmSuitability,surfaceClimate} from './climate';
import type {ClimateSample} from '../terrain/island';

/**
 * Woods of world revision 9. Trees stand in groves with a dense core, a thinner edge and open glades between them, instead of being
 * spread evenly. Everything is a pure function of the seed. Older worlds keep their own placement and never call this module.
 */
export const TREE={SPRUCE:0,OAK:1,FIR:2,PINE:3,BIRCH:4,PALM:5,ALPINE:6,MARSH_BIRCH:7,BROAD_PINE:8,BEECH:9,ALDER:10,ALDER_BUSHY:11,WILLOW:12,WILLOW_LOW:13,DUNE_PINE:14,WIND_PINE:15,ASPEN:16,ROWAN:17,TALL_OAK:18,FULL_SPRUCE:19} as const;
/** Renderer model of every kind that only revision 9 grows. */
export const WOODS_ASSETS:Readonly<Record<number,string>>={10:'alder',11:'alder_bushy',12:'willow',13:'willow_low',14:'dune_pine',15:'wind_pine',16:'aspen',17:'rowan',18:'tall_oak',19:'full_spruce'};
export const TREE_KINDS=20;
/** Kinds with broad leaves; conifers and palms keep theirs. */
export const LEAFY_TREES:ReadonlySet<number>=new Set([1,4,7,8,9,10,11,12,13,16,17,18]);

export interface WoodsWorld{
  halfSize:number;spawn:{x:number;z:number};noise:Noise;
  heightAt(x:number,z:number):number;slopeAt(x:number,z:number):number;climateAt(x:number,z:number,h:number):ClimateSample;biomeAt(x:number,z:number,h:number,slope:number,climate:ClimateSample):string;
  /** Outside roads, sites and large rocks. */
  clear(x:number,z:number,margin:number):boolean;
}
export interface PlantedTree{x:number;z:number;scale:number;rotation:number;species:number}
export interface PlantedShrub{x:number;z:number;scale:number;rotation:number;plant:string}
export interface Stand{/** trees per hectare */density:number;/** 0 glade .. 1 heart of a grove */core:number;/** 0..1 bank of the sea or of a marsh */bank:number;coast:number;marsh:number;forest:number;snow:number;arid:number}

/** Side of the planting grid; at most one tree stands in a cell. */
const CELL=3.7;
/** Trunks never stand closer, so a player always passes between them. */
export const TREE_SPACING=3.2;
const TREE_BUDGET=4300;

/** How the ground at one place is wooded. */
export function standAt(world:WoodsWorld,x:number,z:number,h:number,slope:number,climate:ClimateSample):Stand{
  const n=world.noise,wetland=n.at(x*.0071+72,z*.0071-31),{forest,marsh,snow,arid}=surfaceClimate(climate,h,slope,wetland);
  // The arrival clearing is framed by woods: groves close more readily in a ring around it.
  const arrival=Math.hypot(x-world.spawn.x,z-world.spawn.z),ring=smoothstep(40,62,arrival)*(1-smoothstep(105,150,arrival))*.16;
  // Two scales: groves of about 90 m, broken up by a finer wave so that their outline is ragged.
  const grove=n.fbm(x*.0112+211,z*.0112-93,3)*.76+n.at(x*.047-17,z*.047+61)*.24+ring,copse=n.fbm(x*.019-140,z*.019+75,3)*.8+n.at(x*.083+9,z*.083-4)*.2+ring;
  const core=smoothstep(.43,.59,grove),edge=smoothstep(.35,.45,grove)*(1-core),cluster=smoothstep(.58,.68,copse);
  const coast=(1-smoothstep(4.6,7.6,h))*smoothstep(2.1,2.9,h),lowland=1-smoothstep(38,56,h);
  const moist=smoothstep(.50,.62,climate.moisture)*(1-arid)*(1-snow),bank=moist*Math.exp(-(((h-4.5)/.95)**2))*(1-smoothstep(.22,.4,slope))*smoothstep(.40,.55,n.fbm(x*.017+33,z*.017+12,2));
  let density=forest*(core*250+edge*62+3);
  density+=(1-forest)*(1-marsh)*(1-arid)*(1-snow)*lowland*smoothstep(4.5,7,h)*(cluster*135+3);
  density+=arid*(cluster*30+3);
  density+=snow*(1-smoothstep(56,70,h))*(cluster*58+3);
  density*=1-marsh*.86;density+=marsh*(cluster*130+smoothstep(.42,.5,copse)*34+3);
  density*=1-coast*.85*(1-marsh);density+=coast*(1-marsh)*(smoothstep(.52,.62,copse)*115+4);density+=bank*86;
  density*=1-smoothstep(.34,.66,slope);
  return{density,core:Math.max(core*forest,cluster*(1-forest)),bank,coast,marsh,forest,snow,arid};
}

/** Kind of tree for one place. `stand` changes slowly over the ground, so neighbours form stands of a kind; `roll` is the tree's own chance. */
export function speciesAt(world:WoodsWorld,x:number,z:number,h:number,slope:number,climate:ClimateSample,at:Stand,roll:number,own:number):number{
  const n=world.noise,stand=n.at(x*.0138+401,z*.0138-219)*.72+own*.28,biome=world.biomeAt(x,z,h,slope,climate),wet=Math.max(at.marsh,at.bank);
  if(at.snow>.35||h>42)return roll<.68?TREE.ALPINE:roll<.86?TREE.FULL_SPRUCE:TREE.FIR;
  if(palmShore(biome,h,x,z,(px,pz)=>world.heightAt(px,pz))&&roll<palmSuitability(climate,h,biome)*.68)return TREE.PALM;
  if(own<wet*1.5&&(wet>.3||roll<wet*2)){return stand<.40?(roll<.62?TREE.WILLOW:TREE.WILLOW_LOW):stand<.76?(roll<.66?TREE.ALDER:TREE.ALDER_BUSHY):roll<.6?TREE.MARSH_BIRCH:roll<.8?TREE.WILLOW_LOW:TREE.ALDER;}
  if(at.coast>.45)return h<4.6&&roll<.72||roll<.42?TREE.DUNE_PINE:roll<.82?TREE.WIND_PINE:TREE.BROAD_PINE;
  if(at.arid>.45)return roll<.70?TREE.PINE:roll<.88?TREE.WIND_PINE:TREE.TALL_OAK;
  // Pioneers and small trees line the edge; the tall kinds close the heart of the wood.
  const rim=1-at.core;if(roll<rim*.46)return own<.36?TREE.ROWAN:own<.68?TREE.ASPEN:own<.88?TREE.BIRCH:TREE.OAK;
  const cold=smoothstep(.52,.40,climate.temperature)+smoothstep(20,36,h);
  const conifer=stand+cold*.45;
  if(conifer>.60)return own<.34?TREE.SPRUCE:own<.60?TREE.FULL_SPRUCE:own<.86?TREE.FIR:TREE.PINE;
  if(conifer>.50)return own<.40?TREE.PINE:own<.62?TREE.BROAD_PINE:own<.82?TREE.BIRCH:TREE.SPRUCE;
  if(conifer>.36)return own<.40?TREE.BEECH:own<.66?TREE.TALL_OAK:own<.86?TREE.OAK:TREE.ASPEN;
  return own<.36?TREE.BIRCH:own<.68?TREE.ASPEN:own<.88?TREE.OAK:TREE.BEECH;
}

/** A trunk needs even ground around its foot: none on a lip or half inside a step. */
function rooted(world:WoodsWorld,x:number,z:number,h:number):boolean{for(const [dx,dz] of [[.8,0],[-.8,0],[0,.8],[0,-.8]] as const)if(Math.abs(world.heightAt(x+dx,z+dz)-h)>.62)return false;return true;}
/** Direction in which the sea wind bends a crown: up the shore, away from the water. */
function inland(world:WoodsWorld,x:number,z:number):number{let dx=0,dz=0;for(let i=0;i<8;i++){const a=i*Math.PI/4,h=Math.max(-3,Math.min(9,world.heightAt(x+Math.cos(a)*34,z+Math.sin(a)*34)));dx+=Math.cos(a)*h;dz+=Math.sin(a)*h;}return Math.atan2(-dz,dx);}

export function plantWoods(world:WoodsWorld,seed:number,kept:readonly {x:number;z:number}[]=[]):PlantedTree[]{
  const span=world.halfSize*.94,n=Math.floor(span*2/CELL),rand=randomSource(seed+90139),found:{x:number;z:number;h:number;slope:number;climate:ClimateSample;at:Stand;chance:number}[]=[];let expected=0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=-span+(i+rand())*CELL,z=-span+(j+rand())*CELL,chance=rand(),h=world.heightAt(x,z);if(h<2.6||h>62)continue;
    const slope=world.slopeAt(x,z);if(slope>.62)continue;
    const climate=world.climateAt(x,z,h),at=standAt(world,x,z,h,slope,climate),share=at.density*CELL*CELL/1e4*1.12;if(share<=0||chance>share*1.02)continue;
    expected++;found.push({x,z,h,slope,climate,at,chance:chance/share});
  }
  const keep=Math.min(1,TREE_BUDGET/Math.max(1,expected*.9)),grid=new Map<string,{x:number;z:number}[]>(),key=(x:number,z:number)=>`${Math.floor(x/4)},${Math.floor(z/4)}`,remember=(p:{x:number;z:number})=>{const k=key(p.x,p.z),cell=grid.get(k);if(cell)cell.push(p);else grid.set(k,[p]);},trees:PlantedTree[]=[];
  for(const p of kept)remember(p);
  for(const f of found){
    const own=rand(),roll=rand(),size=rand(),turn=rand()*Math.PI*2,{x,z,h}=f;if(f.chance>keep)continue;
    // The arrival clearing and the beach below it stay open.
    if(Math.hypot(x-world.spawn.x,z-world.spawn.z)<(h<5.5?46:32)||!world.clear(x,z,4.4)||!rooted(world,x,z,h))continue;
    const gap=f.at.core>.5?TREE_SPACING:TREE_SPACING+1;let crowded=false;for(let a=-1;a<=1&&!crowded;a++)for(let b=-1;b<=1&&!crowded;b++)for(const t of grid.get(key(x+a*4,z+b*4))??[])if(Math.hypot(t.x-x,t.z-z)<gap){crowded=true;break;}if(crowded)continue;
    const species=speciesAt(world,x,z,h,f.slope,f.climate,f.at,roll,own),windward=species===TREE.DUNE_PINE||species===TREE.WIND_PINE;
    // Grown trees in the heart, younger ones towards the open ground.
    const scale=(windward?.74:.70+f.at.core*.10)+size*size*.30+size*.22;
    trees.push({x,z,scale,rotation:windward?inland(world,x,z)+(turn/Math.PI-1)*.38:turn,species});remember({x,z});
  }
  return trees;
}

/** Saplings and bushes around the groves: thick at the edge of a wood and on wet banks, few in the shade and in the open. No collision. */
export function plantUndergrowth(world:WoodsWorld,seed:number,free:(x:number,z:number,radius:number)=>boolean):PlantedShrub[]{
  const rand=randomSource(seed+90187),span=world.halfSize*.94,step=9.5,n=Math.floor(span*2/step),out:PlantedShrub[]=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=-span+(i+rand())*step,z=-span+(j+rand())*step,chance=rand(),kind=rand(),count=rand(),h=world.heightAt(x,z);if(h<2.9||h>50)continue;const slope=world.slopeAt(x,z);if(slope>.52)continue;
    const climate=world.climateAt(x,z,h),at=standAt(world,x,z,h,slope,climate),rim=at.forest*smoothstep(4,40,at.density)*(1-smoothstep(70,130,at.density)),wet=Math.max(at.marsh,at.bank);
    if(chance>Math.min(.9,rim*.95+at.core*at.forest*.44+wet*.62+at.coast*(1-wet)*.10+at.snow*.12+.02))continue;
    const cold=at.snow>.3||h>32,plant=wet>.35?(kind<.62?'shrub_willow':'birch_sapling'):cold?(kind<.5?'juniper':'spruce_sapling'):at.coast>.4?(kind<.6?'juniper':'pine_sapling'):at.arid>.4?'juniper':kind<.30?'shrub_hazel':kind<.46?'shrub_oak':kind<.62?'spruce_sapling':kind<.76?'beech_sapling':kind<.88?'birch_sapling':'oak_sapling';
    const members=2+Math.floor(count*4);
    for(let m=0;m<members;m++){const a=rand()*Math.PI*2,r=m?1.1+rand()*2.7:0,size=rand(),turn=rand()*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
      if(Math.hypot(px-world.spawn.x,pz-world.spawn.z)<24||!world.clear(px,pz,3.6)||world.heightAt(px,pz)<2.8||world.slopeAt(px,pz)>.56||!free(px,pz,.55))continue;
      out.push({x:px,z:pz,scale:/sapling/.test(plant)?.75+size*.75:.62+size*.5,rotation:turn,plant});}
  }
  return out;
}
