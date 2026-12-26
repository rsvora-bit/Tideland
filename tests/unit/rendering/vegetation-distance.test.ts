import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {VEGETATION_DISTANCES,VEGETATION_REACH,vegetationDistanceFrom} from '../../../src/config/vegetationDistance';
import {DEFAULT_SETTINGS} from '../../../src/config/balance';
import {SAVE} from '../../../src/config/gameplay';
import {GRAPHICS_PRESETS} from '../../../src/ui/UI';
import {loadSettings,saveSettings} from '../../../src/save/storage';
import {PlantLevels,PlantQuarters,growthRank,plantView,type PlantView} from '../../../src/rendering/vegetationDistance';
import {COVER_PLANTS,COVER_RULES,GroundCover} from '../../../src/rendering/nature/groundCover';
import type {NatureLibrary} from '../../../src/rendering/nature/natureAssets';

afterEach(()=>vi.unstubAllGlobals());
const storage=()=>{const values=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v),removeItem:(k:string)=>values.delete(k)});return values;};
describe('vegetation distance',()=>{
  it('reaches further with every level, for grass, herbs and bushes',()=>{
    for(let i=1;i<VEGETATION_DISTANCES.length;i++)for(const kind of ['cover','meadow','shrubs'] as const)expect(VEGETATION_REACH[VEGETATION_DISTANCES[i]!][kind]).toBeGreaterThan(VEGETATION_REACH[VEGETATION_DISTANCES[i-1]!][kind]);
  });
  it('belongs to every graphics profile and survives a reload',()=>{
    storage();for(const level of VEGETATION_DISTANCES){expect(GRAPHICS_PRESETS[level].vegetationDistance).toBe(level);saveSettings({...DEFAULT_SETTINGS,vegetationDistance:level,keybinds:{...DEFAULT_SETTINGS.keybinds}});expect(loadSettings().vegetationDistance).toBe(level);}
  });
  it('gives older settings the level nearest to their number, or the one of their profile',()=>{
    const values=storage(),load=(old:object)=>{values.set(SAVE.SETTINGS_KEY,JSON.stringify(old));return loadSettings().vegetationDistance;};
    expect(load({quality:'low'})).toBe('low');expect(load({quality:'ultra'})).toBe('ultra');expect(load({quality:'high',foliageDistance:.5})).toBe('low');expect(load({quality:'high',foliageDistance:1.35})).toBe('ultra');expect(load({quality:'medium',vegetationDistance:'nonsense'})).toBe('medium');expect([.65,.8,1,1.35].map(vegetationDistanceFrom)).toEqual(['low','medium','high','ultra']);
  });
});
/** What the shader still draws of a plant: it ends between the share `thin` of the reach and the reach itself. */
const seen=(x:number,z:number,far:number,reach:number,thin:number)=>far<reach*(thin+(1-thin)*growthRank(x,z));
describe('bushes in detail levels',()=>{
  const make=(xs:number[],reach=100)=>{const root=new THREE.Group(),source=new THREE.InstancedMesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial(),xs.length);xs.forEach((x,i)=>source.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,0,0)));root.add(source);
    const range={value:reach},plants=new PlantLevels(source,[{geometry:new THREE.BufferGeometry(),until:20},{geometry:new THREE.BufferGeometry(),until:50},{geometry:new THREE.BufferGeometry(),until:Infinity}],{eye:{value:new THREE.Vector2()},reach:range,thinFrom:.7,widen:0});return{source,plants,range,counts:()=>plants.levels.map(l=>l.drawn)};};
  it('leaves no plant within the reach without a model, wherever the eye is until the next list',()=>{
    const xs=Array.from({length:110},(_,i)=>i),{plants}=make(xs);plants.update(new THREE.Vector3());
    const drawn=plants.levels.map(l=>new Set(l.meshes.flatMap(m=>Array.from({length:m.count},(_,i)=>m.instanceMatrix.array[i*16+12]))));
    for(const eye of [0,1.5,2.9])for(const x of xs){const far=Math.abs(x-eye);if(!seen(x,0,far,100,.7))continue;const wanted=far<17.2?[0]:far<20?[0,1]:far<43?[1]:far<50?[1,2]:[2];for(const level of wanted)expect(drawn[level]!.has(x),`bush at ${far} m, level ${level}`).toBe(true);}
  });
  it('follows the setting, the quality and buildings at once',()=>{
    const {source,plants,range,counts}=make([5,60,140]);plants.update(new THREE.Vector3());expect(counts()).toEqual([1,0,1]);
    range.value=250;plants.update(new THREE.Vector3());expect(counts()).toEqual([1,0,2]);source.count=1;plants.update(new THREE.Vector3());expect(counts()).toEqual([1,0,0]);
    source.visible=false;plants.update(new THREE.Vector3());expect(counts()).toEqual([0,0,0]);
  });
});
describe('plants behind the back',()=>{
  it('are left out, but never one that the camera can see before the next list',()=>{
    const view={quarters:[true,true,true,true]},p=new THREE.Vector3();let hidden=0;
    for(const aspect of [1.33,1.78,2.4])for(const fov of [60,75,95])for(const pitch of [0,.3,.8,-1.2])for(let yaw=0;yaw<6.28;yaw+=.2){
      const camera=new THREE.PerspectiveCamera(fov,aspect,.1,500);camera.position.set(2,1.7,-2);camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();plantView(camera,view);hidden+=view.quarters.filter(q=>!q).length;
      for(let a=0;a<6.28;a+=.1)for(const far of [PlantQuarters.NEAR+.1,60,200]){const x=Math.cos(a)*far,z=Math.sin(a)*far,quarter=PlantQuarters.of(x,z,far);p.set(x,0,z).project(camera);const seen=Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z>-1&&p.z<1;if(seen)expect(view.quarters[quarter-1],`fov ${fov} aspect ${aspect} pitch ${pitch} yaw ${yaw} plant ${a} ${far}`).toBe(true);}
    }
    expect(hidden).toBeGreaterThan(300);
  });
});
describe('a few plants of one kind',()=>{
  it('are drawn whenever the camera can see one of them, and rest when it cannot',()=>{
    const view:PlantView={quarters:[true,true,true,true]},p=new THREE.Vector3(),plants=new PlantQuarters(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),'one',false,false),at=new THREE.Matrix4();let hidden=0,seen=0;
    for(const aspect of [1.33,1.78,2.4])for(const fov of [60,75,95])for(const pitch of [0,.3,.8,-1.2])for(let yaw=0;yaw<6.28;yaw+=.4){
      const camera=new THREE.PerspectiveCamera(fov,aspect,.1,500);camera.position.set(2,1.7,-2);camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();plantView(camera,view);
      for(let a=0;a<6.28;a+=.15)for(const far of [1,6,40]){const x=2+Math.cos(a)*far,z=-2+Math.sin(a)*far;plants.begin([1,0,0,0,0]);plants.add(0,at.makeTranslation(x,0,z).elements,undefined,0,1);plants.end();plants.show(view);
        const inPicture=[0,.5,1,1.7,3].some(y=>{p.set(x,y,z).project(camera);return Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z>-1&&p.z<1;});if(inPicture){seen++;expect(plants.meshes[0]!.visible).toBe(true);}else if(!plants.meshes[0]!.visible)hidden++;}
    }
    expect(seen).toBeGreaterThan(1000);expect(hidden).toBeGreaterThan(5000);
  });
});
describe('herbs planned around the player',()=>{
  const cover=(seed=7)=>{const library:NatureLibrary=new Map(COVER_RULES.map(rule=>[rule.asset,[0,1,2].map(()=>[{geometry:new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3)),slot:'foliage' as const}])])),m=()=>new THREE.MeshLambertMaterial();
    return new GroundCover({heightAt:()=>12,slopeAt:()=>0,biomeAt:()=>'',climateAt:()=>({arid:0,snow:0,forest:.2,marsh:0}),free:()=>true,dryness:()=>.3},seed,library,{foliage:m(),plain:m(),moss:m(),rock:m(),sandstone:m(),bark:m()});};
  const spots=(c:GroundCover,x:number,z:number,within:number)=>{const found=new Set<string>();c.root.children.forEach(o=>{const mesh=o as THREE.InstancedMesh,asset=mesh.name.split(' ')[2]!;if(!mesh.visible||COVER_PLANTS[asset]===undefined)return;const a=mesh.instanceMatrix.array;for(let i=0;i<mesh.count;i++){const px=a[i*16+12]!,pz=a[i*16+14]!;const far=Math.hypot(px-x,pz-z);if(far<within&&far<40*(.45+.55*growthRank(px,pz)))found.add(`${asset} ${px.toFixed(2)} ${pz.toFixed(2)}`);}});return[...found].sort();};
  it('shows the same plants after a long run as after a jump to the same place',()=>{
    const ran=cover(),jumped=cover();for(const c of [ran,jumped])c.setQuality('high',.7,40);
    ran.prepare(new THREE.Vector3(0,0,0));for(let x=0;x<=40;x+=.5)ran.update(new THREE.Vector3(x,0,0),1000);for(let i=0;i<3;i++)ran.update(new THREE.Vector3(40,0,0),1000);jumped.prepare(new THREE.Vector3(40,0,0));
    const seen=spots(jumped,40,0,37);expect(seen.length).toBeGreaterThan(200);expect(spots(ran,40,0,37)).toEqual(seen);
  });
  it('never runs out of planned ground at a sprint with only a small budget',()=>{
    const c=cover();c.setQuality('high',.7,40);c.prepare(new THREE.Vector3());const whole=cover();whole.setQuality('high',.7,40);let clock=1000;vi.spyOn(performance,'now').mockImplementation(()=>clock+=.02);
    for(let t=0;t<4;t+=1/60){clock+=16;c.update(new THREE.Vector3(7.1*t,0,0));}whole.prepare(new THREE.Vector3(7.1*4,0,0));expect(spots(c,7.1*4,0,38)).toEqual(spots(whole,7.1*4,0,38));vi.restoreAllMocks();
  });
});
