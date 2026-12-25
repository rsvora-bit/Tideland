import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {PlayerController} from '../player/PlayerController';
import type {Station} from '../survival/stations';
import {ZIP,canRide,cutLoose,linkPost,partnerOf,zipFeet,zipLength,zipPoint,zipSpeed} from '../survival/zipline';

export interface ZipHost{scene:THREE.Scene;physics:PhysicsWorld;player:PlayerController;stations():Station[];feet():Vec3;moved(p:Vec3):void;heightAt(x:number,z:number):number;cs():boolean;notify(cs:string,en:string):void;sound(cueId:'foley.item.move'|'foley.crate',position:Vec3):void}
const REASON={alone:['Postav druhý sloup, nejdál 120 metrů','Put up a second post, 120 m away at most'],near:['Sloupy jsou moc blízko · aspoň 12 metrů','The posts are too close · 12 m at least'],far:['Druhý sloup je moc daleko · nejvýš 120 metrů','The other post is too far · 120 m at most'],steep:['Lano by bylo moc strmé','The cable would be too steep'],blocked:['Laně něco stojí v cestě','Something is in the way of the cable']} as const;
/** Cable lines between posts: the cable, getting on, the ride and getting off. */
export class ZipService{
  private readonly root=new THREE.Group();private readonly cable=new THREE.MeshStandardMaterial({name:'zip cable',color:0x2c2e2f,roughness:.55,metalness:.6});private readonly trolley=new THREE.Group();private key='';
  private ride:{from:Station;to:Station;t:number;speed:number}|null=null;
  constructor(private readonly host:ZipHost){
    this.root.name='Zip lines';const steel=new THREE.MeshStandardMaterial({name:'zip trolley',color:0x5a5f60,roughness:.5,metalness:.6}),rope=new THREE.MeshStandardMaterial({name:'zip handle',color:0x7d6a4a,roughness:.95});
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.03,14).rotateX(Math.PI/2),steel),bar=new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,.46,8).rotateX(Math.PI/2),rope);wheel.position.y=.03;bar.position.y=-.42;this.trolley.add(wheel,bar);
    for(const z of [-.2,.2]){const strap=new THREE.Mesh(new THREE.BoxGeometry(.014,.46,.014),rope);strap.position.set(0,-.2,z*.55);strap.rotation.x=-z*1.1;this.trolley.add(strap);}
    this.trolley.visible=false;this.root.add(this.trolley);host.scene.add(this.root);
  }
  get riding():boolean{return !!this.ride;}
  partner(post:Station):Station|undefined{return partnerOf(post,this.host.stations());}
  /** Does somebody hanging from the cable pass everywhere between two posts? */
  free=(a:Vec3,b:Vec3):boolean=>{const length=zipLength(a,b),from=1.5/length;for(let t=from;t<=1-from;t+=.7/length)if(!this.fits(zipFeet(a,b,t)))return false;return true;};
  private fits(p:Vec3):boolean{return p.y>this.host.heightAt(p.x,p.z)+.12&&this.host.physics.hasRoom(p);}
  /** A new or a lonely post looks for another one. */
  join(post:Station):boolean{
    cutLoose(this.host.stations());if(this.partner(post))return true;const found=linkPost(post,this.host.stations(),this.free);
    if('partner' in found){this.host.notify(`Lano napnuté · ${Math.round(zipLength(post.position,found.partner.position))} m`,`Cable tight · ${Math.round(zipLength(post.position,found.partner.position))} m`);this.host.sound('foley.crate',post.position);return true;}
    const [cs,en]=REASON[found.reason];this.host.notify(cs,en);return false;
  }
  info(post:Station,key:string,away:string){
    const cs=this.host.cs(),other=this.partner(post),title=cs?'Lanovka':'Zip line';if(!other)return {title,action:cs?'NAPNOUT LANO':'TIGHTEN THE CABLE',key,detail:cs?`Druhý sloup do 120 m · ${away}+${key}: sebrat`:`Second post within 120 m · ${away}+${key}: take back`};
    const metres=Math.round(zipLength(post.position,other.position)),ride=canRide(post.position,other.position);return {title,action:ride?(cs?'SVÉZT SE':'RIDE'):cs?'KONEC LINKY':'END OF THE LINE',key,detail:ride?(cs?`${metres} m · mezerník: pustit se`:`${metres} m · Space: let go`):cs?'Jezdí se shora dolů':'It runs downhill only'};
  }
  start(post:Station):boolean{
    if(this.ride)return false;const other=this.partner(post);if(!other)return this.join(post);const {host}=this;
    if(!canRide(post.position,other.position)){host.notify('Jezdí se shora dolů','It runs downhill only');return false;}
    if(!this.free(post.position,other.position)){host.notify('Laně něco stojí v cestě','Something is in the way of the cable');return false;}
    this.ride={from:post,to:other,t:ZIP.STOP/zipLength(post.position,other.position),speed:1.2};const a=post.position,b=other.position;host.player.autoRun=false;host.player.face(Math.atan2(a.x-b.x,a.z-b.z),-.08);host.sound('foley.item.move',zipPoint(a,b,this.ride.t));this.place(true);return true;
  }
  /** One step of the ride. Returns true while it carries the player, whose own movement then rests. */
  tick(dt:number):boolean{
    const ride=this.ride;if(!ride)return false;const a=ride.from.position,b=ride.to.position,length=zipLength(a,b),stations=this.host.stations();
    if(!stations.includes(ride.from)||partnerOf(ride.from,stations)!==ride.to){this.letGo();return false;}
    ride.speed=zipSpeed(ride.speed,a,b,ride.t,dt);const next=ride.t+ride.speed*dt/length;
    if(next>=1-ZIP.STOP/length){this.letGo(0);return false;}
    if(next*length>1.5&&!this.fits(zipFeet(a,b,next))){this.host.notify('Laně něco stojí v cestě','Something is in the way of the cable');this.letGo(0);return false;}
    ride.t=next;this.place(false);return true;
  }
  /** Lets go of the handle; the player falls on with part of the speed. */
  letGo(keep=.8):void{
    const ride=this.ride;if(!ride)return;this.ride=null;this.trolley.visible=false;const a=ride.from.position,b=ride.to.position,length=Math.hypot(b.x-a.x,b.z-a.z)||1,v=ride.speed*keep;this.host.player.letGo((b.x-a.x)/length*v,(b.z-a.z)/length*v);this.host.sound('foley.item.move',this.host.feet());
  }
  private place(first:boolean):void{const {from,to,t}=this.ride!,p=zipFeet(from.position,to.position,t);this.host.player.glide(p,first);this.host.moved(p);}
  update(shown:boolean):void{
    const pairs=this.host.stations().filter(s=>s.kind==='zipPost'&&s.link&&s.id<s.link).flatMap(s=>{const other=this.partner(s);return other?[[s,other] as const]:[];}),key=pairs.map(([a,b])=>`${a.id}-${b.id}`).join();
    if(key!==this.key){this.key=key;this.clear();for(const [a,b] of pairs){const points=Array.from({length:17},(_,i)=>{const p=zipPoint(a.position,b.position,i/16);return new THREE.Vector3(p.x,p.y,p.z);}),mesh=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),32,.014,5),this.cable);mesh.name='Zip cable';mesh.castShadow=true;this.root.add(mesh);}}
    this.root.visible=shown;const ride=this.ride;this.trolley.visible=!!ride;if(!ride)return;const a=ride.from.position,b=ride.to.position,p=zipPoint(a,b,ride.t);this.trolley.position.set(p.x,p.y,p.z);this.trolley.rotation.y=Math.atan2(-(b.z-a.z),b.x-a.x);
  }
  private clear():void{for(const mesh of this.root.children.filter(o=>o.name==='Zip cable')){(mesh as THREE.Mesh).geometry.dispose();mesh.removeFromParent();}}
  dispose():void{this.clear();this.trolley.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});this.cable.dispose();this.root.removeFromParent();}
}
