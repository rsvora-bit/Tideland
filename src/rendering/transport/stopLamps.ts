import * as THREE from 'three';
import type {UnderLamp} from './undergroundAir';

/** The burning glass below the heads of the lamps at stations and car parks: one draw, nothing by day. */
export class StopLamps{
  readonly mesh:THREE.InstancedMesh;private readonly lamps:readonly UnderLamp[];private shown='';
  constructor(lamps:readonly UnderLamp[]){
    this.lamps=lamps.filter(l=>!l.under);this.mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.075,.10,.05,12),new THREE.MeshBasicMaterial({color:new THREE.Color(1.9,1.55,1.05),name:'Station lamps'}),Math.max(1,this.lamps.length));
    this.mesh.name='Station lamps';this.mesh.count=0;this.mesh.visible=false;this.mesh.frustumCulled=false;this.mesh.raycast=()=>{};
  }
  /** `night` 0 to 1; `lit` asks the switch of a station. */
  update(night:number,lit:(stop:string)=>boolean):void{
    const on=night>.05?this.lamps.filter(l=>!l.stop||lit(l.stop)):[],key=on.map(l=>this.lamps.indexOf(l)).join();if(key===this.shown)return;this.shown=key;
    const m=new THREE.Matrix4();on.forEach((l,i)=>this.mesh.setMatrixAt(i,m.makeTranslation(l.x,l.y+.02,l.z)));this.mesh.count=on.length;this.mesh.visible=on.length>0;this.mesh.instanceMatrix.needsUpdate=true;
  }
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
