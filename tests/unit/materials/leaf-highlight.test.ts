import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {keepAuthoredNormals} from '../../../src/rendering/envArt/v4Understory';

const compile=(material:THREE.Material)=>{const type=material instanceof THREE.MeshStandardMaterial?'physical':'lambert',shader={uniforms:{},vertexShader:THREE.ShaderLib[type].vertexShader,fragmentShader:THREE.ShaderLib[type].fragmentShader};material.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer);return shader.fragmentShader;};
describe('leaves with the crown normal on both faces',()=>{
  it('loses the highlight where the crown faces away, so a tree against the sun stays green',()=>{
    const code=compile(keepAuthoredNormals(new THREE.MeshStandardMaterial()));
    expect(code).toContain('normal=normalize(vNormal);');
    expect(code).toMatch(/leafShine=\.15\*smoothstep\(0\.,\.45,dot\(normal,normalize\(vViewPosition\)\)\)/);
    expect(code).toMatch(/specularF90\*=leafShine/);
  });
  it('leaves materials without a highlight alone',()=>expect(compile(keepAuthoredNormals(new THREE.MeshLambertMaterial()))).not.toContain('leafShine'));
});
