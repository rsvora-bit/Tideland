import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {LoopEmitter} from '../audio/AudioMixer';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {RigWorks} from '../rendering/sea/RigWorks';
import {rigUniforms} from '../rendering/sea/rigMaterial';
import {accessMemory,doorOpen,EXIT_SECONDS,insertFuse,pressExit,removeFuse,swipeCard} from '../survival/access';
import {onRig,type Rig} from '../world/rigPlan';
import type {SeaHost,SeaPlay} from './SeaWorld';

/** Metres at which the rig is solid. It is drawn as far as the eye sees. */
const SOLID=110;
const clock=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
/** The small oil rig of a running world: its picture, its solids, the fuse, the card reader and the locked room. */
export class RigWorld{
  works:RigWorks|null=null;private play:SeaPlay|null=null;private solid=false;private shut:boolean|null=null;private power=0;private elapsed=0;private readonly targets:THREE.Mesh[]=[];private readonly ids:string[]=[];private drawnAt=new THREE.Vector3(1e9,0,0);
  constructor(private readonly host:SeaHost,readonly rig:Rig){}
  /** Name of the locked room in the save. */
  get room():string{return `${this.rig.id}-control`;}
  async prepare(library:V4SurfaceLibrary,cs:boolean):Promise<void>{if(this.works)return;const e=this.host.environment,w=this.works=new RigWorks(this.rig,(x,z)=>e.heightAt(x,z));this.host.scene.add(w.root);if(this.play)this.furnish(this.play);const p=this.play?.state().player.position;if(p)this.settle(p);w.setLanguage(cs);await w.dress(library);}
  setLanguage(cs:boolean):void{this.works?.setLanguage(cs);}
  begin(play:SeaPlay):void{this.play=play;if(this.works)this.furnish(play);this.settle(play.state().player.position);}
  holds(p:Vec3):boolean{return !!this.works&&onRig(this.rig,p);}
  /** The rig is solid before anybody gets there; a save on one of its decks stands on it at once. */
  settle(p:{x:number;z:number}):void{
    const physics=this.host.physics(),w=this.works;if(!physics||!w)return;const d=Math.hypot(p.x-this.rig.x,p.z-this.rig.z);
    if(!this.solid&&d<SOLID){physics.setStructure('rig',w.solids);this.solid=true;this.shut=null;}else if(this.solid&&d>SOLID*1.4){physics.removeStructure('rig');physics.removeStructure('rig:gate');this.solid=false;}this.gate();
  }
  private gate():void{const w=this.works,physics=this.host.physics();if(!w||!this.play)return;const state=this.play.state(),open=doorOpen(state,this.room),fuse=(accessMemory(state,this.room).fuse??0)>0;w.signal(fuse,open?'open':fuse?'ready':'shut');w.openGate(open);if(!physics||!this.solid||this.shut===!open)return;this.shut=!open;if(open)physics.removeStructure('rig:gate');else physics.setStructure('rig:gate',w.gateSolid());}
  private furnish(play:SeaPlay):void{
    const w=this.works;if(!w||this.targets.length)return;const cs=()=>play.cs(),box=new THREE.Vector3().setFromMatrixPosition(w.fuseBox),reader=new THREE.Vector3().setFromMatrixPosition(w.reader),inside=new THREE.Vector3().setFromMatrixPosition(w.button),room=this.room,memory=()=>accessMemory(play.state(),room);
    const put=(id:string,m:THREE.Matrix4,size:number,info:()=>{title:string;action:string;detail:string},use:()=>void)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(size,size,.3),new THREE.MeshBasicMaterial({visible:false}));o.applyMatrix4(m);o.updateMatrixWorld();const p={x:m.elements[12]!,y:m.elements[13]!,z:m.elements[14]!};this.host.scene.add(o);this.targets.push(o);this.ids.push(id);play.interactions.register({id,kind:'water',object:o,position:()=>p,enabled:()=>true,info:()=>({...info(),key:play.key()}),interact:use});};
    put(`${room}-fuse`,w.fuseBox,.8,()=>{const left=memory().fuse??0,has=play.count('electricFuse')>0;return{title:cs()?'Pojistková skříň velínu':'Control room fuse box',action:left>0?(cs()?'VYJMOUT POJISTKU':'TAKE THE FUSE OUT'):has?(cs()?'VLOŽIT POJISTKU':'PUT A FUSE IN'):cs()?'CHYBÍ POJISTKA':'NO FUSE',detail:left>0?`${cs()?'Proud ještě':'Power for'} ${clock(left)}`:cs()?'Pojistky bývají ve strojovnách podvodních laboratoří':'Fuses lie in the pump rooms of underwater laboratories'};},()=>{
      const state=play.state();if((memory().fuse??0)>0){const left=removeFuse(state,room);if(left)play.giveFuse(left);play.sound('device.fuse',box,.6);play.notify(left?'Pojistka vyjmuta · zbytek ti zůstal':'Pojistka se rozpadla',left?'Fuse taken out · the rest is yours':'The fuse crumbled');}
      else if(insertFuse(state,room)==='ok'){play.changed();play.sound('device.fuse',box);play.notify('Velín má proud · čtečka o patro výš svítí modře','The control room has power · the reader one deck up is lit');}else{play.notify('Nemáš pojistku','You have no fuse');return;}this.gate();play.save();});
    put(`${room}-reader`,w.reader,.5,()=>{const m=memory(),open=(m.open??0)>0,power=(m.fuse??0)>0,card=play.count('blueAccessCard')>0;return{title:cs()?'Modrá čtečka karet':'Blue card reader',action:open?(cs()?'OTEVŘENO':'OPEN'):!power?(cs()?'BEZ PROUDU':'NO POWER'):card?(cs()?'PŘILOŽIT KARTU':'HOLD THE CARD'):cs()?'ZAMČENO':'LOCKED',detail:open?`${cs()?'Zavře se za':'Shuts in'} ${clock(m.open!)}`:!power?(cs()?'Pojistková skříň je u generátoru o patro níž':'The fuse box is by the generator one deck down'):card?(cs()?'Karta vydrží jen pár dveří':'The card is good for a few doors only'):cs()?'Modrá karta leží v zajištěném skladu malé laboratoře':'A blue card lies in the secure store of a small laboratory'};},()=>{
      const now=swipeCard(play.state(),room,'blueAccessCard');if(now==='already')return;if(now==='power'||now==='card')play.sound('device.reader.no',reader,now==='power'?.3:1);if(now==='power')play.notify('Čtečka nemá proud · najdi pojistkovou skříň','The reader has no power · find the fuse box');else if(now==='card')play.notify('Chybí modrá přístupová karta','No blue access card');else{play.changed();this.gate();play.sound('device.reader.ok',reader);play.sound('device.gate',reader);play.notify('Velín je otevřený, dokud vydrží pojistka','The control room is open as long as the fuse lasts');play.save();}});
    put(`${room}-exit`,w.button,.5,()=>({title:cs()?'Tlačítko dveří':'Door button',action:cs()?'OTEVŘÍT':'OPEN',detail:cs()?`Pustí tě ven i bez proudu, na ${EXIT_SECONDS} sekund`:`Lets you out without power, for ${EXIT_SECONDS} seconds`}),()=>{pressExit(play.state(),room);this.gate();play.sound('device.button',inside);play.sound('device.gate',inside);});
    this.gate();
  }
  /** A door shut or a fuse burnt out. */
  changed(change:{shut:readonly string[];dark:readonly string[]}):void{if(!change.shut.includes(this.room)&&!change.dark.includes(this.room))return;this.gate();const w=this.works,p=this.play?.state().player.position;if(!w||!this.play||!p||Math.hypot(p.x-this.rig.x,p.z-this.rig.z)>40)return;const at=new THREE.Vector3().setFromMatrixPosition(w.gate);this.play.sound('device.gate',at,.9);if(change.shut.includes(this.room))this.play.notify('Velín se zavřel · zevnitř otevírá tlačítko u dveří','The control room shut · the button by the door opens it from inside');}
  update(dt:number,eye:THREE.Vector3,daylight:number):void{
    const w=this.works;if(!w)return;this.elapsed+=dt;const on=this.play?(accessMemory(this.play.state(),this.room).fuse??0)>0:false;this.power=THREE.MathUtils.damp(this.power,on?1:0,3,dt);rigUniforms.rigPower.value=this.power*(on&&this.power<.9?.7+.3*Math.sin(this.elapsed*47):1);rigUniforms.rigNight.value=1-THREE.MathUtils.smoothstep(daylight,.12,.55);rigUniforms.rigTime.value=this.elapsed%4096;
    w.root.visible=Math.hypot(eye.x-this.rig.x,eye.z-this.rig.z)<1500;if(w.root.visible&&this.drawnAt.distanceToSquared(eye)>4){this.drawnAt.copy(eye);w.show(eye);}
    const p=this.play?.state().player.position;if(p)this.settle(p);this.voices(dt,eye);
  }
  private groan=6;private slap=2;
  /** Steel that works in the swell, waves against the legs, a loose chain. */
  private voices(dt:number,eye:Vec3):void{
    const play=this.play,d=Math.hypot(eye.x-this.rig.x,eye.z-this.rig.z);if(!play||d>75)return;const round=(r:number,y:number)=>{const a=Math.random()*Math.PI*2;return{x:this.rig.x+Math.cos(a)*r,y,z:this.rig.z+Math.sin(a)*r};};
    if((this.groan-=dt)<=0){this.groan=11+Math.random()*24;const chain=Math.random()<.35;play.sound(chain?'rig.chain':'rig.groan',round(9,8+Math.random()*8),.7+Math.random()*.3);}if((this.slap-=dt)<=0){this.slap=2.5+Math.random()*4.5;play.sound('rig.slap',round(12,.5),.5+Math.random()*.5);}
  }
  emitters(eye:Vec3):LoopEmitter[]{const w=this.works;if(!w||Math.hypot(eye.x-this.rig.x,eye.z-this.rig.z)>110)return[];return [{id:'rig:sea',kind:'hullSea',position:{x:this.rig.x,y:0,z:this.rig.z},gain:.5,max:90,ref:12} as LoopEmitter,...w.hums.map((h,i):LoopEmitter=>h.kind==='generator'?{id:`rig:${i}`,kind:'bigGenerator',position:h,gain:.5,max:55,ref:3.2}:h.kind==='flare'?{id:`rig:${i}`,kind:'fire',position:h,gain:.5,max:95,ref:9,rate:.7}:{id:`rig:${i}`,kind:'buzz',position:h,gain:.05,max:9,ref:1.2})];}
  dispose():void{const physics=this.host.physics();physics?.removeStructure('rig');physics?.removeStructure('rig:gate');for(const id of this.ids)this.play?.interactions.remove(id);for(const o of this.targets){o.removeFromParent();o.geometry.dispose();(o.material as THREE.Material).dispose();}this.targets.length=0;this.works?.dispose();this.works=null;}
}
