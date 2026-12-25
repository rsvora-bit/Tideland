import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {DepthAO,depthAOProfile} from '../../../src/rendering/DepthAO';
import {postColorProfile} from '../../../src/rendering/WorldPostFX';

describe('depth AO render integration',()=>{
  it('switches reversible AO parameters without additional depth samples or allocation',()=>{
    const pass=new DepthAO(new THREE.PerspectiveCamera(75,16/9,.075,1700));
    try{
      const baseline=pass.diagnostics();pass.setProfile('high','candidate');
      expect(pass.diagnostics()).toMatchObject({samples:8,strength:.90,sampleRadius:.85,maxRadiusPixels:32,maxDarkening:.22});
      expect(pass.uniforms.candidateProfile.value).toBe(1);expect(pass.uniforms.strength.value).toBe(.90);
      pass.setProfile('ultra','candidate');expect(pass.uniforms.strength.value).toBe(1.05);
      pass.setProfile('high','original');expect(pass.diagnostics()).toEqual(baseline);expect(pass.uniforms.candidateProfile.value).toBe(0);
      expect(depthAOProfile('ultra','original').strength).toBe(.8);
      for(const q of ['high','ultra'] as const){const a=postColorProfile(q,'original'),b=postColorProfile(q,'candidate');expect(b.bloomStrength).toBeLessThan(a.bloomStrength);expect(b.bloomThreshold).toBeGreaterThan(a.bloomThreshold);expect(b.bloomRadius).toBeGreaterThan(0);}
    }finally{pass.dispose();}
  });
  it('reads the current color buffer depth after composer buffers swap',()=>{
    const camera=new THREE.PerspectiveCamera(75,16/9,.075,1700),pass=new DepthAO(camera);
    const a=new THREE.WebGLRenderTarget(16,16,{depthTexture:new THREE.DepthTexture(16,16)}),b=a.clone();
    let destination:THREE.WebGLRenderTarget|null=null;
    const renderer={setRenderTarget:(target:THREE.WebGLRenderTarget)=>destination=target,render:()=>{}} as unknown as THREE.WebGLRenderer;
    try {
      pass.render(renderer,b,a,0,false);
      expect(pass.uniforms.tDepth.value).toBe(a.depthTexture);expect(destination).toBe(b);
      pass.render(renderer,a,b,0,false);
      expect(pass.uniforms.tDepth.value).toBe(b.depthTexture);expect(destination).toBe(a);
      expect(a.depthTexture).not.toBe(b.depthTexture);
    }finally{pass.dispose();a.dispose();b.dispose();}
  });
  it('updates depth reconstruction after FOV and aspect changes without writing depth',()=>{
    const camera=new THREE.PerspectiveCamera(75,16/9,.075,1700),pass=new DepthAO(camera);
    const a=new THREE.WebGLRenderTarget(16,16),b=a.clone();
    const renderer={setRenderTarget:()=>{},render:()=>{}} as unknown as THREE.WebGLRenderer;
    try {
      pass.render(renderer,b,a,0,false);const initial=pass.uniforms.inverseProjection.value.clone();
      camera.fov=60;camera.aspect=4/3;camera.updateProjectionMatrix();pass.setSize(800,600);
      pass.render(renderer,b,a,0,false);
      expect(pass.uniforms.inverseProjection.value.equals(camera.projectionMatrixInverse)).toBe(true);
      expect(pass.uniforms.inverseProjection.value.equals(initial)).toBe(false);
      expect(pass.uniforms.resolution.value.toArray()).toEqual([800,600]);
      expect(pass.material.depthWrite).toBe(false);expect(pass.material.depthTest).toBe(false);
    }finally{pass.dispose();a.dispose();b.dispose();}
  });
});
