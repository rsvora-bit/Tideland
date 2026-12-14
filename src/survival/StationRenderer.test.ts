import {describe,it,expect,vi} from 'vitest';
import * as THREE from 'three';
import {StationRenderer} from './StationRenderer';
import {createStation} from './stations';

describe('StationRenderer development material families',()=>{
  it('keeps bedroll and lost-pack candidates active together and restores both after sync',()=>{
    const context={fillRect(){},beginPath(){},bezierCurveTo(){},stroke(){},ellipse(){},moveTo(){}};vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})});
    const scene=new THREE.Scene(),renderer=new StationRenderer(scene),stations=[createStation('preview-bedroll','bedroll',{x:0,y:0,z:0}),createStation('preview-lost-pack','deathbag',{x:3,y:0,z:0})];
    renderer.sync(stations);const bedroll=new THREE.MeshStandardMaterial(),lostPack=new THREE.MeshStandardMaterial();
    expect(renderer.setDevelopmentEquipmentMaterialCandidates(new Map([['bedroll',bedroll],['lost-pack',lostPack]]))).toBeGreaterThan(1);
    const materials=(id:string)=>{const found:THREE.Material[]=[];renderer.objects.get(id)!.traverse(object=>{if(object instanceof THREE.Mesh)found.push(object.material as THREE.Material);});return found;};
    expect(materials('preview-bedroll')).toContain(bedroll);expect(materials('preview-lost-pack')).toContain(lostPack);
    renderer.sync(stations);expect(materials('preview-bedroll')).toContain(bedroll);expect(materials('preview-lost-pack')).toContain(lostPack);
    renderer.setDevelopmentEquipmentMaterialCandidate(null,null);expect(materials('preview-bedroll')).not.toContain(bedroll);expect(materials('preview-lost-pack')).not.toContain(lostPack);expect(renderer.developmentEquipmentMeshCount).toBe(0);
    renderer.dispose();bedroll.dispose();lostPack.dispose();
  });
});
