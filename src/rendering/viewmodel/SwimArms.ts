import * as THREE from 'three';
import type {HandPose,SwimStroke} from './swimStroke';

/** Drives the two authored arms by the wrist: shoulder, elbow and hand follow. Works on any rig with the bone names of the hand models. */
interface Arm {side:1|-1;upper:THREE.Object3D;fore:THREE.Object3D;hand:THREE.Object3D;fingers:{bone:THREE.Object3D;rest:THREE.Quaternion;axis:THREE.Vector3;open:number}[];
  rest:{upper:THREE.Quaternion;fore:THREE.Quaternion;hand:THREE.Quaternion;shoulder:THREE.Vector3;upperDir:THREE.Vector3;foreDir:THREE.Vector3;upperLen:number;foreLen:number;basis:THREE.Quaternion;upperAt:THREE.Vector3};}
const basis=(finger:THREE.Vector3,palm:THREE.Vector3)=>{const z=finger.clone().normalize(),y=palm.clone().addScaledVector(z,-palm.dot(z)).normalize(),x=new THREE.Vector3().crossVectors(y,z);return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));};
export class SwimArms {
  private readonly arms:Arm[]=[];private readonly saved:{bone:THREE.Object3D;position:THREE.Vector3;quaternion:THREE.Quaternion}[]=[];
  /** `root` holds the arms in a calm pose at this moment; `space` is the parent whose axes are those of the hand camera. */
  constructor(root:THREE.Object3D,private readonly space:THREE.Object3D){
    space.updateWorldMatrix(true,true);const inverse=new THREE.Matrix4().copy(space.matrixWorld).invert(),spin=space.getWorldQuaternion(new THREE.Quaternion()).invert();
    const find=(name:string)=>{const bone=root.getObjectByName(name);if(!bone)throw new Error(`The arms have no bone ${name}`);return bone;};
    const at=(o:THREE.Object3D)=>o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse),turn=(o:THREE.Object3D)=>o.getWorldQuaternion(new THREE.Quaternion()).premultiply(spin);
    for(const [side,s] of [[1,'R'],[-1,'L']] as const){
      const upper=find(`UpperArm_${s}`),fore=find(`Forearm_${s}`),hand=find(`Hand_${s}`),S=at(upper),E=at(fore),W=at(hand),middle=at(find(`Middle1_${s}`)),index=at(find(`Index1_${s}`)),pinky=at(find(`Pinky1_${s}`));
      const finger=middle.clone().sub(W),across=index.clone().sub(pinky),palm=side>0?new THREE.Vector3().crossVectors(across,finger):new THREE.Vector3().crossVectors(finger,across);
      const fingers:Arm['fingers']=[];
      // Straight fingers, whatever the calm pose holds: each joint turns by the bend measured there, the last one like the one before it.
      for(const name of ['Index','Middle','Ring','Pinky','Thumb']){
        const bones=[1,2,3].map(joint=>find(`${name}${joint}_${s}`)),[a,b,c]=bones.map(at) as [THREE.Vector3,THREE.Vector3,THREE.Vector3],first=b.clone().sub(a).normalize(),second=c.clone().sub(b).normalize(),line=finger.clone().normalize();
        // Fingers keep their natural spread: only the bend towards the palm is taken out.
        const side1=across.clone().normalize();line.addScaledVector(side1,name==='Thumb'?.38:first.dot(side1)-line.dot(side1)).normalize();
        for(const [k,from,to] of [[0,first,line],[1,second,first],[2,second,first]] as const){const bone=bones[k]!,turn1=new THREE.Vector3().crossVectors(from,to),open=Math.asin(Math.min(1,turn1.length()));fingers.push({bone,rest:bone.quaternion.clone(),axis:turn1.normalize().applyQuaternion(turn(bone.parent!).invert()),open:from.dot(to)<0?Math.PI-open:open});}
      }
      this.arms.push({side,upper,fore,hand,fingers,rest:{upper:turn(upper),fore:turn(fore),hand:turn(hand),shoulder:S,upperDir:E.clone().sub(S).normalize(),foreDir:W.clone().sub(E).normalize(),upperLen:S.distanceTo(E),foreLen:E.distanceTo(W),basis:basis(finger,palm),upperAt:upper.position.clone()}});
      for(const bone of [upper,fore,hand,...fingers.map(f=>f.bone)])this.saved.push({bone,position:bone.position.clone(),quaternion:bone.quaternion.clone()});
    }
  }
  /** Gives the bones back to the clips. */
  release():void{for(const s of this.saved){s.bone.position.copy(s.position);s.bone.quaternion.copy(s.quaternion);}}
  apply(stroke:SwimStroke):void{for(const arm of this.arms)this.place(arm,stroke.hand(arm.side));}
  private readonly parentTurn=new THREE.Quaternion();private readonly spaceTurn=new THREE.Quaternion();
  /** Sets the turn of a bone given in the axes of the camera. */
  private orient(bone:THREE.Object3D,turn:THREE.Quaternion):void{bone.parent!.updateWorldMatrix(true,false);bone.parent!.getWorldQuaternion(this.parentTurn).invert();this.space.getWorldQuaternion(this.spaceTurn);bone.quaternion.copy(this.parentTurn).multiply(this.spaceTurn).multiply(turn);}
  private place(arm:Arm,pose:HandPose):void{
    const {side,rest}=arm,wrist=new THREE.Vector3(pose.x*side,pose.y,pose.z),shoulder=rest.shoulder.clone(),reach=(rest.upperLen+rest.foreLen)*.985;
    // The shoulder goes along with a long reach, as it does in a real stroke.
    const line=wrist.clone().sub(shoulder),far=line.length();if(far>reach)shoulder.addScaledVector(line.normalize(),far-reach);
    const d=Math.max(.05,Math.min(reach,shoulder.distanceTo(wrist))),along=wrist.clone().sub(shoulder).normalize(),cos=THREE.MathUtils.clamp((rest.upperLen**2+d*d-rest.foreLen**2)/(2*rest.upperLen*d),-1,1);
    // Elbow out and down, higher while the arm swings forward over the water.
    const hint=new THREE.Vector3(side*.75,-.65+Math.max(0,pose.x-.24)*4,.1);hint.addScaledVector(along,-hint.dot(along)).normalize();
    const elbow=shoulder.clone().addScaledVector(along,rest.upperLen*cos).addScaledVector(hint,rest.upperLen*Math.sqrt(1-cos*cos));
    arm.upper.parent!.updateWorldMatrix(true,false);arm.upper.position.copy(shoulder);this.space.localToWorld(arm.upper.position);arm.upper.parent!.worldToLocal(arm.upper.position);
    const upperTurn=new THREE.Quaternion().setFromUnitVectors(rest.upperDir,elbow.clone().sub(shoulder).normalize()).multiply(rest.upper);this.orient(arm.upper,upperTurn);
    const finger=new THREE.Vector3(pose.fx*side,pose.fy,pose.fz),palm=new THREE.Vector3(pose.px*side,pose.py,pose.pz),handTurn=basis(finger,palm).multiply(rest.basis.clone().invert()).multiply(rest.hand);
    // Half of the turn of the hand already happens in the forearm, so the wrist does not wring.
    const foreDir=wrist.clone().sub(elbow).normalize(),fore=new THREE.Quaternion().setFromUnitVectors(rest.foreDir,foreDir).multiply(rest.fore),wanted=handTurn.clone().multiply(rest.hand.clone().invert()).multiply(rest.fore),twist=wanted.multiply(fore.clone().invert()),share=2*Math.atan2(twist.x*foreDir.x+twist.y*foreDir.y+twist.z*foreDir.z,twist.w),half=Math.atan2(Math.sin(share),Math.cos(share))*.5;
    fore.premultiply(new THREE.Quaternion().setFromAxisAngle(foreDir,half));this.orient(arm.fore,fore);this.orient(arm.hand,handTurn);
    for(const f of arm.fingers)f.bone.quaternion.setFromAxisAngle(f.axis,f.open*(.98-pose.curl*1.7)).multiply(f.rest);
  }
}
