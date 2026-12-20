import {describe,expect,it} from 'vitest';
import {PerspectiveCamera} from 'three';
import {FirstPersonProjection} from '../../../src/camera/FirstPersonProjection';

describe('harvest camera feedback',()=>{
  it('adds a brief subtle FOV pulse then returns to the player setting',()=>{
    const camera=new PerspectiveCamera(),projection=new FirstPersonProjection(camera);
    projection.setBaseFov(86);projection.triggerImpact(.8);
    projection.update(.08,false,true,false);
    expect(camera.fov).toBeGreaterThan(86.3);expect(camera.fov).toBeLessThan(86.5);
    projection.update(.08,false,true,false);
    expect(camera.fov).toBe(86);
  });
  it.each([
    ['camera shake disabled',false,false],
    ['reduced motion requested',true,true],
  ])('suppresses and cancels the FOV pulse when %s',(_label,cameraShake,reducedMotion)=>{
    const camera=new PerspectiveCamera(),projection=new FirstPersonProjection(camera);
    projection.setBaseFov(86);projection.triggerImpact(1);projection.update(.04,false,cameraShake,reducedMotion);
    expect(camera.fov).toBe(86);
    projection.update(.04,false,true,false);
    expect(camera.fov).toBe(86);
  });
});
