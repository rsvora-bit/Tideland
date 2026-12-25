// @ts-expect-error node types are not part of the test project
import {createHash} from 'node:crypto';
// @ts-expect-error node types are not part of the test project
import {readFileSync} from 'node:fs';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {LATEST_WORLD_REVISION,type ResourceNode,type WorldRevision} from '../../../src/core/types';
import {v4TreeCollision} from '../../../src/physics/collisionBounds';
import {Environment} from '../../../src/rendering/environment';
import {createWoodsTreeAdapters,V4_TREE_ADAPTERS,WOODS_TREE_ADAPTERS} from '../../../src/rendering/envArt/v4TreeAdapters';
import {TREE,TREE_KINDS,TREE_SPACING,WOODS_ASSETS} from '../../../src/world/woods';

const SEEDS=[731942,20260719];
/** Resource nodes of the worlds that existed before revision 9, recorded from the build before it. */
const OLD_WORLDS:Readonly<Record<string,string>>={"731942/r1":"4242f16b699081b7e211","731942/r2":"78329b3cb1732767f7bd","731942/r6":"cc88030d0056f9e311ba","731942/r7":"e496f56f25dfe5cb8b2d","731942/r8":"6d85e252529e1cacc4f3","20260719/r1":"33e90ce2cdd59357faf2","20260719/r2":"0df73eba88e26ac0ac3c","20260719/r6":"ed716a112206a9397dca","20260719/r7":"fe5566902d31f31164b2","20260719/r8":"979ecf4070d818db7d5e"};
type Inside={treeBatches:{species:number;instances:{id:string;x:number;y:number;z:number;scale:number}[]}[];roadClear(x:number,z:number,margin:number):boolean;undergrowth:{x:number;z:number;scale:number;plant:string}[]};
const worlds=new Map<string,Environment>(),world=(seed:number,revision:WorldRevision)=>{const key=`${seed}/${revision}`;let env=worlds.get(key);if(!env)worlds.set(key,env=new Environment(new THREE.Scene(),seed,5,false,revision));return env;},inside=(env:Environment)=>env as unknown as Inside,trees=(env:Environment)=>env.nodes.filter(node=>node.kind==='tree');
const digest=(nodes:readonly ResourceNode[])=>{const hash=createHash('sha256');for(const n of nodes)hash.update(JSON.stringify([n.id,n.kind,n.position,n.scale,n.rotation,n.capacity]));return hash.digest('hex').slice(0,20);};

describe('woods of world revision 9',()=>{
  beforeAll(()=>{
    const pixels=(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),gradient=()=>({addColorStop(){}}),known:Record<string,unknown>={getImageData:(_x:number,_y:number,w:number,h:number)=>pixels(w,h),createImageData:pixels,createLinearGradient:gradient,createRadialGradient:gradient,createPattern:()=>null,measureText:()=>({width:20})};
    const context=new Proxy(known,{get:(target,key)=>key in target?target[key as string]:()=>{},set:(target,key,value)=>{target[key as string]=value;return true;}});
    vi.stubGlobal('document',{createElement:(tag:string)=>tag==='canvas'?{width:64,height:64,style:{},getContext:()=>context}:{style:{}}});
  });
  afterAll(()=>{for(const env of worlds.values())env.dispose();vi.unstubAllGlobals();});

  it('leaves every older world exactly as it was',()=>{
    for(const seed of SEEDS)for(const revision of [1,2,6,7,8] as const){const env=new Environment(new THREE.Scene(),seed,5,false,revision);try{expect(digest(env.nodes),`${seed} revision ${revision}`).toBe(OLD_WORLDS[`${seed}/r${revision}`]);expect(inside(env).undergrowth).toHaveLength(0);expect(inside(env).treeBatches.every(batch=>batch.species<10)).toBe(true);}finally{env.dispose();}}
  },120000);
  it('grows the same woods from the same seed',()=>{
    expect(LATEST_WORLD_REVISION).toBeGreaterThanOrEqual(9);const again=new Environment(new THREE.Scene(),SEEDS[0]!,5,false,9);try{expect(digest(again.nodes)).toBe(digest(world(SEEDS[0]!,9).nodes));}finally{again.dispose();}
    expect(digest(world(SEEDS[1]!,9).nodes)).not.toBe(digest(world(SEEDS[0]!,9).nodes));
  },60000);
  for(const seed of SEEDS)it(`${seed}: trunks keep a way between them and stay off roads, sites, water and steep ground`,()=>{
    const env=world(seed,9),all=trees(env),grid=new Map<string,ResourceNode[]>();expect(all.length).toBeGreaterThan(3200);expect(all.length).toBeLessThan(4600);expect(new Set(env.nodes.map(node=>node.id)).size).toBe(env.nodes.length);
    for(const node of all){const {x,y,z}=node.position,cx=Math.floor(x/4),cz=Math.floor(z/4);
      expect(inside(env).roadClear(x,z,4.4)).toBe(true);expect(y).toBeCloseTo(env.heightAt(x,z),5);expect(y).toBeGreaterThan(2.5);expect(env.terrain.slopeAt(x,z)).toBeLessThanOrEqual(.68);expect(Math.hypot(x-env.spawn.x,z-env.spawn.z)).toBeGreaterThan(20);
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const other of grid.get(`${cx+a},${cz+b}`)??[])expect(Math.hypot(other.position.x-x,other.position.z-z)).toBeGreaterThanOrEqual(TREE_SPACING);
      const cell=grid.get(`${cx},${cz}`);if(cell)cell.push(node);else grid.set(`${cx},${cz}`,[node]);}
  },60000);
  it('puts every kind where it belongs',()=>{
    const env=world(SEEDS[0]!,9),place=(species:number)=>inside(env).treeBatches.filter(batch=>batch.species===species).flatMap(batch=>batch.instances),biome=(t:{x:number;z:number})=>env.biomeAt(t.x,t.z);
    for(let species=TREE.ALDER;species<TREE_KINDS;species++)expect(place(species).length,WOODS_ASSETS[species]).toBeGreaterThan(8);
    const wet=[TREE.ALDER,TREE.ALDER_BUSHY,TREE.WILLOW,TREE.WILLOW_LOW].flatMap(place),marsh=inside(env).treeBatches.flatMap(b=>b.instances.map(t=>({...t,species:b.species}))).filter(t=>biome(t)==='WETLAND / MARSH');
    expect(Math.max(...wet.map(t=>t.y))).toBeLessThan(16);expect(marsh.filter(t=>t.species>=TREE.ALDER&&t.species<=TREE.WILLOW_LOW).length/marsh.length).toBeGreaterThan(.6);
    expect(Math.max(...place(TREE.DUNE_PINE).map(t=>t.y))).toBeLessThan(8);expect([TREE.ALDER,TREE.WILLOW,TREE.DUNE_PINE].flatMap(place).filter(t=>biome(t)==='SNOW / ALPINE')).toHaveLength(0);
  });
  it('closes groves and leaves glades between them',()=>{
    const dense=(revision:WorldRevision)=>{const all=trees(world(SEEDS[0]!,revision));return all.filter(a=>all.filter(b=>Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z)<12).length>=7).length/all.length;};
    expect(dense(9)).toBeGreaterThan(dense(8)*2);
    let forest=0,open=0;const env=world(SEEDS[0]!,9),all=trees(env),h=env.terrain.halfSize*.9;for(let x=-h;x<h;x+=26)for(let z=-h;z<h;z+=26){if(env.heightAt(x,z)<4||env.biomeAt(x,z)!=='TEMPERATE FOREST')continue;forest++;if(!all.some(t=>Math.hypot(t.position.x-x,t.position.z-z)<9))open++;}
    expect(open/forest).toBeGreaterThan(.2);expect(open/forest).toBeLessThan(.6);
  },60000);
  it('keeps undergrowth off roads and trunks',()=>{
    const env=world(SEEDS[0]!,9),plants=inside(env).undergrowth,all=trees(env);expect(plants.length).toBeGreaterThan(1500);for(const p of plants){expect(inside(env).roadClear(p.x,p.z,3.6)).toBe(true);expect(all.some(t=>Math.abs(t.position.x-p.x)<.5&&Math.hypot(t.position.x-p.x,t.position.z-p.z)<.5)).toBe(false);}
  },60000);
  it('has a model with three detail levels and a trunk of the drawn width for every new kind',async()=>{
    const load=async(path:string)=>{const bytes=readFileSync(`public/assets/world-art/${path}.glb`),loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);return(await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;};
    const adapters=createWoodsTreeAdapters({woods:await load('models-v5/woods'),oak:await load('models-v4/oak'),spruce:await load('models-v4/spruce')});expect(Object.keys(V4_TREE_ADAPTERS).length+Object.keys(WOODS_TREE_ADAPTERS).length).toBe(TREE_KINDS);
    for(let species=10;species<TREE_KINDS;species++){const name=WOODS_ASSETS[species]! as keyof typeof adapters,radius=v4TreeCollision({x:0,y:0,z:0},1,species).halfExtents.x;
      for(let lod=0;lod<3;lod++){const bark:THREE.Mesh[]=[];adapters[name].updateMatrixWorld(true);adapters[name].getObjectByName(`LOD${lod}`)!.traverse(o=>{if(o instanceof THREE.Mesh&&(o.material as THREE.Material).name==='bark'){(o.material as THREE.Material).side=THREE.DoubleSide;bark.push(o);}});expect(bark,name).toHaveLength(1);
        const ray=new THREE.Raycaster(),found:number[]=[];for(const y of [.6,1,1.4])for(let i=0;i<12;i++){const a=i/12*Math.PI*2;ray.set(new THREE.Vector3(Math.cos(a)*.9,y,Math.sin(a)*.9),new THREE.Vector3(-Math.cos(a),0,-Math.sin(a)));const hit=ray.intersectObject(bark[0]!)[0];if(hit)found.push(Math.hypot(hit.point.x,hit.point.z));}
        const drawn=found.sort((a,b)=>a-b)[Math.floor(found.length/2)]!;expect(Math.abs(drawn-radius),`${name} lod${lod} bark ${drawn} collider ${radius}`).toBeLessThan(.08);}}
  });
});
