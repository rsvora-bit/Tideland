import * as THREE from 'three';
import {CARGO_ORIGINS,CARGO_TYPES,type CargoOrigin,type CargoType} from '../survival/cargoMarks';

export interface CargoMark{id:string;x:number;y:number;z:number;yaw:number;type:CargoType;origin:CargoOrigin;/** Half of the size of the crate. */half:readonly [number,number,number];sealed:boolean}
const W=256,H=144,COLOR:Record<CargoType,string>={machines:'#c98a1d',electronics:'#2f6f9f',metals:'#7d858a',building:'#4f7a45',arms:'#a5382a'},CODE:Record<CargoOrigin,string>={land:'DEPOT',sea:'SEA CARGO',lab:'LAB',ship:'TIDEHAULER'};
function picture(g:CanvasRenderingContext2D,type:CargoType):void{
  g.lineWidth=7;g.lineJoin='round';g.beginPath();
  if(type==='machines'){for(let i=0;i<=16;i++){const a=i/16*Math.PI*2,r=i%2?25:33;g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.closePath();g.moveTo(11,0);g.arc(0,0,11,0,7);g.stroke();}
  else if(type==='electronics'){g.moveTo(9,-34);g.lineTo(-15,5);g.lineTo(-1,5);g.lineTo(-9,34);g.lineTo(16,-7);g.lineTo(2,-7);g.closePath();g.fill();}
  else if(type==='metals'){for(const [x,y] of [[-20,12],[20,12],[0,-14]] as const){g.moveTo(x-17,y+12);g.lineTo(x-11,y-10);g.lineTo(x+11,y-10);g.lineTo(x+17,y+12);g.closePath();}g.stroke();}
  else if(type==='building'){for(let r=0;r<3;r++)for(let c=0;c<3-(r%2);c++)g.rect(-34+c*23+(r%2)*11,-27+r*18,20,14);g.stroke();}
  else{for(const x of [-20,0,20]){g.moveTo(x-7,28);g.lineTo(x-7,-10);g.quadraticCurveTo(x-6,-26,x,-31);g.quadraticCurveTo(x+6,-26,x+7,-10);g.lineTo(x+7,28);g.closePath();}g.fill();}
}
/** One sheet with a plate for every kind of cargo and every origin, and the seal in the last row. */
function sheet():THREE.CanvasTexture{
  const canvas=document.createElement('canvas');canvas.width=W*4;canvas.height=H*6;const g=canvas.getContext('2d')!;
  CARGO_TYPES.forEach((type,row)=>CARGO_ORIGINS.forEach((origin,col)=>{g.save();g.translate(col*W,row*H);g.fillStyle='#d9d4c2';g.fillRect(6,6,W-12,H-12);g.fillStyle=COLOR[type];g.fillRect(6,6,W-12,26);g.fillRect(6,H-20,W-12,14);
    g.save();g.translate(52,76);g.strokeStyle=g.fillStyle='#22231f';picture(g,type);g.restore();g.fillStyle='#22231f';g.font='800 25px "Barlow Condensed","Arial Narrow",sans-serif';g.fillText(type.toUpperCase(),98,70,W-116);g.font='600 20px "Barlow Condensed","Arial Narrow",sans-serif';g.fillText(CODE[origin],98,98,W-116);g.font='700 18px "Barlow Condensed","Arial Narrow",sans-serif';g.fillStyle='#f4efe0';g.fillText('TIDELAND FREIGHT',16,26,W-40);
    // Worn paint: scratches and lost corners, the same for every start.
    g.globalCompositeOperation='destination-out';let s=row*31+col*7+5;const rnd=()=>{s=Math.imul(s^s>>>15,2246822519)+0x6d2b79f5|0;return(s>>>0)/4294967296;};for(let i=0;i<70;i++){g.globalAlpha=.25+rnd()*.6;g.fillRect(rnd()*W,rnd()*H,rnd()*(i%9?5:26),1+rnd()*3);}for(let i=0;i<9;i++){g.globalAlpha=.8;g.beginPath();g.arc(rnd()<.5?rnd()*24:W-rnd()*24,rnd()*H,3+rnd()*8,0,7);g.fill();}g.restore();}));
  g.save();g.translate(0,H*5);g.fillStyle='#8e1f16';g.fillRect(0,46,W,52);g.fillStyle='#f0e6d0';g.font='800 30px "Barlow Condensed","Arial Narrow",sans-serif';for(const x of [14,170])g.fillText('SEALED',x,83,76);g.fillStyle='#4c4e4d';g.beginPath();g.arc(W/2,72,34,0,7);g.fill();g.fillStyle='#8c8f8c';g.beginPath();g.arc(W/2-2,70,27,0,7);g.fill();g.strokeStyle='#4c4e4d';g.lineWidth=5;g.beginPath();g.moveTo(W/2-15,70);g.quadraticCurveTo(W/2-7,58,W/2,70);g.quadraticCurveTo(W/2+7,82,W/2+15,70);g.stroke();g.restore();
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
const MOST=48,SEEN=42;
/** Painted plates and lead seals on crates: one draw for all of them. */
export class CargoMarks{
  private readonly mesh:THREE.InstancedMesh<THREE.PlaneGeometry,THREE.MeshStandardMaterial>;private readonly cell:THREE.InstancedBufferAttribute;private marks:readonly CargoMark[]=[];private readonly last=new THREE.Vector3(1e9,0,0);private dirty=false;
  constructor(scene:THREE.Scene){
    const geometry=new THREE.PlaneGeometry(1,1);this.cell=new THREE.InstancedBufferAttribute(new Float32Array(MOST*3),3);geometry.setAttribute('cell',this.cell);const map=sheet(),material=new THREE.MeshStandardMaterial({map,roughness:.78,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    material.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 cell;').replace('#include <uv_vertex>',`#include <uv_vertex>\nvMapUv=(vec2(cell.x,5.-cell.y)+uv)/vec2(4.,6.);`);};material.customProgramCacheKey=()=>'cargo marks';
    this.mesh=new THREE.InstancedMesh(geometry,material,MOST);this.mesh.name='Cargo marks';this.mesh.count=0;this.mesh.visible=false;this.mesh.frustumCulled=false;this.mesh.receiveShadow=true;this.mesh.raycast=()=>{};scene.add(this.mesh);
  }
  set(marks:readonly CargoMark[]):void{this.marks=marks;this.dirty=true;}
  /** `rise` is how far the sea lifts a crate that swims. */
  update(eye:THREE.Vector3,rise:(id:string)=>number):void{
    const near=this.marks.filter(m=>Math.abs(m.x-eye.x)<SEEN&&Math.abs(m.z-eye.z)<SEEN&&Math.abs(m.y-eye.y)<SEEN),swims=near.some(m=>rise(m.id)!==0);if(!this.dirty&&!swims&&this.last.distanceToSquared(eye)<4)return;this.dirty=false;this.last.copy(eye);
    const base=new THREE.Matrix4(),own=new THREE.Matrix4(),turn=new THREE.Matrix4(),size=new THREE.Vector3();let n=0;const put=(x:number,y:number,z:number,yaw:number,w:number,h:number,col:number,row:number)=>{if(n>=MOST)return;own.makeTranslation(x,y,z).multiply(turn.makeRotationY(yaw)).scale(size.set(w,h,1));this.mesh.setMatrixAt(n,own.premultiply(base));this.cell.setXYZ(n++,col,row,0);};
    for(const m of near.sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z))){base.makeRotationY(m.yaw).setPosition(m.x,m.y+rise(m.id),m.z);const [x,y,z]=m.half,w=Math.min(.62,x*1.0),h=w*H/W,col=CARGO_ORIGINS.indexOf(m.origin),row=CARGO_TYPES.indexOf(m.type);
      for(const side of [0,Math.PI]){const s=side?-1:1;const left=m.origin==='ship'?0:-x*.45;put(left,y*.86,s*(z+.006),side,w*.9,h*.9,col,row);if(m.sealed)put(left,y*1.52,s*(z+.010),side,.26,.26*H/W,0,5);}}
    this.mesh.count=n;this.mesh.visible=n>0;this.mesh.instanceMatrix.needsUpdate=true;this.cell.needsUpdate=true;
  }
  get drawn():number{return this.mesh.visible?this.mesh.count:0;}
  dispose():void{this.mesh.removeFromParent();this.mesh.material.map?.dispose();this.mesh.material.dispose();this.mesh.geometry.dispose();this.mesh.dispose();}
}
