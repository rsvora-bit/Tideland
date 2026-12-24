import * as THREE from 'three';

const CELLS=48;
export interface EyeHit {point:THREE.Vector3;normal:THREE.Vector3;distance:number}
/**
 * What one eye sees of one mesh. Every ray of a search starts at the same eye, so the triangles are sorted once into a grid of
 * directions and a ray only tests the few in its own cell. A search of a hundred rays over a detailed ore costs about as much as
 * a single ordinary ray cast, which walks through all triangles.
 */
export class EyeView {
  private readonly corners:Float32Array;private readonly cells:Int32Array;private readonly starts:Int32Array;
  private readonly side=new THREE.Vector3();private readonly up=new THREE.Vector3();private readonly ahead=new THREE.Vector3();
  private readonly minU:number;private readonly minV:number;private readonly scaleU:number;private readonly scaleV:number;
  /** `reach` drops everything farther away than a tool can strike. */
  constructor(mesh:THREE.Mesh,private readonly eye:THREE.Vector3,reach:number){
    const position=mesh.geometry.getAttribute('position'),index=mesh.geometry.index,count=Math.floor((index?index.count:position.count)/3),m=mesh.matrixWorld.elements,world=new Float32Array(position.count*3);
    for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i);world[i*3]=m[0]!*x+m[4]!*y+m[8]!*z+m[12]!-eye.x;world[i*3+1]=m[1]!*x+m[5]!*y+m[9]!*z+m[13]!-eye.y;world[i*3+2]=m[2]!*x+m[6]!*y+m[10]!*z+m[14]!-eye.z;}
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();const sphere=mesh.geometry.boundingSphere!;
    this.ahead.copy(sphere.center).applyMatrix4(mesh.matrixWorld).sub(eye).normalize();this.side.crossVectors(Math.abs(this.ahead.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),this.ahead).normalize();this.up.crossVectors(this.ahead,this.side);
    // Directions on a plane before the eye. Corners beside or behind the eye have no place there: their triangle goes into every cell.
    const u=new Float32Array(position.count),v=new Float32Array(position.count),behind=new Uint8Array(position.count),{side,up,ahead}=this;let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
    for(let i=0;i<position.count;i++){const x=world[i*3]!,y=world[i*3+1]!,z=world[i*3+2]!,depth=x*ahead.x+y*ahead.y+z*ahead.z;if(depth<.05){behind[i]=1;continue;}u[i]=(x*side.x+y*side.y+z*side.z)/depth;v[i]=(x*up.x+y*up.y+z*up.z)/depth;}
    const limit=4,kept:number[]=[],boxes:number[]=[],far=reach*reach;
    for(let t=0;t<count;t++){
      const a=index?index.getX(t*3):t*3,b=index?index.getX(t*3+1):t*3+1,c=index?index.getX(t*3+2):t*3+2,A=a*3,B=b*3,C=c*3;
      const nearest=Math.min(world[A]!**2+world[A+1]!**2+world[A+2]!**2,world[B]!**2+world[B+1]!**2+world[B+2]!**2,world[C]!**2+world[C+1]!**2+world[C+2]!**2);
      // A long triangle can pass closer than its corners; its longest edge bounds by how much.
      const edge=Math.max((world[A]!-world[B]!)**2+(world[A+1]!-world[B+1]!)**2+(world[A+2]!-world[B+2]!)**2,(world[C]!-world[B]!)**2+(world[C+1]!-world[B+1]!)**2+(world[C+2]!-world[B+2]!)**2,(world[A]!-world[C]!)**2+(world[A+1]!-world[C+1]!)**2+(world[A+2]!-world[C+2]!)**2);
      if(nearest>far&&Math.sqrt(nearest)-Math.sqrt(edge)>reach)continue;
      const wide=behind[a]!+behind[b]!+behind[c]!;if(wide===3)continue;kept.push(a,b,c);
      if(wide)boxes.push(-limit,limit,-limit,limit);else boxes.push(Math.max(-limit,Math.min(u[a]!,u[b]!,u[c]!)),Math.min(limit,Math.max(u[a]!,u[b]!,u[c]!)),Math.max(-limit,Math.min(v[a]!,v[b]!,v[c]!)),Math.min(limit,Math.max(v[a]!,v[b]!,v[c]!)));
      const at=boxes.length-4;minU=Math.min(minU,boxes[at]!);maxU=Math.max(maxU,boxes[at+1]!);minV=Math.min(minV,boxes[at+2]!);maxV=Math.max(maxV,boxes[at+3]!);
    }
    this.minU=minU;this.minV=minV;this.scaleU=CELLS/Math.max(1e-6,maxU-minU);this.scaleV=CELLS/Math.max(1e-6,maxV-minV);
    const total=kept.length/3;this.corners=new Float32Array(kept.length*3);for(let i=0;i<kept.length;i++){const from=kept[i]!*3;this.corners[i*3]=world[from]!;this.corners[i*3+1]=world[from+1]!;this.corners[i*3+2]=world[from+2]!;}
    const sizes=new Int32Array(CELLS*CELLS+1),span=(t:number,visit:(cell:number)=>void)=>{const u0=this.cell(boxes[t*4]!,this.minU,this.scaleU),u1=this.cell(boxes[t*4+1]!,this.minU,this.scaleU),v0=this.cell(boxes[t*4+2]!,this.minV,this.scaleV),v1=this.cell(boxes[t*4+3]!,this.minV,this.scaleV);for(let y=v0;y<=v1;y++)for(let x=u0;x<=u1;x++)visit(y*CELLS+x);};
    for(let t=0;t<total;t++)span(t,cell=>{sizes[cell+1]!++;});for(let i=0;i<CELLS*CELLS;i++)sizes[i+1]!+=sizes[i]!;this.starts=sizes;this.cells=new Int32Array(sizes[CELLS*CELLS]!);const next=sizes.slice();for(let t=0;t<total;t++)span(t,cell=>{this.cells[next[cell]!++]=t;});
  }
  private cell(value:number,min:number,scale:number):number{return Math.max(0,Math.min(CELLS-1,Math.floor((value-min)*scale)));}
  /** Nearest front face along a direction of unit length, like a ray cast against a one-sided material. */
  cast(direction:THREE.Vector3,reach:number):EyeHit|null{
    const depth=direction.dot(this.ahead);if(depth<=1e-4||!this.cells.length)return null;const u=(direction.dot(this.side)/depth-this.minU)*this.scaleU,v=(direction.dot(this.up)/depth-this.minV)*this.scaleV;if(u<-1e-3||v<-1e-3||u>CELLS+1e-3||v>CELLS+1e-3)return null;
    const cell=Math.max(0,Math.min(CELLS-1,Math.floor(v)))*CELLS+Math.max(0,Math.min(CELLS-1,Math.floor(u))),c=this.corners,{x:dx,y:dy,z:dz}=direction;let best=reach,found=-1;
    for(let i=this.starts[cell]!;i<this.starts[cell+1]!;i++){
      const o=this.cells[i]!*9,ax=c[o]!,ay=c[o+1]!,az=c[o+2]!,ex=c[o+3]!-ax,ey=c[o+4]!-ay,ez=c[o+5]!-az,fx=c[o+6]!-ax,fy=c[o+7]!-ay,fz=c[o+8]!-az;
      const px=dy*fz-dz*fy,py=dz*fx-dx*fz,pz=dx*fy-dy*fx,det=ex*px+ey*py+ez*pz;if(det<1e-12)continue;
      const s=-(ax*px+ay*py+az*pz)/det;if(s<-1e-6||s>1+1e-6)continue;const qx=-(ay*ez-az*ey),qy=-(az*ex-ax*ez),qz=-(ax*ey-ay*ex),t=(dx*qx+dy*qy+dz*qz)/det;if(t<-1e-6||s+t>1+1e-6)continue;
      const distance=(fx*qx+fy*qy+fz*qz)/det;if(distance>0&&distance<best){best=distance;found=o;}
    }
    if(found<0)return null;const a=new THREE.Vector3().fromArray(c,found),normal=new THREE.Vector3().fromArray(c,found+3).sub(a).cross(new THREE.Vector3().fromArray(c,found+6).sub(a)).normalize();
    return{point:this.eye.clone().addScaledVector(direction,best),normal,distance:best};
  }
}
