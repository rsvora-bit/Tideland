import {runAll,type Steps} from '../core/steps';
import {SeaFloor,drawSeaGround,seaBed} from '../world/seaFloor';
import * as THREE from 'three';
import {WORLD,WORLD_GENERATION_5,WORLD_REVISION_6} from '../config/balance';
import type {WorldGeneration,WorldRevision} from '../core/types';
import {gridHeight} from './heightGrid';
import {Noise,randomSource,smoothstep} from '../world/noise';
import {climateWarp,coastBreaks,landRelief,relief} from './relief';
import {surfaceClimate} from '../world/climate';
import {DEVELOPMENT_ISLAND,developmentTerrainHeight,inDevelopmentSea} from '../world/developmentIsland';
import {DEVELOPMENT_FRESH_WATER,SHORE,carveFreshWater,tideAt,freshCells,freshWaterDistance,type FreshWaterPlan} from '../world/freshWater';
import {planFreshWater} from '../world/freshPlan';

/** `computeVertexNormals` of Three.js on plain arrays: the same numbers in a fraction of the time. */
export function groundNormals(geometry:THREE.BufferGeometry):void{
  const p=geometry.getAttribute('position').array as Float32Array,q=geometry.getAttribute('normal').array as Float32Array,index=geometry.index!.array;q.fill(0);
  for(let i=0;i<index.length;i+=3){const a=index[i]!*3,b=index[i+1]!*3,c=index[i+2]!*3,bx=p[b]!,by=p[b+1]!,bz=p[b+2]!,ux=p[c]!-bx,uy=p[c+1]!-by,uz=p[c+2]!-bz,vx=p[a]!-bx,vy=p[a+1]!-by,vz=p[a+2]!-bz,x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    q[a]!+=x;q[a+1]!+=y;q[a+2]!+=z;q[b]!+=x;q[b+1]!+=y;q[b+2]!+=z;q[c]!+=x;q[c+1]!+=y;q[c+2]!+=z;}
  for(let i=0;i<q.length;i+=3){const x=q[i]!,y=q[i+1]!,z=q[i+2]!,f=1/(Math.sqrt(x*x+y*y+z*z)||1);q[i]=x*f;q[i+1]=y*f;q[i+2]=z*f;}
}
export type TerrainBiome='COAST'|'TEMPERATE FOREST'|'TEMPERATE GRASSLAND'|'WETLAND / MARSH'|'ARID'|'SNOW / ALPINE'|'ROCKY MOUNTAIN';
export interface ClimateSample{temperature:number;moisture:number;continentalness:number}
export interface SatelliteIsland{x:number;z:number;radiusX:number;radiusZ:number;height:number}

export function terrainRockWeight(slope:number,elevation:number,generation:WorldGeneration):number {
  const slopeRock=generation===5?smoothstep(.20,.56,slope):smoothstep(.13,.43,slope);
  const altitudeRock=generation===5?smoothstep(48,78,elevation):smoothstep(31,52,elevation);
  return Math.max(slopeRock,altitudeRock)*.95;
}

export class IslandTerrain {
  readonly noise:Noise;
  readonly geometry!:THREE.PlaneGeometry;
  readonly heights!:Float32Array;
  readonly heightTexture!:THREE.DataTexture;
  readonly spawn:{x:number;y:number;z:number};
  readonly size:number;readonly halfSize:number;readonly resolution:number;readonly bounds:{minX:number;maxX:number;minZ:number;maxZ:number};readonly satellites:SatelliteIsland[]=[];
  readonly step:number;
  /** Coarse bed round the fine ground of worlds with a deep sea, or null. */
  readonly sea!:SeaFloor|null;
  /** Lakes and rivers cut into this ground, or null: older islands have only the sea. */
  readonly fresh!:FreshWaterPlan|null;
  /** Vertices near fresh water; the others need not ask how far it is. */
  private nearFresh:Uint8Array|null=null;
  readonly steps:Steps;
  constructor(seed:number,readonly generation:WorldGeneration=5,readonly revision:WorldRevision=5,readonly developmentIsland=false,/** The caller runs `steps` itself; until then there is no ground. */later=false){
    this.noise=new Noise(seed);
    const expanded=generation===5&&revision>=6,scale=expanded?WORLD_REVISION_6.HORIZONTAL_SCALE:1;
    this.size=developmentIsland?DEVELOPMENT_ISLAND.sizeMeters:expanded?WORLD_REVISION_6.SIZE:generation===5?WORLD_GENERATION_5.SIZE:WORLD.SIZE;this.resolution=developmentIsland?DEVELOPMENT_ISLAND.terrainResolution:expanded?WORLD_REVISION_6.RESOLUTION:generation===5?WORLD_GENERATION_5.RESOLUTION:WORLD.RESOLUTION;this.halfSize=this.size/2;this.step=this.size/this.resolution;this.bounds={minX:-this.halfSize,maxX:this.halfSize,minZ:-this.halfSize,maxZ:this.halfSize};
    const rand=randomSource(seed+0x31a7);
    if(developmentIsland)this.spawn={x:0,y:8,z:0};
    else if(generation===5){const count=3+Math.floor(rand()*5);for(let i=0;i<count;i++){const a=i/count*Math.PI*2+(rand()-.5)*.32,r=(525+rand()*62)*scale,base=(34+rand()*34)*scale;this.satellites.push({x:Math.cos(a)*r,z:Math.sin(a)*r,radiusX:base*(.78+rand()*.48),radiusZ:base*(.72+rand()*.5),height:7+rand()*10});}const angle=2.25+rand()*.34,radius=(414+rand()*18)*scale;this.spawn={x:Math.cos(angle)*radius,y:6.1,z:Math.sin(angle)*radius};}
    else if(generation>=3){const angle=rand()*Math.PI*2,radius=generation>=4?238+rand()*28:174+rand()*34;this.spawn={x:Math.cos(angle)*radius,y:6.1,z:Math.sin(angle)*radius};}
    else this.spawn={x:28,y:6.1,z:212};
    this.steps=this.shapeSteps(seed);if(!later)runAll(this.steps);
  }
  private*shapeSteps(seed:number):Steps{
    const own=this as {-readonly [K in 'geometry'|'heights'|'sea'|'fresh'|'heightTexture']:IslandTerrain[K]},{generation,revision,developmentIsland,resolution:n}=this;
    own.geometry=new THREE.PlaneGeometry(this.size,this.size,n,n);this.geometry.rotateX(-Math.PI/2);
    const p=this.geometry.getAttribute('position');own.heights=new Float32Array((n+1)*(n+1));
    const texData=new Uint8Array(p.count*4);
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),h=this.rawHeight(x,z);p.setY(i,h);this.heights[i]=h;const v=Math.round(Math.max(0,Math.min(1,(h+20)/100))*255);/* Red is the height, green how far the sea reaches. */texData.set([v,255,v,255],i*4);if(i%4096===4095)yield;}
    own.sea=generation===5&&revision>=13&&!developmentIsland?new SeaFloor(this.halfSize,this.step,this.noise,(x,z)=>this.rawHeight(x,z)):null;
    if(this.sea){this.sea.hem(this.heights,n);for(let i=0;i<p.count;i++)if(i<=n||i>=n*(n+1)||i%(n+1)===0||i%(n+1)===n)p.setY(i,this.heights[i]!);}
    yield;own.fresh=developmentIsland?DEVELOPMENT_FRESH_WATER:generation===5&&revision>=10?this.cutFreshWater(seed,texData):null;
    if(developmentIsland)for(let i=0;i<p.count;i++)texData[i*4+1]=Math.round(tideAt(DEVELOPMENT_FRESH_WATER,p.getX(i),p.getZ(i))*255);
    yield;groundNormals(this.geometry);yield;
    this.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(p.count*3),3));this.geometry.setAttribute('surfaceWeights',new THREE.BufferAttribute(new Float32Array(p.count*3),3));this.geometry.setAttribute('surfaceClimate',new THREE.BufferAttribute(new Float32Array(p.count*4),4));
    for(let i=0;i<p.count;i++){this.describeSurface(i);if(i%4096===4095)yield;}
    own.heightTexture=new THREE.DataTexture(texData,n+1,n+1,THREE.RGBAFormat);this.heightTexture.minFilter=THREE.LinearFilter;this.heightTexture.magFilter=THREE.LinearFilter;this.heightTexture.needsUpdate=true;
    this.spawn.y=this.heightAt(this.spawn.x,this.spawn.z)+2;
  }
  private cutFreshWater(seed:number,texture:Uint8Array):FreshWaterPlan{
    const plan=planFreshWater({halfSize:this.halfSize,spawn:this.spawn,heightAt:(x,z)=>this.heightAt(x,z)},seed,this.revision>=11),n=this.resolution,p=this.geometry.getAttribute('position'),near=this.nearFresh=new Uint8Array(p.count);
    for(const cell of freshCells(plan)){const x0=Math.max(0,Math.ceil((cell.x+this.halfSize)/this.step)),x1=Math.min(n,Math.ceil((cell.x+cell.side+this.halfSize)/this.step)-1),z0=Math.max(0,Math.ceil((cell.z+this.halfSize)/this.step)),z1=Math.min(n,Math.ceil((cell.z+cell.side+this.halfSize)/this.step)-1);
      for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++){const i=j*(n+1)+k,h=carveFreshWater(plan,p.getX(i),p.getZ(i),this.heights[i]!);near[i]=1;p.setY(i,h);this.heights[i]=h;const v=Math.round(Math.max(0,Math.min(1,(h+20)/100))*255);texture.set([v,Math.round(tideAt(plan,p.getX(i),p.getZ(i))*255),v,255],i*4);}}
    return plan;
  }
  /** Vertex colour, surface weights and climate of one terrain vertex, from its height and normal. */
  private describeSurface(i:number):void{
      const p=this.geometry.attributes.position!.array as Float32Array,{normals,colors,weights,climateWeights}=this.picture??={normals:this.geometry.attributes.normal!.array as Float32Array,colors:this.geometry.attributes.color!.array as Float32Array,weights:this.geometry.attributes.surfaceWeights!.array as Float32Array,climateWeights:this.geometry.attributes.surfaceClimate!.array as Float32Array};
      const x=p[i*3]!,z=p[i*3+2]!,h=p[i*3+1]!,slope=1-normals[i*3+1]!,n1=this.noise.fbm(x*.09,z*.09,3);
      const rock=terrainRockWeight(slope,h,this.generation);
      let sand=(1-smoothstep(1.6,4.8,h))*(1-rock);
      // The bed and the edge of a river are gravel and mud, not grass.
      if(this.fresh&&this.nearFresh?.[i])sand=Math.max(sand,(1-smoothstep(.4,SHORE+1.6,freshWaterDistance(this.fresh,x,z)))*.86*(1-rock));
      if((this.sea||this.developmentIsland&&inDevelopmentSea(x,z))&&h<-2.4){drawSeaGround(this.noise,x,z,h,slope,rock,i,weights,climateWeights,colors);return;}
      weights[i*3]=sand;weights[i*3+1]=rock;weights[i*3+2]=1-sand-rock;
      const variation=.87+n1*.24;let tr=1,tg=1,tb=1,arid=0,snow=0,forest=0,marsh=0;if(this.generation===5){const c=this.climateAtRaw(x,z,h),wetlandNoise=this.revision>=6?this.noise.at(x*.0071+72,z*.0071-31):0;({snow,arid,forest,marsh}=surfaceClimate(c,h,slope,wetlandNoise));tr=.95+(.78-.95)*forest;tg=1+(.94-1)*forest;tb=.86+(.72-.86)*forest;tr+=(1.08-tr)*arid;tg+=(.93-tg)*arid;tb+=(.70-tb)*arid;tr+=(1.28-tr)*snow;tg+=(1.30-tg)*snow;tb+=(1.34-tb)*snow;tr+=(.91-tr)*rock;tg+=(.94-tg)*rock;tb+=(.96-tb)*rock;tr+=(1.03-tr)*marsh;tg+=(.99-tg)*marsh;tb+=(.87-tb)*marsh;}/* Wet ground beside fresh water. */if(this.fresh?.even&&this.nearFresh?.[i]){const dry=.66+.34*smoothstep(0,3,freshWaterDistance(this.fresh,x,z));tr*=dry;tg*=dry;tb*=dry;}colors[i*3]=variation*tr;colors[i*3+1]=variation*tg;colors[i*3+2]=variation*tb;
      climateWeights[i*4]=arid;climateWeights[i*4+1]=snow;climateWeights[i*4+2]=forest;climateWeights[i*4+3]=marsh;
  }
  /** Levels the yards of landmark sites into terraces that blend into the slope around them. Heights, normals and surface weights follow. */
  levelSites(yards:readonly {x:number;z:number;y:number;inner:number;outer:number;/** Before a quay the ground falls to the sea bed: the way it looks, metres from the middle of the yard, half its length. */quay?:{yaw:number;at:number;wide:number}}[]):void{
    const n=this.resolution,p=this.geometry.getAttribute('position') as THREE.BufferAttribute,touched=new Set<number>();
    for(const yard of yards){const x0=Math.max(0,Math.floor((yard.x-yard.outer+this.halfSize)/this.step)),x1=Math.min(n,Math.ceil((yard.x+yard.outer+this.halfSize)/this.step)),z0=Math.max(0,Math.floor((yard.z-yard.outer+this.halfSize)/this.step)),z1=Math.min(n,Math.ceil((yard.z+yard.outer+this.halfSize)/this.step));
      for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++){const i=j*(n+1)+k,d=Math.hypot(p.getX(i)-yard.x,p.getZ(i)-yard.z);if(d>=yard.outer)continue;const h=this.heights[i]!,w=1-smoothstep(yard.inner,yard.outer,d),q=yard.quay;let v=h+(yard.y-h)*w;
        if(q){const dx=p.getX(i)-yard.x,dz=p.getZ(i)-yard.z,out=dx*Math.sin(q.yaw)+dz*Math.cos(q.yaw)-q.at,along=Math.abs(dx*Math.cos(q.yaw)-dz*Math.sin(q.yaw));if(out>0){const near=1-smoothstep(q.wide+2,q.wide+16,along),sea=Math.min(h,-1.6-out*.16);v=v+(sea-v)*near;}}this.heights[i]=v;touched.add(i);}}
    this.settle(touched);
  }
  /** Gives single corners of the ground a new height: the beds of roads and railways. */
  shape(heights:ReadonlyMap<number,number>):void{for(const [i,h] of heights)this.heights[i]=h;this.settle(new Set(heights.keys()));}
  private picture:{normals:Float32Array;colors:Float32Array;weights:Float32Array;climateWeights:Float32Array}|null=null;private later:Set<number>|null=null;
  /** Between `hold` and `release` lie several works on the ground, after which its picture is brought up to date once. Heights are right all the time. */
  hold():void{this.later??=new Set();}
  release():void{const touched=this.later;this.later=null;if(touched)this.settle(touched);}
  private settle(touched:ReadonlySet<number>):void{
    if(this.later){for(const i of touched)this.later.add(i);return;}
    const p=this.geometry.getAttribute('position') as THREE.BufferAttribute,texture=this.heightTexture.image.data as Uint8Array;
    if(!touched.size)return;for(const i of touched){p.setY(i,this.heights[i]!);texture[i*4]=texture[i*4+2]=Math.round(Math.max(0,Math.min(1,(this.heights[i]!+20)/100))*255);}
    groundNormals(this.geometry);for(const i of touched)this.describeSurface(i);p.needsUpdate=true;this.heightTexture.needsUpdate=true;for(const name of ['color','surfaceWeights','surfaceClimate','normal'])this.geometry.getAttribute(name).needsUpdate=true;
  }
  private rawHeight(x:number,z:number):number {
    if(this.developmentIsland)return developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z);
    if(this.generation===1)return this.legacyHeight(x,z);
    const base=this.generation===5?(this.revision>=6?this.generation5Height(x/WORLD_REVISION_6.HORIZONTAL_SCALE,z/WORLD_REVISION_6.HORIZONTAL_SCALE):this.generation5Height(x,z)):this.generation>=4?this.expandedHeight(x,z):this.geologicalHeight(x,z);
    if(this.generation===2)return base;
    const starter=1-smoothstep(13,35,Math.hypot(x-this.spawn.x,z-this.spawn.z));
    return base*(1-starter)+4.3*starter;
  }
  private legacyHeight(x:number,z:number):number {
    const n=this.noise;const wx=x+(n.fbm(x*.007,z*.007,3)-.5)*40,wz=z+(n.fbm(x*.007+32,z*.007-11,3)-.5)*35;
    const radius=Math.sqrt(wx*wx+wz*wz*.92);const edge=269+(n.at(x*.009+12,z*.009-20)-.5)*43-radius;
    let h=-10+12*smoothstep(-32,22,edge)+3.5*smoothstep(13,70,edge);
    const broad=n.fbm(x*.008+3,z*.008-2,5);const ridge=Math.pow(1-Math.abs(n.fbm(x*.013-9,z*.013+2,4)*2-1),2);
    const north=smoothstep(140,-120,z);const hills=(Math.pow(broad,1.7)*46+ridge*12)*(0.4+north*.9);
    h+=hills*smoothstep(28,145,edge);
    h+=(n.fbm(x*.08,z*.08,3)-.5)*1.7*smoothstep(4,45,edge);
    // Two naturally broad open meadows support freely placed starter foundations.
    const clearing=1-smoothstep(14,36,Math.hypot(x-28,z-212));h=h*(1-clearing)+4.1*clearing;
    const meadow=1-smoothstep(17,46,Math.hypot(x+54,z-102));h=h*(1-meadow)+11.8*meadow;
    return h;
  }
  /** Broad folded ridges, a sheltered valley and broken coastal shelves.
   * Generation 1 remains byte-for-byte above for existing saves and node IDs. */
  private geologicalHeight(x:number,z:number):number {
    const n=this.noise;
    const wx=x+(n.fbm(x*.005,z*.005,3)-.5)*65;
    const wz=z+(n.fbm(x*.005+37,z*.005-19,3)-.5)*52;
    const angle=Math.atan2(wz,wx),radius=Math.hypot(wx,wz*.96);
    const edge=267+Math.sin(angle*3+.8)*17+Math.sin(angle*7-1.3)*8+(n.at(x*.021,z*.021)-.5)*15-radius;
    let h=-11+13*smoothstep(-34,21,edge)+3*smoothstep(15,75,edge);
    const ridgeAxis=wx*.78+wz*.29+16;
    const spine=Math.exp(-Math.pow(ridgeAxis/65,2))*Math.exp(-Math.pow((wz+65)/165,2));
    const shoulder=Math.exp(-Math.pow((wx-111)/92,2)-Math.pow((wz+53)/112,2));
    const valley=Math.exp(-Math.pow((wx-40)/33,2)-Math.pow((wz-12)/132,2));
    const meso=n.fbm(wx*.017+2,wz*.012-4,3);
    const folded=spine*(43+meso*25)+shoulder*30-valley*14;
    h+=Math.max(0,folded)*smoothstep(24,100,edge);
    h+=(n.fbm(wx*.034,wz*.029,3)-.5)*3.6*smoothstep(10,65,edge);
    const clearing=1-smoothstep(14,36,Math.hypot(x-28,z-212));h=h*(1-clearing)+4.1*clearing;
    const meadow=1-smoothstep(17,46,Math.hypot(x+54,z-102));h=h*(1-meadow)+11.8*meadow;
    const preserveSpawn=1-smoothstep(20,44,Math.hypot(x-28,z-212));
    return h*(1-preserveSpawn)+this.legacyHeight(x,z)*preserveSpawn;
  }
  /** Generation 4 spreads elevation across several ridges and uses a warped,
   * lobed coastline so the island reads as a broad landmass rather than a
   * near-perfect circle with one mountain in the middle. */
  private expandedHeight(x:number,z:number):number {
    const n=this.noise;
    const wx=x+(n.fbm(x*.0043+7,z*.0043-13,3)-.5)*84;
    const wz=z+(n.fbm(x*.0043-21,z*.0043+9,3)-.5)*70;
    const angle=Math.atan2(wz,wx),radius=Math.hypot(wx/1.035,wz/.965);
    const coastNoise=(n.fbm(Math.cos(angle)*1.55+31,Math.sin(angle)*1.55-17,3)-.5)*48;
    const edge=319+Math.sin(angle*2+.6)*31+Math.sin(angle*5-1.15)*17+Math.sin(angle*9+.4)*7+coastNoise-radius;
    let h=-12+14.2*smoothstep(-38,22,edge)+3.9*smoothstep(12,96,edge);
    const land=smoothstep(20,112,edge);
    const ridgeWest=Math.exp(-Math.pow((wx*.78+wz*.24+104)/67,2)-Math.pow((wz+55)/178,2));
    const ridgeNorth=Math.exp(-Math.pow((wx-18)/142,2)-Math.pow((wz+178)/62,2));
    const ridgeEast=Math.exp(-Math.pow((wx-151)/74,2)-Math.pow((wz-24)/128,2));
    const southHills=Math.exp(-Math.pow((wx+34)/155,2)-Math.pow((wz-146)/80,2));
    const centralValley=Math.exp(-Math.pow((wx+5)/86,2)-Math.pow((wz+3)/108,2));
    const folded=n.fbm(wx*.013+5,wz*.012-7,4),detail=n.fbm(wx*.031-11,wz*.028+4,3);
    h+=(ridgeWest*(22+folded*18)+ridgeNorth*(18+folded*16)+ridgeEast*(24+detail*14)+southHills*(9+folded*8)-centralValley*8.5)*land;
    h+=(folded-.48)*8.5*land+(detail-.5)*3.2*smoothstep(8,70,edge);
    return h;
  }

  /** Generation 5 combines a warped continental shelf, broad directional lobes,
   * several independent massifs and deterministic satellite islands. */
  private generation5Height(x:number,z:number):number{
    const n=this.noise,wx=x+(n.fbm(x*.0027+17,z*.0027-9,4)-.5)*132,wz=z+(n.fbm(x*.0025-31,z*.0025+22,4)-.5)*112;
    const angle=Math.atan2(wz,wx),radius=Math.hypot(wx/1.08,wz/.94),coast=(n.fbm(Math.cos(angle)*1.8+41,Math.sin(angle)*1.8-27,4)-.5)*76;
    const coastalLobe=(center:number,width:number)=>Math.exp(-Math.pow(Math.atan2(Math.sin(angle-center),Math.cos(angle-center))/width,2));
    let edge=505+Math.sin(angle*2+.5)*48+Math.sin(angle*3-1.1)*31+Math.sin(angle*7+.9)*15+coast-radius;
    // A few broad directional cuts and shelves create readable bays and
    // peninsulas without high-frequency coastline noise or isolated slivers.
    edge+=72*coastalLobe(-.22,.23)+54*coastalLobe(2.72,.31)-82*coastalLobe(1.31,.20)-62*coastalLobe(-2.08,.26);
    if(this.revision>=7){edge+=coastBreaks(n,x,z);for(const island of this.satellites){const s=WORLD_REVISION_6.HORIZONTAL_SCALE,reach=Math.max(island.radiusX,island.radiusZ)/s+42;edge-=230*Math.exp(-Math.pow(Math.hypot(x-island.x/s,z-island.z/s)/reach,4));}}
    let satelliteHeight=-20;
    const worldScale=this.revision>=6?WORLD_REVISION_6.HORIZONTAL_SCALE:1;
    // The same for every small island, so it is worked out once.
    const ragged=this.revision>=7&&this.satellites.length?1.12-relief(n,x,z,46,10)*.62:1,mottle=this.satellites.length?(n.fbm(x*.025,z*.025,3)-.5)*2.8:0;
    for(const island of this.satellites){const ix=island.x/worldScale,iz=island.z/worldScale,rx=island.radiusX/worldScale,rz=island.radiusZ/worldScale,dx=(x-ix)/rx,dz=(z-iz)/rz,d=Math.hypot(dx,dz)*ragged,islandEdge=(1-d)*Math.min(rx,rz);edge=Math.max(edge,islandEdge);satelliteHeight=Math.max(satelliteHeight,-8+smoothstep(-8,18,islandEdge)*(island.height+3)+mottle);}
    const land=smoothstep(12,96,edge);let h=-13+15.2*smoothstep(-42,24,edge)+4.1*smoothstep(12,110,edge);
    const ridge=(cx:number,cz:number,sx:number,sz:number,rotation:number)=>{const c=Math.cos(rotation),s=Math.sin(rotation),dx=wx-cx,dz=wz-cz,u=(dx*c-dz*s)/sx,v=(dx*s+dz*c)/sz;return Math.exp(-(u*u+v*v));};
    const massifNorth=ridge(-70,-245,215,52,-.28),massifCentral=ridge(55,-35,245,60,.64),massifEast=ridge(285,105,150,50,-.75),massifSouth=ridge(-180,245,130,58,.35);
    const valley=ridge(-40,70,110,245,-.18),basin=ridge(275,220,155,120,.2),fold=n.fbm(wx*.008+7,wz*.008-13,5),detail=n.fbm(wx*.023-5,wz*.021+19,3);
    h+=(massifNorth*(45+fold*31)+massifCentral*(37+fold*27)+massifEast*(34+detail*25)+massifSouth*(24+fold*18)-valley*12-basin*8)*land;
    h+=(fold-.47)*12*land+(detail-.5)*4.2*smoothstep(5,85,edge);
    if(this.revision>=7)h+=landRelief(n,x,z,edge,h);
    if(satelliteHeight>-19)h=Math.max(h,satelliteHeight);
    if(this.revision>=13&&h<-5)h=seaBed(n,x*worldScale,z*worldScale,-edge*worldScale,h);
    const scale=this.revision>=6?WORLD_REVISION_6.HORIZONTAL_SCALE:1,starter=1-smoothstep(18,48,Math.hypot(x-this.spawn.x/scale,z-this.spawn.z/scale));return h*(1-starter)+4.6*starter;
  }

  /** Triangle interpolation is identical to the indexed Rapier ground mesh. */
  heightAt(x:number,z:number):number {return this.sea&&(x<-this.halfSize||z<-this.halfSize||x>=this.halfSize||z>=this.halfSize)?this.sea.heightAt(x,z):gridHeight(this,x,z);}
  /** Is there a deep sea with its laboratories, boats and life? */
  get deep():boolean{return !!this.sea||this.developmentIsland;}
  /** Half the edge of the world with its sea. */
  get seaHalf():number{return this.sea?.half??this.halfSize;}
  slopeAt(x:number,z:number):number{return Math.hypot(this.heightAt(x+2,z)-this.heightAt(x-2,z),this.heightAt(x,z+2)-this.heightAt(x,z-2))/4;}
  private climateAtRaw(x:number,z:number,h:number):ClimateSample{const px=x,pz=z;if(this.revision>=7&&!this.developmentIsland){const [ox,oz]=climateWarp(this.noise,x,z);x+=ox;z+=oz;}const macro=this.noise.fbm(x*.0021+70,z*.0021-33,4),wet=this.noise.fbm(x*.0027-12,z*.0027+57,4);return {temperature:Math.max(0,Math.min(1,.62+pz/this.size*.42-h*.006+(macro-.5)*.18)),moisture:Math.max(0,Math.min(1,.54-px/this.size*.20+(wet-.5)*.38)),continentalness:Math.max(0,Math.min(1,(h+5)/45))};}
  climateAtSample(x:number,z:number,h:number):ClimateSample{if(this.generation<5)return {temperature:Math.max(0,Math.min(1,.58-h*.004)),moisture:this.forestAtSample(x,z,h),continentalness:Math.max(0,Math.min(1,(h+4)/30))};return this.climateAtRaw(x,z,h);}
  climateAt(x:number,z:number):ClimateSample{return this.climateAtSample(x,z,this.heightAt(x,z));}
  private biomeAtRaw(x:number,z:number,h:number,slope:number,climate?:ClimateSample):TerrainBiome|string{if(this.generation<5){if(h<3.5)return 'COAST';if(h>29||slope>.7)return 'ROCKY UPLAND';if(this.forestAtSample(x,z,h)>.48)return 'FOREST';return 'GRASSLAND';}if(h<3.2)return 'COAST';const c=climate??this.climateAtRaw(x,z,h);if(slope>.86||h>67)return 'ROCKY MOUNTAIN';if((c.temperature<.38&&h>18)||h>54)return slope>.72?'ROCKY MOUNTAIN':'SNOW / ALPINE';if(this.revision>=6&&surfaceClimate(c,h,slope,this.noise.at(x*.0071+72,z*.0071-31)).marsh>.40)return 'WETLAND / MARSH';if(c.temperature>.57&&c.moisture<.50)return 'ARID';if(c.moisture>.55&&h<46)return 'TEMPERATE FOREST';return 'TEMPERATE GRASSLAND';}
  biomeAtSample(x:number,z:number,h:number,slope:number,climate?:ClimateSample):TerrainBiome|string{return this.biomeAtRaw(x,z,h,slope,climate);}
  biomeAt(x:number,z:number):TerrainBiome|string {const h=this.heightAt(x,z);return this.biomeAtRaw(x,z,h,this.slopeAt(x,z));}
  forestAtSample(x:number,z:number,h:number):number{if(this.generation===2)return (this.noise.fbm(x*.007+8,z*.007+11,3)*.78+this.noise.at(x*.039,z*.039)*.22)*(1-smoothstep(38,57,h));if(this.generation>=4)return (this.noise.fbm(x*.011+8,z*.011+11,4)*.82+this.noise.at(x*.031,z*.031)*.18)*(1-smoothstep(34,50,h));return this.noise.fbm(x*.018+8,z*.018+11,3)*(1-smoothstep(26,43,h));}
  forestAt(x:number,z:number):number{return this.forestAtSample(x,z,this.heightAt(x,z));}
}
