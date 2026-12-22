import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {sunOnScreen} from '../../../src/rendering/SunGlare';

const look=(x:number,y:number,z:number)=>{const camera=new THREE.PerspectiveCamera(60,16/9,.1,1000);camera.lookAt(x,y,z);camera.updateMatrixWorld();return camera;};
describe('sun glare',()=>{
  const sun=new THREE.Vector3(0,.3,-1).normalize();
  it('sits in the middle of the picture when the player looks straight at the sun',()=>{const at=sunOnScreen(look(0,.3,-1),sun);expect(at.x).toBeCloseTo(.5);expect(at.y).toBeCloseTo(.5);expect(at.weight).toBe(1);});
  it('follows the camera and vanishes outside the picture',()=>{const at=sunOnScreen(look(.3,.3,-1),sun);expect(at.x).toBeLessThan(.5);expect(at.weight).toBe(1);expect(sunOnScreen(look(1,.3,.1),sun).weight).toBe(0);});
  it('is off when the sun is behind the player',()=>{expect(sunOnScreen(look(0,-.3,1),sun).weight).toBe(0);});
});
