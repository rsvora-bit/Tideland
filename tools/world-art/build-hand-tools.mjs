// First-person versions of the eight tools that CP03 only had as prototypes, made from the V4 items the player also sees on the ground.
// node tools/world-art/build-hand-tools.mjs <out dir>      then tools/world-art/pack-glb.mjs public/assets/world-art/models-v4 <out dir>/held_tools_v4.glb
// Source: public/assets/world-art/models-v4/items.glb (tools/world-art/build_props.py, original). Only position and proportion change:
// every shape is moved into the space of its hand socket so that grip, head, muzzle, string and flame sit where the approved CP03 clips expect them.
// Meshes are named `<tool>__<slot>[__part]`; `arrow` and `cylinder` parts move on their own.
import fs from 'node:fs';import path from 'node:path';import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
globalThis.self=globalThis;globalThis.FileReader=class{readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend();});}};
const root=path.resolve(import.meta.dirname,'../..'),out=process.argv[2],manifest=JSON.parse(fs.readFileSync(`${root}/src/rendering/viewmodel/assets/viewmodel-proto-manifest.json`,'utf8')).assets;fs.mkdirSync(out,{recursive:true});
const file=fs.readFileSync(`${root}/public/assets/world-art/models-v4/items.glb`),loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
const items=(await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')).scene,V=a=>new THREE.Vector3(...a);items.updateMatrixWorld(true);
const parts=item=>{const list=[];items.traverse(o=>{const [name,lod,slot]=o.name.split('__');if(o.isMesh&&name===item&&lod==='lod0'){const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);for(const k of Object.keys(g.attributes)){const a=g.attributes[k],f=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++)for(let c=0;c<a.itemSize;c++)f[i*a.itemSize+c]=a.getComponent(i,c);g.setAttribute(k,new THREE.BufferAttribute(f,a.itemSize));}list.push({slot,geometry:g});}});return list;};
/** Matrix that sends the item axes x, y, z to the given socket directions, then moves. */
const map=(x,y,z,at)=>new THREE.Matrix4().makeBasis(x,y,z).setPosition(at),X=V([1,0,0]),Y=V([0,1,0]),Z=V([0,0,1]),scene=new THREE.Scene();
/** Held at arm's length the surfaces need a finer grain than on an item seen from standing height. */
const DENSITY={wood:2.6,stone:3,steel:2.4,leather:1.6,rust:2.4};
const put=(tool,slot,geometry,matrix,part='',pivot=new THREE.Vector3())=>{
  const g=geometry.clone(),fine=DENSITY[slot]??1;for(let i=0;i<g.attributes.uv.array.length;i++)g.attributes.uv.array[i]*=fine;g.applyMatrix4(matrix);if(matrix.determinant()<0){const keys=Object.values(g.attributes);for(const a of keys)for(let i=0;i<a.count;i+=3)for(let c=0;c<a.itemSize;c++){const s=a.getComponent(i+1,c);a.setComponent(i+1,c,a.getComponent(i+2,c));a.setComponent(i+2,c,s);}}
  g.translate(-pivot.x,-pivot.y,-pivot.z);const mesh=new THREE.Mesh(mergeVertices(g,1e-5),new THREE.MeshStandardMaterial({name:slot,vertexColors:true}));mesh.name=`${tool}__${slot}${part?`__${part}`:''}`;mesh.position.copy(pivot);scene.add(mesh);
};
/** Hafted tools: the haft (item x) runs up the socket's y from the butt to the top, the working edge (item z) points along socket z. */
const haft=(tool,[from,to],[butt,top],side,centre)=>{const a=(top-butt)/(to-from);for(const p of parts(tool))put(tool,p.slot,p.geometry,map(Y.clone().multiplyScalar(a),X.clone().negate(),Z.clone().multiplyScalar(side),V([centre,butt-from*a,0])));};
haft('hatchet',[-.265,.235],[-.105,.340],.93,.0205);haft('pickaxe',[-.336,.276],[-.125,.415],.84,.0205);haft('hammer',[-.196,.180],[-.112,.318],1.06,.0205);haft('spear',[-.885,.870],[-.400,1.120],1,.021);haft('torch',[-.296,.285],[-.135,.451],.86,.0355);
{ // the stone lies in the fist: fitted to the space the closed fingers leave
  const [p]=parts('rock');p.geometry.computeBoundingBox();const b=p.geometry.boundingBox,s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),m=map(Z.clone().multiplyScalar(.112/s.x),X.clone().multiplyScalar(.100/s.y),Y.clone().multiplyScalar(.104/s.z),new THREE.Vector3());m.multiply(new THREE.Matrix4().makeTranslation(-c.x,-c.y,-c.z)).premultiply(new THREE.Matrix4().makeTranslation(.0305,-.0055,.014));put('rock',p.slot,p.geometry,m);
}
{ // the stave bends towards the limb tips where the runtime string is tied; the modelled string is left out
  const top=V(manifest.huntingBow.string.top),bottom=V(manifest.huntingBow.string.bottom),side=V(manifest.huntingBow.string.side).normalize(),normal=Y.clone().cross(side).normalize(),a=(top.y-bottom.y)/1.17,brace=(top.dot(side)+bottom.dot(side))/2;
  const m=map(Y.clone().multiplyScalar(a),normal,side.clone().multiplyScalar(-brace/.128),V([0,(top.y+bottom.y)/2,0]).addScaledVector(normal,-.018));for(const p of parts('bow'))if(p.slot!=='canvas')put('bow',p.slot,p.geometry,m);
  for(const p of parts('arrow'))put('bow',p.slot,p.geometry,map(Y.clone().multiplyScalar(.80),X.clone().negate(),Z,V([.012,.351*.80,0])),'arrow');
}
{ // The revolver on the ground is too plain to be held in front of the eyes, so this one is modelled here: x = bore, y = across, z = up, metres.
  const bore=V(manifest.salvageRevolver.bore).normalize(),up=V([0,bore.z,-bore.y]),across=up.clone().cross(bore),muzzle=V(manifest.salvageRevolver.fxMuzzle),origin=muzzle.clone().addScaledVector(bore,-.222),m=map(bore,across,up,origin),I=new THREE.Matrix4();
  const lists=new Map(),add=(slot,g,tone,part='',space=m)=>{ // flat metric UVs, half-range tint, a little lighter along the top where hands polish it
    g=g.index?g.toNonIndexed():g;const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2),c=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i)),q=ax>ay&&ax>az?[p.getY(i),p.getZ(i)]:ay>az?[p.getX(i),p.getZ(i)]:[p.getX(i),p.getY(i)];uv.set(q,i*2);const w=[].concat(tone).length===3?tone:[tone,tone,tone],k=1+.18*Math.max(0,n.getZ(i))+.10*Math.sin(p.getX(i)*170+p.getZ(i)*90);c.set(w.map(v=>v*k),i*3);}
    const out=new THREE.BufferGeometry();out.setAttribute('position',p);out.setAttribute('normal',n);out.setAttribute('uv',new THREE.BufferAttribute(uv,2));out.setAttribute('color',new THREE.BufferAttribute(c,3));out.applyMatrix4(space);const key=`${slot}|${part}`;lists.set(key,[...(lists.get(key)??[]),out]);};
  const along=(r0,r1,len,x,z=0,y=0,seg=20)=>{const g=new THREE.CylinderGeometry(r1,r0,len,seg);g.rotateZ(-Math.PI/2);g.translate(x+len/2,y,z);return g;},cross=(r,len,x,z,seg=12)=>{const g=new THREE.CylinderGeometry(r,r,len,seg);g.translate(x,0,z);return g;};
  /** Outline in x and z, extruded across with a small bevel. */
  const plate=(points,width,holes=[],bevel=.0016)=>{const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,z)));for(const h of holes)shape.holes.push(new THREE.Path(h.map(([x,z])=>new THREE.Vector2(x,z))));const g=new THREE.ExtrudeGeometry(shape,{depth:width-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2});g.translate(0,0,-(width-2*bevel)/2);g.rotateX(Math.PI/2);return g;};
  const blued=.25,worn=.40,brass=[.62,.44,.20],AXIS=-.0125;
  add('steel',plate([[-.012,.012],[.058,.0135],[.066,.010],[.066,-.034],[.056,-.040],[.004,-.040],[-.016,-.030],[-.022,-.010]],.0175,[[[.010,.0072],[.010,-.0345],[.0525,-.0345],[.0525,.0072]]]),blued);
  for(const y of [-1,1])add('steel',(()=>{const g=plate([[-.013,.006],[.007,.009],[.007,-.033],[-.010,-.028]],.006);g.translate(0,y*.0095,0);return g;})(),blued*1.1); // recoil shields
  add('steel',along(.0098,.0086,.146,.064,0,0,8),blued);add('steel',along(.0086,.0094,.006,.208),worn);add('steel',along(.0062,.0062,.0012,.2132),.03); // barrel, crown and bore
  add('steel',(()=>{const g=plate([[.066,.0088],[.205,.0082],[.205,.0112],[.066,.0124]],.0055,[],.0008);return g;})(),blued*.9);add('steel',plate([[.190,.010],[.2045,.010],[.2045,.0192],[.200,.0196]],.0026,[],.0005),worn); // rib and front sight
  add('steel',along(.0048,.0048,.092,.066,-.0145,0,12),blued*1.15);add('steel',along(.0058,.0046,.010,.158,-.0145,0,12),worn);add('steel',plate([[.150,-.016],[.160,-.016],[.160,-.006],[.150,-.006]],.007,[],.0006),blued); // ejector rod
  add('rust',along(.0108,.0106,.011,.118,0),.36);add('rust',along(.0108,.0104,.008,.137,0),.30);for(const [x,z] of [[.1235,-.0112],[.141,-.0108]])add('steel',plate([[x-.004,z-.004],[x+.004,z-.004],[x+.004,z+.003],[x-.004,z+.003]],.008,[],.0008),worn); // clamps that hold the salvaged barrel
  { // drum: six flutes and chambers, turns on its own axis
    const R=.0198,shape=new THREE.Shape(),N=96;for(let i=0;i<N;i++){const t=i/N*Math.PI*2,f=Math.max(0,Math.cos(t*6))**3,r=R-.0032*f;const x=Math.cos(t)*r,y=Math.sin(t)*r;i?shape.lineTo(x,y):shape.moveTo(x,y);}
    const front=new THREE.ExtrudeGeometry(shape,{depth:.026,bevelEnabled:true,bevelThickness:.0012,bevelSize:.0012,bevelOffset:-.0012,bevelSegments:1});front.rotateY(Math.PI/2);front.rotateX(Math.PI/2);front.translate(.0242,0,AXIS);add('steel',front,blued*1.25,'cylinder');add('steel',along(R,R,.0125,.0112,AXIS,0,36),blued*1.25,'cylinder');
    for(let i=0;i<6;i++){const t=(i+.5)/6*Math.PI*2,y=Math.cos(t)*.0125,z=AXIS+Math.sin(t)*.0125;add('steel',along(.0051,.0051,.0010,.0512,z,y,14),.025,'cylinder');add('steel',along(.0056,.0056,.0012,.0102,z,y,14),brass,'cylinder');}
  }
  add('steel',plate([[-.021,-.002],[-.010,.002],[-.006,.016],[-.014,.024],[-.027,.027],[-.026,.022],[-.018,.017]],.0068,[],.0010),worn); // hammer
  { // trigger and guard
    const curve=new THREE.CatmullRomCurve3([[.050,-.039],[.052,-.056],[.040,-.067],[.020,-.066],[.006,-.054],[.000,-.038]].map(([x,z])=>V([x,0,z])));add('steel',new THREE.TubeGeometry(curve,22,.0026,8),blued*1.2);
    const trigger=new THREE.CatmullRomCurve3([[.026,-.036],[.027,-.046],[.022,-.055],[.024,-.060]].map(([x,z])=>V([x,0,z])));add('steel',new THREE.TubeGeometry(trigger,10,.0024,8),worn);
  }
  for(const [x,z] of [[.058,-.030],[.000,-.034],[.060,.004]])for(const g of [cross(.0028,.0195,x,z)])add('steel',g,worn*1.1);
  { // grip in the socket's own space: scales of dark wood on a steel strap, swelling towards the butt
    const rings=(rows,seg=22)=>{const pos=[],idx=[];rows.forEach(([y,z,w,d],j)=>{for(let i=0;i<seg;i++){const t=i/seg*Math.PI*2,c=Math.cos(t),s=Math.sin(t);pos.push(Math.sign(c)*Math.abs(c)**.8*w,y,z+Math.sign(s)*Math.abs(s)**.8*d);}if(j)for(let i=0;i<seg;i++){const a=(j-1)*seg+i,b=(j-1)*seg+(i+1)%seg,e=a+seg,f=b+seg;idx.push(a,b,e,b,f,e);}});
      for(const [j,flip] of [[0,false],[rows.length-1,true]]){const c=pos.length/3;pos.push(0,rows[j][0],rows[j][1]);for(let i=0;i<seg;i++){const a=j*seg+i,b=j*seg+(i+1)%seg;flip?idx.push(c,a,b):idx.push(c,b,a);}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);const v=new THREE.Vector3(),p=g.attributes.position,q=new THREE.Vector3(),r=new THREE.Vector3(),n=new THREE.Vector3();v.fromBufferAttribute(p,idx[0]);q.fromBufferAttribute(p,idx[1]);r.fromBufferAttribute(p,idx[2]);n.copy(q).sub(v).cross(r.sub(v));if(n.x*v.x<0)for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];g.setIndex(idx);g.computeVertexNormals();return g;};
    add('wood',rings([[.047,-.024,.0105,.014],[.030,-.021,.0135,.0175],[.005,-.018,.0140,.0175],[-.025,-.017,.0138,.0180],[-.055,-.018,.0150,.0200],[-.078,-.021,.0165,.0225],[-.088,-.022,.0150,.0205]]),.30,'',I);
    add('steel',rings([[.050,-.025,.0060,.0165],[.005,-.0185,.0058,.0196],[-.055,-.0185,.0058,.0222],[-.0885,-.0225,.0062,.0232]]),blued,'',I);add('rust',rings([[-.086,-.022,.0158,.0216],[-.0925,-.0222,.0150,.0206]]),.30,'',I);
    for(const x of [-1,1]){const g=new THREE.CylinderGeometry(.0042,.0042,.002,14);g.rotateZ(Math.PI/2);g.translate(x*.0142,-.022,-.017);add('steel',g,brass,'',I);}
  }
  const pivot=V([.030,0,AXIS]).applyMatrix4(m);for(const [key,list] of lists){const [slot,part]=key.split('|');put('salvageRevolver',slot,mergeGeometries(list),I,part,part?pivot:undefined);}
}
const glb=await new GLTFExporter().parseAsync(scene,{binary:true});fs.writeFileSync(`${out}/held_tools_v4.glb`,Buffer.from(glb));let total=0;for(const m of scene.children){const t=m.geometry.index.count/3;total+=t;console.log(m.name,t);}console.log('triangles',total);
