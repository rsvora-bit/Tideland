import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {PlayerController} from '../player/PlayerController';
import type {Station} from '../survival/stations';
import {GRIP,HangSwing,hangPose} from '../survival/zipHang';
import {PLAYER} from '../config/balance';
import {ZIP,canRide,cutLoose,linkPost,partnerOf,zipFeet,zipLength,zipPoint,zipSpeed} from '../survival/zipline';

export interface ZipHost{scene:THREE.Scene;physics:PhysicsWorld;player:PlayerController;stations():Station[];feet():Vec3;moved(p:Vec3):void;heightAt(x:number,z:number):number;cs():boolean;notify(cs:string,en:string):void;sound(cueId:'foley.item.move'|'foley.crate',position:Vec3):void}
const REASON={alone:['Postav druhý sloup, nejdál 120 metrů','Put up a second post, 120 m away at most'],near:['Sloupy jsou moc blízko · aspoň 12 metrů','The posts are too close · 12 m at least'],far:['Druhý sloup je moc daleko · nejvýš 120 metrů','The other post is too far · 120 m at most'],steep:['Lano by bylo moc strmé','The cable would be too steep'],blocked:['Laně něco stojí v cestě','Something is in the way of the cable']} as const;
/** Cable lines between posts: the cable, getting on, the ride and getting off. */
export class ZipService{
  private readonly root=new THREE.Group();private readonly cable=new THREE.MeshStandardMaterial({name:'zip cable',color:0x2c2e2f,roughness:.55,metalness:.6});private readonly trolley=new THREE.Group();private readonly handle=new THREE.Group();private key='';
  private readonly swing=new HangSwing();private time=0;
  private ride:{from:Station;to:Station;t:number;/** Place of the step before, for the pictures between. */was:number;speed:number;/** Seconds since the hands left the ground. */age:number;/** Where the feet stood. */stood:Vec3}|null=null;
  constructor(private readonly host:ZipHost){
    this.root.name='Zip lines';const steel=new THREE.MeshStandardMaterial({name:'zip trolley',color:0x5a5f60,roughness:.5,metalness:.6}),rope=new THREE.MeshStandardMaterial({name:'zip handle',color:0x7d6a4a,roughness:.95});
    const drop=ZIP.HANG-PLAYER.EYE_HEIGHT-GRIP.OVER,part=(g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;};
    // Two wheels in a frame run on the cable; the handle hangs from it and swings.
    for(const x of [-.09,.09])part(new THREE.CylinderGeometry(.042,.042,.026,16).rotateX(Math.PI/2),steel,x,.045,0,this.trolley);for(const z of [-.024,.024])part(new THREE.BoxGeometry(.27,.075,.008),steel,0,.012,z,this.trolley);this.trolley.add(this.handle);
    part(new THREE.CylinderGeometry(.017,.017,GRIP.HALF*2+.18,12).rotateX(Math.PI/2),steel,0,-drop,0,this.handle);for(const z of [-1,1]){part(new THREE.CylinderGeometry(.021,.021,.12,12).rotateX(Math.PI/2),rope,0,-drop,z*GRIP.HALF,this.handle);const run=GRIP.HALF+.075,long=Math.hypot(drop,run),strap=part(new THREE.CylinderGeometry(.007,.007,long,6),rope,0,-drop/2,z*run/2,this.handle);strap.rotation.x=-z*Math.atan2(run,drop);}
    this.trolley.visible=false;this.root.add(this.trolley);host.scene.add(this.root);
  }
  get riding():boolean{return !!this.ride;}
  /** Middle of the handle as the eyes see it, for tests. */
  seen(camera:THREE.Camera):{x:number;y:number;z:number;speed:number;fore:number;side:number}|null{const ride=this.ride;if(!ride)return null;const v=new THREE.Vector3(0,-(ZIP.HANG-PLAYER.EYE_HEIGHT-GRIP.OVER),0).applyMatrix4(this.handle.matrixWorld).applyMatrix4(camera.matrixWorldInverse);return{x:v.x,y:v.y,z:v.z,speed:ride.speed,...this.swing.at(1)};}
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
    {const t=ZIP.STOP/zipLength(post.position,other.position);this.ride={from:post,to:other,t,was:t,speed:.4,age:0,stood:{...host.feet()}};this.swing.start();}const a=post.position,b=other.position;host.player.autoRun=false;host.player.face(Math.atan2(a.x-b.x,a.z-b.z),-.08);host.sound('foley.item.move',zipPoint(a,b,this.ride.t));this.place(true);return true;
  }
  /** One step of the ride. Returns true while it carries the player, whose own movement then rests. */
  tick(dt:number):boolean{
    const {ride,host}=this;if(!ride)return false;const a=ride.from.position,b=ride.to.position,length=zipLength(a,b),stations=this.host.stations();
    if(!stations.includes(ride.from)||partnerOf(ride.from,stations)!==ride.to){this.letGo();return false;}
    this.time+=dt;ride.age+=dt;ride.was=ride.t;const before=ride.speed;/* the ride begins once both hands hold */if(ride.age>GRIP.REACH*.7)ride.speed=zipSpeed(ride.speed,a,b,ride.t,dt);else ride.speed=0;const look=host.player.yaw-Math.atan2(a.x-b.x,a.z-b.z);this.swing.step(dt,(ride.speed-before)/dt,Math.atan2(Math.sin(look),Math.cos(look)),ride.speed,this.time);const next=ride.t+ride.speed*dt/length;
    if(next>=1-ZIP.STOP/length){this.letGo(0);return false;}
    if(next*length>1.5&&!this.fits(zipFeet(a,b,next))){this.host.notify('Laně něco stojí v cestě','Something is in the way of the cable');this.letGo(0);return false;}
    ride.t=next;this.place(false);return true;
  }
  /** Lets go of the handle; the player falls on with part of the speed. */
  letGo(keep=.8):void{
    const ride=this.ride;if(!ride)return;this.ride=null;this.trolley.visible=false;const a=ride.from.position,b=ride.to.position,length=Math.hypot(b.x-a.x,b.z-a.z)||1,v=ride.speed*keep;this.host.player.letGo((b.x-a.x)/length*v,(b.z-a.z)/length*v);this.host.sound('foley.item.move',this.host.feet());
  }
  private place(first:boolean):void{const {from,to,t,age,stood}=this.ride!,p=zipFeet(from.position,to.position,t),k=Math.min(1,age/GRIP.REACH),w=k*k*(3-2*k);/* pulled up from the ground to the handle, not thrown there */if(w<1){p.x=stood.x+(p.x-stood.x)*w;p.y=stood.y+(p.y-stood.y)*w;p.z=stood.z+(p.z-stood.z)*w;}this.host.player.glide(p,first);this.host.moved(p);}
  update(shown:boolean):void{
    const pairs=this.host.stations().filter(s=>s.kind==='zipPost'&&s.link&&s.id<s.link).flatMap(s=>{const other=this.partner(s);return other?[[s,other] as const]:[];}),key=pairs.map(([a,b])=>`${a.id}-${b.id}`).join();
    if(key!==this.key){this.key=key;this.clear();for(const [a,b] of pairs){const points=Array.from({length:17},(_,i)=>{const p=zipPoint(a.position,b.position,i/16);return new THREE.Vector3(p.x,p.y,p.z);}),mesh=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),32,.014,5),this.cable);mesh.name='Zip cable';mesh.castShadow=true;this.root.add(mesh);}}
    this.root.visible=shown;}
  /** After the eyes are placed for this picture: pulley, handle and hands at the same moment between two steps. `lively` 0 keeps the view still. */
  draw(alpha:number,camera:THREE.PerspectiveCamera,lively:number,lens:number):((side:1|-1)=>ReturnType<typeof hangPose>)|null{
    const ride=this.ride;this.trolley.visible=!!ride;if(!ride)return null;const a=ride.from.position,b=ride.to.position,length=zipLength(a,b),t=ride.was+(ride.t-ride.was)*alpha,at=(m:number)=>zipPoint(a,b,Math.min(1,Math.max(0,t+m/length))),p=at(GRIP.AHEAD),q=at(GRIP.AHEAD+.3),r=at(GRIP.AHEAD-.3),swing=this.swing.at(alpha),fore=swing.fore*lively,side=swing.side*lively;
    this.trolley.position.set(p.x,p.y,p.z);this.trolley.rotation.set(0,Math.atan2(-(b.z-a.z),b.x-a.x),Math.atan2(q.y-r.y,Math.hypot(q.x-r.x,q.z-r.z)),'YXZ');this.handle.rotation.set(side,0,fore-this.trolley.rotation.z);
    // The body hangs on the same pendulum as the handle.
    const arm=ZIP.HANG-PLAYER.EYE_HEIGHT,flat=Math.hypot(b.x-a.x,b.z-a.z)||1,dx=(b.x-a.x)/flat,dz=(b.z-a.z)/flat,s=Math.sin(fore)*arm,l=Math.sin(side)*arm,look=camera.rotation.y-Math.atan2(-dx,-dz);
    camera.position.x+=dx*s+dz*l;camera.position.z+=dz*s-dx*l;camera.position.y+=arm*(1-Math.cos(fore))+Math.sin(this.time*47)*.0012*lively*Math.min(1,ride.speed/10);camera.rotation.z+=side*.45*Math.cos(look)+fore*.12*Math.sin(look);camera.rotation.x+=fore*.16*Math.cos(look);
    camera.updateMatrixWorld(true);this.trolley.updateMatrixWorld(true);const view=camera.matrixWorldInverse,axis=(x:number,y:number)=>new THREE.Vector3(x,y,0).transformDirection(this.handle.matrixWorld).transformDirection(view),up=axis(0,1),ahead=axis(1,0),drop=arm-GRIP.OVER,hold=ride.age/GRIP.REACH,list=(v:THREE.Vector3)=>[v.x,v.y,v.z] as const;
    return side=>hangPose(side,list(new THREE.Vector3(0,-drop,side*GRIP.HALF).applyMatrix4(this.handle.matrixWorld).applyMatrix4(view)),list(up),list(ahead),lens,hold);
  }
  private clear():void{for(const mesh of this.root.children.filter(o=>o.name==='Zip cable')){(mesh as THREE.Mesh).geometry.dispose();mesh.removeFromParent();}}
  dispose():void{this.clear();this.trolley.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});this.cable.dispose();this.root.removeFromParent();}
}
