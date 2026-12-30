import * as THREE from 'three';
import {CRAFT,ahead,type Craft} from '../../world/craft';
import {makeCar,pointAt,type RailState,type Car} from '../../world/train';
import {STOCK,type VehicleKind} from '../../world/rollingStock';
import {type BenchmarkSceneDefinition} from '../../benchmark/protocol';
import {LAB,labWorld} from '../../world/labPlan';
import {HARBOR_PLACE,TRADING_POST} from '../../world/landmarkSites';
import {AIR_DROP,landingAt,type AirDrop} from '../../survival/airDrop';
import {zipFeet} from '../../survival/zipline';
import {doorsOf} from '../../world/siteFittings';
import {snowStage} from '../../world/snow';
import type {Tree} from '../../survival/wildfire';
import type {RailLine} from '../../world/transport';
import type {WorldCameraRoute} from '../../benchmark/routes';
import type {Environment} from '../../rendering/environment';
import type {RailService} from '../RailService';
import type {CraftService} from '../CraftService';
import type {Station} from '../../survival/stations';
import type {GameState,Vec3} from '../../core/types';

export interface TourHost{readonly environment:Environment;readonly rail:RailService|null;readonly craft:CraftService|null;readonly sea:{lit:boolean}|null;/** Railway of the deep metro. */readonly deep:RailService|null;readonly doors:{hold(kind:number,open:number):void}|null;readonly fire:{stage(trees:readonly Tree[]|null):void}|null;readonly wildlife:{parade(middle:Vec3|null,seconds?:number,dt?:number,heightAt?:(x:number,z:number)=>number,eye?:Vec3):void}|null}
type XYZ=readonly [number,number,number];
/** One scene: where the eye is and what moves, both only by the share of the way done, so every run shows the same. */
interface Journey{eye(t:number,eye:THREE.Vector3,look:THREE.Vector3):void;/** Before the eye is placed. */move?(t:number,dt:number):void;/** After it: what is drawn by its distance. */draw?(t:number,dt:number):void;begin?():void}
/** Scenes of places that every island of the current revision has. */
const DOOR=0,V22_SCENES=['harbor-containers','trading-post-inside','trading-post-inside-night','storm-fire','forest-animals','near-trees','metro-entrance-far','deep-station-harbor','deep-station-island','undersea-ride','island-station-arrival'];
const smooth=(t:number)=>t*t*(3-2*t),mix=THREE.MathUtils.lerp,EYE=1.64;

/** Journeys of the large benchmark: trains, boats, the sea, the zip line and the supply plane. They use vehicles of their own that never enter the state of a world. */
export class BenchmarkTour{
  /** The zip line of its scene, drawn beside the other things of the stage. */
  stations:Station[]=[];
  /** What the supply plane is drawn from while its scene runs. */
  air:GameState|null=null;
  private running:Journey|null=null;private readonly look=new THREE.Vector3();private readonly eye=new THREE.Vector3();private known:{environment:Environment;journeys:Map<string,Journey>}|null=null;
  constructor(private readonly host:TourHost){}
  private journeys():Map<string,Journey>{const {environment}=this.host;if(this.known?.environment!==environment)this.known={environment,journeys:this.plan()};return this.known.journeys;}
  /** The way of the eye as a curve, for the figures of the report and for previews. */
  route(scene:BenchmarkSceneDefinition,durationSeconds:number):WorldCameraRoute|null{
    const j=this.journeys().get(scene.id);if(!j){if([...V22_SCENES,'ore-stone','ore-metal','ore-sulfur','ore-hqmetal','trading-post-day','trading-post-night','harbor-yard','harbor-pier-night','wreck-deep','wreck-middle','wreck-shallow'].includes(scene.id))throw new Error('Seeded landmark unavailable: '+scene.id);return null;}const steps=80,places:THREE.Vector3[]=[],targets:THREE.Vector3[]=[],{heightAt}=this.host.environment;let low=Infinity;
    for(let i=0;i<=steps;i++){const p=new THREE.Vector3(),q=new THREE.Vector3();j.eye(i/steps,p,q);places.push(p);targets.push(q);low=Math.min(low,p.y-heightAt.call(this.host.environment,p.x,p.z));}
    const positions=new THREE.CatmullRomCurve3(places,false,'centripetal',.5),length=positions.getLength();return{positions,targets:new THREE.CatmullRomCurve3(targets,false,'centripetal',.5),length,speed:length/durationSeconds,minimumTerrainClearance:low,minimumObstacleClearance:9,correctedSamples:0};
  }
  enter(scene:string):void{this.leave();this.running=this.journeys().get(scene)??null;this.running?.begin?.();this.running?.move?.(0,0);}
  private placed=false;
  /** Places everything for one picture. `t` is the share of the way, 0 to 1. */
  show(t:number,dt:number,camera:THREE.PerspectiveCamera):void{const j=this.running;if(!j)return;j.move?.(t,dt);this.placed=true;j.eye(t,this.eye,this.look);this.placed=false;camera.position.copy(this.eye);camera.lookAt(this.look);camera.updateMatrixWorld(true);j.draw?.(t,dt);}
  leave():void{if(!this.running)return;this.running=null;this.stations=[];this.air=null;this.host.rail?.stage(null);this.host.deep?.stage(null);this.host.fire?.stage(null);this.host.doors?.hold(HARBOR_PLACE,0);this.host.wildlife?.parade(null);this.host.craft?.stage(null);if(this.host.sea)this.host.sea.lit=false;}
  dispose():void{this.leave();this.known=null;}

  private plan():Map<string,Journey>{
    const e=this.host.environment,out=new Map<string,Journey>(),ground=(x:number,z:number)=>e.heightAt(x,z),line=e.transport?.rail??null;
    const curve=(points:readonly XYZ[])=>new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal',.5);
    /** A calm way over given points; `free` heights are metres above the ground or the sea. */
    const glide=(eyes:readonly XYZ[],looks:readonly XYZ[],over=true):Journey['eye']=>{const lift=(p:XYZ):XYZ=>over?[p[0],Math.max(0,ground(p[0],p[2]))+p[1],p[2]]:p,a=curve(eyes.map(lift)),b=curve(looks.map(lift));return(t,eye,look)=>{a.getPointAt(t,eye);b.getPoint(t,look);if(over)eye.y=Math.max(eye.y,ground(eye.x,eye.z)+1.5);};};
    if(e.developmentIsland){out.set('development-island',{eye:glide([[404,4.5,92],[409,3.4,82],[416,2.6,72],[424,2.6,62],[432,3,52]],[[422,2.4,52],[424,2.4,44],[428,2.4,36],[434,2.6,26],[442,3,12]])});return out;}
    // Revision 15 landmarks. Use the actual seeded site frame, never a generic
    // landscape as a substitute for a missing monument.
    const siteScenes=new Map<string,number>([
      ['trading-post-day',TRADING_POST],['trading-post-night',TRADING_POST],
      ['harbor-containers',HARBOR_PLACE],['trading-post-inside',TRADING_POST],['trading-post-inside-night',TRADING_POST],
      ['harbor-yard',HARBOR_PLACE],['harbor-pier-night',HARBOR_PLACE],
      ['wreck-deep',25],['wreck-middle',27],['wreck-shallow',26],
    ]);
    for(const [id,kind] of siteScenes){
      const site=e.sites.find(p=>p.kind===kind);if(!site)continue;
      const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
      const local=(x:number,y:number,z:number):XYZ=>[site.x+x*c+z*s,site.y+y,site.z-x*s+z*c];
      let eyes:XYZ[],looks:XYZ[];
      if(id.startsWith('trading-post-inside')){
        eyes=[local(13.4,1.95,-4.5),local(13.5,1.95,-8.5),local(13.4,1.95,-12),local(13.2,1.95,-14)];
        looks=[local(13.5,1.7,-12),local(14,1.6,-15),local(15.5,1.5,-17),local(17,1.4,-18)];
      }else if(id==='harbor-containers'){
        // Along the row to doors that swing open, and a look inside.
        const d=doorsOf(HARBOR_PLACE)[DOOR]!,a=Math.sin(d.yaw),b=Math.cos(d.yaw),at=(x:number,y:number,z:number):XYZ=>local(d.x+x*b+z*a,y,d.z-x*a+z*b);
        eyes=[at(3.2,1.8,-7.6),at(2.2,1.8,-6.6),at(1,1.75,-5.6),at(.2,1.75,-4.4)];looks=[at(-.6,1.6,0),at(-.3,1.5,0),at(0,1.4,.6),at(0,1.2,1.5)];
      }else if(kind===TRADING_POST){
        eyes=[local(12,2.1,34),local(7,2.1,30),local(0,2.1,26),local(-7,2.1,30)];
        looks=[local(0,2,0),local(-4,2,-3),local(-8,2,-8),local(-12,2,-10)];
      }else if(kind===HARBOR_PLACE){
        if(id==='harbor-pier-night'){
          eyes=[local(-2,1.8,53),local(-1,1.8,58),local(1,1.8,63),local(3,1.8,67)];
          looks=[local(0,2,0),local(0,2,8),local(-5,2,15),local(-12,2,22)];
        }else{
          eyes=[local(-15,1.8,-22),local(-9,1.8,-20),local(-3,1.8,-18),local(3,1.8,-16)];
          looks=[local(-3,3,20),local(0,3,22),local(3,3,24),local(6,3,26)];
        }
      }else{
        eyes=[local(13,2.4,8),local(12,2.4,4),local(11,2.4,0),local(10,2.4,-4)];
        looks=[local(0,2,4),local(0,2,2),local(0,2,0),local(0,2,-2)];
      }
      out.set(id,{eye:glide(eyes,looks,false),...(id==='harbor-containers'?{move:(t:number)=>this.host.doors?.hold(HARBOR_PLACE,smooth(THREE.MathUtils.clamp((t-.15)/.3,0,1)))}:{}),...(kind>=25?{begin:()=>{if(this.host.sea)this.host.sea.lit=true;}}:{})});
    }
    // Close views of real ore nodes, selected consistently on the fixed island.
    for(const kind of ['stone','metal','sulfur','hqmetal'] as const){
      const node=e.nodes.filter(n=>n.kind===kind&&n.remaining>0).sort((a,b)=>
        Math.hypot(a.position.x-e.spawn.x,a.position.z-e.spawn.z)-Math.hypot(b.position.x-e.spawn.x,b.position.z-e.spawn.z)||a.id.localeCompare(b.id)
      )[0];if(!node)continue;
      const p=node.position,eyes:XYZ[]=[],looks:XYZ[]=[];
      for(let i=0;i<5;i++){
        const angle=-.8+i*.4,x=p.x+Math.cos(angle)*5.5,z=p.z+Math.sin(angle)*5.5;
        eyes.push([x,Math.max(ground(x,z)+1.65,p.y+1.5),z]);
        looks.push([p.x,p.y+.6*node.scale,p.z]);
      }
      out.set('ore-'+kind,{eye:glide(eyes,looks,false)});
    }
    const track=(line:RailLine,rail:()=>RailService|null)=>{
      /** Beside the track: `side` metres to the right of the way the line runs. */
      const beside=(m:number,side:number,up:number):THREE.Vector3=>{const p=pointAt(line,m),a=pointAt(line,m-6),b=pointAt(line,m+6),l=Math.hypot(b.x-a.x,b.z-a.z)||1;return new THREE.Vector3(p.x-(b.z-a.z)/l*side,p.y+up,p.z+(b.x-a.x)/l*side);};
      const trackside=(from:number,to:number,side:readonly [number,number],up:readonly [number,number],target:(t:number)=>THREE.Vector3,floor=1.5):Journey['eye']=>{const points=Array.from({length:7},(_,i)=>{const k=i/6,p=beside(mix(from,to,k),mix(side[0],side[1],k),mix(up[0],up[1],k));p.y=Math.max(p.y,Math.max(0,ground(p.x,p.z))+floor);return p;}),way=new THREE.CatmullRomCurve3(points,false,'centripetal',.5);return(t,eye,look)=>{way.getPointAt(t,eye);look.copy(target(t));};};
      type Set=readonly [VehicleKind,Partial<Car>?][];
      const trains=(sets:readonly {cars:Set;at:(t:number)=>number;aside?:number}[]):Pick<Journey,'begin'|'move'|'draw'>=>({
        begin:()=>{const state:RailState={version:2,next:90_000,rakes:[],points:line.sidings.map(()=>[false,false])};for(const s of sets)state.rakes.push({at:s.at(0),speed:0,cars:s.cars.map(([kind,more])=>makeCar(state,kind,{aside:s.aside??-1,...(STOCK[kind].engine?{fuel:STOCK[kind].engine!.tank*.8,notch:2}:{}),...more}))});rail()?.stage(state);},
        move:(t,dt)=>rail()?.show(sets.map(s=>s.at(t)),dt),draw:()=>rail()?.draw(1),
      });
      const freight:Set=[['heavy'],['metalOre',{cargo:{ore:300}}],['charcoal',{cargo:{charcoal:200}}],['fuelTank',{cargo:{fuel:20}}],['flat',{cargo:{wood:200}}],['service']],mixed:Set=[['covered'],['flat',{cargo:{wood:160}}],['loot']];
      const cab=(kind:VehicleKind,cars:Set,from:number,to:number):Journey=>{const at=(t:number)=>mix(from,to,t),spec=STOCK[kind].engine!.cab;
        const seat=(t:number,x:number,y:number,z:number,out:THREE.Vector3)=>{const m=at(t),p=pointAt(line,m),a=pointAt(line,m-STOCK[kind].bogie),b=pointAt(line,m+STOCK[kind].bogie),way=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z).normalize(),right=new THREE.Vector3(-way.z,0,way.x).normalize(),up=right.clone().cross(way);out.set(p.x,(a.y+b.y+p.y)/3,p.z).addScaledVector(right,-x).addScaledVector(up,y).addScaledVector(way,z);};
        return{...trains([{cars,at}]),eye:(t,eye,look)=>{const on=rail();if(this.placed&&on?.staged){const id=on.staged.rakes[0]!.cars[0]!.id,p=on.place(id,0,spec.floor+EYE,spec.to-.98),q=on.place(id,0,spec.floor+EYE-1.1,spec.to+13);if(p&&q){eye.set(p.x,p.y,p.z);look.set(q.x,q.y,q.z);return;}}seat(t,0,spec.floor+EYE,spec.to-.98,eye);seat(t,0,spec.floor+EYE-1.1,spec.to+13,look);}};};
      const run=(from:number,to:number)=>(t:number)=>mix(from,to,t);
      return{beside,trackside,trains,cab,run,freight,mixed};
    };
    if(line){const {beside,trackside,trains,cab,run,freight,mixed}=track(line,()=>this.host.rail);
      out.set('coastal-railway',{...trains([{cars:mixed,at:run(74,214)}]),eye:trackside(150,172,[-19,-23],[3.4,2.2],t=>beside(mix(92,186,smooth(t)),0,1.6))});
      out.set('train-cab',cab('heavy',freight,96,300));
      out.set('double-track-junction',{...trains([{cars:freight,at:run(440,610)},{cars:mixed,at:run(596,452),aside:3}]),eye:trackside(604,566,[9.5,8],[3.6,3],t=>beside(mix(560,520,t),2,1.4))});
      out.set('railway-bridge',{...trains([{cars:freight,at:run(150,330)}]),eye:trackside(258,226,[25,21],[-8,-7],t=>beside(mix(196,214,t),0,-1))});
      out.set('underground-metro',{...trains([{cars:[['metro'],['loot'],['service']],at:t=>mix(1400,1508,1-(1-t)**2.2)}]),eye:trackside(1512,1494,[3.5,4.0],[2.74,2.74],t=>beside(mix(1470,1486,t),.4,1.9),-99)});
      out.set('night-metro',cab('metro',[['metro'],['loot']],2110,2262));
    }
    const deep=e.transport?.deep;
    if(deep){const {beside,trackside,trains,cab}=track(deep,()=>this.host.deep);
      const stopAt=(id:string)=>deep.stops.find(s=>s.id===id),harbor=deep.stops.find(s=>s.place==='harbor'),far=stopAt('deep-island-3')??deep.stops.find(s=>s.character);
      if(harbor)out.set('deep-station-harbor',{eye:trackside(harbor.at-15,harbor.at-3,[harbor.side*4.4,harbor.side*4.8],[2.74,2.74],t=>beside(mix(harbor.at+2,harbor.at+12,t),harbor.side*2.4,1.9),-99)});
      if(far){out.set('deep-station-island',{...trains([{cars:[['metro'],['service']],at:t=>mix(far.at-70,far.at+6,1-(1-t)**2.2)}]),eye:trackside(far.at+16,far.at+4,[far.side*4.0,far.side*4.6],[2.74,2.74],t=>beside(mix(far.at-22,far.at-8,t),far.side*.6,1.9),-99)});
        const d=far.entrance!,s=Math.sin(d.yaw),c=Math.cos(d.yaw),at=(x:number,y:number,z:number):XYZ=>[d.x+x*c+z*s,y,d.z-x*s+z*c];out.set('island-station-arrival',{eye:glide([at(14,1.7,-34),at(8,1.7,-28),at(3,1.7,-21),at(0,1.7,-14)],[at(0,2.4,0),at(0,2.4,0),at(0,2.2,0),at(0,1.8,0)])});}
      /* the deepest place of the line lies below the sea */let low=0;deep.points.forEach((p,i)=>{if(ground(p.x,p.z)<-2&&(ground(deep.points[low]!.x,deep.points[low]!.z)>=-2||p.y<deep.points[low]!.y))low=i;});const m=low/deep.points.length*deep.length;out.set('undersea-ride',cab('metro',[['metro'],['loot']],m-80,m+80));}
    {// The entrance and the side of it that can be seen from the farthest: no hill between and the fewest trees.
      let best:{x:number;y:number;z:number;dx:number;dz:number;hidden:number}|null=null;
      for(const {entrance:d} of line?.stops.filter(s=>s.under&&s.entrance)??[])for(let k=0;k<32;k++){const a=k/32*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a),far=ground(d!.x+dx*84,d!.z+dz*84);if(far<1)continue;let hidden=0;
        for(let m=8;m<84;m+=4)if(ground(d!.x+dx*m,d!.z+dz*m)>mix(d!.y+1.6,far+4,m/84))hidden+=4;for(const n of e.nodes)if(n.kind==='tree'){const u=(n.position.x-d!.x)*dx+(n.position.z-d!.z)*dz;if(u>6&&u<88&&Math.abs((n.position.x-d!.x)*dz-(n.position.z-d!.z)*dx)<4)hidden+=1;}
        for(const c of e.colliders){const u=(c.position.x-d!.x)*dx+(c.position.z-d!.z)*dz,wide=Math.hypot(c.halfExtents.x,c.halfExtents.z);if(c.halfExtents.y>.7&&u>16&&u-wide<88&&Math.abs((c.position.x-d!.x)*dz-(c.position.z-d!.z)*dx)<wide+2)hidden+=3;}
        if(!best||hidden<best.hidden)best={...d!,dx,dz,hidden};}
      if(best){const b=best,at=(m:number,up:number):XYZ=>[b.x+b.dx*m,up,b.z+b.dz*m];out.set('metro-entrance-far',{eye:glide([at(84,5),at(64,4.4),at(44,3.4),at(24,2.2)],[at(0,2),at(0,2),at(0,2),at(0,2)])});}}
    {// The thickest wood on level ground, and a tree in it that stands free enough to walk round.
      const trees=e.nodes.filter(n=>n.kind==='tree'&&n.remaining>0&&n.position.y>4),near=(p:Vec3,r:number)=>trees.filter(q=>Math.abs(q.position.x-p.x)<r&&Math.abs(q.position.z-p.z)<r&&Math.hypot(q.position.x-p.x,q.position.z-p.z)<r);
      const best=(score:(p:Vec3)=>number)=>{let found:Vec3|null=null,most=-Infinity;for(const t of trees){const v=score(t.position);if(v>most){most=v;found=t.position;}}return found;},level=(p:Vec3)=>Math.abs(ground(p.x+9,p.z)-ground(p.x-9,p.z))+Math.abs(ground(p.x,p.z+9)-ground(p.x,p.z-9));
      const wood=best(p=>near(p,24).length-level(p)*2);
      if(wood){const round=(r:readonly [number,number],from:number,turn:number,up:number,look:number,middle:Vec3):Journey['eye']=>(t,eye,to)=>{const a=from+t*turn,q=mix(r[0],r[1],t),x=middle.x+Math.cos(a)*q,z=middle.z+Math.sin(a)*q;eye.set(x,Math.max(0,ground(x,z))+up,z);to.set(middle.x,middle.y+look,middle.z);};let seconds=0;/* between the trees, not at a trunk */const open:Vec3={x:wood.x+3.2,y:0,z:wood.z+1.6};open.y=ground(open.x,open.z);
        out.set('forest-animals',{begin:()=>{seconds=0;},draw:(_t,dt)=>{seconds+=dt;this.host.wildlife?.parade(open,seconds,dt,ground,this.eye);},eye:round([10.5,7.5],.4,.8,1.7,.6,open)});
        out.set('storm-fire',{begin:()=>this.host.fire?.stage(e.standingTrees(wood.x,wood.z,17).sort((a,b)=>a.id<b.id?-1:1).slice(0,5)),eye:round([25,20],2.2,.6,1.7,4,wood)});}
      const single=best(p=>{const all=near(p,13);return all.length-(all.some(q=>q.position!==p&&Math.hypot(q.position.x-p.x,q.position.z-p.z)<4.6)?99:0)-level(p)*2;});
      if(single)out.set('near-trees',{eye:(t,eye,look)=>{const a=.6+t*2.4,r=mix(2.6,1.5,smooth(t)),x=single.x+Math.cos(a)*r,z=single.z+Math.sin(a)*r;eye.set(x,ground(x,z)+1.64,z);look.set(single.x-Math.sin(a)*.5,single.y+mix(1.4,3.2,t),single.z+Math.cos(a)*.5);}});}
    out.set('road-junction',{eye:(t,eye,look)=>{const a=-.9+t*1.5,r=mix(27,19,t),x=362+Math.cos(a)*r,z=-166+Math.sin(a)*r;eye.set(x,Math.max(ground(x,z)+2.4,18.8+mix(8,4.6,t)),z);look.set(362,19.6,-166);}});
    out.set('lighthouse-coast',{eye:glide([[262,2.6,-548],[252,2.4,-544],[241,2.4,-540],[230,2.6,-537]],[[222,12,-500],[224,13,-502],[226,14,-503],[228,15,-504]])});
    out.set('river-estuary',{eye:glide([[566,5.5,84],[580,4.6,97],[594,4,107],[610,3.6,115]],[[610,.6,112],[632,.6,122],[656,.6,132],[684,.6,142]])});
    out.set('river-rapids',{eye:glide([[-627,2.6,-129],[-618,2.2,-125],[-609,2,-119],[-600,2,-113]],[[-604,1.4,-116],[-592,1.6,-108],[-578,1.8,-100],[-562,2,-90]])});
    {const a:Vec3={x:224,y:ground(224,76),z:76},b:Vec3={x:130,y:ground(130,110),z:110},post=(id:string,p:Vec3,link:string):Station=>({id,kind:'zipPost',position:p,rotation:Math.atan2(b.x-a.x,b.z-a.z),inventory:[],active:false,job:null,link} as unknown as Station);
      out.set('forest-zipline',{begin:()=>{this.stations=[post('benchmark-zip-a',a,'benchmark-zip-b'),post('benchmark-zip-b',b,'benchmark-zip-a')];},eye:(t,eye,look)=>{const k=.03+.9*(t*.75+.25*t*t),p=zipFeet(a,b,k),q=zipFeet(a,b,k+.16);eye.set(p.x,p.y+EYE,p.z);look.set(q.x,q.y+EYE+.5,q.z);}});}
    out.set('mountain-snowfall',{eye:glide([[62,1.7,-262],[54,1.7,-262],[46,1.72,-261],[38,1.75,-259]],[[24,3.4,-254],[20,3.6,-252],[16,3.8,-250],[10,4,-248]])});
    {const x=-190,z=190,target:Vec3={x,y:ground(x,z),z},drop:AirDrop={sequence:1,stage:'falling',startedAt:0,target,heading:-1.32,top:target.y+52},land=landingAt(drop),span=17,from=land-span+4;
      out.set('supply-drop',{begin:()=>{this.air={elapsed:from,progression:{airDrop:{...drop},stations:[]}} as unknown as GameState;},move:t=>{if(!this.air)return;const now=from+t*span;this.air.elapsed=now;const e=this.air.progression!.airDrop!;e.stage=now<land?'falling':'landed';this.air.progression!.stations=now<land?[]:[{id:'event-air-drop-1',position:target,rotation:.6} as unknown as Station];},
        eye:(t,eye,look)=>{const a=-.26+(t-.5)*.16,r=mix(29,21,t),ex=x+Math.cos(a)*r,ez=z+Math.sin(a)*r,left=Math.min(50,Math.max(0,land-from-t*span)*AIR_DROP.SINK);eye.set(ex,ground(ex,ez)+1.7,ez);look.set(x-Math.cos(a)*left*.7,target.y+2+left*.72,z-Math.sin(a)*left*.7);}});}
    const lab=e.labs[0];
    if(lab){const inside=(x:number,y:number,z:number):XYZ=>{const p=labWorld(lab,x*LAB.PITCH,y,z*LAB.PITCH);return[p.x,p.y,p.z];};
      const seen=curve([inside(.27,EYE,.29),inside(-.1,EYE,.27),inside(-.3,EYE,.08),inside(-.5,EYE,0),inside(-1,EYE,0),inside(-1.5,EYE,0),inside(-1.8,EYE,.02)]);
      out.set('underwater-lab',{begin:()=>{if(this.host.sea)this.host.sea.lit=true;},eye:(t,eye,look)=>{const k=t*.86;seen.getPointAt(k,eye);const pool=inside(-.22,.5,-.1),ahead=seen.getPointAt(Math.min(1,k+.14),new THREE.Vector3()),turn=smooth(THREE.MathUtils.clamp((t-.12)/.22,0,1));look.set(...pool).lerp(ahead.setY(ahead.y-.12),turn);}});
      const c=inside(-1,0,-.2),dive=(dx:number,y:number,dz:number):XYZ=>[c[0]+dx,y,c[2]+dz];
      out.set('ocean-dive',{eye:glide([dive(44,-2.4,-30),dive(36,-5,-27),dive(28,-8.4,-23),dive(22,-11.5,-16)],[dive(16,-9,-12),dive(10,-12,-8),dive(4,-14,-4),dive(-2,-14.5,0)],false)});}
    {const way=curve([[318,0,-606],[284,0,-590],[246,0,-583],[206,0,-584],[166,0,-592]]),boat:Craft={id:'benchmark-boat',kind:'speedBoat',x:318,y:0,z:-606,yaw:0,fuel:9,hull:100,cargo:{},lights:false},spec=CRAFT.speedBoat,at=new THREE.Vector3(),to=new THREE.Vector3();
      const pose=(t:number)=>{way.getPointAt(Math.min(1,t),at);way.getTangentAt(Math.min(1,t),to);const rock=t*20;return{x:at.x,y:e.atmosphere.seaHeightAt(at.x,at.z)-.02+Math.sin(rock*2.1)*.05,z:at.z,yaw:Math.atan2(-to.x,-to.z),pitch:.06+Math.sin(rock*1.7)*.02,roll:Math.sin(rock*1.15)*.03};};
      out.set('boat-journey',{begin:()=>this.host.craft?.stage([{...boat}]),draw:(t,dt)=>this.host.craft?.show(pose(t),12,dt),eye:(t,eye,look)=>{const p=pose(t),turn=new THREE.Quaternion().setFromEuler(new THREE.Euler(p.pitch*.6,p.yaw,p.roll*.5,'YXZ')),f=ahead(p.yaw);eye.set(...spec.eye).applyQuaternion(turn).add(new THREE.Vector3(p.x,p.y,p.z));look.set(p.x+f.x*30-f.z*3,p.y+2.6,p.z+f.z*30+f.x*3);}});}
    return out;
  }
}
/** Weather of the scene in the mountains: it snows and lies there already. */
export const benchmarkSnow=(weather:object):void=>{snowStage(weather as never,'heavy');};
