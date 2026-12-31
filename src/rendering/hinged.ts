import * as THREE from 'three';

/** Where the lid of a chest or crate begins, in the space of its model: metres, front towards +Z. */
export interface HingeRule {/** Height of the seam. */cut:number;/** Back edge the lid turns on: height and depth. */hinge:readonly [number,number];/** Radians it opens. */swing:number;/** Parts of these surfaces above this height go with the lid, though they hang over the seam. */cloth?:number;/** Lies tilted in the ground: turns the model upright first. */upright?:THREE.Matrix4;/** Shows a dark inside at this height where the model is a solid block: height, half width, half depth. */inside?:readonly [number,number,number];/** A cabinet: these front panels slide out instead of a lid. Low edge, high edge and metres. */drawers?:readonly (readonly [number,number,number])[];/** Half width and front of the cabinet. */front?:readonly [number,number]}
const SUNK=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.10,0,.13,'ZYX')).setPosition(0,.06,0).multiply(new THREE.Matrix4().makeTranslation(0,-.10,0)).invert();
export const HINGES:Readonly<Record<string,HingeRule>>={
  storage:{cut:.640,hinge:[.65,-.42],swing:1.75},loot:{cut:.752,hinge:[.755,-.40],swing:1.8},secureCache:{cut:.632,hinge:[.64,-.43],swing:1.35,inside:[.634,.50,.38]},largeStorage:{cut:.846,hinge:[.85,-.51],swing:1.65},
  supplyCrate:{cut:.768,hinge:[.77,-.40],swing:1.75,cloth:.485},medicalCase:{cut:.206,hinge:[.212,-.20],swing:1.7,inside:[.2145,.30,.17]},sunkenChest:{cut:.428,hinge:[.43,-.28],swing:1.2,upright:SUNK},
  toolChest:{cut:9,hinge:[0,0],swing:0,drawers:[[.135,.285,.05],[.415,.51,.16],[.60,.665,.25]],front:[.37,.24]},
};
const tri=new THREE.Vector3(),corner=new THREE.Vector3();
/** Parts the triangles of one surface by a rule; both halves share the vertex data. */
function split(geometry:THREE.BufferGeometry,belongs:(centre:THREE.Vector3)=>boolean):[THREE.BufferGeometry|null,THREE.BufferGeometry|null]{
  const position=geometry.getAttribute('position'),index=geometry.index,count=index?index.count:position.count,inside:number[]=[],rest:number[]=[];
  for(let i=0;i<count;i+=3){tri.set(0,0,0);const own=[0,1,2].map(k=>index?index.getX(i+k):i+k);for(const v of own)tri.add(corner.fromBufferAttribute(position,v));(belongs(tri.multiplyScalar(1/3))?inside:rest).push(...own);}
  const make=(list:number[])=>{if(!list.length)return null;const g=new THREE.BufferGeometry();for(const [name,a] of Object.entries(geometry.attributes))g.setAttribute(name,a.clone());g.setIndex(list);return g;};return [make(inside),make(rest)];
}
export interface HingedPart{geometry:THREE.BufferGeometry;material:THREE.Material;slot:string;shadow:boolean}
/** The dark inside of trays and solid blocks. */
export const EMPTY=new THREE.MeshStandardMaterial({name:'empty inside',color:0x15120e,roughness:1});
/** One chest with a lid, or a cabinet with drawers, that opens. Built from the model that stands there and thrown away once it is shut. */
export class Hinged{
  readonly group=new THREE.Group();private readonly movers:{object:THREE.Object3D;turn:number;slide:number}[]=[];private readonly geometries:THREE.BufferGeometry[]=[];private at=0;goal=1;
  constructor(parts:readonly HingedPart[],private readonly rule:HingeRule){
    this.group.name='Opened chest';const mesh=(g:THREE.BufferGeometry,p:Pick<HingedPart,'material'|'shadow'>,to:THREE.Object3D)=>{const m=new THREE.Mesh(g,p.material);m.castShadow=p.shadow;m.receiveShadow=true;m.raycast=()=>{};to.add(m);this.geometries.push(g);};
    if(rule.drawers){
      const [w,front]=rule.front!;let left=parts.map(p=>({...p,geometry:p.geometry}));const owned:THREE.BufferGeometry[]=[];
      for(const [low,high,out] of rule.drawers){const drawer=new THREE.Group();this.group.add(drawer);this.movers.push({object:drawer,turn:0,slide:out});
        left=left.flatMap(p=>{const [own,rest]=split(p.geometry,c=>c.z>front+.002&&c.y>low&&c.y<high&&Math.abs(c.x)<w+.03);if(own)mesh(own,p,drawer);if(rest)owned.push(rest);return rest?[{...p,geometry:rest}]:[];});
        const h=high-low-.03,tray=(x:number,y:number,z:number,sx:number,sy:number,sz:number)=>mesh(new THREE.BoxGeometry(sx,sy,sz).translate(x,y,z),{material:EMPTY,shadow:false},drawer),z=front-out/2;tray(0,low+.01,z,w*2,.006,out);for(const s of [-1,1])tray(s*w,low+h*.4,z,.008,h*.8,out);}
      for(const p of left)mesh(p.geometry,p,this.group);for(const g of owned)if(!left.some(p=>p.geometry===g))g.dispose();
    }else{
      // The lid turns about its back edge; a chest that lies tilted turns in its own frame.
      const frame=new THREE.Group(),lid=new THREE.Group();if(rule.upright)frame.applyMatrix4(rule.upright.clone().invert());lid.position.set(0,rule.hinge[0],rule.hinge[1]);frame.add(lid);this.group.add(frame);this.movers.push({object:lid,turn:-rule.swing,slide:0});
      const up=new THREE.Vector3(),shift=new THREE.Matrix4().makeTranslation(0,-rule.hinge[0],-rule.hinge[1]);if(rule.upright)shift.multiply(rule.upright);
      for(const p of parts){const [own,rest]=split(p.geometry,c=>{up.copy(c);if(rule.upright)up.applyMatrix4(rule.upright);return up.y>(rule.cloth!==undefined&&p.slot==='canvas'?rule.cloth:rule.cut);});if(own)mesh(own.applyMatrix4(shift),p,lid);if(rest)mesh(rest,p,this.group);}
      if(rule.inside){const [y,x,z]=rule.inside;mesh(new THREE.PlaneGeometry(x*2,z*2).rotateX(-Math.PI/2).translate(0,y,0),{material:EMPTY,shadow:false},this.group);}
    }
    this.pose();
  }
  /** 0 shut, 1 open. */
  get amount():number{return this.at;}
  /** Moves towards its goal; `instant` for a world that was left open. Returns true while something moves. */
  update(dt:number,instant=false):boolean{if(this.at===this.goal)return false;this.at=instant?this.goal:this.goal>this.at?Math.min(this.goal,this.at+dt/.34):Math.max(this.goal,this.at-dt/.26);this.pose();return true;}
  private pose():void{const t=this.at,k=t*t*(3-2*t);for(const m of this.movers){if(m.turn)m.object.rotation.x=m.turn*k;if(m.slide)m.object.position.z=m.slide*k;}}
  dispose():void{this.group.removeFromParent();for(const g of this.geometries)g.dispose();}
}
/** Meshes below a placed model as parts, in the space of `root`. */
export function partsOf(root:THREE.Object3D,model:THREE.Object3D):{parts:HingedPart[];dispose():void}{
  root.updateWorldMatrix(true,true);const inverse=root.matrixWorld.clone().invert(),parts:HingedPart[]=[];
  model.traverse(o=>{if(!(o instanceof THREE.Mesh)||Array.isArray(o.material))return;const geometry=unpacked(o.geometry as THREE.BufferGeometry).applyMatrix4(inverse.clone().multiply(o.matrixWorld));parts.push({geometry,material:o.material as THREE.Material,slot:o.name.split('__')[2]??'',shadow:o.castShadow});});
  return {parts,dispose:()=>{for(const p of parts)p.geometry.dispose();}};
}
/** Packed vertex data as plain floats, so it can be moved. */
export function unpacked(source:THREE.BufferGeometry):THREE.BufferGeometry{const out=new THREE.BufferGeometry();for(const [name,a] of Object.entries(source.attributes)){const n=a.itemSize,data=new Float32Array(a.count*n);for(let i=0;i<a.count;i++)for(let c=0;c<n;c++)data[i*n+c]=a.getComponent(i,c);out.setAttribute(name,new THREE.BufferAttribute(data,n));}if(source.index)out.setIndex(source.index.clone());return out;}
