import * as THREE from 'three';
import type {BenchmarkSceneDefinition} from './protocol';
import type {RouteCollider,RoutePoint,RouteTree,WorldCameraRoute} from './routes';

/** What the search may ask about the fixed benchmark island. Everything is seeded, so every run and every computer finds the same paths. */
export interface SceneryWorld {halfSize:number;heightAt:(x:number,z:number)=>number;biomeAt:(x:number,z:number)=>string;trees:readonly RouteTree[];colliders:readonly RouteCollider[];shrubs?:readonly {x:number;z:number}[]}
interface Rule {near?:number;biome:RegExp;length:number;bend:number;height:readonly [number,number];ground:readonly [number,number];pan:number;look:number;score:(v:View)=>number}
interface View {sea:number;open:number;relief:number;near:number;far:number;sun:number;rise:number;altitude:number;tall:number;shrubs:number;crowd:number}

/** Same formula as the game's sky: horizontal direction of the sun at an hour. */
const sunAzimuth=(hour:number)=>{const a=(hour-6)/24*Math.PI*2;return Math.atan2(.42,-Math.cos(a)*.75);};
const RULES:Record<string,Rule>={
  // Low along the beach with the sea on one side, the wood on the other and the low sun ahead.
  'coastal-awakening':{biome:/COAST/,length:42,bend:.35,height:[1.7,2.1],ground:[.7,5],pan:.22,look:.4,score:v=>v.sea>.2&&v.sea<.7?v.sun*2+Math.min(v.far+v.near*2,30)*.12+v.relief*4+v.sea*2:-1},
  // A walk at eye height under the densest crowns and past the bushes, never over them.
  'into-the-wilderness':{near:1.05,biome:/FOREST/,length:36,bend:.5,height:[1.68,1.72],ground:[2,60],pan:.2,look:1.6,score:v=>v.crowd*.9+v.near*.12+Math.min(v.tall,1.4)*.5+Math.min(v.shrubs,12)*.1-v.sea},
  // Between bushes into a small camp and slowly round its fire. `campRoute` shapes this one.
  'campfire-clearing':{biome:/GRASS|FOREST/,length:34,bend:0,height:[1.66,1.62],ground:[3,60],pan:0,look:0,score:()=>0},
  'wetland-rain':{biome:/MARSH/,length:36,bend:.45,height:[1.6,1.8],ground:[.2,12],pan:.24,look:.2,score:v=>Math.min(v.near,14)*.12+Math.min(v.far,24)*.06+Math.min(v.sea,.4)*3+v.relief*3},
  // A ridge above the island at sunset, sea and mountains ahead.
  'mountain-horizon':{biome:/MOUNTAIN|SNOW|GRASS|FOREST|ALPINE/,length:44,bend:.3,height:[2.2,3.4],ground:[24,400],pan:.24,look:-3.2,score:v=>v.sun*3+v.altitude*.05+v.open*3+v.sea*3+v.relief*2-v.near*.05},
  'against-the-storm':{biome:/COAST/,length:40,bend:.35,height:[1.7,2],ground:[.6,5],pan:.2,look:.1,score:v=>v.sea>.3?v.sea*4+v.relief*5+Math.min(v.far,16)*.06:-1},
};

/** A chosen path: start, heading and bend. Heights always come from the terrain. */
export interface SceneryPath {x:number;z:number;direction:number;bend:number}
/**
 * Paths of the fixed benchmark island (seed 731942, revision 7), picked from `searchScenery` by eye. Stored so that a run starts
 * at once and is the same everywhere; `sceneryRoute` still checks each one against the real trees and boxes.
 */
export const SCENERY_PATHS:Readonly<Record<string,SceneryPath>>={
  'coastal-awakening':{x:-612,z:-12,direction:Math.PI*2/3,bend:-.35},
  'into-the-wilderness':{x:-592,z:168,direction:Math.PI*7/6,bend:.5},
  'wetland-rain':{x:-672,z:108,direction:0,bend:-.45},
  'against-the-storm':{x:-52,z:448,direction:Math.PI/6,bend:.35},
  'mountain-horizon':{x:348,z:68,direction:Math.PI/6,bend:.3},
  // x and z are the fire; `direction` is where the walk comes from and `bend` the way round.
  'campfire-clearing':{x:-680,z:-330,direction:Math.PI*3/2,bend:-1},
};

function survey(scene:BenchmarkSceneDefinition,rule:Rule,world:SceneryWorld){
  const {heightAt,biomeAt,halfSize}=world,CELL=12,grid=new Map<number,RouteTree[]>(),key=(x:number,z:number)=>Math.floor(x/CELL)*4096+Math.floor(z/CELL);
  for(const tree of world.trees){const k=key(tree.position.x,tree.position.z);(grid.get(k)??grid.set(k,[]).get(k)!).push(tree);}
  const boxes=new Map<number,RouteCollider[]>();for(const box of world.colliders){const reach=Math.hypot(box.halfExtents.x,box.halfExtents.z)+9;for(let i=Math.floor((box.position.x-reach)/CELL);i<=Math.floor((box.position.x+reach)/CELL);i++)for(let j=Math.floor((box.position.z-reach)/CELL);j<=Math.floor((box.position.z+reach)/CELL);j++){const k=i*4096+j;(boxes.get(k)??boxes.set(k,[]).get(k)!).push(box);}}
  const shrubs=new Map<number,{x:number;z:number}[]>();for(const s of world.shrubs??[])for(const i of new Set([Math.floor((s.x-1.3)/CELL),Math.floor((s.x+1.3)/CELL)]))for(const j of new Set([Math.floor((s.z-1.3)/CELL),Math.floor((s.z+1.3)/CELL)])){const k=i*4096+j;(shrubs.get(k)??shrubs.set(k,[]).get(k)!).push(s);}
  const around=(x:number,z:number,reach:number,visit:(tree:RouteTree,distance:number)=>void)=>{const n=Math.ceil(reach/CELL);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const tree of grid.get(key(x+i*CELL,z+j*CELL))??[]){const d=Math.hypot(tree.position.x-x,tree.position.z-z);if(d<reach)visit(tree,d);}};
  const path=(x:number,z:number,direction:number,bend:number)=>{const out:{x:number;z:number}[]=[],steps=16;for(let i=0;i<=steps;i++){out.push({x,z});const a=direction+bend*(i/steps-.5);x+=Math.cos(a)*rule.length/steps;z+=Math.sin(a)*rule.length/steps;}return out;};
  const thicket=(x:number,z:number,reach:number)=>(world.shrubs??[]).reduce((n,s)=>n+Number(Math.abs(s.x-x)<reach&&Math.abs(s.z-z)<reach),0);
  /** Free space around the eye in metres, or -1 when the way is blocked. The walk passes over a stone lower than .4 m, so there the height counts too. */
  const clearance=(points:{x:number;z:number}[])=>{let free=9;for(const p of points){if(Math.abs(p.x)>halfSize-30||Math.abs(p.z)>halfSize-30)return -1;const h=heightAt(p.x,p.z);if(h<rule.ground[0]||h>rule.ground[1])return -1;around(p.x,p.z,7,(tree,d)=>{free=Math.min(free,d-.35-tree.scale*.75);});if(free<(rule.near??1.3))return -1;for(const s of shrubs.get(key(p.x,p.z))??[])if(Math.hypot(s.x-p.x,s.z-p.z)<1.25)return -1;for(const box of boxes.get(key(p.x,p.z))??[]){const d=Math.max(Math.abs(p.x-box.position.x)-Math.hypot(box.halfExtents.x,box.halfExtents.z),Math.abs(p.z-box.position.z)-Math.hypot(box.halfExtents.x,box.halfExtents.z));const top=box.position.y+box.halfExtents.y-h;if(d<1.3&&top>.4)return -1;free=Math.min(free,top>.4?d:Math.hypot(Math.max(d,0),LOWEST_EYE-top));}}return free;};
  const view=(points:{x:number;z:number}[],direction:number):View=>{
    const middle=points[6]!,eye=heightAt(middle.x,middle.z)+rule.height[0];let sea=0,open=0,relief=0,near=0,far=0,tall=0;const rays=9;
    for(let r=0;r<rays;r++){const a=direction+(r/(rays-1)-.5)*1.3;let top=-1,seen=false,reach=0;for(const d of [12,24,45,75,115,170,250]){const x=middle.x+Math.cos(a)*d,z=middle.z+Math.sin(a)*d;const h=Math.abs(x)<halfSize&&Math.abs(z)<halfSize?heightAt(x,z):-2,slope=(Math.max(h,0)-eye)/d;if(slope>=top-.002){reach=d;if(h<0)seen=true;}top=Math.max(top,slope);}sea+=Number(seen)/rays;open+=reach/250/rays;relief=Math.max(relief,top);}
    around(middle.x,middle.z,75,(tree,d)=>{const a=Math.atan2(tree.position.z-middle.z,tree.position.x-middle.x)-direction;if(Math.cos(a)<.55)return;if(d<22){near++;tall=Math.max(tall,tree.scale);}else far++;});
    const first=points[0]!,last=points.at(-1)!;return {sea,open,relief:Math.min(.45,Math.max(0,relief)),near,far,tall,sun:Math.cos(sunAzimuth(scene.timeOfDay)-direction),rise:heightAt(last.x,last.z)-heightAt(first.x,first.z),altitude:eye,crowd:points.reduce((n,p)=>{around(p.x,p.z,13,()=>{n++;});return n;},0)/points.length,shrubs:thicket(middle.x,middle.z,9)};
  };
  return {path,clearance,view,thicket,around};
}
/**
 * QA tool: finds the best paths for a scene: a gentle arc on walkable ground that keeps clear of every trunk and solid box, then the
 * views that score highest for its theme.
 */
export function searchScenery(scene:BenchmarkSceneDefinition,world:SceneryWorld,count=6,step=20):(SceneryPath&{score:number})[]{
  if(scene.id==='campfire-clearing')return searchCamps(scene,world,count);const rule=RULES[scene.id];if(!rule)return [];const {path,clearance,view}=survey(scene,rule,world),{heightAt,biomeAt,halfSize}=world,found:(SceneryPath&{score:number})[]=[];
  for(let x=-halfSize+40;x<halfSize-40;x+=step)for(let z=-halfSize+40;z<halfSize-40;z+=step){
    const h=heightAt(x,z);if(h<rule.ground[0]||h>rule.ground[1]||!rule.biome.test(biomeAt(x,z)))continue;
    for(let d=0;d<12;d++){const direction=d/12*Math.PI*2,bend=rule.bend*(d%2?1:-1),points=path(x,z,direction,bend),free=clearance(points);if(free<0)continue;
      let same=0,steep=0;for(let i=0;i<points.length;i++){const p=points[i]!;same+=Number(rule.biome.test(biomeAt(p.x,p.z)));if(i)steep=Math.max(steep,Math.abs(heightAt(p.x,p.z)-heightAt(points[i-1]!.x,points[i-1]!.z)));}if(same<points.length*.8||steep>rule.length/16*.5)continue;
      const score=rule.score(view(points,direction))+Math.min(free,3)*.1;if(score>0)found.push({x,z,direction,bend,score});}
  }
  const best:(SceneryPath&{score:number})[]=[];for(const item of found.sort((a,b)=>b.score-a.score)){if(best.length>=count)break;if(!best.some(p=>Math.hypot(p.x-item.x,p.z-item.z)<90))best.push(item);}return best;
}
/** The camera never comes closer to the ground than this, in metres. Benchmark QA requires 1.5. */
const LOWEST_EYE=1.55;
/** A path as smooth curves: heights follow the ground averaged over several metres, so the camera walks and never hops. */
function smoothRoute(world:SceneryWorld,points:readonly {x:number;z:number}[],height:readonly [number,number],target:(position:THREE.Vector3,t:number)=>THREE.Vector3,durationSeconds:number,free:number):WorldCameraRoute{
  const {heightAt}=world,ground=points.map(p=>heightAt(p.x,p.z)),count=points.length,smooth=ground.map((_,i)=>{let sum=0,weight=0;for(let j=-3;j<=3;j++){const g=ground[i+j];if(g===undefined)continue;const w=4-Math.abs(j);sum+=g*w;weight+=w;}return sum/weight;});
  // A crest can stand above the average; lift the whole path a little instead of jumping over it.
  const lift=Math.max(0,...ground.map((g,i)=>g-smooth[i]!-.25)),eased=(t:number)=>t*t*(3-2*t),positions=points.map((p,i)=>new THREE.Vector3(p.x,smooth[i]!+lift+THREE.MathUtils.lerp(height[0],height[1],eased(i/(count-1))),p.z)),targets=positions.map((p,i)=>target(p,i/(count-1)));
  const curve=()=>new THREE.CatmullRomCurve3(positions,false,'centripetal',.5),lowest=(c:THREE.CatmullRomCurve3)=>{let low=Infinity;for(let i=0;i<=160;i++){const p=c.getPointAt(i/160);low=Math.min(low,p.y-Math.max(0,heightAt(p.x,p.z)));}return low;};
  // Between two points the ground can still bulge towards the eye. Raise the whole walk evenly, so it stays as calm as before.
  let positionCurve=curve(),minimumTerrainClearance=lowest(positionCurve);if(minimumTerrainClearance<LOWEST_EYE){const raise=LOWEST_EYE-minimumTerrainClearance;for(const p of [...positions,...targets])p.y+=raise;positionCurve=curve();minimumTerrainClearance=lowest(positionCurve);}
  const length=positionCurve.getLength();
  return {positions:positionCurve,targets:new THREE.CatmullRomCurve3(targets,false,'centripetal',.5),length,speed:length/durationSeconds,minimumTerrainClearance,minimumObstacleClearance:free,correctedSamples:0};
}
/** The walk along a chosen path, or null when something now stands in its way. */
export function sceneryRoute(scene:BenchmarkSceneDefinition,world:SceneryWorld,durationSeconds:number,chosen:SceneryPath|undefined=SCENERY_PATHS[scene.id]):WorldCameraRoute|null{
  if(scene.id==='campfire-clearing')return campRoute(scene,world,durationSeconds,chosen);
  const rule=RULES[scene.id];if(!rule||!chosen)return null;const tools=survey(scene,rule,world),points=tools.path(chosen.x,chosen.z,chosen.direction,chosen.bend),free=tools.clearance(points);if(free<0)return null;
  return smoothRoute(world,points,rule.height,(p,t)=>{const a=chosen.direction+chosen.bend*(t-.5)*.6+rule.pan*Math.sin((t-.5)*Math.PI);return new THREE.Vector3(p.x+Math.cos(a)*40,p.y+rule.look,p.z+Math.sin(a)*40);},durationSeconds,free);
}

/** From the bushes at the edge of the clearing to the fire and half round it, on one spiral. */
function campPath(camp:SceneryPath):{x:number;z:number}[]{
  const out:{x:number;z:number}[]=[],steps=24;for(let i=0;i<=steps;i++){const t=i/steps,r=3.9+17*(1-t)**1.9,a=camp.direction+camp.bend*t*t*3.1;out.push({x:camp.x+Math.cos(a)*r,z:camp.z+Math.sin(a)*r});}return out;
}
function campRoute(scene:BenchmarkSceneDefinition,world:SceneryWorld,durationSeconds:number,camp:SceneryPath|undefined):WorldCameraRoute|null{
  const rule=RULES[scene.id]!;if(!camp)return null;const points=campPath(camp),free=survey(scene,rule,world).clearance(points);if(free<0)return null;const fire=new THREE.Vector3(camp.x,world.heightAt(camp.x,camp.z)+.9,camp.z);
  // Look past the fire, so the flames, the camp and the trees behind them share the picture.
  return smoothRoute(world,points,rule.height,(p,t)=>new THREE.Vector3(fire.x+(fire.x-p.x)*.5,fire.y+(1-t)*.5,fire.z+(fire.z-p.z)*.5),durationSeconds,free);
}
/** QA tool: level clearings with trees around and bushes beside the way in. */
export function searchCamps(scene:BenchmarkSceneDefinition,world:SceneryWorld,count=6,step=14):(SceneryPath&{score:number})[]{
  const rule=RULES[scene.id]!,tools=survey(scene,rule,world),{heightAt,halfSize}=world,found:(SceneryPath&{score:number})[]=[];
  for(let x=-halfSize+40;x<halfSize-40;x+=step)for(let z=-halfSize+40;z<halfSize-40;z+=step){
    const h=heightAt(x,z);if(h<rule.ground[0]||h>rule.ground[1]||!rule.biome.test(world.biomeAt(x,z)))continue;let uneven=0;for(let i=0;i<8;i++)uneven=Math.max(uneven,Math.abs(heightAt(x+Math.cos(i*Math.PI/4)*4,z+Math.sin(i*Math.PI/4)*4)-h));if(uneven>.55)continue;
    let close=0,ring=0;tools.around(x,z,26,(_,d)=>{if(d<5.2)close++;else ring++;});if(close||ring<8)continue;
    for(let d=0;d<8;d++)for(const bend of [-1,1]){const camp={x,z,direction:d/8*Math.PI*2,bend},points=campPath(camp);if(tools.clearance(points)<0)continue;const rise=Math.abs(heightAt(points[0]!.x,points[0]!.z)-h);if(rise>3)continue;const beside=points.slice(0,14).reduce((n,p)=>n+tools.thicket(p.x,p.z,4),0);found.push({...camp,score:Math.min(ring,40)*.05+Math.min(beside,24)*.12-uneven-rise*.2});}
  }
  const best:(SceneryPath&{score:number})[]=[];for(const item of found.sort((a,b)=>b.score-a.score)){if(best.length>=count)break;if(!best.some(p=>Math.hypot(p.x-item.x,p.z-item.z)<60))best.push(item);}return best;
}
/** The part of a path that Quick shows. It has a quarter of the time, so it walks a shorter way instead of racing along all of it. */
export const quickSpan=(sceneId:string):readonly [number,number]=>sceneId==='campfire-clearing'?[.56,.96]:[.3,.7];

/** Hours run forward during a scene change, never backwards through the night twice. */
export const blendHour=(from:number,to:number,t:number):number=>{const span=(to-from+24)%24;return (from+span*t)%24;};
/** Part of the path flown before measuring starts, chosen so that the glide-in ends at exactly the measured speed. */
export const leadIn=(beforeSeconds:number,measureSeconds:number):number=>beforeSeconds/(beforeSeconds+2*measureSeconds);
export function routePosition(phase:'before'|'measure',elapsed:number,beforeSeconds:number,measureSeconds:number):number{
  const lead=leadIn(beforeSeconds,measureSeconds);if(phase==='measure')return lead+(1-lead)*THREE.MathUtils.clamp(elapsed/measureSeconds,0,1);const t=THREE.MathUtils.clamp(elapsed/Math.max(1e-6,beforeSeconds),0,1);return lead*t*t;
}
