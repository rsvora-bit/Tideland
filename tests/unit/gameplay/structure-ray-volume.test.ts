import * as THREE from 'three';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {StructureRenderer} from '../../../src/building/StructureRenderer';
import type {Structure} from '../../../src/core/types';

beforeEach(()=>{const context=new Proxy({},{get:(_t,key)=>key==='createImageData'||key==='getImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)}):()=>({addColorStop(){}}),set:()=>true});vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})});});
afterEach(()=>vi.unstubAllGlobals());

/** Two planks with a 4 cm gap at the centre, like the V4 wood pieces. */
function gapped(piece:string,left:number,right:number):THREE.Group{
  const source=new THREE.Group();
  for(const [index,x] of [left,right].entries()){const plank=new THREE.Mesh(new THREE.BoxGeometry(.6,2.2,.05),new THREE.MeshStandardMaterial());plank.name=`${piece}_wood__lod0__plank_${index}`;plank.position.set(x,1.1,0);source.add(plank);}
  return source;
}
const structure=(pieceType:string,extra={})=>({id:'piece',pieceType,position:{x:4,y:1,z:-3},rotation:0,health:250,grade:'wood',...extra}) as unknown as Structure;
const hit=(renderer:StructureRenderer,x:number)=>{const root=renderer.objects.get('piece')!;root.updateMatrixWorld(true);return new THREE.Raycaster(new THREE.Vector3(4+x,2.2,-1.5),new THREE.Vector3(0,0,-1),0,4).intersectObject(root,true)[0]?.object.userData.structureId;};

describe('ray volume of authored structures',()=>{
  it.each([false,true])('covers plank gaps of a closed door (flipped=%s)',flipped=>{
    const renderer=new StructureRenderer(new THREE.Scene(),()=>0,{wood:gapped('door',.28,.92)});renderer.add(structure('door',{open:false,flipped}));
    for(let x=-.5;x<=.5;x+=.02)expect(hit(renderer,x),`x ${x.toFixed(2)}`).toBe('piece');
  });
  it('covers plank gaps of a wall',()=>{
    const renderer=new StructureRenderer(new THREE.Scene(),()=>0,{wood:gapped('wall',-.32,.32)});renderer.add(structure('wall'));
    for(let x=-.6;x<=.6;x+=.02)expect(hit(renderer,x),`x ${x.toFixed(2)}`).toBe('piece');
  });
  it('swings away with an open door and is never drawn',()=>{
    const renderer=new StructureRenderer(new THREE.Scene(),()=>0,{wood:gapped('door',.28,.92)});renderer.add(structure('door',{open:true}));
    expect(hit(renderer,0)).toBeUndefined();
    const volume=renderer.objects.get('piece')!.getObjectByName('Structure ray volume')!;let meshes=0;
    volume.traverse(object=>{if(object instanceof THREE.Mesh){meshes++;expect((object.material as THREE.Material).visible).toBe(false);}});expect(meshes).toBeGreaterThan(0);
  });
});
