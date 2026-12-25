import * as THREE from 'three';
import type {GameState,Vec3} from '../core/types';
import type {LoopEmitter} from '../audio/AudioMixer';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {loadModelsV6} from '../rendering/envArt/modelsV6';
import {smokeMaterial} from '../survival/stationSmoke';
import {AIR_DROP,airDropId,airView,callAirDrop,updateAirDrop,type AirHost,type AirNews} from '../survival/airDrop';

export interface AirDropHost extends AirHost{scene:THREE.Scene;surfaces:V4SurfaceLibrary;ground(x:number,z:number):number;notify(cs:string,en:string):void;changed(news:AirNews):void;sound(cueId:'foley.crate',at:Vec3):void}
const PUFFS=48,LOD=[70,320] as const,ENGINES=[-3.3,3.3] as const;
const TEXT:Record<AirNews,readonly [cs:string,en:string]>={
  coming:['Blíží se letadlo se zásobami · sleduj oblohu','A supply plane is coming · watch the sky'],falling:['Zásoby padají na padáku · místo je na mapě','Supplies are coming down by parachute · marked on the map'],
  landed:['Zásoby dopadly · hledej oranžový kouř','The supplies have landed · look for orange smoke'],gone:['Pro shozené zásoby si nikdo nepřišel','Nobody came for the dropped supplies']};
/** The plane, the crate under its parachute, and the smoke where it came down. */
export class AirDropService{
  private readonly root=new THREE.Group();private readonly parts=new Map<string,THREE.Group[]>();private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly plane=new THREE.Group();private readonly props:THREE.Group[]=[];private readonly crate=new THREE.Group();private readonly canopy=new THREE.Group();private readonly cloth=new THREE.Group();
  private readonly smoke:THREE.InstancedMesh;private readonly puffs=new THREE.InstancedBufferAttribute(new Float32Array(PUFFS*3),3).setUsage(THREE.DynamicDrawUsage);private readonly dummy=new THREE.Object3D();private asked=false;private dead=false;private near=Infinity;private pitch=1;
  constructor(private readonly host:AirDropHost){
    this.root.name='Supply drop';const g=new THREE.PlaneGeometry(1,1),m=smokeMaterial();m.name='supply smoke';m.fragmentShader=m.fragmentShader.replace('gl_FragColor=vec4(lit,alpha);','lit*=vec3(1.9,.72,.20);gl_FragColor=vec4(lit,min(1.,alpha*1.35));').replace('smoothstep(.45,1.,vPuff.x)','smoothstep(.62,1.,vPuff.x)');g.setAttribute('puff',this.puffs);this.smoke=new THREE.InstancedMesh(g,m,PUFFS);this.smoke.count=0;this.smoke.frustumCulled=false;this.smoke.name='Supply smoke';this.own.push(g,m);
    this.root.add(this.plane,this.crate,this.cloth,this.smoke);this.crate.add(this.canopy);for(const o of [this.plane,this.crate,this.cloth])o.visible=false;host.scene.add(this.root);
  }
  /** The models are fetched when the first plane is on its way, not with the world. */
  private async load():Promise<void>{
    if(this.asked)return;this.asked=true;
    try{const scene=await loadModelsV6('air_v13'),made=await this.host.surfaces.apply([scene],'prop',{value:0});for(const m of made.values()){this.own.push(m);}
      const cloth=made.get('canvas');if(cloth)cloth.side=THREE.DoubleSide;scene.updateMatrixWorld(true);if(this.dead){this.dispose();return;}
      scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [name,lod,slot]=o.name.split('__') as [string,string,string],level=Number(lod.slice(3)),geometry=o.geometry as THREE.BufferGeometry;geometry.applyMatrix4(o.matrixWorld);this.own.push(geometry);const list=this.parts.get(name)??[0,1,2].map(()=>new THREE.Group());const mesh=new THREE.Mesh(geometry,made.get(slot)!);mesh.castShadow=slot!=='glass';mesh.receiveShadow=true;list[level]!.add(mesh);this.parts.set(name,list);});
      const levels=(name:string)=>{const lod=new THREE.LOD();this.parts.get(name)?.forEach((g,i)=>lod.addLevel(g.clone(),[0,...LOD][i]!));return lod;};
      this.plane.add(levels('plane'));for(const x of ENGINES){const p=new THREE.Group();p.position.set(x,1.42,3.55);p.add(levels('prop'));this.plane.add(p);this.props.push(p);}
      this.crate.add(levels('crate'));this.canopy.position.y=1.12;this.canopy.add(levels('canopy'));this.cloth.add(levels('cloth'));
    }catch(error){console.warn('Supply plane models unavailable; the crate still lands.',error);}
  }
  update(dt:number,state:GameState,eye:Vec3,day:number,wind:number):void{
    const news=dt>0?updateAirDrop(state,this.host):null;if(news){const [cs,en]=TEXT[news];this.host.notify(cs,en);if(news==='landed'){const t=state.progression!.airDrop!.target!;this.host.sound('foley.crate',t);}this.host.changed(news);}
    const e=state.progression?.airDrop;if(!e||e.stage==='wait'){this.plane.visible=this.crate.visible=this.cloth.visible=false;this.smoke.count=0;this.near=Infinity;return;}
    void this.load();const now=state.elapsed,v=airView(e,now);
    this.plane.visible=!!v.plane;if(v.plane){const {x,y,z,heading}=v.plane;this.plane.position.set(x,y,z);this.plane.rotation.set(Math.sin(now*.6)*.012,heading,Math.sin(now*.43)*.03,'YXZ');for(const p of this.props)p.rotation.z=now*41;
      const d=Math.hypot(x-eye.x,y-eye.y,z-eye.z),closing=dt>0&&Number.isFinite(this.near)?THREE.MathUtils.clamp((this.near-d)/dt,-AIR_DROP.SPEED,AIR_DROP.SPEED):0;this.pitch=THREE.MathUtils.damp(this.pitch,1/(1-closing/343),3,dt);this.near=d;}else this.near=Infinity;
    const landed=e.stage==='landed'?state.progression!.stations.find(s=>s.id===airDropId(e.sequence)):undefined;this.crate.visible=!!v.crate||!!landed;this.canopy.visible=!!v.crate;this.cloth.visible=!!landed;
    if(v.crate){this.crate.position.set(v.crate.x,v.crate.y,v.crate.z);this.crate.rotation.set(v.crate.sway,e.heading??0,v.crate.sway*.6);const o=.08+.92*v.crate.open;this.canopy.scale.set(o,.45+.55*v.crate.open,o);}
    else if(landed){const p=landed.position,turn=landed.rotation;this.crate.position.set(p.x,p.y,p.z);this.crate.rotation.set(0,turn,0);const x=p.x+Math.sin(turn+.5)*4.1,z=p.z+Math.cos(turn+.5)*4.1,g=(dx:number,dz:number)=>this.host.ground(x+dx,z+dz);this.cloth.position.set(x,g(0,0)+.03,z);this.cloth.rotation.set(Math.atan2(g(0,-2)-g(0,2),4)*1,0,Math.atan2(g(2,0)-g(-2,0),4));}
    this.drawSmoke(e.stage==='landed'?e.target!:null,v.smoke,now,day,wind);
  }
  private drawSmoke(at:Vec3|null,strength:number,now:number,day:number,wind:number):void{
    if(!at||strength<=0){this.smoke.count=0;return;}const m=this.smoke.material as THREE.ShaderMaterial;m.uniforms.light!.value=.25+.75*day;m.uniforms.wind!.value=wind;let n=0;
    for(let i=0;i<PUFFS;i++){const phase=(now*.027+i/PUFFS)%1;if(i/PUFFS>strength)continue;this.dummy.position.set(at.x+1.5+Math.sin(i*2.4)*.12,at.y+.25,at.z+.9+Math.cos(i*2.4)*.12);this.dummy.scale.setScalar(.6+phase*5.4);this.dummy.updateMatrix();this.smoke.setMatrixAt(n,this.dummy.matrix);this.puffs.setXYZ(n,phase,(i*.618)%1,58);n++;}
    this.smoke.count=n;this.smoke.instanceMatrix.needsUpdate=true;this.puffs.needsUpdate=true;
  }
  /** Two engines, one recording: heavier and higher than the locomotive it was made from. */
  emitters():LoopEmitter[]{const p=this.plane;return p.visible?[{id:'air:plane',kind:'heavyWork',position:{x:p.position.x,y:p.position.y,z:p.position.z},gain:.95,max:1300,ref:55,rate:1.62*this.pitch},{id:'air:plane:2',kind:'dieselWork',position:{x:p.position.x,y:p.position.y,z:p.position.z},gain:.5,max:900,ref:45,rate:1.38*this.pitch}]:[];}
  /** Where the map shows the drop: from the moment the crate leaves the plane. */
  marker(state:GameState):Vec3|undefined{const e=state.progression?.airDrop;return e&&(e.stage==='falling'||e.stage==='landed')?e.target:undefined;}
  /** Only for checks and the Development Island. */
  call(state:GameState):boolean{const sent=callAirDrop(state,this.host);if(sent){this.host.notify(...TEXT.coming);this.host.changed('coming');}return sent;}
  /** The plane and the crate in the air or on the ground, for the field glasses. */
  seen():{plane:Vec3|null;crate:Vec3|null}{const at=(o:THREE.Object3D)=>o.visible?{x:o.position.x,y:o.position.y,z:o.position.z}:null;return {plane:at(this.plane),crate:at(this.crate)};}
  get stats(){return{plane:this.plane.visible,at:this.plane.position.toArray(),crate:this.crate.position.toArray(),smoke:this.smoke.count,loaded:this.parts.size};}
  dispose():void{this.dead=true;this.root.removeFromParent();this.smoke.dispose();for(const o of this.own)o.dispose();}
}
