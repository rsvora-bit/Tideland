import * as THREE from 'three';
import type {GameState,Vec3} from '../core/types';
import type {ItemId} from '../core/types';
import type {LandmarkSite} from '../world/landmarkSites';
import {LIGHTHOUSE,PETROL_STATION,SUBSTATION,siteAnchor} from '../world/landmarkSites';
import {SUBSTATION_NEEDS,TANK,drawPetrol,lighthouseLit,placePower,restorePower,switchLighthouse,tankLeft} from '../survival/placePower';
import type {InteractionSystem} from '../entities/InteractionSystem';
import {frame,within} from '../rendering/transport/kit';
import type {LightSwitches} from './LightSwitches';

export interface PlacePowerHost{lights:LightSwitches;scene:THREE.Scene;sites:readonly LandmarkSite[];interactions:InteractionSystem;state():GameState;cs():boolean;key():string;count(item:ItemId):number;take(item:ItemId,n:number):void;/** How many did not fit. */give(item:ItemId,n:number):number;itemName(item:ItemId):string;notify(cs:string,en:string):void;sound(cueId:'foley.crate'|'foley.item.move',at:Vec3):void;save():void}
/** Metres above the yard at which the lamp of the lighthouse burns, and its middle beside the door. */
const LENS={y:10.32,z:-3.6},BEAM=150,TURN=.42;
/** Boards and pumps of the powered places: what they say, what they do, and their light at night. */
export class PlacePowerService{
  private readonly root=new THREE.Group();private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly ids:string[]=[];private readonly beams:THREE.Group[]=[];private readonly beamLight:THREE.ShaderMaterial;private readonly lens:THREE.MeshBasicMaterial;private readonly strip:THREE.MeshBasicMaterial;private readonly lamps:THREE.MeshBasicMaterial;private readonly house:THREE.Group[]=[];private readonly shop:{mesh:THREE.Mesh;site:string}[]=[];
  constructor(private readonly host:PlacePowerHost){
    this.root.name='Powered places';this.beamLight=beamMaterial();this.lens=new THREE.MeshBasicMaterial({color:0xfff0c4,toneMapped:false});this.strip=new THREE.MeshBasicMaterial({color:0xfff4dc,toneMapped:false});this.lamps=new THREE.MeshBasicMaterial({color:0xd03a20,toneMapped:false});this.own.push(this.beamLight,this.lens,this.strip,this.lamps);
    const beam=cone(),ball=new THREE.SphereGeometry(.34,18,12),tube=new THREE.BoxGeometry(1.5,.05,.14),dot=new THREE.SphereGeometry(.05,10,8);this.own.push(beam,ball,tube,dot);
    for(const site of host.sites){if(site.kind!==LIGHTHOUSE&&site.kind!==PETROL_STATION&&site.kind!==SUBSTATION)continue;const g=new THREE.Group();g.position.set(site.x,site.y,site.z);g.rotation.y=site.yaw;this.root.add(g);
      if(site.kind===LIGHTHOUSE){const top=new THREE.Group();top.position.set(0,LENS.y,LENS.z);top.add(new THREE.Mesh(ball,this.lens));const arms=new THREE.Group();for(const s of [0,Math.PI]){const m=new THREE.Mesh(beam,this.beamLight);m.rotation.y=s;m.renderOrder=20;m.frustumCulled=false;arms.add(m);}top.add(arms);g.add(top);this.beams.push(arms);this.house.push(top);this.board(site,'panel',.9,()=>this.lighthouse());}
      if(site.kind===PETROL_STATION){for(const x of [-2.7,2.7])for(const z of [-1.9,1.5]){const m=new THREE.Mesh(tube,this.strip);m.position.set(x,4.13,z);g.add(m);this.shop.push({mesh:m,site:site.id});}/* on the outer face of a post of the canopy */host.lights.add(this.root,[{id:site.id,name:site.id,m:within(frame(site.x,site.y,site.z,site.yaw),2.905,1.4,-1.4,Math.PI/2),title:['Vypínač světel benzinky','Petrol station light switch'],plate:true}]);this.board(site,'pump',1.1,()=>this.pump(site.id));}
      if(site.kind===SUBSTATION){for(let i=0;i<3;i++){const m=new THREE.Mesh(dot,this.lamps);m.position.set(4.5+i*.4,2.0,-8.06);g.add(m);}this.board(site,'panel',.9,()=>this.substation());}}
    this.root.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=o.receiveShadow=false;});host.scene.add(this.root);this.update(0,0);
  }
  private board(site:LandmarkSite,name:'panel'|'pump',size:number,info:()=>{title:string;action:string;detail:string;use():void}):void{
    const at=siteAnchor(site,name);if(!at)return;const geometry=new THREE.BoxGeometry(size,size,size),material=new THREE.MeshBasicMaterial({visible:false}),target=new THREE.Mesh(geometry,material),id=`power-${site.id}`;this.own.push(geometry,material);target.name='Powered place';target.position.set(at.x,site.y+at.lift,at.z);target.rotation.y=site.yaw;this.root.add(target);target.updateMatrixWorld();this.ids.push(id);
    this.host.interactions.register({id,kind:'water',object:target,position:()=>target.position,enabled:()=>true,info:()=>{const {title,action,detail}=info();return{title,action,detail,key:this.host.key()};},interact:()=>{this.at=target.position;info().use();}});
  }
  private at:Vec3={x:0,y:0,z:0};
  private substation(){
    const h=this.host,cs=h.cs(),p=placePower(h.state()),missing=SUBSTATION_NEEDS.filter(([item,n])=>h.count(item)<n),needs=SUBSTATION_NEEDS.map(([item,n])=>`${n}× ${h.itemName(item)}`).join(', ');
    return{title:cs?'Rozvaděč rozvodny':'Substation board',action:p.on?(cs?'V PROVOZU':'RUNNING'):missing.length?(cs?'CHYBÍ DÍLY':'PARTS MISSING'):cs?'OBNOVIT PROUD':'RESTORE POWER',detail:p.on?(cs?'Napájí benzinku a maják':'Feeds the petrol station and the lighthouse'):`${cs?'Potřeba':'Needs'}: ${needs}`,
      use:()=>{if(p.on){h.notify('Rozvodna běží · čerpadlo i maják mají proud','The substation runs · pump and lighthouse have power');return;}if(!restorePower(h.state(),h.count,h.take)){h.notify(`K opravě chybí: ${missing.map(([item,n])=>`${n-h.count(item)}× ${h.itemName(item)}`).join(', ')}`,`Still missing: ${missing.map(([item,n])=>`${n-h.count(item)}× ${h.itemName(item)}`).join(', ')}`);return;}h.sound('foley.crate',this.at);h.notify('Proud je zpátky · benzinka a maják jsou napájené','Power is back · petrol station and lighthouse are fed');h.save();}};
  }
  private pump(id:string){
    const h=this.host,cs=h.cs(),s=h.state(),on=placePower(s).on,left=tankLeft(s,id);
    return{title:cs?'Výdejní stojan':'Petrol pump',action:!on?(cs?'BEZ PROUDU':'NO POWER'):left?(cs?'NATOČIT PALIVO':'DRAW FUEL'):cs?'PRÁZDNÁ NÁDRŽ':'TANK EMPTY',detail:!on?(cs?'Proud obnoví rozvodna':'The substation can restore power'):cs?`V nádrži ${left}/${TANK.FULL} · pomalu se doplňuje`:`Tank ${left}/${TANK.FULL} · refills slowly`,
      use:()=>{if(!on){h.notify('Stojan nemá proud · hledej rozvodnu','The pump has no power · look for the substation');return;}if(!left){h.notify('Nádrž je prázdná · chvíli počkej','The tank is empty · give it time');return;}if(h.give('fuel',1)>0){h.notify('V batohu není místo','No room in the pack');return;}drawPetrol(s,id);h.sound('foley.item.move',this.at);h.save();}};
  }
  private lighthouse(){
    const h=this.host,cs=h.cs(),p=placePower(h.state());
    return{title:cs?'Vypínač majáku':'Lighthouse switch',action:!p.on?(cs?'BEZ PROUDU':'NO POWER'):p.lit?(cs?'ZHASNOUT':'SWITCH OFF'):cs?'ROZSVÍTIT':'SWITCH ON',detail:!p.on?(cs?'Proud obnoví rozvodna':'The substation can restore power'):cs?'Podle světla létají letadla se zásobami častěji':'Supply planes come more often when it shines',
      use:()=>{if(!switchLighthouse(h.state())){h.notify('Maják nemá proud · hledej rozvodnu','The lighthouse has no power · look for the substation');return;}h.sound('foley.item.move',this.at);if(p.lit)h.notify('Maják svítí · piloti ho uvidí z dálky','The lighthouse shines · pilots will see it from afar');h.save();}};
  }
  /** Where the canopy of a petrol station throws its light, once there is power. */
  canopies():{at:Vec3;on():boolean}[]{return this.host.sites.filter(s=>s.kind===PETROL_STATION).map(s=>({at:{x:s.x,y:s.y+3.7,z:s.z},on:()=>this.on&&this.host.lights.lit(s.id)}));}
  get on():boolean{return !!this.host.state().progression?.placePower?.on;}
  /** `day` 0 at night, 1 in full light. */
  update(time:number,day:number):void{
    const s=this.host.state(),on=!!s.progression?.placePower?.on,lit=lighthouseLit(s),dark=1-THREE.MathUtils.smoothstep(day,.12,.6);for(const top of this.house)top.visible=lit;for(const arms of this.beams){arms.visible=dark>.02;arms.rotation.y=time*TURN;}this.beamLight.uniforms.strength!.value=.30*dark;
    this.lamps.color.setHex(on?0x4be36a:0xd03a20);for(const {mesh,site} of this.shop)mesh.visible=on&&dark>.05&&this.host.lights.lit(site);
  }
  dispose():void{this.root.removeFromParent();for(const id of this.ids)this.host.interactions.remove(id);for(const o of this.own)o.dispose();}
}
/** Lit haze: strongest where the eye looks through the middle of the beam, nothing at its rim. */
function beamMaterial():THREE.ShaderMaterial{return new THREE.ShaderMaterial({name:'lighthouse beam',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,uniforms:{strength:{value:0}},
  vertexShader:`attribute vec3 color;varying float vFade;varying vec3 vN,vV;void main(){vFade=color.r;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform float strength;varying float vFade;varying vec3 vN,vV;void main(){float c=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vec3(1.,.90,.66)*strength*vFade*c*c*c,1.);}`});}
/** Light that fades along its way and towards its rim, laid along +Z. */
function cone():THREE.BufferGeometry{
  const g=new THREE.BufferGeometry(),at:number[]=[],color:number[]=[],index:number[]=[],n=20,rows=[[0,.42,1],[6,.62,.8],[24,1.5,.42],[70,3.9,.13],[BEAM,8.2,0]] as const;
  for(const [z,r,c] of rows)for(let i=0;i<=n;i++){const t=i/n*Math.PI*2;at.push(Math.cos(t)*r,Math.sin(t)*r*.7-z*.012,z);color.push(c,c,c);}for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const p=j*(n+1)+i;index.push(p,p+1,p+n+2,p,p+n+2,p+n+1);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));g.setIndex(index);g.computeVertexNormals();return g;
}
