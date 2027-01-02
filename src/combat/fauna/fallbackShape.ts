import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SPECIES,type WildlifeSpecies} from './species';
import type {WildlifeActor} from '../wildlife';

/** Built-in shape shown until (or unless) the model of a newer species is loaded. */
const SHAPE:Partial<Record<WildlifeSpecies,WildlifeSpecies>>={islandFox:'islandWolf',islandHare:'islandWolf',brownBear:'coastalBoar',mountainGoat:'islandDeer',polarBear:'coastalBoar',snake:'islandWolf',crocodile:'coastalBoar',chicken:'islandWolf',shark:'coastalBoar'};
/** One merged mesh per species and role, used only while or when the authored model is not there. */
export function buildFallbackShape(actor:WildlifeActor):THREE.BufferGeometry{
  const species=SHAPE[actor.species]??actor.species;
  const parts:THREE.BufferGeometry[]=[],coat=actor.archetype==='lookout'?0x635d4c:actor.archetype==='guard'?0x626a60:SPECIES[actor.species].color,bone=0xd0c2a2,dark=0x272a27;
  const add=(geometry:THREE.BufferGeometry,color:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,rotationZ=0)=>{const matrix=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,rotationZ)),new THREE.Vector3(sx,sy,sz));geometry.applyMatrix4(matrix);const base=new THREE.Color(color),position=geometry.getAttribute('position'),colors=new Float32Array(position.count*3);for(let i=0;i<position.count;i++){colors[i*3]=base.r;colors[i*3+1]=base.g;colors[i*3+2]=base.b;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);};
  const ellipsoid=(color:number,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>add(new THREE.SphereGeometry(1,16,12),color,x,y,z,sx,sy,sz);
  const tube=(points:THREE.Vector3[],radius:number,color:number)=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),8,radius,5,false),color,0,0,0,1,1,1);
  const facetedDodecahedron=()=>{const geometry=new THREE.DodecahedronGeometry(1,0);geometry.setIndex(Array.from({length:geometry.getAttribute('position').count},(_,index)=>index));return geometry;};
  if(species==='islandScavenger'){
    add(new THREE.CapsuleGeometry(.235,.34,5,10),coat,0,1.03,0,1,1,1);
    add(new THREE.SphereGeometry(.16,12,10),0x887c60,0,1.56,0,1,1,1);
    add(new THREE.CapsuleGeometry(.066,.12,3,8),0x766d58,0,1.405,0,1,1,1);
    add(new THREE.TorusGeometry(.132,.025,5,14),0x403f36,0,1.37,0,1,1,1);
    // Layered field clothing breaks up the smooth mannequin silhouette while
    // staying in the same shared, merged geometry for each scavenger role.
    add(new THREE.BoxGeometry(.32,.17,.25),0x49463c,0,.59,-.015,1,1,1);
    const collar=new THREE.TorusGeometry(.14,.035,5,12);collar.rotateX(Math.PI/2);add(collar,actor.archetype==='guard'?0x555b54:0x756449,0,1.40,0,1,1,1);
    add(new THREE.BoxGeometry(.038,.53,.052),0xb2935d,-.092,1.08,-.235,1,1,1,-.12);
    add(new THREE.BoxGeometry(.038,.53,.052),0xb2935d,.092,1.08,-.235,1,1,1,.12);
    add(new THREE.BoxGeometry(.12,.10,.025),0x76705b,0,.91,-.255,1,1,1);
    add(new THREE.BoxGeometry(.30,.29,.075),actor.archetype==='guard'?0x4b5048:0x393a34,0,1.02,-.14,1,1,1);
    add(new THREE.BoxGeometry(.29,.34,.15),actor.archetype==='guard'?0x605b4c:0x51483a,0,1.05,.19,1,1,1);
    add(new THREE.BoxGeometry(.052,.52,.035),0x6b604a,-.105,1.105,-.202,1,1,1,-.16);
    add(new THREE.BoxGeometry(.052,.52,.035),0x6b604a,.105,1.105,-.202,1,1,1,.16);
    add(new THREE.BoxGeometry(.31,.082,.04),0x302f2b,0,.82,-.204,1,1,1);
    add(new THREE.BoxGeometry(.115,.15,.075),0x75634a,-.145,1.09,-.225,1,1,1);
    add(new THREE.BoxGeometry(.115,.15,.075),0x635b47,.145,1.09,-.225,1,1,1);
    add(new THREE.BoxGeometry(.12,.035,.26),actor.archetype==='guard'?0x3f4640:0x282a27,-.13,.025,-.025,1,1,1);
    add(new THREE.BoxGeometry(.12,.035,.26),actor.archetype==='guard'?0x3f4640:0x282a27,.13,.025,-.025,1,1,1);
    const headwear=actor.archetype==='guard'?0x535e54:actor.archetype==='lookout'?0x4b5148:0x5c5545;
    add(new THREE.SphereGeometry(.18,12,8,0,Math.PI*2,0,Math.PI*.55),headwear,0,1.64,.012,1,1,1);
    add(new THREE.BoxGeometry(.34,.045,.22),headwear,0,1.625,-.075,1,1,1);
    if(actor.archetype==='guard'){
      add(new THREE.BoxGeometry(.23,.075,.028),0x46504a,0,1.565,-.149,1,1,1);
      add(new THREE.BoxGeometry(.16,.018,.012),0xa48c61,0,1.57,-.168,1,1,1);
    }else if(actor.archetype==='lookout'){
      add(new THREE.BoxGeometry(.24,.065,.032),0x343a35,0,1.585,-.148,1,1,1);
      add(new THREE.BoxGeometry(.075,.038,.012),0x879080,-.052,1.585,-.168,1,1,1);
      add(new THREE.BoxGeometry(.075,.038,.012),0x879080,.052,1.585,-.168,1,1,1);
    }else{
      add(new THREE.BoxGeometry(.23,.105,.035),0x514c40,0,1.405,-.139,1,1,1);
    }
    for(const side of [-1,1]){
      ellipsoid(actor.archetype==='guard'?0x687068:coat,side*.235,1.245,.005,.13,.145,.145);
      add(new THREE.CapsuleGeometry(.074,.40,4,8),coat,side*.34,1.00,0,1,1,1,side*-.08);
      add(new THREE.CapsuleGeometry(.058,.22,4,7),actor.archetype==='guard'?0x464c47:0x51483a,side*.35,.77,-.018,1,1,1,side*-.055);
      ellipsoid(0x343630,side*.35,.575,-.06,.068,.065,.067);
      add(new THREE.CapsuleGeometry(.09,.48,4,8),0x51483a,side*.13,.40,.015,1,1,1,side*-.025);
      add(new THREE.BoxGeometry(.18,.11,.24),dark,side*.13,.085,-.015,1,1,1);
      add(new THREE.BoxGeometry(.135,.10,.07),actor.archetype==='guard'?0x555b54:0x5f5948,side*.13,.36,-.115,1,1,1);
      add(new THREE.SphereGeometry(.032,8,6),0xc3a274,side*.066,1.58,-.137,1,1,1);
    }
    if(actor.archetype==='lookout'){
      add(new THREE.TorusGeometry(.42,.034,7,20,Math.PI*1.42),0xa77a40,.39,1.08,-.24,1,1,1);
      add(new THREE.CylinderGeometry(.012,.012,.82,5),0x30332f,.39,1.08,-.24,1,1,1);
      add(new THREE.BoxGeometry(.11,.20,.12),0x4a5149,.23,1.02,-.24,1,1,1);
    }else if(actor.archetype==='guard'){
      // Faceted shoulder and knee plates break the mannequin-like capsule
      // silhouette while staying inside the role's single merged mesh.
      add(new THREE.CylinderGeometry(1,1,1,8,1),0x73796d,0,1.055,-.235,.17,.185,.065);
      add(new THREE.BoxGeometry(.30,.075,.055),0x515950,0,.91,-.255,1,1,1);
      for(const side of [-1,1]){
        add(facetedDodecahedron(),0x7a8275,side*.245,1.30,-.045,.145,.11,.15,side*-.16);
        add(new THREE.BoxGeometry(.09,.105,.065),side<0?0x514c40:0x625a48,side*.13,.925,-.275,1,1,1);
        add(new THREE.BoxGeometry(.075,.17,.045),0x555d55,side*.13,.43,-.14,1,1,1);
        add(facetedDodecahedron(),0x747c70,side*.13,.38,-.16,.09,.09,.045,side*-.08);
      }
      add(new THREE.BoxGeometry(.06,.06,.035),0xb08a4b,0,1.19,-.297,1,1,1);
      add(new THREE.BoxGeometry(.055,.31,.09),0x3e4642,-.12,1.05,-.23,1,1,1);
      add(new THREE.BoxGeometry(.055,.31,.09),0x3e4642,.12,1.05,-.23,1,1,1);
      add(new THREE.BoxGeometry(.10,.09,.34),0x292d2c,.40,1.08,-.30,1,1,1);
      add(new THREE.BoxGeometry(.045,.05,.62),0x363a37,.40,1.08,-.66,1,1,1);
      add(new THREE.BoxGeometry(.11,.12,.18),0x454b47,.40,1.08,.02,1,1,1);
      add(new THREE.BoxGeometry(.13,.19,.17),0x514d42,.22,1.01,-.30,1,1,1);
    }
  } else if(species==='islandDeer'){
    ellipsoid(coat,0,.83,.02,.34,.40,.60);
    ellipsoid(0xc6ad8b,0,.64,.055,.235,.17,.43);
    ellipsoid(0x896b4d,0,.92,-.28,.22,.25,.27);
    const neck=new THREE.CapsuleGeometry(.125,.30,4,8);neck.rotateX(-.42);add(neck,coat,0,1.10,-.34,1,1,1);
    ellipsoid(coat,0,1.36,-.53,.15,.15,.16);
    ellipsoid(0xc6ad8b,0,1.315,-.635,.088,.061,.10);
    const muzzle=new THREE.CylinderGeometry(.035,.072,.19,8,1);muzzle.rotateX(-Math.PI/2);add(muzzle,0xb99a76,0,1.31,-.69,1,1,1);
    ellipsoid(0x29231f,0,1.31,-.786,.033,.023,.027);
    for(const side of [-1,1]){
      add(new THREE.CapsuleGeometry(.055,.48,4,7),coat,side*.17,.34,-.34,1,1,1,side*-.035);
      add(new THREE.CapsuleGeometry(.05,.42,4,7),coat,side*.17,.34,.34,1,1,1,side*.035);
      ellipsoid(0xd5c2a0,side*.17,.75,-.01,.075,.14,.37);
      ellipsoid(dark,side*.075,1.39,-.653,.018,.021,.018);
      // Broad, pointed ears and a branched rack give the stag a readable
      // outline at gameplay distance while remaining part of its one mesh.
      ellipsoid(0x8e6c4e,side*.17,1.465,-.425,.13,.045,.072);
      ellipsoid(0xc29e78,side*.18,1.47,-.438,.085,.022,.045);
      const antler=(coords:ReadonlyArray<readonly [number,number,number]>,radius:number,color:number)=>tube(coords.map(([x,y,z])=>new THREE.Vector3(side*x,y,z)),radius,color);
      antler([[.075,1.49,-.49],[.105,1.61,-.50],[.20,1.66,-.49],[.29,1.80,-.46]],.019,0x765b40);
      antler([[.105,1.61,-.50],[.10,1.74,-.49],[.12,1.86,-.47]],.014,0x806447);
      antler([[.19,1.65,-.49],[.22,1.78,-.47],[.26,1.92,-.44]],.013,0x806447);
      antler([[.275,1.77,-.46],[.34,1.82,-.44],[.365,1.90,-.42]],.012,0x927553);
      const hoof=new THREE.SphereGeometry(1,8,6);add(hoof,0x332e27,side*.17,.075,-.36,.06,.075,.085);
      const rearHoof=new THREE.SphereGeometry(1,8,6);add(rearHoof,0x332e27,side*.17,.075,.33,.06,.075,.085);
    }
    ellipsoid(coat,0,.94,.62,.09,.105,.16);ellipsoid(0xe0d0b5,0,.96,.75,.055,.065,.07);
  } else {
    const wolf=species==='islandWolf';
    // Give the two common animals distinct mass and posture while keeping one
    // shared merged mesh per species. Their gameplay capsules remain untouched.
    ellipsoid(coat,0,wolf?.69:.68,.015,wolf?.31:.39,wolf?.31:.39,wolf?.76:.66);
    ellipsoid(wolf?0x62645f:0x684b39,0,wolf?.77:.73,-.32,wolf?.27:.36,wolf?.30:.34,wolf?.32:.42);
    ellipsoid(wolf?0x77766e:0x765841,0,.70,.35,wolf?.30:.31,wolf?.32:.34,wolf?.32:.37);
    ellipsoid(coat,0,.80,-.51,wolf?.235:.30,wolf?.23:.27,wolf?.27:.34);
    ellipsoid(wolf?0xa4a096:0x80654e,0,.50,-.22,wolf?.215:.27,wolf?.15:.18,wolf?.42:.45);
    for(const x of [-.20,.20]){
      if(wolf){
        const ear=new THREE.ConeGeometry(.09,.23,7);add(ear,0x555650,x,1.075,-.49,1,1,1,x<0?-.10:.10);
        ellipsoid(0x87857c,x*.70,.83,-.595,.044,.038,.024);
        ellipsoid(dark,x*.70,.835,-.614,.018,.020,.012);
      }else{
        const outerEar=new THREE.ConeGeometry(.12,.27,7,1);add(outerEar,0x745541,x*1.18,1.02,-.48,1,.90,.58,x<0?-.42:.42);
        const innerEar=new THREE.ConeGeometry(.067,.17,7,1);add(innerEar,0x9a6b56,x*1.18,1.025,-.525,1,.88,.32,x<0?-.42:.42);
        // Eyes sit on the cheek silhouette so they remain visible from a
        // gameplay camera without bright cartoon highlights.
        ellipsoid(0x352b24,x*1.40,.81,-.626,.061,.052,.034);
        ellipsoid(0x987342,x*1.48,.816,-.646,.034,.036,.024);
        ellipsoid(0x171614,x*1.60,.818,-.665,.019,.025,.018);
        tube([
          new THREE.Vector3(x*.96,.565,-.745),
          new THREE.Vector3(x*1.10,.62,-.815),
          new THREE.Vector3(x*1.24,.745,-.855),
          new THREE.Vector3(x*1.30,.865,-.82),
        ],.034,bone);
      }
    }
    if(wolf){
      const muzzle=new THREE.CylinderGeometry(.07,.14,.28,8,1);muzzle.rotateX(-Math.PI/2);add(muzzle,0x62645f,0,.75,-.76,1,1,1);
      ellipsoid(dark,0,.75,-.92,.064,.05,.062);
      for(const x of [-.045,.045])ellipsoid(0x241f1b,x,.735,-.964,.014,.012,.008);
      ellipsoid(coat,0,.78,.66,.075,.08,.24);
      ellipsoid(0xb0aaa0,0,.48,-.43,.22,.16,.22);
    }else{
      ellipsoid(0x57473c,0,.64,-.79,.245,.145,.19);
      ellipsoid(0x302c28,0,.68,-.975,.118,.075,.052);
      // A low, weather-darkened mantle and short backward-leaning bristles
      // break up the smooth toy-like back while staying in the merged mesh.
      ellipsoid(0x725540,0,.90,-.01,.29,.105,.47);
      for(let tuft=0;tuft<8;tuft++){
        const z=-.39+tuft*.105,top=.91+.12*Math.sqrt(Math.max(.12,1-(z/.48)**2)),bristle=new THREE.ConeGeometry(.029,.13,5,1);
        bristle.rotateX(.32);add(bristle,tuft%3===0?0x594438:0x604a3c,tuft%2?-.012:.012,top+.045,z,1,1,1);
      }
      const tail=new THREE.CatmullRomCurve3([
        new THREE.Vector3(0,.82,.54),new THREE.Vector3(.025,.96,.68),
        new THREE.Vector3(.12,1.04,.78),new THREE.Vector3(.19,1.00,.82),
        new THREE.Vector3(.17,.91,.79),new THREE.Vector3(.12,.89,.73),
      ]);
      add(new THREE.TubeGeometry(tail,14,.026,5,false),0x514034,0,0,0,1,1,1);
      for(const x of [-.055,.055])ellipsoid(0x171614,x,.685,-1.018,.018,.014,.008);
      for(let tuft=0;tuft<3;tuft++){
        const bristle=new THREE.ConeGeometry(.052,.16,5);bristle.rotateX(.34);
        add(bristle,tuft===1?0x40352e:0x493b32,0,.965,.16+tuft*.17,1,1,1);
      }
    }
    for(const x of [-.23,.23])for(const z of [-.42,.42]){
      add(new THREE.CapsuleGeometry(wolf?.064:.072,wolf?.38:.29,3,6),coat,x,wolf?.28:.31,z,1,1,1);
      ellipsoid(wolf?0x4b4d49:0x574336,x,.075,z-(z<0?.035:-.01),.084,.075,.12);
    }
  }
  const geometry=mergeGeometries(parts,false);for(const part of parts)part.dispose();if(!geometry)throw new Error('Could not combine wildlife model geometry');geometry.computeBoundingSphere();return geometry;
}
