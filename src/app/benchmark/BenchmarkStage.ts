import * as THREE from 'three';
import {seesRepeated} from '../../rendering/repeatedProps';
import {SCENERY_PATHS} from '../../benchmark/scenery';
import {BenchmarkTour,type TourHost} from './BenchmarkTour';
import type {Environment} from '../../rendering/environment';
import type {ImpactFX} from '../../rendering/ImpactFX';
import type {GatheringFeedback} from '../../rendering/GatheringFeedback';
import type {Structure,Vec3} from '../../core/types';
import type {Station,StationKind} from '../../survival/stations';

/** What the stage of a benchmark needs from the running game. */
export interface StageHost extends TourHost {
  readonly impactFx:ImpactFX;readonly marks:GatheringFeedback;readonly camera:THREE.Camera;
  /** Draws `stations` and `structures` beside those of the world. */
  draw():void;
  sound(kind:'tree'|'stone'|'metal'|'fall',at:Vec3):void;
}
const ORES=new Set(['stone','metal','sulfur','hqmetal']);
/** Seconds between two strikes and the moments when a tree goes down, all counted from the start of the measurement. */
export const STRIKE_EVERY=.8,TREE_FALLS=[3,8,13,17.5] as const;
/**
 * Things a benchmark scene needs that the island itself does not have: a camp, a small homestead and somebody's work in the forest. They are drawn like the
 * player's own, happen at the same seconds in every run, never enter the world state or a save, and `clear` puts every tree and rock back.
 */
export class BenchmarkStage {
  stations:Station[]=[];structures:Structure[]=[];torch=false;
  private ores:Environment['nodes']=[];private trees:Environment['nodes']=[];private strikes=0;private falls=0;private touched=new Map<string,number>();private areas:string[]=[];private readonly ray=seesRepeated(new THREE.Raycaster());
  /** Trains, boats and the other journeys. */
  readonly tour:BenchmarkTour;private kept:Station[]|null=null;
  constructor(private readonly host:StageHost){this.tour=new BenchmarkTour(host);}
  build():void{
    this.clear();if(this.host.environment.developmentIsland)return;const env=this.host.environment,ground=(x:number,z:number)=>env.heightAt(x,z),camp=SCENERY_PATHS['campfire-clearing']!,home=SCENERY_PATHS['homestead']!,night=SCENERY_PATHS['night-camp']!;
    const put=(kind:StationKind,x:number,z:number,rotation:number,items:({itemId:string;count:number}|null)[]=[],active=false)=>this.stations.push({id:`benchmark-${kind}-${this.stations.length}`,kind,position:{x,y:ground(x,z)+(kind==='campfire'?0:.01),z},rotation,inventory:items,active,job:kind==='campfire'?{recipe:'cook',remaining:9999}:null} as unknown as Station);
    const around=(place:{x:number;z:number},angle:number,distance:number)=>[place.x+Math.cos(angle)*distance,place.z+Math.sin(angle)*distance] as const,away=camp.direction+camp.bend*4.6;
    put('campfire',camp.x,camp.z,.4,[{itemId:'wood',count:20},{itemId:'rawMeat',count:1},null],true);put('bedroll',...around(camp,away,2.3),-away+.5);put('storage',...around(camp,away+.95,2.5),-away-.7);this.cover('benchmark-camp',camp,3.2,3.2);
    const aside=night.direction+night.bend*4.6;put('campfire',night.x,night.z,.9,[{itemId:'wood',count:20},null,null],true);put('bedroll',...around(night,aside,2.4),-aside+.4);put('storage',...around(night,aside+1,2.6),-aside-.7);this.cover('benchmark-night',night,3.2,3.2);
    const piece=(grade:Structure['grade'],pieceType:Structure['pieceType'],x:number,y:number,z:number,rotation=0)=>this.structures.push({id:`benchmark-${this.structures.length}`,pieceType,position:{x,y,z},rotation,health:250,currentHealth:250,maxHealth:250,grade,createdAt:0} as Structure);
    // A stone house of four fields with two doors, a timber hut and a metal store, each level with the highest ground under it.
    const level=(x:number,z:number,reach:number)=>Math.max(...[-reach,0,reach].flatMap(a=>[-reach,0,reach].map(b=>ground(x+a,z+b))))+.1;
    const house=level(home.x,home.z,2.6);for(const a of [-1.5,1.5])for(const b of [-1.5,1.5]){const x=home.x+a,z=home.z+b;piece('stone','foundation',x,house,z);piece('stone','roof',x,house,z);piece('stone',b>0&&a<0?'doorway':'wall',x,house,z+Math.sign(b)*1.55);if(b>0&&a<0)piece('wood','door',x,house,z+1.55);piece('stone','wall',x+Math.sign(a)*1.55,house,z,Math.PI/2);}
    for(const [grade,x,z] of [['wood',home.x-6.6,home.z+1.4],['metal',home.x+6.4,home.z-1.8]] as const){const y=level(x,z,1.4);piece(grade,'foundation',x,y,z);piece(grade,'wall',x,y,z-1.55);piece(grade,'wall',x-1.55,y,z,Math.PI/2);piece(grade,'wall',x+1.55,y,z,Math.PI/2);piece(grade,'doorway',x,y,z+1.55);piece(grade,'roof',x,y,z);}
    put('furnace',home.x+3.4,home.z+5.2,Math.PI,[{itemId:'ore',count:40},{itemId:'wood',count:60}],true);put('workbench2',home.x-3.2,home.z+5,0);put('storage',home.x-.2,home.z+4.4,.2);put('recycler',home.x+6.4,home.z+3.6,Math.PI);put('generator',home.x+5.2,home.z+6.4,.4,[{itemId:'wood',count:60}],true);put('homesteadCore',home.x-4.8,home.z-4.4,0);put('campfire',home.x+.4,home.z+7.4,0,[{itemId:'wood',count:20},null,null],true);
    this.cover('benchmark-home',home,20,17);this.host.draw();
  }
  private cover(id:string,p:{x:number;z:number},width:number,depth:number):void{this.host.environment.coverArea(id,p,width,depth,0);this.areas.push(id);}
  /** A scene begins, or begins again after an interruption. `middle` is the halfway point of its path. */
  enter(scene:string,middle:Vec3,towards:Vec3):void{
    this.restore();this.tour.enter(scene);this.kept??=this.stations;const own=[...this.kept,...this.tour.stations];if(own.length!==this.stations.length){this.stations=own;this.host.draw();}this.torch=scene==='night-camp';this.strikes=this.falls=0;this.ores=[];this.trees=[];if(scene!=='felling-and-mining')return;
    const dx=towards.x-middle.x,dz=towards.z-middle.z,length=Math.hypot(dx,dz)||1,seen=(node:{position:Vec3},near:number,far:number,cone:number)=>{const x=node.position.x-middle.x,z=node.position.z-middle.z,d=Math.hypot(x,z);return d>near&&d<far&&(x*dx+z*dz)/(d*length||1)>cone;},order=(a:{id:string;position:Vec3},b:{id:string;position:Vec3})=>Math.hypot(a.position.x-middle.x,a.position.z-middle.z)-Math.hypot(b.position.x-middle.x,b.position.z-middle.z)||(a.id<b.id?-1:1);
    const nodes=this.host.environment.nodes;this.ores=nodes.filter(node=>ORES.has(node.kind)&&node.remaining>0&&seen(node,2,22,.2)).sort(order).slice(0,3);this.trees=nodes.filter(node=>node.kind==='tree'&&node.remaining>0&&seen(node,9,30,.72)).sort(order).slice(0,TREE_FALLS.length);
  }
  /** Runs what is due after `seconds` of the measurement. */
  act(seconds:number):void{
    while(this.ores.length&&this.strikes*STRIKE_EVERY<=seconds){const node=this.ores[this.strikes%this.ores.length]!,tree=this.trees[this.falls],fallsAt=TREE_FALLS[this.falls];this.strikes++;this.strike(node,this.strikes);if(tree&&fallsAt!==undefined&&fallsAt-seconds<2.6)this.strike(tree,this.strikes);}
    while(this.falls<this.trees.length&&TREE_FALLS[this.falls]!<=seconds){const node=this.trees[this.falls++]!,env=this.host.environment;if(!this.touched.has(node.id))this.touched.set(node.id,node.remaining);this.host.impactFx.burst(node.position,'dust',1.5);env.fallTree(node.id,this.host.camera.position);this.host.sound('fall',node.position);}
  }
  private strike(node:Environment['nodes'][number],turn:number):void{
    const env=this.host.environment,object=env.nodeObjects.get(node.id),eye=this.host.camera.position,tree=node.kind==='tree';if(!object)return;if(!this.touched.has(node.id))this.touched.set(node.id,node.remaining);
    const aim=new THREE.Vector3(node.position.x,node.position.y+(tree?1.1:.45)*node.scale,node.position.z);this.ray.set(eye,aim.clone().sub(eye).normalize());const hit=tree?undefined:this.ray.intersectObject(object,true)[0],point=hit?.point??aim,normal=hit?.face?hit.face.normal.clone().transformDirection(hit.object.matrixWorld):undefined,kind=tree?'wood':node.kind==='stone'?'stone':'metal';
    this.host.impactFx.burst(point,kind,1.15);env.hitNode(node.id,1.1);if(!tree){env.setOreLeft(node,Math.max(node.capacity*.12,node.capacity*(1-turn/26)));this.host.marks.onHit(node,point,false,false,normal,env.nodeObjects.get(node.id));}this.host.sound(tree?'tree':kind==='stone'?'stone':'metal',node.position);
  }
  /** Every tree stands again and every rock is whole. */
  private restore():void{const env=this.host.environment;if(!this.touched.size)return;for(const [id,left] of this.touched){const node=env.nodes.find(item=>item.id===id);if(!node)continue;if(node.kind==='tree')env.standTree(id);else env.setOreLeft(node,left);}this.touched.clear();this.host.marks.clear();}
  clear():void{this.tour.dispose();this.kept=null;this.restore();this.torch=false;this.ores=[];this.trees=[];if(!this.stations.length&&!this.structures.length)return;this.stations=[];this.structures=[];for(const id of this.areas)this.host.environment.uncoverArea(id);this.areas=[];this.host.draw();}
}
