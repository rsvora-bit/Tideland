import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILD } from '../config/balance';
import type { BuildCandidate,PieceType,Structure,StructureGrade,Vec3 } from '../core/types';
import type {CollisionBox} from '../physics/PhysicsWorld';
import {addWeatherSurfaceResponse,disposeMaterialTextures,metalMaterial,woodMaterial,stoneMaterial} from '../rendering/materials';
import {disposeObject3DResources} from '../rendering/resourceOwnership';
import {cloneV4Lod0Parts} from '../rendering/envArt/v4ModelParts';
import {structureGrade} from './grades';
import {PieceBatches,type PiecePart as Part} from './pieceBatches';
import {APOTHEM,DECK_PIECES,GROUND_PIECES,HATCH,isTriangle,opens,outline,pieceHeight,slopeCorners,solidBoxes,WINDOW} from './shapes';
/** How far a shutter swings back to the wall and a hatch leans open. */
/** Seconds a leaf takes from closed to open. Only the picture turns: the way is free, and the collision gone, at once. */
const SWING=.42;
const SHUTTER_OPEN=2.8,HATCH_OPEN=-1.75,HATCH_SEAT=BUILD.THICKNESS-.035;
const ONE=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0);
const FIRST_PIECES:ReadonlySet<PieceType>=new Set<PieceType>(['foundation','wall','doorway','floor','roof','door']);
const S=BUILD.SIZE,H=BUILD.WALL_HEIGHT,T=BUILD.THICKNESS,F=BUILD.FOUNDATION_HEIGHT,DW=BUILD.DOOR_WIDTH,DH=BUILD.DOOR_HEIGHT;
export class StructureRenderer {
  readonly group=new THREE.Group();readonly objects=new Map<string,THREE.Group>();readonly ghost=new THREE.Group();private ghostSupportSignature='';private readonly developmentStructureOriginals=new Map<THREE.Mesh,THREE.Material>();private developmentStructureCandidates=new Map<'wood'|'stone'|'metal',THREE.Material>();
  private readonly weatherWetness={value:0};
  private wood=woodMaterial('#969286');private darkWood=woodMaterial('#777467');private stone=stoneMaterial();private stoneTrim=new THREE.MeshStandardMaterial({color:'#62655c',roughness:.98});private metal=metalMaterial(0x59615f,.72,.52,702);private metalTrim=metalMaterial(0x262e2e,.55,.72,703);
  private ghostMaterial=new THREE.MeshBasicMaterial({color:'#8bbb84',transparent:true,opacity:.35,depthWrite:false});private ghostType:PieceType|null=null;
  private readonly templates=new Map<string,Part[]|null>();private readonly batches:PieceBatches;
  private interactionMaterial=new THREE.MeshBasicMaterial({visible:false});
  constructor(scene:THREE.Scene,private readonly heightAt:(x:number,z:number)=>number=()=>0,private readonly authoredModels:Partial<Record<StructureGrade,THREE.Object3D>>={}){for(const material of [this.wood,this.darkWood,this.stone,this.stoneTrim,this.metal,this.metalTrim])addWeatherSurfaceResponse(material,this.weatherWetness,.72,.44);this.batches=new PieceBatches(this.group);scene.add(this.group,this.ghost);this.ghost.visible=false;}
  setWeatherWetness(rain:number,storm=0):void{this.weatherWetness.value=THREE.MathUtils.clamp(rain*.58+storm*.42,0,1);}
  private box(parent:THREE.Group,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material=this.wood){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);const uv=mesh.geometry.getAttribute('uv'),normal=mesh.geometry.getAttribute('normal');for(let i=0;i<uv.count;i++){const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i));const across=nx>.5?d:w,along=ny>.5?d:h;uv.setXY(i,uv.getX(i)*across*2.1+x*.173+z*.211,uv.getY(i)*along*.47+y*.13);}mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  private brace(parent:THREE.Group,x1:number,y1:number,x2:number,y2:number,z:number){const length=Math.hypot(x2-x1,y2-y1);const beam=this.box(parent,.11,length,.09,(x1+x2)/2,(y1+y2)/2,z,this.darkWood);beam.rotation.z=-Math.atan2(x2-x1,y2-y1);}
  private batch(g:THREE.Group,ghost=false){
    const batches=new Map<THREE.Material,THREE.BufferGeometry[]>();
    for(const child of [...g.children])if(child instanceof THREE.Mesh){child.updateMatrix();const geometry=child.geometry.clone().applyMatrix4(child.matrix);const material=child.material as THREE.Material;const entries=batches.get(material)??[];entries.push(geometry);batches.set(material,entries);child.geometry.dispose();g.remove(child);}
    for(const [material,parts] of batches){const geometry=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=mesh.receiveShadow=!ghost;g.add(mesh);}return g;
  }
  private makeGrade(piece:PieceType,grade:Exclude<StructureGrade,'wood'>){
    const g=new THREE.Group(),surface=grade==='stone'?this.stone:this.metal,trim=grade==='stone'?this.stoneTrim:this.metalTrim;
    if(piece==='foundation'){
      this.box(g,S-.05,F-.03,S-.05,0,F/2,0,surface);for(const z of [-S/2+.06,S/2-.06])this.box(g,S,.12,.12,0,F-.06,z,trim);for(const x of [-S/2+.06,S/2-.06])this.box(g,.12,.12,S,x,F-.06,0,trim);
    }else if(piece==='wall'){
      if(grade==='stone')for(let row=0;row<5;row++)this.box(g,S-(row%2?.08:0),H/5-.025,T+(row%2?.025:0),0,(row+.5)*H/5,0,surface);else for(let panel=0;panel<3;panel++)this.box(g,S/3-.035,H-.12,T,panel*S/3-S/3,H/2,0,surface);
      for(const x of [-S/2+.06,S/2-.06])this.box(g,.13,H,T+.09,x,H/2,0,trim);for(const y of [.08,H-.08])this.box(g,S,.13,T+.08,0,y,0,trim);
      if(grade!=='stone')for(const x of [-S/6,S/6])this.box(g,.035,H-.18,T+.035,x,H/2,0,trim);
    }else if(piece==='doorway'){
      const side=(S-DW)/2;this.box(g,side,H,T,-(DW+side)/2,H/2,0,surface);this.box(g,side,H,T,(DW+side)/2,H/2,0,surface);this.box(g,DW,H-DH,T,0,DH+(H-DH)/2,0,surface);
      for(const x of [-DW/2-.07,DW/2+.07])this.box(g,.14,H,T+.09,x,H/2,0,trim);this.box(g,DW+.28,.16,T+.09,0,DH+.08,0,trim);
    }else if(piece==='door'){
      g.position.x=-DW/2;for(let panel=0;panel<3;panel++)this.box(g,DW/3-.025,DH-.06,.10,(panel+.5)*DW/3,DH/2,0,surface);for(const y of [.13,DH-.13])this.box(g,DW-.04,.13,.15,DW/2,y,0,trim);for(const x of [.07,DW-.07])this.box(g,.11,DH-.08,.15,x,DH/2,0,trim);this.box(g,.065,.18,.18,DW-.16,DH*.48,.06,trim);
    }else{
      this.box(g,S-.04,T,S-.04,0,T/2,0,surface);for(const z of [-S/2+.06,S/2-.06])this.box(g,S,.12,.12,0,T+.015,z,trim);for(const x of [-S/2+.06,S/2-.06])this.box(g,.12,.12,S,x,T+.015,0,trim);if(piece==='roof'&&grade!=='stone')for(const x of [-S/4,S/4])this.box(g,.035,.04,S-.18,x,T+.085,0,trim);
    }
    this.batch(g);if(piece==='door'){const hit=new THREE.Mesh(new THREE.BoxGeometry(DW-.035,DH-.03,.105),this.interactionMaterial);hit.position.set(DW/2,DH/2,0);g.add(hit);}return g;
  }
  /** Solid stand-in for the pieces that came with v0.20: preview, aiming volume and what is seen without the model files. */
  private makeSimple(piece:PieceType,ghost:boolean,grade:StructureGrade){
    const g=new THREE.Group(),material=grade==='stone'?this.stone:grade==='wood'?this.wood:this.metal;
    if(piece==='shutter')this.box(g,WINDOW.WIDTH-.03,WINDOW.HEIGHT-.04,.05,WINDOW.WIDTH/2,WINDOW.SILL+WINDOW.HEIGHT/2,0,material);
    else if(piece==='hatch')this.box(g,HATCH-.03,.05,HATCH-.03,0,.005,HATCH/2,material);
    else if(isTriangle(piece)){
      const h=pieceHeight(piece),shape=new THREE.Shape([new THREE.Vector2(-S/2,APOTHEM),new THREE.Vector2(S/2,APOTHEM),new THREE.Vector2(0,-2*APOTHEM)]),geometry=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2);
      g.add(new THREE.Mesh(geometry,material));
    }else for(const [x,y,z,w,h,d] of solidBoxes(piece))this.box(g,w,h,d,x,y,z,material);
    if(ghost)g.traverse(o=>{if(o instanceof THREE.Mesh)o.material=this.ghostMaterial;});
    this.batch(g,ghost);this.pose({pieceType:piece},g);return g;
  }
  /** Hinge and angle of a door, shutter or hatch. */
  private pose(s:Pick<Structure,'pieceType'|'open'|'flipped'>,body:THREE.Object3D,part=s.open?1:0):void{
    const turn=part*part*(3-2*part);
    if(s.pieceType==='door'){body.position.x=s.flipped?DW/2:-DW/2;body.scale.x=s.flipped?-1:1;body.rotation.y=turn*(s.flipped?Math.PI/2:-Math.PI/2);}
    else if(s.pieceType==='shutter'){body.position.set(-WINDOW.WIDTH/2,0,0);body.rotation.y=turn*SHUTTER_OPEN;}
    else if(s.pieceType==='hatch'){body.position.set(0,HATCH_SEAT,-HATCH/2);body.rotation.x=turn*HATCH_OPEN;}
  }
  private parts(piece:PieceType,grade:StructureGrade):Part[]|null{
    const key=`${piece}_${grade}`;let parts=this.templates.get(key);
    if(parts===undefined){const source=this.authoredModels[grade],group=source?cloneV4Lod0Parts(source,`${key}__lod0__`):null;parts=group?group.children.filter((o):o is THREE.Mesh=>o instanceof THREE.Mesh).map(mesh=>({name:mesh.name,geometry:mesh.geometry,material:mesh.material})):null;this.templates.set(key,parts);}
    return parts;
  }
  /** One closed volume per solid part, without the seams between boards. */
  private solid(piece:PieceType,drawn:THREE.Group):THREE.Group{
    this.disposeGroup(drawn);const g=new THREE.Group();for(const [x,y,z,w,h,d] of solidBoxes(piece)){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.interactionMaterial);mesh.position.set(x,y,z);g.add(mesh);}return this.batch(g);
  }
  /** Names of the shared parts a piece is drawn with, so that it can still be inspected on its own. */
  private drawnParts(piece:PieceType,grade:StructureGrade):THREE.Group|null{
    const parts=this.parts(piece,grade);if(!parts)return null;const group=new THREE.Group();for(const part of parts){const mark=new THREE.Object3D();mark.name=part.name;group.add(mark);}return group;
  }
  /** Pieces are drawn together by material; aiming still meets each piece on its own. */
  private syncBatches(structures:readonly Structure[]):void{
    this.batches.keep(new Set(structures.map(s=>s.id)));
        for(const s of structures){
      const grade=structureGrade(s),parts=this.parts(s.pieceType,grade);if(!parts)continue;
      const signature=`${s.position.x},${s.position.y},${s.position.z},${s.rotation},${s.pieceType},${grade},${Boolean(s.open)},${Boolean(s.flipped)}`;if(this.batches.has(s.id)&&this.placed.get(s.id)===signature)continue;this.placed.set(s.id,signature);
      if(opens(s.pieceType)){const leaf=this.leaves.get(s.id);if(leaf){leaf.piece=s;if(leaf.part!==(s.open?1:0))this.turning.add(s.id);}else this.leaves.set(s.id,{piece:s,part:s.open?1:0});}
      this.place(s,parts);
    }
    for(const id of [...this.placed.keys()])if(!this.batches.has(id)){this.placed.delete(id);this.leaves.delete(id);this.turning.delete(id);}
  }
  private readonly leaves=new Map<string,{piece:Structure;part:number}>();private readonly turning=new Set<string>();
  private readonly placeMatrix=new THREE.Matrix4();private readonly placeAt=new THREE.Vector3();private readonly placeTurn=new THREE.Quaternion();private readonly placeLeaf=new THREE.Object3D();
  private place(s:Structure,parts:readonly Part[]):void{
    const matrix=this.placeMatrix.compose(this.placeAt.set(s.position.x,s.position.y,s.position.z),this.placeTurn.setFromAxisAngle(UP,s.rotation),ONE),leaf=this.placeLeaf;
    if(opens(s.pieceType)){leaf.position.set(0,0,0);leaf.rotation.set(0,0,0);leaf.scale.set(1,1,1);this.pose(s,leaf,this.leaves.get(s.id)?.part);leaf.updateMatrix();matrix.multiply(leaf.matrix);}
    this.batches.put(s.id,`${s.pieceType}_${structureGrade(s)}`,parts,matrix);
  }
  /** Turns doors, shutters and hatches towards their state. */
  update(dt:number):void{
    for(const id of this.turning){const leaf=this.leaves.get(id);if(!leaf){this.turning.delete(id);continue;}
      const target=leaf.piece.open?1:0,step=dt/SWING;leaf.part=Math.abs(target-leaf.part)<=step?target:leaf.part+Math.sign(target-leaf.part)*step;if(leaf.part===target)this.turning.delete(id);
      const parts=this.parts(leaf.piece.pieceType,structureGrade(leaf.piece));if(parts)this.place(leaf.piece,parts);}
  }
  /** Part of the way each leaf stands open, for tests. */
  get leafParts():Record<string,number>{return Object.fromEntries([...this.leaves].map(([id,leaf])=>[id,leaf.part]));}
  /** Hair-thin pieces of every building material, so that the first wall placed in the game does not wait for its shaders. */
  warm(position:THREE.Vector3):{dispose():void}{
    const group=new THREE.Group();group.name='Building warm-up';const batches=new PieceBatches(group),matrix=new THREE.Matrix4().compose(position,new THREE.Quaternion(),new THREE.Vector3(1e-5,1e-5,1e-5)),seen=new Set<THREE.Material>();
    for(const grade of ['wood','stone','metal','armored'] as const)for(const piece of ['wall','foundation','floor','window','door','shutter'] as const){const parts=(this.parts(piece,grade)??[]).filter(part=>!Array.isArray(part.material)&&!seen.has(part.material));for(const part of parts)seen.add(part.material as THREE.Material);if(parts.length)batches.put(`${piece}_${grade}`,'warm',parts,matrix);}
    this.group.add(group);return{dispose:()=>{batches.dispose();group.removeFromParent();}};
  }
  private readonly placed=new Map<string,string>();
  make(piece:PieceType,ghost=false,grade:StructureGrade='wood'){
    if(!FIRST_PIECES.has(piece))return this.makeSimple(piece,ghost,grade);
    if(!ghost&&grade!=='wood')return this.makeGrade(piece,grade);
    const g=new THREE.Group();
    if(piece==='foundation'){
      this.box(g,S-.1,.25,S-.1,0,.125,0,this.stone);
      for(let i=0;i<11;i++)this.box(g,(S-.07)/11-.012,.12,S,(-S/2)+(i+.5)*(S/11),F-.06,0,i%3===0?this.darkWood:this.wood);
      for(const x of [-S/2+.1,S/2-.1])for(const z of [-S/2+.1,S/2-.1])this.box(g,.19,F,.19,x,F/2,z,this.darkWood);
      this.box(g,S,.14,.12,0,F-.2,-S/2+.06,this.darkWood);this.box(g,S,.14,.12,0,F-.2,S/2-.06,this.darkWood);
    } else if(piece==='wall'){
      let edge=-S/2;
      const widths=Array.from({length:13},(_,i)=>.8+.35*Math.sin(i*2.37+1)),sum=widths.reduce((a,b)=>a+b,0);
      for(let i=0;i<13;i++){const width=widths[i]/sum*S;this.box(g,width-.006,H-.006*(i%3),.095+.012*Math.sin(i*1.7),edge+width/2,H/2,.007*Math.sin(i*2.1),i%5===0?this.darkWood:this.wood);edge+=width;}
      for(const x of [-S/2+.08,S/2-.08])this.box(g,.16,H,.2,x,H/2,0,this.darkWood);
      for(const y of [.18,H-.17])this.box(g,S,.14,.12,0,y,.11,this.darkWood);
      this.brace(g,-S/2+.12,.3,S/2-.12,H-.3,.14);
      // Exterior rails give the modular shell depth without changing sockets.
      for(const y of [.13,H-.12])this.box(g,S+.035,.10,.075,0,y,-.09,this.darkWood);
    } else if(piece==='doorway'){
      const side=(S-DW)/2;
      for(const sign of [-1,1]){const center=sign*(DW/2+side/2);for(let i=0;i<4;i++)this.box(g,side/4-.006,H,.1,center-side/2+(i+.5)*side/4,H/2,0);this.box(g,.13,H,.2,sign*(DW/2+.06),H/2,0,this.darkWood);}
      this.box(g,DW,H-DH,.14,0,DH+(H-DH)/2,0);this.box(g,DW+.26,.16,.22,0,DH+.08,0,this.darkWood);
      for(const x of [-S/2+.08,S/2-.08])this.box(g,.16,H,.2,x,H/2,0,this.darkWood);
    } else if(piece==='door'){
      g.position.x=-DW/2;
      for(let i=0;i<6;i++)this.box(g,DW/6-.009,DH-.055,.085,(i+.5)*DW/6,DH/2,0,i%2===0?this.darkWood:this.wood);
      for(const y of [.3,DH-.3]){this.box(g,DW-.06,.1,.04,DW/2,y,.065,this.metal);this.box(g,.06,.17,.14,.05,y,0,this.metal);}
      this.brace(g,.09,.39,DW-.09,DH-.39,.065);
      this.box(g,.055,.19,.065,DW-.13,DH*.49,.09,this.metal);
    } else {
      for(let i=0;i<11;i++)this.box(g,S/11-.01,T,S,-S/2+(i+.5)*S/11,T/2,0,i%3===0?this.darkWood:this.wood);
      for(const x of [-S/2+.15,0,S/2-.15])this.box(g,.12,.16,S,x,-.04,0,this.darkWood);
      if(piece==='roof'){for(const z of [-S/2,S/2])this.box(g,S+.08,.16,.16,0,.1,z,this.darkWood);for(const x of [-S/2,S/2])this.box(g,.10,.11,S+.1,x,.14,0,this.darkWood);}
    }
    if(ghost)g.traverse(o=>{if(o instanceof THREE.Mesh){o.material=this.ghostMaterial;o.castShadow=false;o.receiveShadow=false;}});
    // Planks share materials and never move independently. Batch each piece
    // locally so a two-storey shelter does not submit every board separately.
    this.batch(g,ghost);
    if(piece==='door'&&!ghost){
      // The reticle must not lose a door when it crosses a millimetre-wide
      // plank seam. This follows the same hinge and slab as its collider.
      const hit=new THREE.Mesh(new THREE.BoxGeometry(DW-.035,DH-.03,.105),this.interactionMaterial);
      hit.position.set(DW/2,DH/2,0);g.add(hit);
    }
    return g;
  }
  /** Foundations and floors by the square they stand in. A post goes to the ground only where no other piece lies below: it used to run through the rooms. */
  private decks=new Map<string,Structure[]>();
  private listDecks(structures:readonly Structure[]):void{this.decks.clear();for(const s of structures)if(GROUND_PIECES.has(s.pieceType)||DECK_PIECES.has(s.pieceType)){const key=`${Math.floor(s.position.x/S)},${Math.floor(s.position.z/S)}`,list=this.decks.get(key);if(list)list.push(s);else this.decks.set(key,[s]);}}
  private carried(s:Structure,x:number,z:number):boolean{
    const cx=Math.floor(x/S),cz=Math.floor(z/S);for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++)for(const deck of this.decks.get(`${cx+i},${cz+k}`)??[]){
      if(deck.id===s.id||deck.position.y>s.position.y-1)continue;const dx=x-deck.position.x,dz=z-deck.position.z,c=Math.cos(deck.rotation),sn=Math.sin(deck.rotation),lx=dx*c-dz*sn,lz=dx*sn+dz*c,points=outline(deck.pieceType);let side=0,inside=true;
      for(let n=0;n<points.length&&inside;n++){const [ax,az]=points[n]!,[bx,bz]=points[(n+1)%points.length]!,turn=Math.sign((bx-ax)*(lz-az)-(bz-az)*(lx-ax));if(!turn)continue;if(side&&turn!==side)inside=false;side=turn;}
      if(inside)return true;
    }return false;
  }
  /** Which posts a floor stands on now; they change with the pieces below it. */
  posts(s:Structure):string{return this.supportColumns(s).map(p=>`${p.localX>0?1:0}${p.localZ>0?1:0}`).join();}
  private supportColumns(s:Structure){
    const piles=s.pieceType==='pileFoundation';if(s.pieceType!=='floor'&&!piles)return [];
    const inset=S/2-(piles?.12:.28),c=Math.cos(s.rotation),sn=Math.sin(s.rotation),columns:{localX:number;localZ:number;ground:number;worldX:number;worldZ:number}[]=[];
    for(const localX of [-inset,inset])for(const localZ of [-inset,inset]){const worldX=s.position.x+localX*c+localZ*sn,worldZ=s.position.z+localZ*c-localX*sn;if(!piles&&this.carried(s,worldX,worldZ))continue;const ground=this.heightAt(worldX,worldZ);if(!Number.isFinite(ground)||ground<-9.9||!piles&&s.position.y-ground<1.15)continue;columns.push({localX,localZ,ground,worldX,worldZ});}
    return columns;
  }
  private makeSupports(s:Structure,ghost=false){
    const group=new THREE.Group();group.name='Derived foundation support posts';
    const postMaterial=ghost?this.ghostMaterial:this.darkWood,footMaterial=ghost?this.ghostMaterial:this.stoneTrim;
    for(const support of this.supportColumns(s)){const top=s.position.y+(s.pieceType==='pileFoundation'?F-.1:.025),bottom=support.ground-.08,height=top-bottom;if(height<=.25)continue;this.box(group,s.pieceType==='pileFoundation'?.21:.16,height,s.pieceType==='pileFoundation'?.21:.16,support.localX,(top+bottom)/2-s.position.y,support.localZ,postMaterial);this.box(group,.30,.12,.30,support.localX,support.ground+.015-s.position.y,support.localZ,footMaterial);}
    return this.batch(group,ghost);
  }
  /** Authored planks have real gaps. The solid procedural piece stays as an invisible volume so aiming, shots and sight lines do not pass through them. The parent carries the door hinge offset. */
  private rayVolume(body:THREE.Group):THREE.Group{body.name='Structure ray volume';body.position.set(0,0,0);body.rotation.set(0,0,0);body.traverse(object=>{if(object instanceof THREE.Mesh){object.material=this.interactionMaterial;object.castShadow=object.receiveShadow=false;}});return body;}
  add(s:Structure){
    if(this.objects.has(s.id))return;
    const grade=structureGrade(s),root=new THREE.Group();let body=this.make(s.pieceType,false,grade);const leaf=opens(s.pieceType),authored=this.drawnParts(s.pieceType,grade);if(authored){authored.add(this.rayVolume(leaf?body:this.solid(s.pieceType,body)));body=authored;body.name=`V4 structure ${s.pieceType} ${grade}`;}root.add(body);if(s.pieceType==='floor'||s.pieceType==='pileFoundation')root.add(this.makeSupports(s));root.position.set(s.position.x,s.position.y,s.position.z);root.rotation.y=s.rotation;
    this.pose(s,body);
    if(s.pieceType==='door'&&s.locked){const lock=new THREE.Group(),bodyLock=new THREE.Mesh(new THREE.BoxGeometry(.18,.22,.07),this.metal),shackle=new THREE.Mesh(new THREE.TorusGeometry(.075,.018,6,10,Math.PI),this.metalTrim);bodyLock.position.set(.22,1.03,-.105);shackle.position.set(.22,1.16,-.105);shackle.rotation.z=Math.PI;lock.add(bodyLock,shackle);lock.name='Visible door padlock';root.add(lock);}
    root.traverse(o=>{o.userData.structureId=s.id;});root.userData.grade=grade;root.userData.posts=this.posts(s);root.userData.flipped=s.flipped;root.userData.locked=Boolean(s.locked);root.userData.pieceType=s.pieceType;this.objects.set(s.id,root);this.group.add(root);
  }
  sync(structures:Structure[]){const candidates=new Map(this.developmentStructureCandidates);if(candidates.size)this.setDevelopmentConstructionMaterialCandidates(new Map());this.listDecks(structures);const ids=new Set(structures.map(s=>s.id));for(const [id,g] of this.objects)if(!ids.has(id)){this.group.remove(g);this.disposeGroup(g);this.objects.delete(id);}for(const s of structures){const old=this.objects.get(s.id),grade=structureGrade(s);if(old&&(old.userData.grade!==grade||old.userData.flipped!==s.flipped||old.userData.locked!==Boolean(s.locked)||old.userData.posts!==this.posts(s))){this.disposeGroup(old);old.removeFromParent();this.objects.delete(s.id);}this.add(s);const g=this.objects.get(s.id)!;if(opens(s.pieceType))this.pose(s,g.children[0]!);}this.syncBatches(structures);if(candidates.size)this.setDevelopmentConstructionMaterialCandidates(candidates);}
  setDevelopmentConstructionMaterialCandidate(slot:'wood'|'stone'|'metal'|null,material:THREE.Material|null):number{
    const candidates=new Map(this.developmentStructureCandidates);if(slot&&material)candidates.set(slot,material);else if(slot)candidates.delete(slot);else candidates.clear();return this.setDevelopmentConstructionMaterialCandidates(candidates);
  }
  setDevelopmentConstructionMaterialCandidates(candidates:ReadonlyMap<'wood'|'stone'|'metal',THREE.Material>):number{for(const [mesh,original] of this.developmentStructureOriginals)mesh.material=original;this.developmentStructureOriginals.clear();this.developmentStructureCandidates=new Map(candidates);const byOriginal=new Map<THREE.Material,THREE.Material>();for(const [slot,material]of candidates){const originals=slot==='wood'?[this.wood,this.darkWood]:slot==='stone'?[this.stone,this.stoneTrim]:[this.metal,this.metalTrim];for(const original of originals)byOriginal.set(original,material);}let count=0;this.group.traverse(object=>{if(!(object instanceof THREE.Mesh)||Array.isArray(object.material))return;let candidate=byOriginal.get(object.material as THREE.Material);if(!candidate){let authored=false;for(let parent:THREE.Object3D|null=object;parent;parent=parent.parent)if(parent.name.startsWith('V4 structure ')){authored=true;break;}if(!authored)return;const slot=(object.material.name||'').toLowerCase(),family=slot.includes('plank')||slot.includes('wood')?'wood':slot.includes('stone')||slot.includes('concrete')?'stone':slot.includes('steel')||slot.includes('metal')||slot.includes('rust')?'metal':null;candidate=family?candidates.get(family):undefined;}if(!candidate)return;this.developmentStructureOriginals.set(object,object.material as THREE.Material);object.material=candidate;count++;});return count;}
  setDevelopmentWoodMaterialCandidate(material:THREE.Material|null):number{return this.setDevelopmentConstructionMaterialCandidate(material?'wood':null,material);}
  get developmentStructureMeshCount():number{return this.developmentStructureOriginals.size;}
  preview(c:BuildCandidate|null){if(!c){this.ghost.visible=false;return;}if(c.pieceType!==this.ghostType){for(const child of [...this.ghost.children]){this.ghost.remove(child);this.disposeGroup(child);}this.ghost.add(this.make(c.pieceType,true));this.ghostType=c.pieceType;this.ghostSupportSignature='';}if(c.pieceType==='floor'||c.pieceType==='pileFoundation'){const preview:Structure={id:'preview',pieceType:c.pieceType,position:c.position,rotation:c.rotation,health:0,createdAt:0},signature=`${c.position.y.toFixed(1)}|${c.rotation.toFixed(2)}|${this.supportColumns(preview).map(support=>support.ground.toFixed(1)).join(',')}`;if(signature!==this.ghostSupportSignature){const old=this.ghost.getObjectByName('Derived foundation support posts');if(old){this.ghost.remove(old);this.disposeGroup(old);}this.ghost.add(this.makeSupports(preview,true));this.ghostSupportSignature=signature;}}this.ghost.visible=true;this.ghost.position.set(c.position.x,c.position.y,c.position.z);this.ghost.rotation.y=c.rotation;this.ghostMaterial.color.set(c.valid?'#8fce97':'#da684c');}
  boxes(s:Structure):CollisionBox[]{
    const boxes:CollisionBox[]=[];const add=(x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>{const c=Math.cos(s.rotation),sn=Math.sin(s.rotation);boxes.push({position:{x:s.position.x+x*c+z*sn,y:s.position.y+y,z:s.position.z+z*c-x*sn},halfExtents:{x:w/2,y:h/2,z:d/2},rotation:s.rotation+r});};
    const slope=slopeCorners(s.pieceType);
    if(slope){const c=Math.cos(s.rotation),sn=Math.sin(s.rotation),h=pieceHeight(s.pieceType);add(0,h/2,0,S-.24,h,S);boxes[0]!.hulls=[new Float32Array(slope.flatMap(([x,y,z])=>[s.position.x+x*c+z*sn,s.position.y+y,s.position.z+z*c-x*sn]))];}
    else for(const box of solidBoxes(s.pieceType))add(...box);
    if(s.pieceType==='door'){const direction=s.flipped?-1:1,hinge=-direction*DW/2,r=s.open?-direction*Math.PI/2:0;add(hinge+Math.cos(r)*direction*DW/2,DH/2,-Math.sin(r)*direction*DW/2,DW-.035,DH-.03,.105,r);}
    if(s.pieceType==='shutter'){const w=WINDOW.WIDTH-.03,r=s.open?SHUTTER_OPEN:0;add(-WINDOW.WIDTH/2+Math.cos(r)*w/2,WINDOW.SILL+WINDOW.HEIGHT/2,-Math.sin(r)*w/2,w,WINDOW.HEIGHT-.04,.06,r);}
    if(s.pieceType==='hatch'){if(s.open)add(0,T+HATCH/2,-HATCH/2-.1,HATCH,HATCH,.06);else add(0,HATCH_SEAT+.005,0,HATCH-.03,.05,HATCH-.03);}
    for(const support of this.supportColumns(s)){const height=s.position.y+.025-support.ground;if(height>.05)add(support.localX,(support.ground+s.position.y+.025)/2-s.position.y,support.localZ,.16,height,.16);}
    return boxes;
  }
  private disposeGroup(group:THREE.Object3D){group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});}
  dispose(){this.setDevelopmentConstructionMaterialCandidate(null,null);this.batches.dispose();for(const parts of this.templates.values())parts?.forEach(part=>part.geometry.dispose());this.templates.clear();this.disposeGroup(this.group);this.disposeGroup(this.ghost);this.group.removeFromParent();this.ghost.removeFromParent();for(const mat of [this.wood,this.darkWood,this.stone,this.stoneTrim,this.metal,this.metalTrim,this.ghostMaterial,this.interactionMaterial])disposeMaterialTextures(mat);disposeObject3DResources(Object.values(this.authoredModels));}
}
