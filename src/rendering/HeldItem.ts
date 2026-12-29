import {flashes,flashMesh} from './combat/muzzleFlash';
import {reflectSky} from './skyReflection';
import * as THREE from 'three';
import {pauseSnow} from './snowCover';
import {pauseClouds} from './cloudShade';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rockGeometry} from '../world/models';
import {flameMaterial} from './Flame';
import {TorchFlame} from './torchFlame';
import {isFirearm} from '../combat/firearms';
import type {WeaponLook} from './viewmodel/types';
import type {ItemId} from '../core/types';
import {metalSurfaceMaps,woodMaterial,stoneMaterial} from './materials';
import {SwimStroke,type SwimMotion} from './viewmodel/swimStroke';
import type {ViewmodelOverlay,ViewmodelProceduralPose} from './viewmodel/types';

const smoothPalm=(y:number)=>Math.max(0,1-Math.abs(y-.25));
function cleaverSurfaceTexture(){
  const size=128,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const hash=Math.sin(x*127.1+y*311.7)*43758.5453,noise=hash-Math.floor(hash),grain=Math.sin(x*.42+Math.sin(y*.075)*1.8)*3.2+Math.sin(y*.31+x*.08)*2.1,pit=noise>.972?12:0;
    const oxideNoise=Math.sin(x*.13+Math.sin(y*.05)*2.2)*Math.sin(y*.21+x*.025),oxide=Math.max(0,oxideNoise-.76)*42,at=(y*size+x)*4,steel=119+grain+(noise-.5)*11-pit;
    data[at]=Math.max(0,Math.min(255,steel+oxide));data[at+1]=Math.max(0,Math.min(255,steel+grain*.25-oxide*.44));data[at+2]=Math.max(0,Math.min(255,steel-grain*.15-oxide*.62));data[at+3]=255;
  }
  const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(3.5,3.5);map.anisotropy=4;map.needsUpdate=true;return map;
}
function maulSurfaceTexture(){
  const size=128,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const hash=Math.sin(x*91.73+y*247.19)*15731.743,noise=hash-Math.floor(hash),grain=Math.sin(y*.39+Math.sin(x*.055)*1.6)*4.8+Math.sin(x*.22-y*.035)*2.2,oxideField=Math.sin(x*.105+Math.sin(y*.061)*1.8)*Math.sin(y*.17-x*.027),oxide=Math.max(0,oxideField-.60)*36,pit=noise>.982?13:0,at=(y*size+x)*4,steel=126+grain+(noise-.5)*13-pit;
    data[at]=Math.max(0,Math.min(255,steel+oxide));data[at+1]=Math.max(0,Math.min(255,steel+grain*.18-oxide*.39));data[at+2]=Math.max(0,Math.min(255,steel-grain*.2-oxide*.55));data[at+3]=255;
  }
  const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2.6,2.6);map.anisotropy=4;map.needsUpdate=true;return map;
}
function weatheredMetalTexture(){
  const size=128,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const h=Math.sin(x*91.73+y*247.19)*15731.743,noise=h-Math.floor(h),brush=Math.sin(y*.61+Math.sin(x*.04)*1.6)*5.4+Math.sin(y*.19+x*.07)*2.3,wear=noise>.985?18:noise>.954?7:0,oxide=Math.max(0,Math.sin(x*.09+Math.sin(y*.043)*1.7)*Math.sin(y*.13-x*.021)-.79)*21,at=(y*size+x)*4,steel=194+brush+(noise-.5)*13-wear;
    data[at]=Math.max(0,Math.min(255,steel+oxide));data[at+1]=Math.max(0,Math.min(255,steel+brush*.12-oxide*.34));data[at+2]=Math.max(0,Math.min(255,steel-brush*.18-oxide*.51));data[at+3]=255;
  }
  const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2.8,2.8);map.anisotropy=4;map.needsUpdate=true;return map;
}
function detailedMetal(color:string,roughness:number,metalness:number,seed:number,baseColorMap?:THREE.Texture){
  const maps=metalSurfaceMaps(seed);if(baseColorMap)maps.color.dispose();
  const material=new THREE.MeshStandardMaterial({color,map:baseColorMap??maps.color,roughness,metalness,roughnessMap:maps.roughness,normalMap:maps.normal,normalScale:new THREE.Vector2(.075,.075)});
  material.userData.textures=[...(baseColorMap?[baseColorMap]:[maps.color]),maps.roughness,maps.normal];reflectSky(material,'held-metal','(1.-roughnessFactor)*.8');return material;
}
const hiddenItems:ItemId[]=['wood','stone','metal','ore','fiber','scrap','gears','wiring','machineParts','techParts','pistolAmmo','shotgunShells','rifleAmmo','campfire','storage','furnace','bedroll','workbench1','workbench2','workbench3','generator','powerSwitch','lamp'];

const WARMUP_ITEMS:readonly ItemId[]=['rock','torch','hatchet','pickaxe','hammer','spear','bow','plan','salvageRevolver','fieldShotgun','docksideCleaver','quarryMaul','berries','bandage','canteen'];

export class HeldItem {
  readonly scene=new THREE.Scene();
  readonly camera=new THREE.PerspectiveCamera(50,1,.01,5);
  private hand=new THREE.Group();
  private active:ItemId|null=null;
  private pending:ItemId|null|undefined=undefined;
  private swing=0;
  private recoil=0;
  private inspectTime=0;
  private t=0;
  private equip=0;
  private unequip=0;
  private sprintBlend=0;
  private crouchBlend=0;
  private lookSway=new THREE.Vector2();
  private lookTarget=new THREE.Vector2();
  private aspectOffset=0;
  private rod:{mesh:THREE.Mesh;tip:THREE.Vector3}|null=null;
  /** Where the end of the rod shows on the screen, as normalized coordinates; false while no rod is held. */
  rodTip(out:THREE.Vector3):boolean{
    if(!this.rod){let mesh:THREE.Mesh|null=null;this.scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.name.startsWith('fishingRod__wood'))mesh=o;});if(!mesh)return false;
      const found=mesh as THREE.Mesh,p=found.geometry.getAttribute('position'),box=new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute),v=new THREE.Vector3(),tip=new THREE.Vector3(),origin=new THREE.Vector3();if(box.isEmpty())return false;let far=-1;for(let i=0;i<p.count;i++){const d=v.fromBufferAttribute(p,i).distanceToSquared(origin);if(d>far){far=d;tip.copy(v);}}this.rod={mesh:found,tip};}
    if(!this.rod.mesh.parent){this.rod=null;return false;}this.rod.mesh.updateWorldMatrix(true,false);this.camera.updateMatrixWorld();out.copy(this.rod.tip).applyMatrix4(this.rod.mesh.matrixWorld).project(this.camera);return Number.isFinite(out.x)&&out.z<1;
  }
  /** A machine in the hands: 0 off, about .25 ticking over, 1 at work. The game sets it, the hands only shake with it. */
  engine=0;private engineBlend=0;
  /** Burning state of the hand torch; the game decides, this only animates. */
  readonly torch=new TorchFlame();
  private flameOuter:THREE.Mesh|null=null;
  private flameInner:THREE.Mesh|null=null;
  // Kept for the session: disposing the only user of a program relinks it on every equip.
  private readonly paper=new THREE.MeshStandardMaterial({color:'#638b97',roughness:1,side:THREE.DoubleSide});
  private readonly planLine=new THREE.MeshBasicMaterial({color:'#c6d5ca'});
  private readonly muzzleFlashes={shotgun:HeldItem.flash(),revolver:HeldItem.flash()};
  private readonly flameMaterials=[flameMaterial(),flameMaterial()] as const;
  private bowString:THREE.Mesh|null=null;
  private bowArrow:THREE.Group|null=null;
  private bowDraw=0;
  private reloadProgress=0;
  private muzzleFlash:THREE.Mesh|null=null;
  private muzzleFlashTime=0;
  // CP03 prototype hook: inert unless a DEV/QA build attaches an overlay.
  private overlay:ViewmodelOverlay|null=null;
  private models:((item:ItemId)=>THREE.Object3D|null)|null=null;
  /** Ground models of the current world, for items without a hand model. */
  setModels(source:((item:ItemId)=>THREE.Object3D|null)|null){this.models=source;this.overlay?.setModels?.(source);}
  private readonly lastPass={calls:0,triangles:0};
  private readonly overlayPose:ViewmodelProceduralPose={x:0,y:0,z:0,pitch:0,yaw:0,roll:0};

  private skin=new THREE.MeshStandardMaterial({color:'#d0c4b3',roughness:.86});
  private sleeve=new THREE.MeshStandardMaterial({color:'#555b4c',roughness:1});
  private glove=new THREE.MeshStandardMaterial({color:'#39413c',roughness:.98});
  private gloveWear=new THREE.MeshStandardMaterial({color:'#71684f',roughness:1});
  private wood=woodMaterial('#665238');
  private stone=stoneMaterial();
  private pickaxeStone=this.stone.clone();
  private metal=detailedMetal('#8a8f89',.72,.48,967,weatheredMetalTexture());
  private shellCasing=detailedMetal('#a04d34',.78,.16,968);
  private brass=detailedMetal('#a88a4b',.56,.54,969);
  private cylinderBore=new THREE.MeshStandardMaterial({color:'#252724',roughness:1});
  private rust=detailedMetal('#895d43',.91,.2,970);
  private wrap=new THREE.MeshStandardMaterial({color:'#5c5141',roughness:1});
  private cleaverBlade=detailedMetal('#92918a',.78,.46,971,cleaverSurfaceTexture());
  private quarrySteel=detailedMetal('#949188',.72,.48,972,maulSurfaceTexture());

  constructor(){
    this.pickaxeStone.color.set('#d0cab5');this.pickaxeStone.emissive.set('#4b483a');this.pickaxeStone.emissiveIntensity=.48;this.pickaxeStone.side=THREE.DoubleSide;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#817768';ctx.fillRect(0,0,128,128);
    for(let i=0;i<128;i++){ctx.strokeStyle=i%2?'rgba(30,26,21,.12)':'rgba(217,199,167,.12)';ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,128);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(128,i);ctx.stroke();}
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;this.skin.map=tex;this.skin.bumpMap=tex;this.skin.bumpScale=.001;
    this.hand.scale.setScalar(.70);
    this.scene.add(new THREE.HemisphereLight('#fff1d3','#434b48',2.4));
    const sun=new THREE.DirectionalLight('#fff3d9',2.2);sun.position.set(-2,4,1);this.scene.add(sun,this.hand);
    this.build(null);
  }

  private mesh(g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D=this.hand){
    const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.frustumCulled=false;o.renderOrder=100;parent.add(o);return o;
  }

  private static flash(){return flashMesh('Muzzle flash',.15,.24).material;}

  private clearHand(){
    const shared=[this.skin,this.sleeve,this.glove,this.gloveWear,this.wood,this.stone,this.pickaxeStone,this.metal,this.shellCasing,this.brass,this.cylinderBore,this.wrap,this.rust,this.cleaverBlade,this.quarrySteel,this.paper,this.planLine,this.muzzleFlashes.shotgun,this.muzzleFlashes.revolver,...this.flameMaterials] as THREE.Material[];
    this.hand.traverse(o=>{if(!(o instanceof THREE.Mesh))return;o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];for(const material of materials)if(!shared.includes(material))material.dispose();});
    this.hand.clear();this.flameOuter=null;this.flameInner=null;this.bowString=null;this.bowArrow=null;this.muzzleFlash=null;this.muzzleFlashTime=0;
  }

  private addArm(side:1|-1,x:number,y:number,z:number,rotationZ:number,compact=false){
    const forearm=this.mesh(new THREE.CylinderGeometry(.058,.086,.48,16,8),this.sleeve,x-side*.015,y-.27,z+.16);forearm.rotation.x=-.50;forearm.rotation.z=rotationZ;
    const cuff=this.mesh(new THREE.CylinderGeometry(.063,.069,.068,16),this.sleeve,x,y-.065,z+.045);cuff.rotation.x=-.5;cuff.rotation.z=rotationZ*.45;
    const palmGeometry=new THREE.SphereGeometry(1,24,16),palmPosition=palmGeometry.getAttribute('position');
    for(let i=0;i<palmPosition.count;i++){const py=palmPosition.getY(i),px=palmPosition.getX(i);const taper=.82+.18*smoothPalm(py);palmPosition.setXYZ(i,px*.065*taper,py*.089-.025,palmPosition.getZ(i)*.043*(1-.16*py)+.008*px*side);}
    palmGeometry.computeVertexNormals();const palm=this.mesh(palmGeometry,this.glove,x,y,z);palm.rotation.z=rotationZ;
    // A worn fingerless work glove adds a readable material break on the back
    // of the hand without changing the held-item grip or its action transforms.
    const backPlate=this.mesh(new THREE.BoxGeometry(.092,.026,.018),this.glove,x,y+.047,z-.018);backPlate.rotation.z=rotationZ;
    for(let i=0;i<3;i++){const knuckle=this.mesh(new THREE.SphereGeometry(.012,8,6),this.gloveWear,x+side*(-.025+i*.025),y+.054,z-.033);knuckle.scale.set(1,.75,.65);}
    const wristWrap=this.mesh(new THREE.TorusGeometry(.066,.007,5,14),this.gloveWear,x,y-.035,z+.035);wristWrap.rotation.z=rotationZ;
    const fingerLength=compact?.068:.084;
    for(let i=0;i<4;i++){
      const fx=x+side*(-.046+i*.029),fy=y-.012-i*.012,fz=z-.046;
      const finger=this.mesh(new THREE.CapsuleGeometry(.012,fingerLength*.72,4,8),this.glove,fx,fy,fz+.008);finger.rotation.x=Math.PI/2.35;finger.rotation.z=rotationZ*.35;
      this.mesh(new THREE.SphereGeometry(.011,8,6),this.skin,fx,fy-.006,fz-fingerLength*.40);
    }
    const thumb=this.mesh(new THREE.CapsuleGeometry(.015,.047,4,8),this.glove,x-side*.061,y-.015,z-.012);thumb.rotation.x=Math.PI/2.5;thumb.rotation.z=side*.72;
    this.mesh(new THREE.SphereGeometry(.014,8,6),this.skin,x-side*.067,y-.020,z-.052);
  }

  private build(item:ItemId|null){
    this.buildHand(item);
    this.overlay?.setItem(item);this.hand.visible=!this.swimming&&!this.overlayActive();
  }

  private buildHand(item:ItemId|null){
    this.clearHand();this.active=item;this.pending=undefined;this.unequip=0;this.equip=1;
    // The right hand is always present. Empty/resource slots therefore still feel
    // like a first-person body instead of a floating camera.
    this.addArm(1,.29,-.045,-.597,-.13);
    if(!item||hiddenItems.includes(item)){this.addArm(-1,-.28,-.09,-.54,.16,true);return;}

    if(item==='rock'){
      const r=this.mesh(rockGeometry(492),this.stone,.24,-.09,-.65);r.scale.set(.17,.12,.18);r.rotation.set(.5,.3,.2);
      this.addArm(-1,-.15,-.12,-.59,.25,true);
    }else if(item==='hatchet'||item==='pickaxe'||item==='hammer'||item==='torch'){
      const handle=this.mesh(new THREE.CylinderGeometry(.028,.043,.54,10),this.wood,.29,.075,-.64);handle.rotation.z=-.18;
      if(item==='hatchet'){
        const shape=new THREE.Shape();shape.moveTo(-.15,-.095);shape.lineTo(.08,-.05);shape.lineTo(.08,.055);shape.lineTo(-.13,.10);shape.quadraticCurveTo(-.19,0,-.15,-.095);
        const head=this.mesh(new THREE.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2,steps:1}),this.stone,.28,.30,-.665);head.rotation.z=-.12;
        for(let i=0;i<5;i++){const wrap=this.mesh(new THREE.TorusGeometry(.041,.004,5,14),this.wrap,.33,.26+i*.014,-.64);wrap.rotation.x=Math.PI/2;}
      }
      if(item==='pickaxe'){
        const headShape=new THREE.Shape();headShape.moveTo(-.225,-.016);headShape.lineTo(-.135,-.054);headShape.lineTo(-.075,-.076);headShape.lineTo(.085,-.067);headShape.lineTo(.135,-.034);headShape.lineTo(.275,0);headShape.lineTo(.135,.034);headShape.lineTo(.085,.067);headShape.lineTo(-.075,.076);headShape.lineTo(-.135,.054);headShape.closePath();const headGeometry=new THREE.ExtrudeGeometry(headShape,{depth:.10,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.016,bevelThickness:.016});headGeometry.translate(0,0,-.05);const head=this.mesh(headGeometry,this.pickaxeStone,.27,.30,-.64);head.rotation.z=-.08;head.name='Stone pickaxe chipped head';
        const bindings:THREE.BufferGeometry[]=[];for(let i=0;i<3;i++){const y=.25+i*.026,x=.29-.18*(y-.075),band=new THREE.TorusGeometry(.034,.0045,5,14);band.rotateX(Math.PI/2);band.rotateZ(-.18);band.translate(x,y,-.64);bindings.push(band);}const bindingGeometry=mergeGeometries(bindings,false);bindings.forEach(part=>part.dispose());if(!bindingGeometry)throw new Error('Could not assemble pickaxe haft binding');this.mesh(bindingGeometry,this.wrap,0,0,0).name='Stone pickaxe haft binding';
        this.addArm(-1,-.08,-.18,-.61,.2,true);
      }
      if(item==='hammer'){
        const head=this.mesh(new THREE.BoxGeometry(.31,.115,.12,3,2,2),this.metal,.28,.31,-.64);head.rotation.z=-.17;
        const face=this.mesh(new THREE.CylinderGeometry(.068,.068,.075,12),this.metal,.12,.34,-.64);face.rotation.z=Math.PI/2-.17;
        const clawShape=new THREE.Shape();clawShape.moveTo(0,-.055);clawShape.lineTo(.17,-.09);clawShape.lineTo(.14,-.02);clawShape.lineTo(.17,.07);clawShape.lineTo(0,.055);
        const claw=this.mesh(new THREE.ExtrudeGeometry(clawShape,{depth:.045,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:1}),this.metal,.37,.31,-.665);claw.rotation.z=-.17;
        for(let i=0;i<5;i++){const wrap=this.mesh(new THREE.TorusGeometry(.037,.004,5,14),this.wrap,.34,.08+i*.014,-.64);wrap.rotation.x=Math.PI/2;}
        this.addArm(-1,-.08,-.18,-.61,.2,true);
      }
      if(item==='torch'){
        const collar=this.mesh(new THREE.CylinderGeometry(.042,.038,.13,12),this.wrap,.335,.33,-.64);collar.rotation.z=-.18;
        for(let i=0;i<7;i++){const ring=this.mesh(new THREE.TorusGeometry(.039,.005,5,16),this.wrap,.329+i*.003,.285+i*.014,-.64);ring.rotation.x=Math.PI/2;ring.rotation.y=-.18;}
        this.flameOuter=this.mesh(new THREE.PlaneGeometry(.19,.29),this.flameMaterials[0],.34,.525,-.65);this.flameOuter.renderOrder=102;
        this.flameInner=this.mesh(new THREE.PlaneGeometry(.11,.22),this.flameMaterials[1],.345,.48,-.635);this.flameInner.renderOrder=103;
      }
    }else if(item==='spear'){
      const haft=this.mesh(new THREE.CylinderGeometry(.018,.027,.92,9),this.wood,.27,.10,-.66);haft.rotation.z=-.16;
      const point=this.mesh(new THREE.ConeGeometry(.062,.24,6),this.metal,.27,.66,-.68);point.rotation.z=-.16;
      const socket=this.mesh(new THREE.CylinderGeometry(.038,.034,.10,8),this.wrap,.27,.51,-.665);socket.rotation.z=-.16;
      for(let i=0;i<4;i++){const band=this.mesh(new THREE.TorusGeometry(.029,.003,5,12),this.wrap,.283,.03+i*.018,-.655);band.rotation.x=Math.PI/2;}
      this.addArm(-1,-.08,-.17,-.61,.18,true);
    }else if(item==='docksideCleaver'){
      const grip=this.mesh(new THREE.CylinderGeometry(.024,.034,.35,10),this.wrap,.28,-.005,-.64);grip.rotation.z=-.16;
      const tang=this.mesh(new THREE.BoxGeometry(.045,.20,.035),this.metal,.28,.255,-.64);tang.rotation.z=-.12;
      const edge=new THREE.Shape();edge.moveTo(-.025,-.08);edge.lineTo(.095,-.20);edge.lineTo(.19,-.28);edge.lineTo(.27,-.29);edge.lineTo(.30,-.23);edge.lineTo(.235,-.11);edge.lineTo(.15,.04);edge.lineTo(.065,.18);edge.lineTo(-.015,.15);edge.closePath();
      const blade=this.mesh(new THREE.ExtrudeGeometry(edge,{depth:.035,bevelEnabled:true,bevelSize:.009,bevelThickness:.008,bevelSegments:2,steps:1}),this.cleaverBlade,.27,.30,-.66);blade.rotation.z=-.10;blade.name='Dockside cleaver forged blade';
      const edgeMaterial=new THREE.MeshStandardMaterial({color:'#b9b6a3',roughness:.42,metalness:.58});this.mesh(new THREE.BoxGeometry(.018,.34,.008),edgeMaterial,.442,.285,-.615).rotation.z=-.48;
      const wearParts:THREE.BufferGeometry[]=[];
      const placeWear=(geometry:THREE.BufferGeometry,x:number,y:number,z:number,rotationZ=0)=>{geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,rotationZ)),new THREE.Vector3(1,1,1)));wearParts.push(geometry);};
      for(const [x,y,length,angle] of [[.39,.36,.115,-.22],[.46,.19,.088,.34]] as const)placeWear(new THREE.BoxGeometry(.018,length,.006),x,y,-.621,angle);
      for(const [x,y] of [[.30,.24],[.32,.32],[.36,.18]] as const){const rivet=new THREE.CylinderGeometry(.012,.012,.008,8);rivet.rotateX(Math.PI/2);placeWear(rivet,x,y,-.619);}
      const wearGeometry=mergeGeometries(wearParts,false);wearParts.forEach(part=>part.dispose());if(!wearGeometry)throw new Error('Could not assemble Dockside cleaver surface wear');this.mesh(wearGeometry,this.rust,0,0,0).name='Dockside cleaver corrosion and rivets';
      for(let i=0;i<4;i++){const wrap=this.mesh(new THREE.TorusGeometry(.031,.004,5,14),this.wrap,.28,-.11+i*.035,-.64);wrap.rotation.x=Math.PI/2;}
      this.addArm(-1,-.09,-.16,-.61,.20,true);
    }else if(item==='quarryMaul'){
      const haft=this.mesh(new THREE.CylinderGeometry(.027,.036,.82,10),this.wood,.27,.10,-.65);haft.rotation.z=-.18;
      const grip=this.mesh(new THREE.CylinderGeometry(.039,.043,.24,10),this.wrap,.27,-.18,-.645);grip.rotation.z=-.18;
      for(const y of [-.215,-.155]){const band=this.mesh(new THREE.TorusGeometry(.041,.004,5,14),this.rust,.27,y,-.645);band.rotation.x=Math.PI/2;band.rotation.z=-.18;}

      // A compact forged head with clipped corners and salvage-steel face plates.
      // Keep the repeated metal details in one geometry so the model remains cheap.
      const headShape=new THREE.Shape();headShape.moveTo(-.145,-.048);headShape.lineTo(-.119,-.075);headShape.lineTo(.119,-.075);headShape.lineTo(.15,-.043);headShape.lineTo(.15,.043);headShape.lineTo(.119,.075);headShape.lineTo(-.119,.075);headShape.lineTo(-.145,.048);headShape.closePath();
      const core=new THREE.ExtrudeGeometry(headShape,{depth:.145,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.008,bevelThickness:.008});core.translate(0,0,-.0725);
      const steelParts:THREE.BufferGeometry[]=[core];
      const addSteel=(geometry:THREE.BufferGeometry,x:number,y:number,z:number)=>{geometry.translate(x,y,z);steelParts.push(geometry);};
      addSteel(new THREE.BoxGeometry(.025,.13,.15),.141,0,0);
      for(const x of [-.095,.095])for(const y of [-.045,.045]){const rivet=new THREE.CylinderGeometry(.012,.012,.008,8);rivet.rotateX(Math.PI/2);addSteel(rivet,x,y,.078);}
      const mergeParts=steelParts.map(part=>part.index?part.toNonIndexed():part);
      steelParts.forEach((part,index)=>{if(mergeParts[index]!==part)part.dispose();});
      const steelGeometry=mergeGeometries(mergeParts,false);for(const part of mergeParts)part.dispose();
      if(!steelGeometry)throw new Error('Could not assemble Quarry Maul head geometry');
      const head=this.mesh(steelGeometry,this.quarrySteel,.27,.53,-.67);head.rotation.z=-.12;head.name='Quarry Maul forged head';

      const faceShape=new THREE.Shape();faceShape.moveTo(-.073,-.027);faceShape.lineTo(-.059,-.041);faceShape.lineTo(.059,-.041);faceShape.lineTo(.073,-.027);faceShape.lineTo(.073,.027);faceShape.lineTo(.059,.041);faceShape.lineTo(-.059,.041);faceShape.lineTo(-.073,.027);faceShape.closePath();
      const face=this.mesh(new THREE.ShapeGeometry(faceShape),this.quarrySteel,.27,.53,-.584);face.rotation.z=-.12;face.name='Quarry Maul struck face';
      const rustCap=this.mesh(new THREE.BoxGeometry(.035,.13,.15),this.rust,.105,.53,-.67);rustCap.rotation.z=-.12;
      const collar=this.mesh(new THREE.CylinderGeometry(.07,.055,.105,8),this.wrap,.27,.36,-.66);collar.rotation.z=-.18;
      this.addArm(-1,-.10,-.18,-.61,.23,true);
    }else if(item==='salvageRevolver'||item==='fieldShotgun'){
      const weapon=new THREE.Group();weapon.scale.setScalar(.64);weapon.position.set(.10,.02,-.12);this.hand.add(weapon);
      const shotgun=item==='fieldShotgun';if(shotgun){weapon.scale.setScalar(.76);weapon.position.y=.11;}let gripGeometry:THREE.BufferGeometry;if(shotgun)gripGeometry=new THREE.BoxGeometry(.13,.32,.15);else{const gripShape=new THREE.Shape();gripShape.moveTo(-.052,.135);gripShape.lineTo(.052,.135);gripShape.lineTo(.058,.075);gripShape.lineTo(.039,-.09);gripShape.lineTo(.018,-.145);gripShape.lineTo(-.043,-.145);gripShape.lineTo(-.056,-.075);gripShape.closePath();gripGeometry=new THREE.ExtrudeGeometry(gripShape,{depth:.13,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.006});gripGeometry.translate(0,0,-.065);}const grip=this.mesh(gripGeometry,this.wrap,.28,shotgun?-.17:-.12,-.63,weapon);grip.rotation.x=-.18;
      if(shotgun){const stockShape=new THREE.Shape();stockShape.moveTo(-.064,-.09);stockShape.lineTo(.062,-.09);stockShape.lineTo(.078,-.045);stockShape.lineTo(.054,.025);stockShape.lineTo(.046,.091);stockShape.lineTo(-.046,.091);stockShape.lineTo(-.06,.018);stockShape.closePath();const stockGeometry=new THREE.ExtrudeGeometry(stockShape,{depth:.29,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.008,bevelThickness:.008});stockGeometry.translate(0,0,-.145);const stock=this.mesh(stockGeometry,this.wood,.28,.01,-.54,weapon);stock.rotation.x=-.12;stock.scale.set(.86,.92,1);stock.name='Shotgun weathered field stock';
        const receiverShape=new THREE.Shape();receiverShape.moveTo(-.09,-.045);receiverShape.lineTo(-.068,-.065);receiverShape.lineTo(.064,-.065);receiverShape.lineTo(.09,-.038);receiverShape.lineTo(.09,.038);receiverShape.lineTo(.066,.065);receiverShape.lineTo(-.068,.065);receiverShape.lineTo(-.09,.043);receiverShape.closePath();const receiverGeometry=new THREE.ExtrudeGeometry(receiverShape,{depth:.28,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.006});receiverGeometry.translate(0,0,-.14);const receiver=this.mesh(receiverGeometry,this.metal,.27,.07,-.79,weapon);receiver.rotation.x=-.04;
        // Keep the action plate on the player-facing side of the receiver.
        const sidePlate=this.mesh(new THREE.BoxGeometry(.012,.085,.16),this.rust,.176,.073,-.79,weapon);sidePlate.rotation.x=-.04;const ejectionPort=this.mesh(new THREE.BoxGeometry(.009,.034,.078),this.wrap,.166,.079,-.795,weapon);ejectionPort.rotation.x=-.04;const bolt=this.mesh(new THREE.CylinderGeometry(.018,.018,.026,8),this.metal,.151,.075,-.72,weapon);bolt.rotation.z=Math.PI/2;
        const barrelDetails:THREE.BufferGeometry[]=[];for(let i=0;i<2;i++){const x=.215+i*.11,barrel=this.mesh(new THREE.CylinderGeometry(.029,.032,.47,10),this.metal,x,.08,-1.04,weapon);barrel.rotation.x=Math.PI/2;barrel.name=`Shotgun twin barrel ${i+1}`;const muzzle=this.mesh(new THREE.CylinderGeometry(.032,.032,.035,10),this.wrap,x,.08,-1.276,weapon);muzzle.rotation.x=Math.PI/2;muzzle.name=`Shotgun muzzle collar ${i+1}`;for(const z of [-.91,-1.14]){const band=new THREE.TorusGeometry(.032,.0055,5,12);band.translate(x,.08,z);barrelDetails.push(band);}}
        const topRib=new THREE.BoxGeometry(.035,.024,.38);topRib.translate(.27,.121,-1.035);barrelDetails.push(topRib);const barrelDetailGeometry=mergeGeometries(barrelDetails,false);barrelDetails.forEach(part=>part.dispose());if(!barrelDetailGeometry)throw new Error('Could not assemble shotgun barrel rib and retaining bands');this.mesh(barrelDetailGeometry,this.metal,0,0,0,weapon).name='Shotgun barrel rib and retaining bands';
        const actionParts:THREE.BufferGeometry[]=[new THREE.CylinderGeometry(.022,.022,.018,10),new THREE.BoxGeometry(.016,.07,.018)];actionParts[0]!.rotateZ(Math.PI/2);actionParts[0]!.translate(.163,.077,-.79);actionParts[1]!.translate(.163,.105,-.71);const actionGeometry=mergeGeometries(actionParts,false);actionParts.forEach(part=>part.dispose());if(!actionGeometry)throw new Error('Could not assemble shotgun action lever');this.mesh(actionGeometry,this.rust,0,0,0,weapon).name='Shotgun action hinge and latch';
        const frontSight=this.mesh(new THREE.BoxGeometry(.038,.045,.055),this.rust,.27,.145,-1.205,weapon);frontSight.rotation.x=-.05;const foregrip=this.mesh(new THREE.BoxGeometry(.19,.095,.23),this.wood,.27,.055,-1.05,weapon);foregrip.rotation.x=-.08;
        const shellBodies:THREE.BufferGeometry[]=[],shellBases:THREE.BufferGeometry[]=[];for(let i=0;i<4;i++){const y=-.055+i*.043,body=new THREE.CylinderGeometry(.019,.019,.082,9,1);body.rotateZ(Math.PI/2);body.translate(.382,y,-.54);shellBodies.push(body);const base=new THREE.CylinderGeometry(.020,.020,.012,9,1);base.rotateZ(Math.PI/2);base.translate(.429,y,-.54);shellBases.push(base);}const bodyGeometry=mergeGeometries(shellBodies,false),baseGeometry=mergeGeometries(shellBases,false);shellBodies.forEach(g=>g.dispose());shellBases.forEach(g=>g.dispose());if(!bodyGeometry||!baseGeometry)throw new Error('Could not assemble shotgun stock shells');const shellMesh=this.mesh(bodyGeometry,this.shellCasing,0,0,0,weapon);shellMesh.name='Shotgun stock shell bodies';const brassMesh=this.mesh(baseGeometry,this.brass,0,0,0,weapon);brassMesh.name='Shotgun shell brass bases';const shellStrap=this.mesh(new THREE.BoxGeometry(.017,.197,.047),this.wrap,.407,.01,-.54,weapon);shellStrap.rotation.z=-.025;
        // Place the support hand around the foregrip in the weapon group's
        // transformed viewmodel space instead of leaving it beside the camera.
        this.addArm(-1,.305,.152,-.918,.10,true);
      }else{const frameShape=new THREE.Shape();frameShape.moveTo(-.08,-.045);frameShape.lineTo(-.058,-.063);frameShape.lineTo(.06,-.063);frameShape.lineTo(.08,-.038);frameShape.lineTo(.08,.035);frameShape.lineTo(.056,.063);frameShape.lineTo(-.06,.063);frameShape.lineTo(-.08,.04);frameShape.closePath();const frameGeometry=new THREE.ExtrudeGeometry(frameShape,{depth:.29,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.006});frameGeometry.translate(0,0,-.145);const frame=this.mesh(frameGeometry,this.metal,.27,.04,-.73,weapon);frame.rotation.x=-.05;
        const sidePlate=this.mesh(new THREE.BoxGeometry(.012,.076,.155),this.rust,.188,.04,-.755,weapon);sidePlate.rotation.x=-.05;const port=this.mesh(new THREE.BoxGeometry(.009,.028,.062),this.wrap,.178,.046,-.755,weapon);port.rotation.x=-.05;
        const barrel=this.mesh(new THREE.CylinderGeometry(.033,.037,.31,12),this.metal,.27,.07,-.96,weapon);barrel.rotation.x=Math.PI/2;const muzzle=this.mesh(new THREE.CylinderGeometry(.038,.038,.035,10),this.wrap,.27,.07,-1.12,weapon);muzzle.rotation.x=Math.PI/2;const cylinder=this.mesh(new THREE.CylinderGeometry(.066,.066,.14,12),this.metal,.27,.035,-.55,weapon);cylinder.rotation.x=Math.PI/2;cylinder.name='Revolver cylinder';
        const chamberParts:THREE.BufferGeometry[]=[];for(let i=0;i<6;i++){const angle=i*Math.PI/3,disc=new THREE.CircleGeometry(.012,8);disc.translate(Math.cos(angle)*.044,Math.sin(angle)*.044,.071);chamberParts.push(disc);}const chamberGeometry=mergeGeometries(chamberParts,false);chamberParts.forEach(part=>part.dispose());if(!chamberGeometry)throw new Error('Could not assemble revolver cylinder chambers');const chamberFace=this.mesh(chamberGeometry,this.cylinderBore,.27,.035,-.55,weapon);chamberFace.name='Revolver six chamber face';
        const hammer=this.mesh(new THREE.BoxGeometry(.065,.085,.075),this.metal,.27,.15,-.59,weapon);hammer.rotation.x=-.25;const sight=this.mesh(new THREE.BoxGeometry(.035,.035,.045),this.rust,.27,.135,-1.08,weapon);const trigger=this.mesh(new THREE.TorusGeometry(.046,.007,6,14,Math.PI),this.wrap,.27,-.01,-.72,weapon);trigger.rotation.x=Math.PI/2;this.addArm(-1,-.13,-.13,-.59,.18,true);}
      const flashMaterial=shotgun?this.muzzleFlashes.shotgun:this.muzzleFlashes.revolver;flashMaterial.opacity=0;this.muzzleFlash=this.mesh(flashMesh('Muzzle flash',.15,.24).geometry,flashMaterial,.27,.08,shotgun?-1.22:-1.06,weapon);this.muzzleFlash.rotation.x=-Math.PI/2;this.muzzleFlash.renderOrder=104;this.muzzleFlash.visible=false;
    }else if(item==='bow'){
      const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(.05,-.30,0),new THREE.Vector3(.37,.02,-.05),new THREE.Vector3(.05,.34,0));
      this.mesh(new THREE.TubeGeometry(curve,18,.018,8,false),this.wood,.20,.04,-.68);
      const laminate=new THREE.QuadraticBezierCurve3(new THREE.Vector3(.05,-.30,.017),new THREE.Vector3(.345,.02,-.033),new THREE.Vector3(.05,.34,.017));
      this.mesh(new THREE.TubeGeometry(laminate,18,.0045,5,false),this.rust,.20,.04,-.68);
      this.bowString=this.mesh(new THREE.CylinderGeometry(.003,.003,.65,5),this.wrap,.05,.02,-.68);this.bowString.rotation.z=.12;
      const grip=this.mesh(new THREE.CylinderGeometry(.027,.03,.13,8),this.wrap,.17,.02,-.68);grip.rotation.z=-.18;
      for(const y of [-.025,.026]){const wrap=this.mesh(new THREE.TorusGeometry(.031,.004,5,12),this.rust,.17,y,-.68);wrap.rotation.x=Math.PI/2;wrap.rotation.z=-.18;}
      const arrowRest=this.mesh(new THREE.BoxGeometry(.07,.018,.045),this.metal,.235,.018,-.66);arrowRest.rotation.z=-.12;
      this.bowArrow=new THREE.Group();this.bowArrow.position.set(.14,.02,-.71);this.bowArrow.visible=false;this.hand.add(this.bowArrow);
      const shaft=this.mesh(new THREE.CylinderGeometry(.008,.009,.48,5),this.wood,0,0,0,this.bowArrow);shaft.rotation.z=-Math.PI/2;
      const tip=this.mesh(new THREE.ConeGeometry(.018,.07,5),this.metal,.26,0,0,this.bowArrow);tip.rotation.z=-Math.PI/2;
      for(let vane=0;vane<3;vane++){const feather=this.mesh(new THREE.PlaneGeometry(.105,.05),this.wrap,-.165,0,0,this.bowArrow);feather.rotation.set(vane*Math.PI*2/3,0,.08);}
      this.addArm(-1,-.16,-.10,-.61,.21,true);
    }else if(item==='plan'){
      const plane=this.mesh(new THREE.BoxGeometry(.37,.28,.009),this.paper,.05,-.055,-.66);plane.rotation.set(-.4,0,-.04);
      for(let i=0;i<4;i++){const line=this.mesh(new THREE.BoxGeometry(.29,.004,.003),this.planLine,.05,-.11+i*.045,-.641);line.rotation.z=-.04;}
      this.addArm(-1,-.18,-.055,-.61,.12,true);
    }else if(item==='berries'){
      for(let i=0;i<7;i++)this.mesh(new THREE.SphereGeometry(.022,8,6),new THREE.MeshStandardMaterial({color:'#954443',roughness:.6}),.23+(i%3)*.03,-.02-Math.floor(i/3)*.023,-.64);
    }else this.mesh(new THREE.CylinderGeometry(.065,.06,.18,10),item==='bandage'?new THREE.MeshStandardMaterial({color:'#ccc4a4'}):this.metal,.27,-.02,-.63);
  }

  set(item:ItemId|null,immediate=false){
    if(item===this.active&&this.pending===undefined)return;
    if(!immediate&&this.hand.children.length&&this.active!==item){this.pending=item;this.unequip=1;this.inspectTime=0;if(this.overlayActive())this.overlay!.unequip();return;}
    this.build(item);
  }
  /** Tools differ in surface maps and blending, so link every variant behind the loading screen. */
  warmupTools(renderer:THREE.WebGLRenderer):void{
    const item=this.active,equip=this.equip,pending=this.pending,unequip=this.unequip;
    try{for(const tool of WARMUP_ITEMS){this.build(tool);renderer.compile(this.scene,this.camera);}}
    finally{this.build(item);this.equip=equip;this.pending=pending;this.unequip=unequip;}
  }
  warmup(renderer:THREE.WebGLRenderer):void{
    if(!this.hand.children.length)return;
    const prevEquip=this.equip;
    this.equip=0;
    this.update(0,0);
    renderer.compile(this.scene,this.camera);
    this.render(renderer);
    this.equip=prevEquip;
    this.update(0,0);
  }

  /**
   * Attach (or detach with null) a visual-only overlay that replaces the procedural
   * hand for items it supports. Gameplay hit/impact timing is unchanged.
   */
  setOverlay(overlay:ViewmodelOverlay|null){
    if(this.overlay&&this.overlay!==overlay)this.scene.remove(this.overlay.root);
    this.overlay=overlay;
    overlay?.setModels?.(this.models);if(overlay){this.scene.add(overlay.root);overlay.setItem(this.active);}
    if(this.swimming){this.swimming=false;this.setSwimming(true);}else this.hand.visible=!this.overlayActive();
  }
  private overlayActive(){return !!this.overlay&&this.overlay.supports(this.active);}

  setFov(value:number){this.camera.fov=THREE.MathUtils.clamp(value,40,75);this.camera.updateProjectionMatrix();}

  /** Start the item's primary action. Each tool has a different weight/arc. */
  hit(){if(this.unequip>0||this.swim)return;this.swing=1;this.inspectTime=0;if(this.overlayActive())this.overlay!.swing();}
  /** 0 = at rest, up to 1 = arm drawn back for a throw. */
  setThrow(charge:number){this.throwTarget=THREE.MathUtils.clamp(charge,0,1);if(charge>0)this.inspectTime=0;}
  /** The arm whips forward; the item itself is already in the air. */
  throwRelease(){this.throwTarget=0;this.throwDraw=0;this.throwSwing=1;}
  /** Lifts a pouch to the mouth, or dips the hand out of view to scoop water from a barrel. */
  drink(fromPouch:boolean){this.drinkTime=1.15;this.drinkPouch=fromPouch;this.inspectTime=0;this.swing=0;}
  get drinking(){return this.drinkTime>0;}
  private drinkTime=0;private drinkPouch=false;
  private throwTarget=0;private throwDraw=0;private throwSwing=0;
  /** Contact recoil is separate from the pre-contact swing so hits feel physical. */
  impact(){this.recoil=1;if(this.overlayActive())this.overlay!.impact();}
  firearmShot(){if(this.unequip>0)return;if(this.overlayActive())this.overlay!.fire?.();if(!this.muzzleFlash)return;this.muzzleFlashTime=.09;this.muzzleFlash.visible=true;this.muzzleFlash.rotateY(1.9);(this.muzzleFlash.material as THREE.MeshBasicMaterial).opacity=.92*flashes.gain;}
  /** Where the flash of the last shot is seen, in screen coordinates of -1 to 1. */
  muzzleOnScreen():THREE.Vector3|null{const flash=this.overlayActive()?this.overlay!.lit:this.muzzleFlash;if(!flash)return null;flash.updateWorldMatrix(true,false);const p=new THREE.Vector3().setFromMatrixPosition(flash.matrixWorld).project(this.camera);return Math.abs(p.x)<1&&Math.abs(p.y)<1?p:null;}
  inspect(){if(this.hand.children.length&&this.unequip<=0){this.inspectTime=1.35;this.swing=0;}}
  look(dx:number,dy:number){
    this.lookTarget.x=THREE.MathUtils.clamp(this.lookTarget.x-dx*.000075,-.045,.045);
    this.lookTarget.y=THREE.MathUtils.clamp(this.lookTarget.y-dy*.00006,-.035,.035);
  }

  /** The swimmer's hands: the tool goes down out of sight, then empty hands come up and stroke. The chosen slot stays as it is. */
  swim:SwimMotion|null=null;/** The hands hold something of the world: no sway of their own. */pinned=false;readonly stroke=new SwimStroke();private swimming=false;private swimHands:THREE.Group|null=null;
  /** Tangent of half the view angle of the hands. */
  get lens(){return Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2));}
  get swimState(){return{active:this.swimming,...this.stroke.snapshot()};}
  private setSwimming(on:boolean){
    if(this.swimming===on)return;this.swimming=on;this.equip=0;
    if(on)this.stroke.start(this.swim?.under??false);
    const authored=!!this.overlay?.setSwim?.(on?this.stroke:null)&&on;
    if(on&&!authored){this.swimHands=this.simpleHands();this.scene.add(this.swimHands);}
    else if(!on&&this.swimHands){this.scene.remove(this.swimHands);this.swimHands.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});this.swimHands=null;}
    this.hand.visible=!on&&!this.overlayActive();if(on&&!authored&&this.overlay)this.overlay.root.visible=false;
  }
  /** Fallback: two simple arms, each moved as a whole by its wrist. */
  private simpleHands():THREE.Group{
    const group=new THREE.Group(),keep=this.hand;
    for(const side of [1,-1] as const){const arm=new THREE.Group();this.hand=arm;this.addArm(side,0,0,0,0,true);arm.scale.setScalar(.7);group.add(arm);}
    this.hand=keep;return group;
  }
  private moveSimpleHands(pose:{x:number;y:number;z:number;pitch:number;yaw:number;roll:number}){
    const group=this.swimHands;if(!group)return;group.position.set(pose.x,pose.y,pose.z);group.rotation.set(pose.pitch,pose.yaw,pose.roll);
    group.children.forEach((arm,i)=>{const side=i?-1:1,p=this.stroke.hand(side);arm.position.set(p.x*side,p.y,p.z);
      // The simple hand points along -z with the palm away from the viewer; its forearm hangs down and back.
      const z=new THREE.Vector3(-p.fx*side,-p.fy,-p.fz),y=new THREE.Vector3(-p.px*side,-p.py,-p.pz),x=new THREE.Vector3().crossVectors(y,z);arm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));arm.rotateX(-.35);});
  }
  /** Hands go down and the tool out of sight, while waking up. */
  stowed=false;private stowBlend=0;
  /** Fitted parts, rounds and aiming of the weapon in hand. */
  weapon:WeaponLook={parts:[],loaded:0,aim:0};
  update(dt:number,speed:number,sprinting=false,crouching=false,bowDraw=0,reloadProgress=0){
    this.t+=dt;this.torch.update(dt);this.engineBlend=THREE.MathUtils.damp(this.engineBlend,this.engine,this.engine>this.engineBlend?16:7,dt);const run=this.engineBlend>.01?this.engineBlend:0,blows=this.active==='jackhammer',beat=blows?Math.abs(Math.sin(this.t*31.4)):Math.sin(this.t*91),shakeX=run*(blows?.0012:.0016)*Math.sin(this.t*77),shakeY=run*(blows?beat*.0085:beat*.0017),press=THREE.MathUtils.smoothstep(run,.35,1);const strike=this.active==='torch'?this.torch.gesture:0;
    if(this.unequip>0){this.unequip=Math.max(0,this.unequip-dt*5.8);if(this.unequip===0&&this.pending!==undefined)this.build(this.pending);}
    this.equip=Math.max(0,this.equip-dt*5.2);
    const swingRate=this.active==='quarryMaul'?2.25:this.active==='pickaxe'?2.65:this.active==='hammer'?3.35:this.active==='hatchet'?3.15:this.active==='docksideCleaver'?3.65:this.active==='rock'?3.55:4.1;
    this.swing=Math.max(0,this.swing-dt*swingRate);
    this.recoil=Math.max(0,this.recoil-dt*7.8);
    this.muzzleFlashTime=Math.max(0,this.muzzleFlashTime-dt);if(this.muzzleFlash){this.muzzleFlash.visible=this.muzzleFlashTime>0;(this.muzzleFlash.material as THREE.MeshBasicMaterial).opacity=Math.min(.92,this.muzzleFlashTime*14)*flashes.gain;}
    this.inspectTime=Math.max(0,this.inspectTime-dt);
    this.sprintBlend=THREE.MathUtils.damp(this.sprintBlend,sprinting?1:0,9,dt);
    this.crouchBlend=THREE.MathUtils.damp(this.crouchBlend,crouching?1:0,8,dt);
    this.bowDraw=THREE.MathUtils.damp(this.bowDraw,this.active==='bow'?THREE.MathUtils.clamp(bowDraw,0,1):0,16,dt);
    this.reloadProgress=THREE.MathUtils.damp(this.reloadProgress,reloadProgress,11,dt);
    // Down with one pair of hands, change, up with the other.
    const change=!!this.swim!==this.swimming,down=this.stowed||change;if(change&&(this.stowBlend>.93||this.stowed))this.setSwimming(!!this.swim);
    this.stowBlend=THREE.MathUtils.damp(this.stowBlend,down?1:0,change?15:this.stowed?9:6,dt);if(this.swimming&&this.swim&&!this.stroke.other)this.stroke.update(dt,this.swim);
    this.lookSway.lerp(this.lookTarget,1-Math.exp(-dt*18));
    this.lookTarget.multiplyScalar(Math.exp(-dt*13));

    this.throwDraw=THREE.MathUtils.damp(this.throwDraw,this.throwTarget,13,dt);this.throwSwing=Math.max(0,this.throwSwing-dt*4.2);
    const throwArc=this.throwSwing>0?Math.sin((1-this.throwSwing)*Math.PI):0,throwPitch=this.throwDraw*.62-throwArc*.95,throwX=this.throwDraw*.075-throwArc*.05,throwY=this.throwDraw*.13-throwArc*.03,throwZ=this.throwDraw*.12-throwArc*.2;
    // At full strength the arm trembles a little, so the limit can be felt.
    const strain=this.throwDraw>.9?Math.sin(this.t*31)*.0022:0;
    this.drinkTime=Math.max(0,this.drinkTime-dt);const sip=this.drinkTime>0?THREE.MathUtils.smoothstep(1.15-this.drinkTime,0,.3)*THREE.MathUtils.smoothstep(this.drinkTime,0,.34):0,gulp=sip*Math.sin(this.t*9.5)*.006,sipX=this.drinkPouch?-sip*.17:-sip*.04,sipY=this.drinkPouch?sip*.115+gulp:-sip*.34,sipZ=this.drinkPouch?sip*.12:0,sipPitch=this.drinkPouch?sip*.62:-sip*.3;
    const action=1-this.swing;
    const envelope=this.swing>0?Math.sin(action*Math.PI):0;
    let swingPitch=0,swingYaw=0,swingRoll=0,swingX=0,swingY=0,swingZ=0;
    if(this.active==='hammer'){
      swingPitch=-envelope*.58;swingYaw=envelope*.10;swingRoll=-envelope*.31;swingX=-envelope*.055;swingY=envelope*.04;swingZ=-envelope*.09;
    }else if(this.active==='hatchet'){
      swingPitch=-envelope*.72;swingYaw=envelope*.16;swingRoll=-envelope*.42;swingX=-envelope*.075;swingY=envelope*.035;swingZ=-envelope*.10;
    }else if(this.active==='pickaxe'){
      swingPitch=-envelope*.96;swingYaw=envelope*.08;swingRoll=-envelope*.24;swingX=-envelope*.045;swingY=envelope*.055;swingZ=-envelope*.135;
    }else if(this.active==='rock'){
      swingPitch=-envelope*.46;swingYaw=envelope*.24;swingRoll=-envelope*.18;swingX=-envelope*.095;swingY=envelope*.025;swingZ=-envelope*.11;
    }else{
      swingPitch=-envelope*.28;swingYaw=envelope*.12;swingRoll=-envelope*.14;swingX=-envelope*.045;swingY=envelope*.02;swingZ=-envelope*.055;
    }

    const moving=Math.min(speed,7.1),walkAmount=Math.min(1,moving/4.4);
    const idleTorch=this.active==='torch'?Math.sin(this.t*1.7)*.012:0;
    const walkX=Math.sin(this.t*(6.1+moving*.42))*walkAmount*.008;
    const walkY=Math.abs(Math.cos(this.t*(6.4+moving*.45)))*walkAmount*.006;
    const inspectPhase=this.inspectTime>0?(1.35-this.inspectTime)/1.35:0;
    const inspectEnvelope=this.inspectTime>0?Math.sin(inspectPhase*Math.PI):0;
    const recoilCurve=this.recoil>0?Math.sin(this.recoil*Math.PI):0;
    const oldItemDrop=this.unequip>0?(1-this.unequip)*.24:0;
    const transitionDrop=this.equip*.22+oldItemDrop;

    this.hand.rotation.set(
      swingPitch+throwPitch+sipPitch-strike*.2+this.lookSway.y*.9+inspectEnvelope*.14+this.sprintBlend*.10-recoilCurve*.12,
      swingYaw-this.lookSway.x*.75-inspectEnvelope*.52,
      swingRoll+this.lookSway.x*.55+inspectEnvelope*.18-this.sprintBlend*.13
    );
    const stow=this.stowBlend*.62;
    this.hand.position.set(
      .10+this.aspectOffset+walkX+swingX+throwX+sipX+strain+this.lookSway.x*.7-inspectEnvelope*.075,
      -.24-stow+walkY+swingY+throwY+sipY+idleTorch+strike*.045-transitionDrop-this.sprintBlend*.075-this.crouchBlend*.025+inspectEnvelope*.06,
      -.38+swingZ+throwZ+sipZ+this.lookSway.y*.48+this.sprintBlend*.025+recoilCurve*.075+inspectEnvelope*.035
    );
    if(this.bowString){this.bowString.position.x=.05-this.bowDraw*.21;this.bowString.scale.y=1-this.bowDraw*.12;}
    if(this.bowArrow){this.bowArrow.visible=this.bowDraw>.08;this.bowArrow.position.x=.14-this.bowDraw*.18;}
    if(isFirearm(this.active)&&this.reloadProgress>0){this.hand.rotation.x-=Math.sin(this.reloadProgress*Math.PI)*.20;this.hand.rotation.z+=this.reloadProgress*.11;this.hand.position.y-=Math.sin(this.reloadProgress*Math.PI)*.035;}

    if(this.swimming){
      const k=this.pinned?0:.6,pose={x:this.lookSway.x*k,y:-this.stowBlend*.62+this.lookSway.y*.5*k,z:0,pitch:this.lookSway.y*k,yaw:-this.lookSway.x*k,roll:this.lookSway.x*.583*k};
      if(this.swimHands)this.moveSimpleHands(pose);else this.overlay?.update(dt,pose);
    }else if(this.overlayActive()){
      // Same procedural feel as the legacy hand (look sway, walk bob, sprint and
      // crouch), without the procedural swing/recoil that the overlay authors itself.
      const pose=this.overlayPose;
      pose.x=this.aspectOffset+shakeX-press*.03+walkX+throwX+sipX+strain+this.lookSway.x*.7;pose.y=walkY+shakeY+press*.02-this.stowBlend*.62+throwY+sipY+strike*.045-this.sprintBlend*.075-this.crouchBlend*.025;pose.z=-press*.085+throwZ+sipZ+this.lookSway.y*.48+this.sprintBlend*.025;
      pose.pitch=throwPitch*.42+sipPitch*.6-strike*.2+this.lookSway.y*.9+this.sprintBlend*.10;pose.yaw=-this.lookSway.x*.75;pose.roll=this.lookSway.x*.55-this.sprintBlend*.13;
      // Scrubbed hold straight from gameplay (undamped, so the authored clip owns the easing).
      this.overlay!.setHold?.(this.active==='bow'?THREE.MathUtils.clamp(bowDraw,0,1):isFirearm(this.active)?THREE.MathUtils.clamp(reloadProgress,0,1):0);
      this.overlay!.setWeapon?.(this.weapon);
      this.overlay!.setFlame?.(this.torch.level);
      this.overlay!.update(dt,pose);
    }
    for(const [flame,base,height] of [[this.flameOuter,.38,.145],[this.flameInner,.37,.11]] as const)if(flame){flame.visible=this.torch.level>.01;flame.scale.setScalar(Math.max(.01,this.torch.level));flame.position.y=base+height*this.torch.level;}
    if(this.flameOuter)(this.flameOuter.material as THREE.ShaderMaterial).uniforms.time.value=this.t;
    if(this.flameInner)(this.flameInner.material as THREE.ShaderMaterial).uniforms.time.value=this.t*1.23+19.;
  }

  resize(w:number,h:number){this.camera.aspect=w/Math.max(h,1);this.aspectOffset=(this.camera.aspect/(16/9)-1)*.31;this.camera.updateProjectionMatrix();}
  diagnostics(){
    this.hand.updateWorldMatrix(true,true);this.camera.updateMatrixWorld();
    const anchor=new THREE.Vector3(.29,-.07,-.597).applyMatrix4(this.hand.matrixWorld).project(this.camera);
    const muzzleFlashScreen=this.muzzleFlash?new THREE.Vector3().setFromMatrixPosition(this.muzzleFlash.matrixWorld).project(this.camera):null;
    const bounds=new THREE.Box3().setFromObject(this.hand);let transparentDepthWrites=0;
    this.hand.traverse(o=>{if(o instanceof THREE.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.transparent&&m.depthWrite)transparentDepthWrites++;}});
    return {overlay:this.overlay?.diagnostics()??null,overlayActive:this.overlayActive(),pass:{...this.lastPass},active:this.active,handMatrix:this.hand.matrixWorld.toArray(),anchor:anchor.toArray(),nearestDepth:-bounds.max.z,transparentDepthWrites,swing:this.swing,recoil:this.recoil,inspect:this.inspectTime,sprintPose:this.sprintBlend,bowDraw:this.bowDraw,reloadProgress:this.reloadProgress,muzzleFlash:this.muzzleFlash?.visible??false,muzzleFlashOpacity:this.muzzleFlash?.material instanceof THREE.MeshBasicMaterial?this.muzzleFlash.material.opacity:0,muzzleFlashScreen:muzzleFlashScreen?[muzzleFlashScreen.x,muzzleFlashScreen.y,muzzleFlashScreen.z]:null};
  }
  render(renderer:THREE.WebGLRenderer){
    if(!this.hand.children.length&&!this.swimming||this.stowBlend>.97)return;
    const autoClear=renderer.autoClear;renderer.autoClear=false;
    // Cost of this pass alone (GameApp accumulates renderer.info across the frame's passes).
    const info=renderer.info?.autoReset===false?renderer.info.render:null,calls=info?.calls??0,triangles=info?.triangles??0;
    try{renderer.clearDepth();pauseSnow(()=>pauseClouds(()=>renderer.render(this.scene,this.camera)));}finally{renderer.autoClear=autoClear;}
    if(info){this.lastPass.calls=info.calls-calls;this.lastPass.triangles=info.triangles-triangles;}
  }
}
