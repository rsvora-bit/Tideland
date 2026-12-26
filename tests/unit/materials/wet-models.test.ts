import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {surfaceMaterial} from '../../../src/rendering/envArt/worldArtMaterials';

function compiled(material:THREE.Material):{fragmentShader:string;uniforms:Record<string,{value:unknown}>}{
  const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{} as Record<string,{value:unknown}>};
  material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms,{} as THREE.WebGLRenderer);return shader;
}
describe('model surfaces in the rain',()=>{
  const wet={value:1},pair={albedo:new THREE.Texture(),nr:new THREE.Texture()};
  for(const [name,textures] of [['with packed textures',pair],['without textures',null]] as const)it(`get wet ${name}`,()=>{
    const shader=compiled(surfaceMaterial('stone',textures,{gain:2,wet}));
    expect(shader.uniforms.waWet).toBe(wet);
    // Declared is not enough: the value has to change colour and roughness.
    expect(shader.fragmentShader).toMatch(/diffuseColor\.rgb\*=1\.-waWet\*/);expect(shader.fragmentShader).toMatch(/roughnessFactor=mix\(roughnessFactor,[\d.]+,waWet/);
    expect(shader.fragmentShader.indexOf('roughnessFactor=mix')).toBeGreaterThan(shader.fragmentShader.search(/float roughnessFactor|<roughnessmap_fragment>/));
  });
});
