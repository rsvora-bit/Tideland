import * as THREE from 'three';
import type {GameState,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {LoopEmitter} from '../audio/AudioMixer';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {LandmarkModels} from '../rendering/landmarkModels';
import {LightPools} from '../rendering/lightPools';
import {createRaider,type WildlifeActor} from '../combat/wildlife';
import {CARGO_SHIP,siteAnchor,siteMatrix,siteSolids,type LandmarkSite,type SiteAnchor} from '../world/landmarkSites';
import {SHIP,shipLocal,shipWorld,type ShipBerth} from '../world/shipLane';
import {CARGO,callCargo,cargoGuardId,cargoLeft,cargoPose,cargoWay,hurryCargo,startCargoLock,updateCargo,type CargoHost,type CargoNews,type CrateSpot} from '../survival/cargoShip';

export interface ShipHost{
  /** 0 by day, 1 when the lamps burn. */night():number;scene:THREE.Scene;surfaces:V4SurfaceLibrary;wetness:{value:number};quality():'low'|'medium'|'high'|'ultra';physics:PhysicsWorld;interactions:InteractionSystem;state():GameState;cs():boolean;key():string;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;
  /** It lies at the pier of the Harbor; whoever stands there is not in its way. */docked:boolean;calm():boolean;/** Stations came or went. */changed():void;save():void;enter(actor:WildlifeActor):void;leave(actor:WildlifeActor):void;/** Sets the player down somewhere else, out of whatever he sits in. */put(at:Vec3):void;/** Boats of the player that lie at sea. */boats():{x:number;z:number}[];shown(root:THREE.Object3D):void;
}
const ID='cargo-ship',SOLID=170,SEEN=1500,LOD=[95,230] as const;
/** Free parts of the decks where the guards walk, in the metres of the hull (bow = +Z), with the height of the deck. */
const WATCH=[[5,6.6,-3,25,4.4],[-6.6,-5,3.5,25,4.4],[-4.2,-.9,-1.8,.9,4.4],[-1.6,1.6,38,41.5,6.8],[5,6.6,-24,-7,4.4],[-6.6,-5,-23,-7,4.4],[-4,4,-30.1,-29,7.2],[5,6.5,-40,-30.3,10]] as const;
const ROLES=['scavenger','guard','scavenger','lookout','guard','scavenger','guard','lookout'] as const;
const minutes=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
/** The freighter while the game runs: it comes, lies at anchor with its guards and crates, sounds its horn and goes. */
export class ShipService{
  private readonly site:LandmarkSite;private readonly crates:CrateSpot[]=[];private model:LandmarkModels|null=null;private asked=false;private dead=false;private solid=false;private crew:WildlifeActor[]=[];private manned=false;private readonly safe:THREE.Mesh;private horn=0;private beat=0;private way:number|null=null;
  constructor(readonly berth:ShipBerth,private readonly host:ShipHost){
    this.site={id:ID,kind:CARGO_SHIP,x:berth.x,y:0,z:berth.z,yaw:berth.yaw};for(const name of ['crate0','crate1','crate2','crate3','crate4','crate5','crate6','safe'] as const){const a=siteAnchor(this.site,name as SiteAnchor);if(a)this.crates.push({name,x:a.x,y:a.lift,z:a.z,yaw:a.yaw});}
    const at=this.crates.find(c=>c.name==='safe')!;this.safe=new THREE.Mesh(new THREE.BoxGeometry(1.1,1.2,1),new THREE.MeshBasicMaterial({visible:false}));{const p=shipWorld(berth,3.2,-36.4);this.safe.position.set(p.x,10.6,p.z);}this.safe.rotation.y=berth.yaw;this.safe.updateMatrixWorld();host.scene.add(this.safe);
    // The chest itself is part of the hull; what was in it lies before it once it is open.
    at.y=10.02;
    host.interactions.register({id:`${ID}-safe`,kind:'water',object:this.safe,position:()=>this.safe.position,enabled:()=>{const e=this.event;return e?.stage==='anchored'&&e.lock!==0;},info:()=>{const cs=host.cs(),left=this.event?.lock;return{title:cs?'Lodní trezor':'Ship safe',key:host.key(),action:left?(cs?'ODEMYKÁ SE':'UNLOCKING'):cs?'SPUSTIT ODEMYKÁNÍ':'START UNLOCKING',detail:left?(cs?`Ještě ${minutes(left)}`:`${minutes(left)} left`):cs?`Trvá ${minutes(CARGO.LOCK)} a posádka to uslyší`:`Takes ${minutes(CARGO.LOCK)} and the crew will hear it`};},
      interact:()=>{if(this.event&&cargoLeft(this.event)<=CARGO.LOCK&&this.event.lock===undefined){host.notify('Loď odpluje dřív, než se trezor otevře','The ship leaves before the safe would open');return;}if(!startCargoLock(host.state()))return;host.sound('device.reader.ok',this.safe.position);host.notify('Odemykání trezoru spuštěno · tři minuty','The safe is being unlocked · three minutes');for(const a of this.crew)if(a.state!=='dead'){a.alerted=true;a.awareness=1;}host.save();}});
    this.settle();
  }
  /** Main deck on both sides, the aisle across, the forecastle and the bridge. */
  private readonly pools=new LightPools([...[[5.8,20],[5.8,8],[5.8,-6],[5.8,-19],[-5.8,20],[-5.8,8],[-5.8,-6],[-5.8,-19],[0,0]].map(([x,z])=>({x:x!,y:4.42,z:z!,r:7,gain:6})),{x:0,y:6.82,z:36,r:6.5,gain:6},{x:0,y:7.22,z:-29.6,r:5,gain:5,warm:true},{x:3,y:10.02,z:-35,r:6,gain:5,warm:true}]);
  private get event(){return this.host.state().progression?.cargoShip;}
  get anchored():boolean{return this.event?.stage==='anchored';}
  private get player():Vec3{return this.host.state().player.position;}
  /** Somebody stands on one of the decks or on a gangway. */
  holds(p:Vec3,margin=0):boolean{if(!this.anchored)return false;const l=shipLocal(this.berth,p);return Math.abs(l.z)<SHIP.HALF+margin&&Math.abs(l.x)<SHIP.WIDE+margin&&p.y>-.6-margin&&p.y<24;}
  /** The hull is solid before anybody gets near it; a save on its deck stands on it at once. */
  settle():void{
    const near=this.anchored&&Math.hypot(this.player.x-this.berth.x,this.player.z-this.berth.z)<SOLID*(this.solid?1.3:1);if(near===this.solid)return;this.solid=near;if(near)this.host.physics.setStructure(ID,siteSolids(this.site));else this.host.physics.removeStructure(ID);this.man(near);
  }
  private man(near:boolean):void{
    if(!near){for(const a of this.crew)this.host.leave(a);this.crew=[];this.manned=false;return;}if(this.manned)return;this.manned=true;const s=this.host.state(),e=this.event!;
    WATCH.forEach(([x0,x1,z0,z1,y],i)=>{const id=cargoGuardId(s.seed,e.sequence,i),saved=s.nodeChanges[id];if(saved===0)return;const p=shipWorld(this.berth,(x0+x1)/2,(z0+z1)/2),actor=createRaider(id,ROLES[i]!,{...p,y},this.berth.yaw+i,(s.seed^Math.imul(e.sequence*16+i+1,0x9e3779b1))>>>0);
      /* as with a raider, he can be taken away again and his goods lie on the deck; without a goal he keeps his watch */actor.angered=false;actor.alerted=false;actor.awareness=0;if(saved!==undefined)actor.health=Math.min(actor.maxHealth,saved);actor.floor=q=>{const l=shipLocal(this.berth,q),x=Math.min(x1,Math.max(x0,l.x)),z=Math.min(z1,Math.max(z0,l.z));if(x!==l.x||z!==l.z){const w=shipWorld(this.berth,x,z);q.x=w.x;q.z=w.z;}return y;};this.crew.push(actor);this.host.enter(actor);});
  }
  /** Fetched when the first ship is on its way, not with the world. */
  private async load():Promise<void>{
    if(this.asked)return;this.asked=true;let model:LandmarkModels;try{model=await LandmarkModels.load([this.site],this.host.surfaces,this.host.wetness,this.host.quality());}catch(error){console.warn('Freighter model unavailable; its solid pieces are drawn instead.',error);model=LandmarkModels.plain([this.site]);}
    if(this.dead){model.dispose();return;}this.model=model;model.root.name='Freighter';model.root.traverse(o=>{if(o instanceof THREE.LOD){o.levels[1]!.distance=LOD[0];o.levels[2]!.distance=LOD[1];}});model.root.visible=false;this.host.scene.add(model.root);this.host.shown(model.root);
  }
  /** Is the water ahead of the hull free of the player and his boats? */
  private free():boolean{const way=this.way;if(way===null)return true;const at=cargoPose(this.berth,way);return ![this.player].some(p=>{const l=shipLocal(at,p);return p.y<9&&Math.abs(l.x)<(this.onPier(p,l.x)?SHIP.WIDE-.3:SHIP.WIDE+3)&&l.z>-SHIP.HALF-4&&l.z<SHIP.HALF+55;});}
  private onPier(p:Vec3,x:number):boolean{return this.host.docked&&x>SHIP.WIDE-1.2&&p.y>1.5;}
  /** Whoever is still in the way of the hull is set aside, never run over. */
  private aside(way:number):void{
    const at=cargoPose(this.berth,way),move=(p:{x:number;z:number},room:number)=>{const l=shipLocal(at,p);if(Math.abs(l.x)>=SHIP.WIDE+room||Math.abs(l.z)>=SHIP.HALF+3)return null;return shipWorld(at,(l.x<0?-1:1)*(SHIP.WIDE+room+.2),l.z);};
    const p=this.player,pier=this.onPier(p,shipLocal(at,p).x),to=p.y<12?move(p,pier?0:1):null;if(to)this.host.put({x:to.x,y:pier?p.y:Math.min(p.y,-.4),z:to.z});for(const boat of this.host.boats()){const q=move(boat,2.5);if(q){boat.x=q.x;boat.z=q.z;}}
  }
  private bring():void{
    // Everything the player left on board is put ashore; nothing is lost with the ship.
    const s=this.host.state(),shore=this.berth.shore;let n=0;const land=()=>{const a=n++*2.4,r=.8+n*.12;return{x:shore.x+Math.cos(a)*r,y:shore.y+.1,z:shore.z+Math.sin(a)*r};},aboard=(p:Vec3)=>{const l=shipLocal(this.berth,p);return p.y>.8&&p.y<24&&Math.abs(l.x)<SHIP.WIDE&&Math.abs(l.z)<SHIP.HALF;};
    for(const d of s.drops)if(aboard(d.position))d.position=land();for(const x of s.progression?.stations??[])if(aboard(x.position)&&!x.id.startsWith('event-cargo-'))x.position=land();if(n)this.host.notify('Věci z paluby vyložili na nejbližším břehu','Things left on deck were put ashore on the quay');
    if(aboard(this.player)&&this.host.docked){const to=shipWorld(this.berth,SHIP.WIDE+2.4,-4.4);this.host.put({x:to.x,y:2.72,z:to.z});this.host.notify('Loď odvazuje lana · posádka tě vysadila na molu','The ship casts off · the crew put you ashore on the pier');}
    else if(aboard(this.player)){const l=shipLocal(this.berth,this.player),to=shipWorld(this.berth,(l.x<0?-1:1)*(SHIP.WIDE+2),Math.min(38,Math.max(-40,l.z)));this.host.put({x:to.x,y:-.5,z:to.z});this.host.notify('Loď zvedla kotvy · posádka tě poslala přes palubu','The ship weighed anchor · the crew put you overboard');}
  }
  private tell(news:CargoNews):void{
    const h=this.host,e=this.event;if(news==='warn'){const left=Math.round(cargoLeft(e!));this.horn=left<30?4:2.6;h.notify(`Nákladní loď odpluje za ${left<60?`${left} s`:`${Math.round(left/60)} min`}`,`The freighter leaves in ${left<60?`${left} s`:`${Math.round(left/60)} min`}`);return;}
    if(news==='open'){h.sound('device.gate',this.safe.position);h.notify('Lodní trezor je otevřený','The ship safe is open');h.changed();h.save();return;}
    if(news==='coming'){this.horn=4.5;h.notify('Blíží se nákladní loď · místo je na mapě','A freighter is coming · marked on the map');}
    if(news==='anchored'){this.horn=2;h.changed();if(h.docked)h.notify('Nákladní loď kotví v přístavu na 25 minut · na palubu vede můstek z mola','The freighter is docked in the Harbor for 25 minutes · a plate leads from the pier to its stairs');else h.notify('Nákladní loď zakotvila na 25 minut · schody vedou z vody na obou bocích','The freighter lies at anchor for 25 minutes · stairs lead out of the water on both sides');h.sound('rig.chain',{x:this.berth.x,y:4,z:this.berth.z});}
    if(news==='leaving'){this.horn=6;this.bring();this.settle();h.changed();}
    if(news!=='gone')h.save();
  }
  /** Rules; with the steps of the game. */
  update(dt:number):void{
    const h=this.host,s=h.state();if(s.player.stats.health<=0&&this.anchored&&cargoLeft(this.event!)<2)return;const rules:CargoHost={berth:this.berth,crates:this.crates,free:this.free(),calm:h.calm()},news=updateCargo(s,rules,dt);this.way=cargoWay(s.progression?.cargoShip);
    if(news)this.tell(news);if(this.way!==null)void this.load();this.settle();const e=this.event;if(e&&this.way!==null&&e.stage!=='anchored')this.aside(this.way);
    if(e?.lock&&(this.beat-=dt)<=0){this.beat=2.4;h.sound('rig.alarm',{x:this.safe.position.x,y:13.4,z:this.safe.position.z});}this.horn=Math.max(0,this.horn-dt);
  }
  draw(eye:Vec3,elapsed:number):void{
    const root=this.model?.root;if(!root)return;const way=this.way;root.visible=way!==null&&Math.hypot(eye.x-this.berth.x,eye.z-this.berth.z)<SEEN+SHIP.RUN;if(!root.visible)return;const p=cargoPose(this.berth,way!),moving=way!==0,lod=root.children[0]!;
    if(!this.pools.mesh.parent)lod.add(this.pools.mesh);this.pools.set(this.host.night());
    // A hull under way leans a little; at anchor it lies as still as its solid pieces.
    siteMatrix({...this.site,x:p.x,z:p.z},lod.matrix);if(moving){const calm=Math.min(1,Math.abs(way!)/60);lod.matrix.multiply(new THREE.Matrix4().makeRotationZ(Math.sin(elapsed*.5)*.012*calm)).multiply(new THREE.Matrix4().makeRotationX(Math.sin(elapsed*.37)*.004*calm));}lod.matrix.decompose(lod.position,lod.quaternion,lod.scale);root.updateMatrixWorld(true);
  }
  /** The ship for the map, with the lane it sails: where it comes from, where it stops, where it goes. */
  marker():{x:number;z:number;yaw:number;kind:'freighter';route:{x:number;z:number}[]}|null{const way=this.way;return way===null?null:{...cargoPose(this.berth,way),yaw:this.berth.yaw+Math.PI,kind:'freighter',route:[-SHIP.RUN,0,SHIP.RUN].map(m=>shipWorld(this.berth,0,m))};}
  emitters():LoopEmitter[]{const way=this.way;if(way===null)return[];const p=cargoPose(this.berth,way),at=shipWorld(p,0,-39),out:LoopEmitter[]=[{id:`${ID}:engine`,kind:'heavyIdle',position:{...at,y:8},gain:way===0?.28:.7,max:way===0?90:260,ref:way===0?9:20,rate:.62},{id:`${ID}:sea`,kind:'hullSea',position:{...p,y:0},gain:.45,max:110,ref:16}];
    if(this.horn>0&&!(this.horn>1.6&&this.horn<2.1))out.push({id:`${ID}:horn`,kind:'hornLow',position:{...at,y:14},gain:1,max:1100,ref:60,rate:.58});return out;}
  /** Lamps on the decks for people and things. */
  static lamps(b:ShipBerth,on:()=>boolean):{id:string;position:Vec3;color:number;power:number;on():boolean}[]{return([[-.9,33.4,11.6],[0,4.2,12.8],[0,-22.2,12.8],[0,-34,12.4],[-4,-29.4,12.4]] as const).map(([x,z,y],i)=>({id:`ship-lamp-${i}`,position:{...shipWorld(b,x,z),y},color:i===3?0xffdba8:0xe4f1ff,power:i===3?12:26,on}));}
  /** Console: call it, bring it to the berth, send it off, or say where it is. */
  command(what:string):string{
    const cs=this.host.cs(),s=this.host.state(),e=this.event,name=this.host.docked?cs?'přístavu':'the Harbor':cs?'kotviště':'its anchorage';
    if(what==='call')return this.call()?cs?`Loď vyplula, v ${name} bude za 2 minuty. Trasa je na mapě. Rychleji: ship dock`:`The ship has set out and reaches ${name} in 2 minutes. Its route is on the map. Faster: ship dock`:cs?'Loď už je na cestě nebo kotví. Stav: ship status':'The ship is already on its way or at anchor. See: ship status';
    if(what==='dock'){if(e?.stage==='anchored')return cs?'Loď už stojí.':'The ship already lies there.';if(e?.stage==='leaving')return cs?'Loď právě odplouvá, zavolej ji za chvíli znovu.':'The ship is leaving; call it again in a moment.';this.call();hurryCargo(s,'dock');return cs?`Loď za 12 sekund zastaví v ${name}.`:`The ship stops at ${name} in 12 seconds.`;}
    if(what==='leave')return hurryCargo(s,'leave')?cs?'Loď odplouvá.':'The ship is leaving.':cs?'Loď teď nekotví.':'The ship is not at anchor.';
    if(what!=='status')throw Error(cs?'Použij ship call, dock, leave nebo status':'Use ship call, dock, leave or status');
    if(!e||e.stage==='wait'){const left=Math.max(0,(e?.nextAt??s.elapsed)-s.elapsed);return cs?`Loď není u ostrova, další připluje asi za ${Math.ceil(left/60)} min.`:`No ship near the island; the next one comes in about ${Math.ceil(left/60)} min.`;}
    return e.stage==='anchored'?cs?`Loď kotví, odpluje za ${minutes(cargoLeft(e))}.`:`The ship lies at anchor and leaves in ${minutes(cargoLeft(e))}.`:e.stage==='coming'?cs?'Loď připlouvá.':'The ship is coming.':cs?'Loď odplouvá.':'The ship is leaving.';
  }
  call():boolean{const sent=callCargo(this.host.state());if(sent)this.tell('coming');return sent;}
  report(){return{berth:this.berth,event:this.event?{...this.event}:null,way:this.way,solid:this.solid,crew:this.crew.map(a=>({id:a.id,state:a.state,...a.position})),crates:this.crates,model:!!this.model,shown:!!this.model?.root.visible};}
  dispose():void{this.dead=true;this.host.physics.removeStructure(ID);for(const a of this.crew)this.host.leave(a);this.crew=[];this.host.interactions.remove(`${ID}-safe`);this.safe.removeFromParent();this.safe.geometry.dispose();(this.safe.material as THREE.Material).dispose();this.pools.dispose();this.model?.dispose();this.model=null;}
}
