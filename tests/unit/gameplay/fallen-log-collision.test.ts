import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {fallenLogCollision} from '../../../src/physics/collisionBounds';
import {fallenTrunkGeometry,WOOD_MIDDLE} from '../../../src/rendering/woodVisuals';
describe('fallen forest logs',()=>{
  it('are solid where the wood is drawn, for every slope, heading and size',()=>{
    const bark=fallenTrunkGeometry(WOOD_MIDDLE);bark.computeBoundingBox();const size=bark.boundingBox!.getSize(new THREE.Vector3());
    for(const pitch of [0,.3,-.38])for(const turn of [0,.9,2.4,5])for(const scale of [.72,1.34]){
      const matrix=new THREE.Matrix4().compose(new THREE.Vector3(4,9,-7),new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,turn,0,'YXZ')),new THREE.Vector3(scale,scale,scale)),box=fallenLogCollision(matrix),hull=box.hulls![0]!,back=matrix.clone().invert(),point=new THREE.Vector3(),local=new THREE.Box3();
      for(let i=0;i<hull.length;i+=3)local.expandByPoint(point.fromArray(hull,i).applyMatrix4(back));const solid=local.getSize(new THREE.Vector3());
      expect(Math.abs(solid.z-size.z)).toBeLessThan(.15);expect(solid.x).toBeGreaterThan(.36);expect(solid.x).toBeLessThan(.42);
      const drawn=new THREE.Box3().setFromBufferAttribute(bark.clone().applyMatrix4(matrix).getAttribute('position') as THREE.BufferAttribute).getCenter(new THREE.Vector3());expect(Math.hypot(drawn.x-box.position.x,drawn.z-box.position.z)).toBeLessThan(.12*scale+.05);
    }
  });
});
