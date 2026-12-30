import * as THREE from 'three';
import type {Vec3} from '../core/types';
import {BAIT_ORDER,BAITS,baited,biteDelay,CATCH,kindOf,type BaitId,type Waters,fishingSpot,FishingLine,FISHING,fishLeft,takeFish,whichFish,type FishingMemory,type FishingSpot,type FishName} from '../survival/fishing';
import type {FreshWaterPlan} from '../world/freshWater';
import {HookedFish} from '../rendering/fishModels';

export interface FishingHost {
  scene:THREE.Scene;ui:HTMLElement;camera:THREE.PerspectiveCamera;
  plan():FreshWaterPlan|null;heightAt(x:number,z:number):number;seaAt(x:number,z:number):number;
  /** Is there ice over this water? */frozen?(x:number,z:number):boolean;
  memory():FishingMemory;elapsed():number;hour():number;rain():number;
  bait(id:BaitId):number;useBait(id:BaitId):void;waters(x:number,z:number):Waters;/** A fish is landed, for the notebook. */landed?(fish:FishName):void;wearRod(amount:number):void;give(portions:number):void;
  say(text:string):void;sound(cue:string,at?:Vec3,volume?:number):void;splash(at:Vec3,strength:number):void;ring(at:Vec3,size:number):void;swing():void;
  /** End of the rod as the player sees it. */
  tip(out:THREE.Vector3):THREE.Vector3;cs():boolean;reduceMotion?():boolean;
}
const POINTS=14;
/** Casting, waiting, the bite and the fight, with the float, the line and one small gauge. */
export class FishingService {
  readonly line=new FishingLine();private spot:FishingSpot|null=null;private readonly at=new THREE.Vector3();private readonly from=new THREE.Vector3();private flight=0;private time=0;private creak=0;private paid=false;
  private readonly float:THREE.Group;private readonly cord:THREE.Line<THREE.BufferGeometry,THREE.LineBasicMaterial>;private readonly panel:HTMLElement;private readonly a=new THREE.Vector3();private readonly b=new THREE.Vector3();private shown='';
  caught:FishName|null=null;private readonly hooked:HookedFish;private leap=-1;private nextLeap=3;/** Seconds the catch still hangs before the player. */private hanging=0;private baitId:BaitId='bait';
  /** The chosen bait, or the first one the player carries. */
  get using():BaitId|null{return this.host.bait(this.baitId)>0?this.baitId:BAIT_ORDER.find(id=>this.host.bait(id)>0)??null;}
  /** Right button with the rod: the next bait in the pack. */
  nextBait():boolean{
    if(this.active)return false;const have=BAIT_ORDER.filter(id=>this.host.bait(id)>0),cs=this.host.cs();if(!have.length)return false;
    this.baitId=have[(have.indexOf(this.using!)+1)%have.length]!;const b=BAITS[this.baitId];this.host.say(cs?`Na háčku: ${b.cs} · ${b.note[1]}`:`On the hook: ${b.en} · ${b.note[0]}`);this.host.sound('foley.bag');return true;
  }
  constructor(private readonly host:FishingHost,private readonly random:()=>number=Math.random){
    this.hooked=new HookedFish(host.scene);const red=new THREE.MeshStandardMaterial({color:0xa3190f,roughness:.45}),pale=new THREE.MeshStandardMaterial({color:0xd9d2bd,roughness:.5});
    this.float=new THREE.Group();this.float.name='Fishing float';const top=new THREE.Mesh(new THREE.SphereGeometry(.045,14,8,0,Math.PI*2,0,Math.PI/2),red),low=new THREE.Mesh(new THREE.SphereGeometry(.045,14,8,0,Math.PI*2,Math.PI/2,Math.PI/2),pale),pin=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.10,6),red);pin.position.y=.07;low.scale.y=1.4;this.float.add(top,low,pin);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(POINTS*3),3).setUsage(THREE.DynamicDrawUsage));this.cord=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xe9ebe2,transparent:true,opacity:.62,fog:true}));this.cord.name='Fishing line';this.cord.frustumCulled=false;
    this.float.visible=this.cord.visible=false;for(const o of [this.float,this.cord])o.traverse(m=>{m.raycast=()=>{};});host.scene.add(this.float,this.cord);
    this.panel=document.createElement('div');this.panel.className='fishing-panel';this.panel.hidden=true;this.panel.innerHTML='<b></b><div class="fishing-gauge" aria-hidden="true"><i></i></div><small></small>';host.ui.append(this.panel);
  }
  get active():boolean{return this.line.phase!=='idle'||this.flight>0;}
  /** Left button with the rod in the hand. */
  click():void{
    if(this.flight>0)return;const p=this.line.phase;
    if(p==='fight')return;
    if(p==='bite'){if(this.line.strike()){this.pay();this.host.swing();this.host.sound('foley.splash',this.at,.5);this.host.splash(this.at,.25);}return;}
    if(p==='waiting'){this.stop();this.host.swing();return;}
    this.cast();
  }
  private aim():{x:number;z:number;spot:FishingSpot}|'far'|'shallow'|'ice'{
    const eye=this.host.camera.position,d=this.host.camera.getWorldDirection(this.a),flat=Math.hypot(d.x,d.z)||1;let hit:number=FISHING.REACH;
    for(let s=1;s<=FISHING.REACH;s+=.4){const x=eye.x+d.x/flat*s,z=eye.z+d.z/flat*s,y=eye.y+d.y/flat*s,ground=this.host.heightAt(x,z);if(ground>y)return 'far';if(y<=this.host.seaAt(x,z)+.02){hit=s;break;}}
    // A look above the water still casts as far as the line flies.
    const x=eye.x+d.x/flat*hit,z=eye.z+d.z/flat*hit,spot=this.host.frozen?.(x,z)?null:fishingSpot(this.host.plan(),x,z,this.host.heightAt,this.host.seaAt(x,z));return spot&&hit>1.8?{x,z,spot}:this.host.frozen?.(x,z)?'ice':'shallow';
  }
  private cast():void{
    const cs=this.host.cs();if(!this.using){this.host.say(cs?'Potřebuješ návnadu · vyrob ji, nebo vezmi plody či syrové maso':'You need bait · make some, or take berries or raw meat');this.host.sound('ui.error');return;}
    const to=this.aim();if(typeof to==='string'){this.host.say(to==='ice'?(cs?'Hladina je zamrzlá · zkus řeku nebo moře':'The water is frozen · try a river or the sea'):to==='far'?(cs?'Něco stojí v cestě':'Something is in the way'):cs?'Tady je mělko · miř na hlubší vodu':'Too shallow · aim at deeper water');this.host.sound('ui.error');return;}
    this.baitId=this.using!;this.hanging=0;this.spot=to.spot;this.at.set(to.x,this.host.seaAt(to.x,to.z),to.z);this.host.tip(this.from);this.flight=.0001;this.host.swing();this.host.sound('foley.throw');
  }
  private await(left:number):void{
    const spot=this.spot!,w=this.host.waters(this.at.x,this.at.z);this.line.expect(biteDelay(spot,left,w.hour,w.rain,this.random())*BAITS[this.baitId].wait,kindOf(whichFish(spot,baited(this.random(),this.baitId)),spot,w,this.random()));
  }
  private pay():void{if(this.paid)return;this.paid=true;this.host.useBait(this.baitId);this.host.wearRod(1);}
  stop():void{this.leap=-1;if(this.hanging<=0)this.hooked.hide();this.line.reset();this.flight=0;this.spot=null;this.paid=false;this.float.visible=this.cord.visible=false;this.panel.hidden=true;this.shown='';}
  update(dt:number,ready:boolean,reeling:boolean):void{
    if(this.hanging>0)this.present(dt);
    if(!this.active){if(this.float.visible||!this.panel.hidden)this.stop();return;}
    const player=this.host.camera.position;if(!ready||Math.hypot(player.x-this.at.x,player.z-this.at.z)>FISHING.LINE+4){this.stop();return;}
    this.time+=dt;const level=this.host.seaAt(this.at.x,this.at.z),cs=this.host.cs();
    if(this.flight>0){
      this.flight+=dt/.75;const t=Math.min(1,this.flight);this.float.visible=true;this.float.position.lerpVectors(this.from,this.at,t);this.float.position.y=this.from.y+(level-this.from.y)*t+Math.sin(t*Math.PI)*1.6;
      if(t>=1){this.flight=0;this.line.cast(Math.hypot(player.x-this.at.x,player.z-this.at.z));this.host.sound('foley.splash',this.at,.35);this.host.splash(this.at,.05);
        const left=fishLeft(this.host.memory(),this.spot!,this.host.elapsed());if(left>0)this.await(left);}
    }else{
      const was=this.line.phase,event=this.line.update(dt,reeling);
      if(was==='waiting'&&!this.line.expecting&&this.time%8<dt){/* An empty place says so after a while. */const left=fishLeft(this.host.memory(),this.spot!,this.host.elapsed());if(left>0)this.await(left);else this.host.say(cs?'Nic nebere · tady je vyloveno':'Nothing bites · this place is fished out');}
      const fight=was==='fight',sway=Math.sin(this.time*1.4)*.012;
      if(fight&&this.line.phase==='fight'){
        // The float follows the fish towards the player and to the sides.
        this.b.set(this.at.x-player.x,0,this.at.z-player.z);const length=this.b.length()||1,k=this.line.distance/length,side=Math.sin(this.time*.9)*.5*dt*(1+this.line.pull);this.at.x=player.x+this.b.x*k-this.b.z/length*side;this.at.z=player.z+this.b.z*k+this.b.x/length*side;
        if(this.time%.7<dt){this.host.ring(this.at,.5+this.line.pull*.7);if(this.line.pull>.5)this.host.sound('foley.splash',this.at,.18);}
        if(reeling&&(this.creak-=dt)<=0){this.creak=.24;this.host.sound('foley.reel',undefined,.5+this.line.tension*.5);}
      }
      const dip=this.line.phase==='bite'?-.07+Math.sin(this.time*19)*.03:this.line.phase==='fight'?-.05*this.line.tension:0;this.float.position.set(this.at.x,this.host.seaAt(this.at.x,this.at.z)+sway+dip,this.at.z);this.float.rotation.set(sway*4,0,this.line.phase==='fight'?.9:sway*5);
      if(event)this.happen(event);if(!this.active){this.stop();return;}
    }
    this.draw();this.show();this.swims(dt,level);
  }
  /** During the fight the back of the fish breaks the water, and now and then it leaps. */
  private swims(dt:number,level:number):void{
    const fish=this.line.fish;if(this.line.phase!=='fight'||!fish){if(this.hanging<=0)this.hooked.hide();return;}const size=CATCH[fish].size,m=this.hooked.mesh,away=Math.atan2(this.at.x-this.host.camera.position.x,this.at.z-this.host.camera.position.z);
    if(this.leap<0&&(this.nextLeap-=dt)<=0&&this.line.distance>3&&!this.host.reduceMotion?.()){this.leap=0;this.nextLeap=3.5+this.random()*4;this.host.splash(this.at,.12+size*.2);this.host.sound('foley.splash',this.at,.35);}
    let y=-size*.10-.03,pitch=0;if(this.leap>=0){this.leap+=dt/.72;const t=Math.min(1,this.leap);y=Math.sin(t*Math.PI)*(.35+CATCH[fish].pull*.5)-.05;pitch=Math.cos(t*Math.PI)*1.1;if(t>=1){this.leap=-1;this.host.splash(this.at,.15+size*.3);this.host.ring(this.at,.8);}}
    this.hooked.show(fish,this.time,this.leap>=0?1:this.line.pull);m.position.set(this.at.x+Math.sin(away)*.25,level+y,this.at.z+Math.cos(away)*.25);m.rotation.set(-pitch,away+Math.sin(this.time*1.1)*.5,fish==='flounder'?Math.PI/2:0,'YXZ');
  }
  /** The catch hangs before the player for a moment. */
  private present(dt:number):void{
    const fish=this.caught;this.hanging-=dt;if(this.hanging<=0||!fish){this.hooked.hide();return;}this.time+=dt;const c=this.host.camera,size=CATCH[fish].size,m=this.hooked.mesh,t=2.4-this.hanging,k=1-Math.pow(1-Math.min(1,t/.45),3),away=.75+size*1.15;
    c.getWorldDirection(this.b);const side=this.a.set(1,0,0).applyQuaternion(c.quaternion);m.position.copy(c.position).addScaledVector(this.b,away).addScaledVector(side,-.10*away);m.position.y+=-.10*away-(1-k)*.8;
    // It hangs by the mouth, its side to the eye, and beats its tail.
    m.rotation.set(-1.15,Math.atan2(this.b.x,this.b.z)+Math.PI/2+Math.sin(t*3)*.18,0,'YXZ');this.hooked.show(fish,this.time,Math.max(.15,1-t*.4));
  }
  private happen(event:NonNullable<ReturnType<FishingLine['update']>>):void{
    const cs=this.host.cs(),fish=this.line.fish;
    if(event==='bite'){this.host.sound('foley.fish.bite',this.at);this.host.ring(this.at,.6);return;}
    if(event==='missed'){this.pay();this.host.say(cs?'Pozdě · návnada je pryč':'Too late · the bait is gone');}
    if(event==='snapped'){this.host.wearRod(3);this.host.sound('foley.line.snap');this.host.say(cs?'Vlasec praskl · povol, když ryba táhne':'The line broke · ease off while the fish pulls');}
    if(event==='slipped')this.host.say(cs?'Ryba se vysmekla · drž vlasec napnutý':'The fish got away · keep the line tight');
    if(event==='caught'&&fish&&this.spot){if(!takeFish(this.host.memory(),this.spot,this.host.elapsed()))return;const c=CATCH[fish];this.caught=fish;this.hanging=2.4;this.nextLeap=3;this.host.landed?.(fish);this.host.splash(this.at,.35);this.host.sound('foley.splash',this.at,.7);this.host.give(c.portions);this.host.say(cs?`Úlovek: ${c.cs} · syrová ryba +${c.portions}`:`Caught: ${c.en} · raw fish +${c.portions}`);}
  }
  private draw():void{
    const tip=this.host.tip(this.a),end=this.b.copy(this.float.position);end.y+=.11;const p=this.cord.geometry.getAttribute('position') as THREE.BufferAttribute,sag=(this.line.phase==='fight'?.5*(1-this.line.tension):.9)*Math.min(1,tip.distanceTo(end)/10);
    for(let i=0;i<POINTS;i++){const t=i/(POINTS-1);p.setXYZ(i,tip.x+(end.x-tip.x)*t,Math.max(tip.y+(end.y-tip.y)*t-Math.sin(t*Math.PI)*sag,Math.min(tip.y,end.y)-.02),tip.z+(end.z-tip.z)*t);}
    p.needsUpdate=true;this.cord.visible=true;
  }
  private show():void{
    const cs=this.host.cs(),p=this.line.phase,runs=p==='fight'&&this.line.pull>.5,title=runs?(cs?'RYBA TÁHNE':'IT RUNS'):p==='bite'?(cs?'ZÁBĚR!':'BITE!'):p==='fight'?(cs?'NAVÍJEJ':'REEL IN'):cs?'NAHOZENO':'LINE OUT',hint=p==='bite'?(cs?'Klikni a zasekni':'Click to strike'):p==='fight'?`${cs?'Drž levé tlačítko, povol při tahu':'Hold the left button, ease off when it pulls'} · ${Math.max(0,this.line.distance).toFixed(0)} m`:cs?`${BAITS[this.baitId].cs} · čekej na záběr, klik stáhne vlasec`:`${BAITS[this.baitId].en} · wait for a bite, click to pull the line in`;
    this.panel.hidden=false;const key=title+hint;if(key!==this.shown){this.shown=key;this.panel.querySelector('b')!.textContent=title;this.panel.querySelector('small')!.textContent=hint;this.panel.dataset.phase=p;}
    const bar=this.panel.querySelector<HTMLElement>('i')!,t=this.line.tension;bar.style.transform=`scaleX(${t.toFixed(3)})`;this.panel.dataset.load=t>.8?'high':t<.11?'slack':'good';
  }
  dispose():void{this.hanging=0;this.stop();this.hooked.dispose();this.panel.remove();this.float.removeFromParent();this.cord.removeFromParent();this.cord.geometry.dispose();this.cord.material.dispose();const done=new Set<THREE.Material>();this.float.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();done.add(o.material as THREE.Material);}});for(const m of done)m.dispose();}
}
