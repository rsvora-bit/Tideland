import {inDevelopmentSea} from '../world/developmentIsland';
import * as THREE from 'three';
import type {LightSwitches} from './LightSwitches';
import type {Environment} from '../rendering/environment';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {GameState,ItemId,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {LoopEmitter} from '../audio/AudioMixer';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {SeaGarden} from '../rendering/sea/SeaGarden';
import {LabWorks} from '../rendering/sea/LabWorks';
import {BEACON_SEEN} from '../rendering/sea/labBeacons';
import {labUniforms} from '../rendering/sea/labMaterial';
import {onRig} from '../world/rigPlan';
import {labClear,labRoomAt,labWater,type Lab} from '../world/labPlan';
import {LAB_NEEDS,labMemory,openLab,powerLab} from '../survival/labs';

import type {WildlifeActor} from '../combat/wildlife';
import {RigWorld} from './RigWorld';
import {doorOpen,pressExit,swipeCard} from '../survival/access';
import {RIG_REVISION} from '../core/types';

export interface SeaHost{scene:THREE.Scene;environment:Environment;physics():PhysicsWorld|null}
/** What the player can do in a laboratory; there from the moment the world is played. */
export interface SeaPlay{interactions:InteractionSystem;/** Breakers for the light of decks and rooms. */lights:LightSwitches;state():GameState;cs():boolean;key():string;count(item:ItemId):number;take(item:ItemId,n:number):void;itemName(item:ItemId):string;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;save():void;/** A tank of the player wants air; `fillTank` fills it from the pumps. */wantsAir():boolean;fillTank():void;/** Hands back what is left of a fuse. */giveFuse(seconds:number):void;/** The pack changed. */changed():void;/** Somebody comes into the world and leaves it. */enter(actor:WildlifeActor):void;leave(actor:WildlifeActor):void}
/** Metres at which a laboratory is drawn whole, at which its hull and position lights are drawn in the water, and at which it is solid. */
const SEEN=95,HULL_SEEN=170,SOLID=62;
/** The deep sea of worlds of revision 13: life on the bed and the laboratories. */
export class SeaWorld{
  /** Life on the bed; planted together with the laboratories. */garden:SeaGarden|null=null;works:LabWorks[]=[];/** Laboratories are built. Behind the menu this waits until the menu is there. */ready=false;private readonly solid=new Set<number>();private play:SeaPlay|null=null;private readonly ids:string[]=[];private drip=2;private power=0;private dry=0;
  /** Laboratory in which the eye is, or null. */
  inside:Lab|null=null;private elapsed=0;
  /** The small oil rig and all of them, from revision 14 on. */readonly rig:RigWorld|null;readonly rigs:readonly RigWorld[];
  constructor(private readonly host:SeaHost){this.rigs=host.environment.rigs.map(rig=>new RigWorld(host,rig));this.rig=this.rigs.find(r=>r.rig.size!=='large')??null;}
  private plant():void{
    const host=this.host,e=host.environment,labs=e.labs;this.garden=new SeaGarden({noise:e.terrain.noise,heightAt:(x,z)=>e.heightAt(x,z),free:(x,z)=>labClear(labs,x,z)&&(!e.developmentIsland||inDevelopmentSea(x,z))},e.stoneOfSea,{set:(id,hulls)=>host.physics()?.setStructure(id,hulls.map(h=>({position:{x:0,y:0,z:0},halfExtents:{x:0,y:0,z:0},hulls:[h]}))),remove:id=>host.physics()?.removeStructure(id)});host.scene.add(this.garden.root);
  }
  async prepare(library:V4SurfaceLibrary,cs:boolean):Promise<void>{
    if(this.ready)return;this.ready=true;this.plant();const e=this.host.environment;this.works=e.labs.map(lab=>{const w=new LabWorks(lab,(x,z)=>e.heightAt(x,z),e.terrain.noise.seed);w.root.visible=false;this.host.scene.add(w.root);return w;});
    if(this.play)this.furnish(this.play);for(const rig of this.rigs)await rig.prepare(library,cs);await this.dress(library,cs);
  }
  /** What waits for its shaders while nobody is near. */
  get roots():THREE.Object3D[]{return[...this.garden?[this.garden.root]:[],...this.works.map(w=>w.root),...this.rigs.flatMap(r=>r.works?[r.works.root]:[])];}
  private async dress(library:V4SurfaceLibrary,cs:boolean):Promise<void>{for(const w of this.works){await w.dress(library);w.setLanguage(cs);}}
  /** Lamps that burn round a place on a rig or in a laboratory. */
  lampsNear(at:Vec3,reach:number):{id:string;x:number;y:number;z:number;strength:number}[]{return[...this.rigs.flatMap(r=>r.works&&onRig(r.rig,at)?r.works.lampsNear(at,reach):[]),...at.y<-1?this.works.flatMap(w=>Math.hypot(w.lab.x-at.x,w.lab.z-at.z)<SOLID?w.lampsNear(at,reach):[]):[]];}
  setLanguage(cs:boolean):void{for(const r of this.rigs)r.setLanguage(cs);for(const w of this.works)w.setLanguage(cs);}
  /** Level of the pool for somebody in a laboratory, null outside. Also makes sure that its floor is there before anybody stands on it. */
  waterAt(x:number,y:number,z:number):number|null{if(y>-1)return null;const p={x,y,z};for(const [i,w] of this.works.entries()){if(Math.hypot(w.lab.x-x,w.lab.z-z)>SOLID)continue;this.harden(i);const level=labWater(w.lab,p);if(level!==null)return level;}return null;}
  isInside(p:Vec3):Lab|null{return p.y>-1?null:this.works.find(w=>Math.hypot(w.lab.x-p.x,w.lab.z-p.z)<SOLID&&labRoomAt(w.lab,p)!==null)?.lab??null;}
  private harden(i:number):void{const physics=this.host.physics();if(this.solid.has(i)||!physics)return;const w=this.works[i]!;physics.setStructure(`lab:${i}`,w.solids);this.solid.add(i);this.gate(i);}
  private gate(i:number):void{const physics=this.host.physics();if(!physics||!this.solid.has(i))return;const w=this.works[i]!,open=this.isOpen(w);w.openGates(open);w.gates.forEach((_,k)=>open?physics.removeStructure(`lab:${i}:gate${k}`):physics.setStructure(`lab:${i}:gate${k}`,w.gateSolid(k)));}
  begin(play:SeaPlay):void{this.play=play;for(const r of this.rigs)r.begin(play);if(this.ready)this.furnish(play);}
  private furnish(play:SeaPlay):void{
    const at=(m:THREE.Matrix4)=>{const p=new THREE.Vector3().setFromMatrixPosition(m);return{x:p.x,y:p.y,z:p.z};},put=(id:string,m:THREE.Matrix4,size:number,info:()=>{title:string;action:string;detail:string;use():void})=>{const g=new THREE.BoxGeometry(size,size,.3),mat=new THREE.MeshBasicMaterial({visible:false}),o=new THREE.Mesh(g,mat);o.applyMatrix4(m);o.updateMatrixWorld();const p=at(m);this.host.scene.add(o);this.targets.push(o);this.ids.push(id);play.interactions.register({id,kind:'water',object:o,position:()=>p,enabled:()=>true,info:()=>{const {title,action,detail}=info();return{title,action,detail,key:play.key()};},interact:()=>info().use()});};
    this.works.forEach((w,i)=>{const id=w.lab.id;if(w.board){const p=at(w.board);put(`${id}-board`,w.board,.9,()=>{const cs=play.cs(),on=labMemory(play.state(),id).power,missing=LAB_NEEDS.filter(([item,n])=>play.count(item)<n),needs=LAB_NEEDS.map(([item,n])=>`${n}× ${play.itemName(item)}`).join(', ');
        return{title:cs?'Rozvaděč laboratoře':'Laboratory switchboard',action:on?play.wantsAir()?(cs?'NAPLNIT LAHEV':'FILL THE TANK'):(cs?'V PROVOZU':'RUNNING'):missing.length?(cs?'CHYBÍ DÍLY':'PARTS MISSING'):cs?'OBNOVIT PROUD':'RESTORE POWER',detail:on?play.wantsAir()?(cs?'Čerpadla ji naplní zdarma':'The pumps fill it for nothing'):(cs?'Napájí světla, čerpadla a čtečku skladu':'Feeds lights, pumps and the reader of the store'):`${cs?'Potřeba':'Needs'}: ${needs}`,use:()=>{
          if(on&&play.wantsAir()){play.fillTank();return;}if(on){play.notify('Laboratoř má proud · sklad otevře přístupová karta','The laboratory has power · an access card opens the store');return;}if(!powerLab(play.state(),id,play.count,play.take)){play.notify(`Chybí: ${missing.map(([item,n])=>`${n-play.count(item)}× ${play.itemName(item)}`).join(', ')}`,`Missing: ${missing.map(([item,n])=>`${n-play.count(item)}× ${play.itemName(item)}`).join(', ')}`);return;}play.sound('device.fuse',p);play.notify('Proud je zpátky · čtečka u skladu svítí','Power is back · the reader at the store is lit');play.save();}};});}
      w.gates.forEach((gate,k)=>{const p=at(gate.reader);put(`${id}-gate${k}`,gate.reader,.6,()=>{const cs=play.cs(),red=this.red(w),m={power:labMemory(play.state(),id).power,open:this.isOpen(w)},card=play.count(red?'redAccessCard':'relayAccessCard')>0;return{title:red?(cs?'Červená čtečka karet':'Red card reader'):cs?'Čtečka karet':'Card reader',action:m.open?(cs?'OTEVŘENO':'OPEN'):!m.power?(cs?'BEZ PROUDU':'NO POWER'):card?(cs?'PŘILOŽIT KARTU':'HOLD THE CARD'):cs?'ZAMČENO':'LOCKED',detail:m.open?(cs?'Zajištěný sklad':'Secure store'):!m.power?(cs?'Proud obnoví rozvaděč ve strojovně':'The switchboard in the pump room restores it'):card?red?(cs?'Karta vydrží jen pár dveří':'The card is good for a few doors only'):(cs?'Karta ti zůstane':'You keep the card'):red?(cs?'Červená karta leží ve velínu ropné plošiny':'A red card lies in the control room of the oil rig'):cs?'Potřebuješ přístupovou kartu':'Needs an access card',use:()=>{if(this.isOpen(w))return;const now=!red?openLab(play.state(),id,play.count):!m.power?'power':swipeCard(play.state(),`${id}-store`,'redAccessCard',false);if(red&&now==='open')play.changed();if(now==='power')play.notify('Čtečka nemá proud · hledej strojovnu','The reader has no power · look for the pump room');else if(now==='card')play.notify(red?'Chybí červená přístupová karta':'Chybí přístupová karta',red?'No red access card':'No access card');else{this.gate(i);play.sound('foley.crate',p);play.notify('Sklad je odemčený','The store is unlocked');play.save();}}};});if(this.red(w)){const out=at(gate.exit);put(`${id}-gate${k}-exit`,gate.exit,.5,()=>{const cs=play.cs();return{title:cs?'Tlačítko dveří':'Door button',action:cs?'OTEVŘÍT':'OPEN',detail:cs?'Pustí tě ven bez karty':'Lets you out without a card',use:()=>{pressExit(play.state(),`${id}-store`);this.gate(i);play.sound('foley.crate',out,.7);}};});}});
      this.gate(i);w.openGates(this.isOpen(w));});
  }
  /** From revision 14 on the store of the large laboratory reads red cards and shuts again. */
  private red(w:LabWorks):boolean{return w.lab.size==='large'&&this.host.environment.worldRevision>=RIG_REVISION;}
  /** Whether the store of a laboratory stands open. */
  opened(w:LabWorks):boolean{return this.isOpen(w);}
  private isOpen(w:LabWorks):boolean{const s=this.play?.state();return !!s&&(this.red(w)?doorOpen(s,`${w.lab.id}-store`):labMemory(s,w.lab.id).open);}
  /** Doors that shut by themselves. */
  changed(change:{shut:readonly string[];dark:readonly string[];ready?:readonly string[]}):void{for(const r of this.rigs)r.changed(change);this.works.forEach((w,i)=>{if(!change.shut.includes(`${w.lab.id}-store`))return;this.gate(i);w.openGates(this.isOpen(w));if(this.inside===w.lab)this.play?.notify('Sklad se zavřel · zevnitř ho otevře tlačítko','The store shut · the button opens it from inside');});}
  private readonly targets:THREE.Mesh[]=[];
  /** `under` while the eye is in the water or looks out of a laboratory. */
  update(dt:number,eye:THREE.Vector3,under:boolean,daylight=1,/** Somebody flies and looks below the ground. */flight:{buried:boolean}|null=null):void{
    this.elapsed+=dt;const lead=this.nearestRig(eye);for(const r of this.rigs)r.update(dt,eye,daylight,r===lead);this.inside=this.isInside(eye);const looks=under||!!this.inside;/* plants without the ground they stand on would only hang there */this.garden?.update(dt,eye,looks&&!flight?.buried);
    this.works.forEach((w,i)=>{const d=Math.hypot(w.lab.x-eye.x,w.lab.z-eye.z);const whole=d<SEEN&&(looks||eye.y<1);w.root.visible=whole||looks&&d<BEACON_SEEN||!!flight&&d<600;if(w.root.visible)w.showAt(whole,whole||d<HULL_SEEN||!!flight,looks);if(whole)w.props.show(eye);if(this.solid.has(i)&&d>SOLID*1.6){const physics=this.host.physics(),p=this.play?.state().player.position;if(p&&Math.hypot(w.lab.x-p.x,w.lab.z-p.z)<SOLID*1.5)return;physics?.removeStructure(`lab:${i}`);w.gates.forEach((_,k)=>physics?.removeStructure(`lab:${i}:gate${k}`));this.solid.delete(i);}});
    const near=this.nearest(eye),on=near&&(this.lit||!!this.play&&labMemory(this.play.state(),near.lab.id).power);this.power=THREE.MathUtils.damp(this.power,on?1:.10,1.6,dt);this.dry=this.inside?1:THREE.MathUtils.damp(this.dry,0,9,dt);labUniforms.labPower.value=this.power;labUniforms.labInside.value=this.dry;labUniforms.labTime.value=this.elapsed%4096;
    // Water drips from the pipes of a place nobody has looked after.
    if(this.inside&&this.play&&(this.drip-=dt)<=0){this.drip=1.6+Math.random()*4.5;const a=Math.random()*6.283,r=1.5+Math.random()*3;this.play.sound('weather.drip',{x:eye.x+Math.cos(a)*r,y:eye.y-1,z:eye.z+Math.sin(a)*r},.55);}
  }
  private nearestRig(p:Vec3):RigWorld|null{let best:RigWorld|null=null,d=Infinity;for(const r of this.rigs){const q=Math.hypot(r.rig.x-p.x,r.rig.z-p.z);if(q<d){d=q;best=r;}}return best;}
  /** A steel deck underfoot. */
  onDeck(p:Vec3):boolean{return this.rigs.some(r=>r.holds(p));}
  /** The chest with a clock that has this name in the save. */
  vault(id:string){return this.rigs.find(r=>r.vault?.id===id)?.vault??null;}
  /** A benchmark looks at a laboratory with its power on. */
  lit=false;
  private nearest(p:Vec3):LabWorks|null{let best:LabWorks|null=null,d=SEEN;for(const w of this.works){const q=Math.hypot(w.lab.x-p.x,w.lab.z-p.z);if(q<d){d=q;best=w;}}return best;}
  emitters(eye:Vec3):LoopEmitter[]{
    if(!this.inside)return this.nearestRig(eye)?.emitters(eye)??[];const w=this.works.find(q=>q.lab===this.inside)!,on=this.power>.5,out:LoopEmitter[]=[{id:'lab:deep',kind:'deep',position:{x:eye.x+14,y:eye.y+2,z:eye.z-9},gain:.16,max:60,ref:12}];
    w.hums.map((h,i)=>({h,i,d:Math.hypot(h.x-eye.x,h.y-eye.y,h.z-eye.z)})).filter(v=>v.d<20).sort((a,b)=>a.d-b.d).slice(0,3).forEach(({h,i})=>{if(h.kind==='pump'){if(on)out.push({id:`lab:pump${i}`,kind:'machine',position:h,gain:.22,max:20,ref:2.4,rate:.8});}else if(h.kind==='buzz')out.push({id:`lab:buzz${i}`,kind:'buzz',position:h,gain:on?.07:.02,max:9,ref:1.3});else out.push({id:`lab:pool${i}`,kind:'stream',position:h,gain:.05,max:14,ref:2,rate:.6});});return out;
  }
  warm(at:THREE.Vector3):void{this.garden?.warm(at);for(const w of this.works){w.root.visible=true;w.showAt(true,true,true);}}
  warmed():void{if(this.garden)this.garden.root.visible=false;for(const w of this.works)w.root.visible=false;}
  dispose():void{for(const r of this.rigs)r.dispose();this.garden?.dispose();for(const id of this.ids)this.play?.interactions.remove(id);for(const o of this.targets){o.removeFromParent();o.geometry.dispose();(o.material as THREE.Material).dispose();}const physics=this.host.physics();for(const i of this.solid){physics?.removeStructure(`lab:${i}`);this.works[i]!.gates.forEach((_,k)=>physics?.removeStructure(`lab:${i}:gate${k}`));}this.solid.clear();for(const w of this.works)w.dispose();}
}
