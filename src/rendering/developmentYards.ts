import {reflectSky} from './skyReflection';
import * as THREE from 'three';
import type {CollisionBox} from '../physics/PhysicsWorld';
import {DEVELOPMENT_NEW_YARD,DEVELOPMENT_ZONES} from '../world/developmentIsland';
import type {LandmarkSite} from '../world/landmarkSites';
import {poiName} from '../crafting/craftingGuidance';
import {addWeatherSurfaceResponse} from './materials';
import {STYLE_SAMPLES} from './materialSamples';

/** What the yards need from the world that owns them. */
export interface YardHost{
  heightAt(x:number,z:number):number;wetness:{value:number};sites:readonly LandmarkSite[];
  sign(en:string,cs:string,letter?:string):THREE.Material;own<T extends THREE.BufferGeometry>(geometry:T):T;keep(material:THREE.Material):void;
}
type Turn=readonly [yaw:number,pitch?:number,roll?:number];

/** Builds the test equipment of the Development Island: steps, slopes, gaps, logs, depth poles, material samples and the signs of all places. */
export function buildDevelopmentYards(host:YardHost):{root:THREE.Group;solids:CollisionBox[]}{
  const root=new THREE.Group(),solids:CollisionBox[]=[];root.name='Development Island yards';
  const surface=(name:string,color:number,roughness:number,metalness:number,porous=.6)=>{const material=new THREE.MeshStandardMaterial({name:`Development Island ${name}`,color,roughness,metalness});addWeatherSurfaceResponse(material,host.wetness,porous,porous*.6);if(metalness>=.3)reflectSky(material,'sample','1.-roughnessFactor*.8');host.keep(material);return material;};
  const concrete=surface('concrete',0x8d8a80,.93,0),timber=surface('timber',0x7b6142,.9,0),steel=surface('steel',0x7f8788,.42,.85,.2),paint=surface('marker paint',0xc9743f,.7,.05,.3);
  const add=(geometry:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number,turn:Turn=[0],name='Yard piece')=>{const mesh=new THREE.Mesh(host.own(geometry),material);mesh.name=name;mesh.position.set(x,y,z);mesh.rotation.set(turn[1]??0,turn[0],turn[2]??0,'YXZ');mesh.castShadow=mesh.receiveShadow=true;mesh.updateMatrixWorld(true);root.add(mesh);return mesh;};
  /** The exact shape that is drawn also stops the player and loose items. */
  const solid=(mesh:THREE.Mesh)=>{const position=mesh.geometry.getAttribute('position'),points=new Float32Array(position.count*3),v=new THREE.Vector3(),box=new THREE.Box3();for(let i=0;i<position.count;i++){v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);v.toArray(points,i*3);box.expandByPoint(v);}
    const centre=box.getCenter(new THREE.Vector3()),half=box.getSize(new THREE.Vector3()).multiplyScalar(.5);solids.push({position:{x:centre.x,y:centre.y,z:centre.z},halfExtents:{x:half.x,y:half.y,z:half.z},hulls:[points]});return mesh;};
  const block=(material:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number,turn:Turn=[0])=>solid(add(new THREE.BoxGeometry(w,h,d),material,x,y,z,turn));
  const sign=(x:number,z:number,toX:number,toZ:number,en:string,cs:string,size=1,letter?:string)=>{const y=host.heightAt(x,z),face=Math.atan2(toX-x,toZ-z),post=add(new THREE.CylinderGeometry(.05,.065,1.5*size+.4,7),timber,x,y+.75*size-.2,z,[0],'Yard sign post');post.userData.developmentTimber=true;
    add(new THREE.BoxGeometry(1.3*size,.41*size,.05),host.sign(en,cs,letter),x+Math.sin(face)*.09,y+1.42*size,z+Math.cos(face)*.09,[face],'Yard sign');};

  // E: steps, slopes, gaps and logs. The highest point of the ground under a piece carries it, so nothing floats.
  const base=host.heightAt(66,166);
  for(const [i,rise] of [.2,.35,.5].entries()){const x=46+i*5,n=6,depth=[.46,.62,.78][i]!;for(let s=0;s<n;s++){const h=rise*(s+1);block(concrete,x,base+h/2-.3,163+s*depth+(s===n-1?.9:0),2.6,h+.6,s===n-1?1.8+depth:depth+.02);}sign(x-1.7,161.4,x-1.7,155,`Steps ${Math.round(rise*100)} cm`,`Schody ${Math.round(rise*100)} cm`,.8);}
  for(const [i,degrees] of [15,30,45,60].entries()){const x=61+i*4,a=degrees*Math.PI/180,length=5;block(timber,x,base+Math.sin(a)*length/2-.12,163+Math.cos(a)*length/2,2.4,.24,length,[0,-a]);const top=base+Math.sin(a)*length;block(timber,x,top-.12,163+Math.cos(a)*length+.8,2.4,.24,1.8);for(const side of [-1,1])block(timber,x+side*1.05,(base+top)/2-.4,163+Math.cos(a)*length+1.5,.2,top-base+.4,.2);sign(x-1.6,161.4,x-1.6,155,`Slope ${degrees}°`,`Svah ${degrees}°`,.8);}
  for(const [i,gap] of [.7,.9,1.2].entries()){const x=48+i*5.2,z=177;for(const side of [-1,1])block(concrete,x+side*(gap/2+.6),base+.9,z,1.2,2.2,.5);sign(x+gap/2+.65,z-.55,x,z-8,`Gap ${gap} m`,`Mezera ${gap} m`.replace('.',','),.62);}
  block(concrete,66,base+.35,178,5,1.1,.5);block(concrete,73,base+.75,178,5,1.9,.5);sign(63,177,63,170,'Walls 0.9 and 1.7 m','Zídky 0,9 a 1,7 m',.8);
  for(const [i,[x,z,r,length,yaw]] of ([[45,155,.32,5,.3],[50,152.5,.45,4.4,1.2],[56,154,.24,4,-.4],[52,157.5,.55,3.6,.1]] as const).entries())solid(add(new THREE.CylinderGeometry(r*.9,r,length,12),timber,x,host.heightAt(x,z)+r*.86,z,[yaw,0,Math.PI/2],`Yard log ${i}`));
  sign(46,158,58,150,'Logs','Klády',.8);sign(80,157,72,150,'Big rocks','Velké skály',.8);
  // A throwing lane: a table with things to throw and a target board behind distance marks.
  block(timber,73,base+.42,153,1.8,.84,.8);for(const metres of [5,10,15])block(paint,73+metres,host.heightAt(73+metres,150.6)+.12,150.6,.12,.5,.12);block(timber,91,base+1,153,.18,2.2,2.4);sign(73,151.4,68,146,'Throw: 5, 10, 15 m','Hod: 5, 10, 15 m',.8);

  // C: poles that show how deep the sea is on the way out.
  const depths=[.5,1.2,2.5,5,9];let next=0;for(let x=92;x<200&&next<depths.length;x+=.5)if(host.heightAt(x,82)<-.12-depths[next]!){const depth=depths[next++]!,ground=host.heightAt(x,82);add(new THREE.CylinderGeometry(.06,.08,depth+2.2,8),paint,x,ground+(depth+2.2)/2-.2,82,[0],'Depth pole');add(new THREE.BoxGeometry(1,.32,.05),host.sign(`Depth ${depth} m`,`Hloubka ${String(depth).replace('.',',')} m`),x-.08,1.55,82,[-Math.PI/2],'Depth sign');}

  // D: a wall that catches the light of the fire, and a view point for the sunrise.
  const fire=host.heightAt(-116,171);block(concrete,-120,fire+1.1,171,.3,2.6,5);block(timber,-113.4,fire+1,167.4,.25,2.4,.25);block(timber,-113.4,fire+1,174.6,.25,2.4,.25);
  sign(-128,162,-120,160,'Sunrise','Východ slunce',.9);

  // G: the same shapes in every material that a style changes: metal, stone, wood, white and a mirror ball for reflections.
  const slab=host.heightAt(106,164);
  for(const [i,sample] of STYLE_SAMPLES.entries()){const x=94.5+i*3.4;block(concrete,x,slab+.3,164,1.3,1,1.3);solid(add(new THREE.SphereGeometry(.55,32,20),surface(sample.id,sample.color,sample.roughness,sample.metalness,sample.roughness>.5?.6:.1),x,slab+1.35,164,[0],`Style ${sample.id}`)).userData.materialSample={style:sample.id};
    // The name stands on the side the viewer comes from.
    add(new THREE.BoxGeometry(1.24,.39,.04),host.sign(sample.name[0],sample.name[1]),x,slab+.52,163.33,[Math.PI],'Style sample plate');}
  for(let i=0;i<5;i++)block(steel,96+i*4.6,slab+1.4,171,.18,3,.18);block(timber,105.2,slab+2.95,171,19,.16,1.6);sign(116,157,108,150,'Sunset','Západ slunce',.9);

  // H: marks at known distances from the listening point, so the ear can be checked against the eye.
  for(const metres of [5,10,20,30]){const z=150+metres,y=host.heightAt(26,z);block(paint,26,y+.35,z,.14,1,.14);sign(27.1,z,26.6,148,`${metres} m`,`${metres} m`,.6);}
  sign(22,151,26,146,'Listening point','Místo poslechu',.8);

  // M: tables for the items of v0.20 and the names of the rows behind them.
  const yard=DEVELOPMENT_NEW_YARD,tables=host.heightAt(yard.x,yard.tableZ);
  for(const x of yard.tables)block(timber,x,tables+.42,yard.tableZ,yard.tableWidth,.84,1.3);
  sign(38.4,196.4,44,188,'New and reworked items','Nové a předělané předměty',.9);sign(36,201.4,44,190,'New stations','Nové stanice',.9);
  for(const [i,[en,cs]] of ([['New pieces: wood','Nové díly: dřevo'],['New pieces: stone','Nové díly: kámen'],['New pieces: metal','Nové díly: kov'],['New pieces: armour','Nové díly: pancíř']] as const).entries())sign(33.6,yard.pieceZ[i]!-1,44,yard.pieceZ[i]!-10,en,cs,.9);

  // B: names of the columns.
  for(const [i,[en,cs]] of ([['Stone','Kámen'],['Metal ore','Kovová ruda'],['Sulphur ore','Sirná ruda'],['High quality ore','Kvalitní ruda']] as const).entries())sign(-87.2+i*7,155,-87.2+i*7,148,en,cs,.85);
  sign(-56,155.4,-56,148,'Fibre, berries, wood','Vlákno, bobule, dřevo',.85);sign(-76,176.4,-70,150,'One tree of every kind','Od každého stromu jeden',.95);
  // F and I.
  sign(49.5,43,56,52,'Pieces: wood, stone, metal','Díly: dřevo, kámen, kov',.9);sign(49.5,49,56,56,'Stations','Stanice',.9);
  for(const site of host.sites){const sea=[5,6,11].includes(site.kind),front=sea?-13:13,side=sea?5:-6.5,sin=Math.sin(site.yaw),cos=Math.cos(site.yaw),x=site.x+sin*front+cos*side,z=site.z+cos*front-sin*side;sign(x,z,x+sin*Math.sign(front)*6,z+cos*Math.sign(front)*6,poiName('en',site.kind),poiName('cs',site.kind),1.1);}
  return{root,solids};
}

/** Gives the plain pieces the textures of the stations and buildings, laid out in metres. */
export function dressDevelopmentYards(root:THREE.Object3D,pairs:Readonly<Record<'timber'|'concrete'|'steel',{albedo:THREE.Texture;nr:THREE.Texture}>>,metric:(geometry:THREE.BufferGeometry)=>THREE.BufferGeometry):void{
  const yards=root.getObjectByName('Development Island yards');if(!yards)return;
  for(const mesh of yards.children){if(!(mesh instanceof THREE.Mesh)||!(mesh.material instanceof THREE.MeshStandardMaterial))continue;const slot=(['timber','concrete','steel'] as const).find(name=>(mesh.material as THREE.MeshStandardMaterial).name===`Development Island ${name}`);if(!slot)continue;
    const material=mesh.material;if(!material.map){material.map=pairs[slot].albedo;material.normalMap=pairs[slot].nr;material.color.setScalar(slot==='timber'?1.35:1.15);material.metalness=slot==='steel'?.25:0;material.roughness=slot==='steel'?.6:.92;material.needsUpdate=true;}
    mesh.geometry=metric(mesh.geometry as THREE.BufferGeometry);}
}
/** Where the panel puts the tester down for one place: in front of the building, or behind it when it faces the sea. */
export function placeView(site:LandmarkSite):{x:number;z:number;yaw:number}{
  const sea=[5,6,11].includes(site.kind),away=sea?-15:17,x=site.x+Math.sin(site.yaw)*away,z=site.z+Math.cos(site.yaw)*away;return{x,z,yaw:Math.atan2(x-site.x,z-site.z)};
}
export const zoneTitle=(id:string,cs:boolean):string=>{const zone=DEVELOPMENT_ZONES.find(item=>item.id===id);return zone?`${zone.letter} · ${cs?zone.name.cs:zone.name.en}`:id;};
