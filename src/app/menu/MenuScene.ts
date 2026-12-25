import * as THREE from 'three';
import {searchScenery,sceneryRoute,type SceneryWorld} from '../../benchmark/scenery';
import {CINEMATIC_SCENES} from '../../benchmark/protocol';
import type {WorldCameraRoute} from '../../benchmark/routes';
import type {GameState,Settings} from '../../core/types';

type MenuWeather='clear'|'rain'|'fog'|'storm';
/** The sky behind the menu changes in this order; `Weather` blends between the entries over several seconds. */
const SKY:readonly {kind:MenuWeather;seconds:number}[]=[{kind:'clear',seconds:95},{kind:'fog',seconds:40},{kind:'clear',seconds:70},{kind:'rain',seconds:55},{kind:'storm',seconds:35},{kind:'clear',seconds:110}];
const VIEWS:Partial<Record<Settings['menuBackdrop'],string>>={coast:'coastal-awakening',forest:'into-the-wilderness',highlands:'mountain-horizon'};
export const MENU_FRAME_MS=1000/60;
/** With motion switched off the picture still follows a resize or a new setting, but costs next to nothing. */
export const STILL_MENU_FRAME_MS=250;

/** Hours pass slowly by day and quicker at night, so the menu is rarely dark for long. */
export function menuHour(hour:number,seconds:number):number{const night=hour<5.4||hour>20.2;return (hour+seconds*(night?1/7:1/42)+24)%24;}

/**
 * The live island behind the main menu: a slow glide along a scenic path, with its own clock and weather. Nothing here touches
 * the saved world: time and weather belong to this class and the game keeps its own.
 */
export class MenuScene {
  private route:WorldCameraRoute|null=null;private key='';private travelled=0;private skyIndex=0;private skyLeft=SKY[0]!.seconds;private hour=8.1;private elapsed=0;
  private weather:NonNullable<GameState['progression']>['weather']={kind:'clear',blend:0,remaining:9999};private lastFrame=-Infinity;private readonly position=new THREE.Vector3();private readonly target=new THREE.Vector3();
  get timeOfDay():number{return this.hour;}
  /** Forget the path of the previous island. */
  worldChanged():void{this.key='';this.route=null;}
  /** The menu needs no more frames than a screen shows; the rest of the time the GPU rests. */
  due(timestamp:number,still:boolean):boolean{const step=still?STILL_MENU_FRAME_MS:MENU_FRAME_MS;if(timestamp-this.lastFrame<step-1.5)return false;this.lastFrame=timestamp;return true;}
  /** Finds the path once per island and view. Returns false when this view has none and the older fixed camera should be used. */
  prepare(seed:number,backdrop:Settings['menuBackdrop'],world:()=>SceneryWorld):boolean{
    const key=`${seed}:${backdrop}`;if(key!==this.key){this.key=key;this.route=null;this.travelled=0;const scene=CINEMATIC_SCENES.find(item=>item.id===VIEWS[backdrop]);if(scene){const source=world(),best=searchScenery(scene,source,1,40)[0];if(best)this.route=sceneryRoute(scene,source,120,best);}}
    return this.route!==null;
  }
  advance(dt:number,state:GameState):GameState{
    this.elapsed+=dt;this.hour=menuHour(this.hour,dt);this.skyLeft-=dt;if(this.skyLeft<=0){this.skyIndex=(this.skyIndex+1)%SKY.length;this.skyLeft=SKY[this.skyIndex]!.seconds;this.weather.kind=SKY[this.skyIndex]!.kind;}
    this.weather.remaining=9999;return {...state,elapsed:this.elapsed,timeOfDay:this.hour,progression:{...(state.progression??{version:1,stations:[],lootGenerated:false}),weather:this.weather} as GameState['progression']};
  }
  /** Glides there and back along the middle of the path; the turn is so slow that it reads as a held shot. */
  place(camera:THREE.PerspectiveCamera,dt:number):void{
    const route=this.route;if(!route)return;this.travelled+=dt;const t=.5-.38*Math.cos(this.travelled/95*Math.PI);
    route.positions.getPointAt(t,this.position);route.targets.getPointAt(t,this.target);camera.position.copy(this.position);camera.position.y+=Math.sin(this.travelled*.23)*.05;camera.lookAt(this.target);
  }
}
