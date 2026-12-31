import * as THREE from 'three';
import {CLOTH,dyeCloth} from '../combat/fauna/traderCloth';
import type {GameState,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import {ensureProgression} from '../survival/progression';
import type {WildlifeActor,WildlifeFigure,WildlifeSystem} from '../combat/wildlife';
import {siteAnchor,TRADING_POST,type LandmarkSite} from '../world/landmarkSites';
import {insidePost,inSite,POST} from '../world/outpostPlan';
import {turnTowards} from '../combat/fauna/pose';
import {breakPeace,isHostile,postMemory,SHOPS,type ShopId} from '../survival/outpostTrade';
import type {MissionShop} from '../survival/missions';
import {GUARD_LINE,lineFor,type Talk} from '../survival/outpostTalk';

export interface OutpostHost{
  scene:THREE.Scene;interactions:InteractionSystem;wildlife:WildlifeSystem;state():GameState;cs():boolean;key():string;notify(cs:string,en:string):void;sound(cue:string,at:Vec3):void;open(shop:ShopId):void;save():void;
  /** What a trader knows about the player and the island. */talk(shop:MissionShop):Omit<Talk,'first'|'hostile'>;say(name:string,text:string):void;/** Nothing solid between a tower and the eye of the player. */clear(from:Vec3,to:Vec3):boolean;eye():Vec3;/** A guard fires; the shot is seen and heard, a hit hurts. */shoot(actor:WildlifeActor,hit:boolean,roll:number):void;
}
/** `work`: 1 busy with the goods, 0 at rest; `wave`: seconds left of a greeting; `spoke`: when the last word fell. */
interface Person{figure:WildlifeFigure;yaw:number;home:number;guard:boolean;clip:string|null;wait:number;shots:number;shop:MissionShop|null;bones:Map<string,THREE.Object3D>;work:number;wave:number;spoke:number;turn:number;near:boolean}
const KEEPERS:Readonly<Record<string,MissionShop>>={trader0:'farmer',trader1:'fisher',trader2:'quartermaster'};
const NAMES:Readonly<Record<MissionShop,readonly [string,string]>>={farmer:['Gardener','Zahradník'],fisher:['Fisher','Rybář'],quartermaster:['Quartermaster','Skladník']};
/** The mixer writes only what has changed, so everything bent goes back before the clip moves on. */
const unbend=(bones:Map<string,THREE.Object3D>):void=>{for(const b of bones.values())if(b.userData.rest){b.quaternion.copy(b.userData.rest as THREE.Quaternion);delete b.userData.rest;}};
const parentTurn=new THREE.Quaternion(),spin=new THREE.Quaternion(),axisAt=new THREE.Vector3();
/** Turns a bone about an axis of the world, whatever its own axes are. */
function bend(bone:THREE.Object3D|undefined,axis:THREE.Vector3,angle:number):void{if(!bone?.parent||!angle)return;if(!bone.userData.rest)bone.userData.rest=bone.quaternion.clone();bone.parent.getWorldQuaternion(parentTurn);axisAt.copy(axis).applyQuaternion(parentTurn.invert());bone.quaternion.premultiply(spin.setFromAxisAngle(axisAt,angle));}
const SIGHT=70;
/** The trading post while the game runs: people, shops, the peace inside the walls and what follows when it is broken. */
export class OutpostService{
  private readonly people:Person[]=[];private readonly own:(THREE.Mesh)[]=[];private readonly ids:string[]=[];private was=false;private lastBlock=-9;
  static at(sites:readonly LandmarkSite[]):LandmarkSite|null{return sites.find(s=>s.kind===TRADING_POST)??null;}
  /** Light that the lamps of the post give to people and goods; under the roofs also by day. */
  static lamps(sites:readonly LandmarkSite[]):{id:string;position:Vec3;color:number;power:number;day?:number;on():boolean}[]{
    const site=OutpostService.at(sites);if(!site)return [];const s=Math.sin(site.yaw),c=Math.cos(site.yaw);
    // Places in the model, x to the right and z towards the gate.
    return ([[-20.8,-13.2,3.2,14,.7],[-15,-13.2,3.2,14,.7],[-9.2,-13.2,3.2,14,.7],[13.5,-15.2,3.1,16,.7],[22.7,-10.3,2.9,10,.5],[-22.4,8.5,2.5,10,0],[-22.4,.5,2.5,10,0],[0,-2,1.6,14,0],[0,16,4.6,20,0],[11.6,-1.5,4.6,18,0]] as const).map(([x,z,y,power,day],i)=>({id:`post-lamp-${i}`,position:{x:site.x+x*c+z*s,y:site.y+y,z:site.z-x*s+z*c},color:0xffdba8,power,...(day?{day}:{}),on:()=>true}));
  }
  constructor(readonly site:LandmarkSite,private readonly host:OutpostHost){
    for(const shop of SHOPS){const at=siteAnchor(site,shop.place);if(!at)continue;const machine=!shop.word,box=machine?[1.1,2,.7]:[4.4,1.5,1],target=new THREE.Mesh(new THREE.BoxGeometry(...box as [number,number,number]),new THREE.MeshBasicMaterial({visible:false})),back=machine?.62:.3;
      // The box lies over the machine or the counter; the point before it is where the player stands.
      target.position.set(at.x-Math.sin(at.yaw)*back,site.y+at.lift,at.z-Math.cos(at.yaw)*back);target.rotation.y=at.yaw;target.name='Outpost shop';target.updateMatrixWorld();host.scene.add(target);this.own.push(target);const id=`shop-${shop.id}`;this.ids.push(id);
      host.interactions.register({id,kind:'water',object:target,position:()=>target.position,enabled:()=>true,info:()=>{const cs=host.cs(),shut=isHostile(host.state());return{title:shop.name[cs?1:0],action:shut?(cs?'ZAVŘENO':'CLOSED'):cs?'OBCHODOVAT':'TRADE',key:host.key(),detail:shut?(cs?`Porušený mír · ještě ${this.minutes()} min`:`Broken peace · ${this.minutes()} min left`):shop.word?(cs?'Obchodník':'Trader'):cs?'Automat':'Vending machine'};},
        interact:()=>{if(isHostile(host.state())){host.notify('Outpost s tebou teď neobchoduje','The Outpost does not trade with you now');host.sound('ui.error',target.position);return;}host.sound(machine?'foley.crate':'foley.bag',target.position);host.open(shop.id);}});}
  }
  private minutes():number{const s=this.host.state();return Math.max(1,Math.ceil(((s.progression?.outpost?.hostile??0)-s.elapsed)/60));}
  private readonly cloth:THREE.BufferGeometry[]=[];
  /** Traders and guards share the model of the people of the island; without it the post is simply unmanned. */
  private settle():void{
    for(const [name,role] of [['trader0','scavenger'],['trader1','lookout'],['trader2','scavenger'],['tower0','guard'],['tower1','guard']] as const){
      const at=siteAnchor(this.site,name);if(!at)continue;const figure=this.host.wildlife.figure(`outpost-${name}`,role,{x:at.x,y:this.site.y+at.lift,z:at.z},at.yaw,role!=='guard');if(!figure)return;const dye=CLOTH[name];if(dye)this.cloth.push(...dyeCloth(figure.lods,dye));this.host.scene.add(figure.root);this.people.push({figure,yaw:at.yaw,home:at.yaw,guard:role==='guard',clip:null,wait:1.2+this.people.length*.6,shots:0,shop:KEEPERS[name]??null,bones:new Map(),work:0,wave:0,spoke:-1e9,turn:0,near:false});const who=this.people.at(-1)!;figure.root.traverse(o=>{if((o as THREE.Bone).isBone)who.bones.set(o.name.replace(/[^a-zA-Z]/g,'').toLowerCase(),o);});}
  }
  inside(p:{x:number;z:number},margin=0):boolean{return insidePost(this.site,p,margin);}
  /** Animals and robbers leave the player alone here, unless the player has broken the peace. */
  shelters(p:Vec3):boolean{return Math.abs(p.y-this.site.y)<14&&this.inside(p,1.5)&&!isHostile(this.host.state());}
  forbidsBuilding(p:{x:number;z:number}):boolean{return this.inside(p,POST.NO_BUILD);}
  /** Asked before a weapon is used. True means that it stays down. */
  holdsFire(p:Vec3):boolean{
    if(!this.shelters(p))return false;const s=this.host.state(),h=this.host;if(s.elapsed-this.lastBlock<1.2&&s.elapsed>=this.lastBlock)return true;this.lastBlock=s.elapsed;
    if(breakPeace(s)==='warned'){h.notify('Varování z věže: zbraně dolů! Při dalším pokusu začnou střílet','Warning from the tower: weapons down! Next time they will fire');h.sound('ui.error',p);}
    else{h.notify('Porušil jsi mír Outpostu · pět minut jsi nepřítel','You broke the peace of the Outpost · hostile for five minutes');h.sound('vault.alarm',{x:this.site.x,y:this.site.y+4,z:this.site.z});}
    h.save();return true;
  }
  /** Nobody of the wild walks through the walls. */
  readonly keepOut=(p:Vec3):boolean=>{
    const q=inSite(this.site,p),mx=POST.HALF_X+1.6,mz=POST.HALF_Z+1.6;if(Math.abs(q.x)>=mx||Math.abs(q.z)>=mz)return false;
    if(mx-Math.abs(q.x)<mz-Math.abs(q.z))q.x=(q.x<0?-1:1)*(mx+.02);else q.z=(q.z<0?-1:1)*(mz+.02);const s=Math.sin(this.site.yaw),c=Math.cos(this.site.yaw);p.x=this.site.x+q.x*c+q.z*s;p.z=this.site.z-q.x*s+q.z*c;return true;
  };
  update(dt:number):void{
    const h=this.host,s=h.state(),p=s.player.position,away=Math.hypot(p.x-this.site.x,p.z-this.site.z),here=this.inside(p)&&Math.abs(p.y-this.site.y)<14,hostile=isHostile(s);
    if(here!==this.was){this.was=here;if(here){postMemory(s);if(!hostile){h.notify('Outpost · bezpečná zóna. Zbraně nech dole','Outpost · safe zone. Keep your weapons down');const guard=this.people.filter(w=>w.guard).sort((a,b)=>a.figure.root.position.distanceToSquared(p as THREE.Vector3)-b.figure.root.position.distanceToSquared(p as THREE.Vector3))[0];if(guard&&s.elapsed-guard.spoke>240){guard.spoke=s.elapsed;guard.wave=3.2;h.say(h.cs()?'Stráž':'Guard',GUARD_LINE[h.cs()?1:0]);}}}}
    if(s.player.stats.health<=0&&hostile)delete s.progression!.outpost!.hostile;
    if(!this.people.length&&away<140)this.settle();
    const eye=h.eye();
    for(const who of this.people){const {root,actor,mixer,actions,lods}=who.figure,d=Math.hypot(p.x-actor.position.x,p.z-actor.position.z);root.visible=away<150;if(!root.visible)continue;
      const lod=d<22?0:d<60?1:2;lods.forEach((meshes,k)=>{for(const m of meshes)m.visible=k===lod;});
      const aims=who.guard&&hostile&&d<SIGHT,looks=aims||!who.guard&&d<7||who.guard&&who.wave>0;who.yaw=turnTowards(who.yaw,looks?Math.atan2(p.x-actor.position.x,p.z-actor.position.z):who.home+(who.guard?Math.sin(s.elapsed*.12+who.wait)*.9:0),dt,aims?5:2.2);actor.yaw=who.yaw;root.rotation.y=who.yaw+Math.PI;
      const rest=who.guard&&actions.has('idle_rifle')?'idle_rifle':'idle',clip=aims&&actions.has('fire_rifle')?'fire_rifle':rest;if(clip!==who.clip){actions.get(who.clip??'')?.fadeOut(.2);const next=actions.get(clip);next?.reset().setLoop(clip===rest?THREE.LoopRepeat:THREE.LoopOnce,clip===rest?Infinity:1).fadeIn(.2).play();if(next){next.clampWhenFinished=true;next.timeScale=clip===rest?1:0;}who.clip=clip;}
      if(aims){who.wait-=dt;if(who.wait<=0){who.wait=1.7+((who.shots*7)%5)*.16;const from={x:actor.position.x,y:actor.position.y+1.62,z:actor.position.z};if(s.player.stats.health>0&&h.clear(from,eye)){who.shots++;const roll=((Math.imul(who.shots,0x9e3779b1)^Math.imul(Math.round(d*10),0x85ebca6b))>>>0)/0x1_0000_0000;const shot=actions.get('fire_rifle');if(shot){shot.reset();shot.timeScale=1;shot.play();}h.shoot(actor,roll<Math.max(.25,.72-d*.008),roll);}}}
      unbend(who.bones);if(d<60)mixer.update(dt);this.greet(who,d,hostile);if(d<45&&!aims)this.gesture(who,dt,s.elapsed,looks);}
  }
  /** Somebody who comes to a stall is noticed: a hand goes up and a word falls, at most once in two minutes. */
  private greet(who:Person,d:number,hostile:boolean):void{
    if(!who.shop)return;const near=d<5.2,came=near&&!who.near;who.near=near||who.near&&d<7.5;const s=this.host.state(),now=s.elapsed;if(!came||now-who.spoke<120&&now>=who.spoke)return;
    const h=this.host,seen=ensureProgression(s).outpost,first=!seen?.met?.includes(who.shop);if(seen&&first)(seen.met??=[]).push(who.shop);who.spoke=now;if(!hostile)who.wave=1.9;who.turn++;const cs=h.cs()?1:0,line=lineFor(who.shop,{...h.talk(who.shop),first,hostile},who.turn);h.say(NAMES[who.shop][cs],line[cs]);
  }
  /** Arms that sort the goods, a raised hand, a nod: laid over the clip of the model, only for people near enough to be seen. */
  private gesture(who:Person,dt:number,time:number,looks:boolean):void{
    const wished=who.shop&&!looks&&Math.sin(time*.21+who.wait*3.5)>-.45?1:0;who.work+=(wished-who.work)*Math.min(1,dt*2.4);who.wave=Math.max(0,who.wave-dt);const b=who.bones,right=new THREE.Vector3(-Math.cos(who.yaw),0,Math.sin(who.yaw)),ahead=new THREE.Vector3(Math.sin(who.yaw),0,Math.cos(who.yaw)),w=who.work,t=time*2.1+who.wait*5;
    if(w>.01){const l=Math.sin(t),r=Math.sin(t*.83+1.7);bend(b.get('spine'),right,-.13*w);bend(b.get('head'),right,(-.30+.07*Math.sin(t*.31))*w);bend(b.get('upperarml'),right,(.42+.24*l)*w);bend(b.get('forearml'),right,(.80-.30*l)*w);bend(b.get('upperarmr'),right,(.42+.28*r)*w);bend(b.get('forearmr'),right,(.80-.34*r)*w);}
    if(who.wave>0){const k=Math.min(1,who.wave*3,(who.guard?3.2:1.9)*3-who.wave*3+.05);bend(b.get('head'),right,-.16*Math.max(0,Math.sin(who.wave*4.2))*k);if(!who.guard){bend(b.get('upperarmr'),right,1.75*k);bend(b.get('forearmr'),right,.75*k);bend(b.get('forearmr'),ahead,.34*Math.sin(who.wave*10)*k);}}
  }
  report(){return{crew:this.people.map(w=>({shop:w.shop,work:w.work,wave:w.wave,bones:w.bones.size,x:w.figure.root.position.x,y:w.figure.root.position.y,z:w.figure.root.position.z,yaw:w.yaw})),site:this.site,people:this.people.length,hostile:isHostile(this.host.state()),shops:this.ids};}
  dispose():void{for(const g of this.cloth)g.dispose();this.cloth.length=0;for(const id of this.ids)this.host.interactions.remove(id);for(const m of this.own){m.removeFromParent();m.geometry.dispose();(m.material as THREE.Material).dispose();}for(const {figure} of this.people){figure.root.removeFromParent();figure.mixer.stopAllAction();figure.root.traverse(o=>{if(o instanceof THREE.SkinnedMesh)o.skeleton.dispose();});}this.people.length=0;}
}
