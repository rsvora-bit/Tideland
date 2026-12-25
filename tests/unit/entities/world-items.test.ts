import * as THREE from 'three';
import {describe,expect,it,vi} from 'vitest';
import type {DroppedItem} from '../../../src/core/types';
import {WorldItems} from '../../../src/entities/WorldItems';

const drop=(id:string,itemId:string):DroppedItem=>({id,stack:{itemId,count:1},position:{x:1,y:2,z:3}} as DroppedItem);
const models=()=>{const root=new THREE.Group();for(let lod=0;lod<3;lod++){const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial());mesh.name=`hatchet__lod${lod}__steel`;root.add(mesh);}return root;};
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));

describe('dropped items',()=>{
  it('loads the models only once something is dropped, then shows the item on the ground',async()=>{
    const load=vi.fn(async()=>models()),items=new WorldItems(new THREE.Scene(),load);items.sync([]);expect(load).not.toHaveBeenCalled();
    items.sync([drop('a','hatchet')]);const group=items.objects.get('a')!;expect(group.children).toHaveLength(2);await settle();
    expect(items.objects.get('a')).toBe(group); // the interaction keeps its object
    group.parent!.updateMatrixWorld(true);const lod=group.children[0] as THREE.LOD;expect(lod).toBeInstanceOf(THREE.LOD);expect(lod.levels).toHaveLength(3);expect(new THREE.Box3().setFromObject(lod.levels[0]!.object).min.y).toBeCloseTo(2);
    lod.traverse(object=>expect(object.userData.dropId).toBe('a'));items.sync([drop('a','hatchet'),drop('b','hatchet')]);expect(load).toHaveBeenCalledTimes(1);
  });
  it('keeps the bag for items without a model and when loading fails',async()=>{
    const items=new WorldItems(new THREE.Scene(),async()=>models());items.sync([drop('a','furnace')]);await settle();expect(items.objects.get('a')!.children).toHaveLength(2);
    const warn=vi.spyOn(console,'warn').mockImplementation(()=>undefined),broken=new WorldItems(new THREE.Scene(),async()=>{throw new Error('offline');});broken.sync([drop('a','hatchet')]);await settle();expect(broken.objects.get('a')!.children).toHaveLength(2);expect(warn).toHaveBeenCalled();warn.mockRestore();
  });
  it('ignores models that arrive after the world was closed',async()=>{const items=new WorldItems(new THREE.Scene(),async()=>models());items.sync([drop('a','hatchet')]);items.dispose();await settle();expect(items.root.parent).toBeNull();});
});
