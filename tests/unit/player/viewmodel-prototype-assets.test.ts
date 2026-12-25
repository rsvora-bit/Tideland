import {describe,expect,it} from 'vitest';
import {readViewmodelAsset} from '../../viewmodel-asset-bytes';
import manifest from '../../../src/rendering/viewmodel/assets/viewmodel-proto-manifest.json';

type GltfJson={nodes:{name?:string;children?:number[]}[];skins?:{joints:number[]}[];animations?:{name:string;channels:unknown[]}[];materials:{name:string}[];images?:unknown[];meshes:{primitives:{indices?:number;attributes:Record<string,number>}[]}[];accessors:{count:number}[]};
function readGlb(file:string):GltfJson{
  const bytes=readViewmodelAsset(file),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  expect(new TextDecoder().decode(bytes.subarray(0,4))).toBe('glTF');
  const length=view.getUint32(12,true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
}
const triangles=(gltf:GltfJson)=>gltf.meshes.flatMap(mesh=>mesh.primitives).reduce((sum,primitive)=>sum+gltf.accessors[primitive.indices!]!.count/3,0);

describe('CP03 prototype viewmodel assets',()=>{
  const arms=readGlb('fp_arms_proto.glb'),hatchet=readGlb('stone_hatchet_proto.glb');

  it('stays inside the v0.19 plan budgets (arms <= 12k, tool <= 3k triangles, no embedded images)',()=>{
    expect(triangles(arms)).toBe(manifest.assets.arms.triangles);
    expect(triangles(hatchet)).toBe(manifest.assets.stoneHatchet.triangles);
    expect(triangles(arms)).toBeLessThanOrEqual(12000);
    expect(triangles(hatchet)).toBeLessThanOrEqual(3000);
    expect(arms.images??[]).toHaveLength(0);expect(hatchet.images??[]).toHaveLength(0);
  });

  it('exports one skin with both grip sockets and every clip named in the manifest',()=>{
    expect(arms.skins).toHaveLength(1);
    const names=arms.nodes.map(node=>node.name);
    expect(names).toContain('GripR');expect(names).toContain('GripL');
    expect(arms.animations!.map(animation=>animation.name).sort()).toEqual(Object.keys(manifest.clips).sort());
    for(const animation of arms.animations!)expect(animation.channels.length).toBeGreaterThan(0);
  });

  it('uses only the TL_* material slots the runtime maps to shared Tideland materials',()=>{
    for(const material of [...arms.materials,...hatchet.materials])expect(material.name).toMatch(/^TL_/);
  });

  it('fits swing + impact + recovery inside the existing 0.62 s gather cooldown',()=>{
    const clips=manifest.clips;
    expect(clips.hatchet_swing.contactTime).toBeCloseTo(clips.hatchet_swing.duration);
    expect(clips.hatchet_swing.duration+clips.hatchet_impact.duration+clips.hatchet_recovery.duration).toBeLessThanOrEqual(.62+1e-9);
  });

  it('records provenance as original generated work',()=>{
    expect(manifest.generator).toBe('tools/viewmodel-prototype/build_fp_prototype.py');
    expect(manifest.license).toMatch(/Original Tideland work/);
    expect(manifest.status).toMatch(/not active in public builds/);
  });
});
