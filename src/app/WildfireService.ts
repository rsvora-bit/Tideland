import * as THREE from 'three';
import type {GameState} from '../core/types';
import type {LoopEmitter} from '../audio/AudioMixer';
import {ensureProgression} from '../survival/progression';
import {FIRE_HURT,inFlames,freshWildfire,stepFor,stepWildfire,strikeTree,struckTree,type Air,type Tree,type WildfireMemory,type Woods} from '../survival/wildfire';
import {WildfireView} from '../rendering/WildfireView';

export interface WildfireHost{state():GameState;air():Air;daylight():number;trees(x:number,z:number,reach:number):Tree[];stands(id:string):boolean;/** Metres to a place where nothing may burn. */guarded(x:number,z:number):number;notify(text:string):void;cs():boolean;sound(cue:string,at:{x:number;y:number;z:number},volume?:number):void;save():void;hurt(amount:number):void}
/** Lightning, burning trees and the ash they leave. */
export class WildfireService{
  private readonly view:WildfireView;private readonly woods:Woods;private wait=0;private shown=-1;private readonly seen=new THREE.Vector3(1e9,0,0);private readonly struck:{id:string;lit:boolean;at:number}[]=[];
  constructor(scene:THREE.Scene,private readonly host:WildfireHost){
    this.view=new WildfireView(scene);this.woods={near:host.trees,stands:host.stands,building:(x,z)=>{const s=host.state();let d=host.guarded(x,z);for(const o of s.structures)d=Math.min(d,Math.hypot(o.position.x-x,o.position.z-z));for(const o of ensureProgression(s).stations)d=Math.min(d,Math.hypot(o.position.x-x,o.position.z-z));return d;}};
  }
  private staged:WildfireMemory|null=null;
  /** The benchmark shows these fires instead of those of the world; null gives them back. Nothing of it is saved. */
  stage(trees:readonly Tree[]|null):void{if(!trees&&!this.staged)return;this.staged=trees?{bolt:1,scars:[],fires:trees.map((t,k)=>({...t,heat:.95-k*.07,fuel:.9,jump:0,bolt:1,look:1}))}:null;this.shown=-1;}
  private get memory():WildfireMemory|undefined{return this.staged??ensureProgression(this.host.state()).wildfire;}
  /** A bolt comes down here. Returns the tree it goes into, if there is one. */
  strike(at:{x:number;z:number}):{x:number;z:number}|null{
    const tree=struckTree(at,this.woods);if(!tree)return null;const s=this.host.state(),m=ensureProgression(s).wildfire??=freshWildfire(),lit=strikeTree(m,tree,this.host.air(),this.woods,s.seed);this.struck.push({id:tree.id,lit,at:s.elapsed});if(this.struck.length>12)this.struck.shift();
    if(lit){this.shown=-1;if(Math.hypot(tree.x-s.player.position.x,tree.z-s.player.position.z)<600)this.host.notify(this.host.cs()?'Blesk zapálil strom · nad lesem stoupá kouř':'Lightning set a tree on fire · smoke rises over the forest');}return{x:tree.x,z:tree.z};
  }
  private burn=0;private told=-1e9;
  /** Flames of the forest hurt the player; those of the benchmark do not. */
  private scorch(dt:number):void{
    const s=this.host.state();if(this.staged||s.player.stats.health<=0||!inFlames(ensureProgression(s).wildfire,s.player.position)){this.burn=0;return;}
    if((this.burn+=dt)<FIRE_HURT.EVERY)return;const n=Math.floor(this.burn/FIRE_HURT.EVERY);this.burn-=n*FIRE_HURT.EVERY;
    if(s.elapsed-this.told>20||s.elapsed<this.told){this.told=s.elapsed;this.host.notify(this.host.cs()?'Oheň tě pálí · ustup od stromu':'The fire burns you · step back from the tree');}
    this.host.hurt(n*FIRE_HURT.EVERY*FIRE_HURT.EACH);
  }
  update(dt:number,time:number,eye:THREE.Vector3):void{
    if(dt>0)this.scorch(dt);
    const m=this.memory,s=this.host.state(),air=this.host.air();this.view.update(time,air.wind,this.host.daylight());if(!m){if(this.shown!==0){this.shown=0;this.view.sync(freshWildfire(),s.elapsed,0,eye);}return;}
    let changed=false;if(dt>0&&(m.fires.length||m.scars.length)){this.wait+=dt;const step=stepFor(m,s.player.position);if(this.wait>=step){const go=Math.min(this.wait,4);this.wait=0;changed=stepWildfire(m,go,s.elapsed,air,this.woods,s.seed);if(m.fires.length)this.shown=-1;}}
    // Without fires only ash fades: the picture follows every five seconds, or when the eye has moved on.
    if(changed||this.shown<0||m.scars.length>0&&(Math.abs(s.elapsed-this.shown)>5||this.seen.distanceToSquared(eye)>400)){this.shown=Math.max(.001,s.elapsed);this.seen.copy(eye);this.view.sync(m,s.elapsed,air.rain,eye);}
  }
  /** The nearest three fires are heard. */
  emitters(eye:{x:number;y:number;z:number}):LoopEmitter[]{return(this.memory?.fires??[]).map(f=>({f,d:Math.hypot(f.x-eye.x,f.z-eye.z)})).filter(o=>o.d<120).sort((a,b)=>a.d-b.d).slice(0,3).map(({f})=>({id:`wildfire:${f.id}`,kind:'fire' as const,position:{x:f.x,y:f.y+2,z:f.z},gain:.25+.6*f.heat,max:120,ref:7,rate:.8}));}
  report(){return{memory:this.memory??null,struck:this.struck,...this.view.drawn};}
  /** Tests and pictures: this tree burns now. */
  light(id:string,x:number,z:number,reach:number,heat=.9):boolean{const s=this.host.state(),t=this.host.trees(x,z,reach).find(t=>t.id===id);if(!t)return false;const m=ensureProgression(s).wildfire??=freshWildfire();m.fires.push({id:t.id,x:t.x,y:t.y,z:t.z,top:t.top,heat,fuel:.95,jump:0,bolt:++m.bolt,look:1});this.shown=-1;return true;}
  dispose():void{this.view.dispose();}
}
