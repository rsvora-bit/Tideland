import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {rockGeometry,surfaceAlignedQuaternion,terrainContactOffset} from '../../../src/world/models';
import {rockInstanceTint,rockMaterialStyle} from '../../../src/world/materials';

describe('procedural rock geometry',()=>{
  it('keeps each seed deterministic while producing distinct faceted silhouettes',()=>{
    const a=rockGeometry(51),again=rockGeometry(51),b=rockGeometry(114);
    const positions=(geometry:ReturnType<typeof rockGeometry>)=>Array.from(geometry.getAttribute('position').array);
    expect(positions(a)).toEqual(positions(again));
    expect(positions(a)).not.toEqual(positions(b));
    for(const geometry of [a,again,b]){
      const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal');
      expect(position.count).toBeGreaterThan(20);
      for(let i=0;i<position.count;i++){
        expect(Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i))).toBe(true);
        expect(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))).toBeCloseTo(1,3);
      }
      geometry.dispose();
    }
  });

  it('adds subtle deterministic color variation across rock facets',()=>{
    const a=rockGeometry(51),again=rockGeometry(51),colors=a.getAttribute('color'),repeat=again.getAttribute('color');
    expect(Array.from(colors.array)).toEqual(Array.from(repeat.array));
    expect(colors.count).toBe(a.getAttribute('position').count);
    const shades=Array.from({length:colors.count},(_,i)=>colors.getX(i));
    expect(Math.max(...shades)-Math.min(...shades)).toBeGreaterThan(.08);
    expect(Math.min(...shades)).toBeGreaterThan(.7);expect(Math.max(...shades)).toBeLessThan(1.2);
    a.dispose();again.dispose();
  });

  it('sharpens only revision-6 rock normals without changing the seed shape',()=>{
    const legacy=rockGeometry(114),rev6=rockGeometry(114,true);
    try{
      expect(Array.from(rev6.getAttribute('position').array)).toEqual(Array.from(legacy.getAttribute('position').array));
      expect(Array.from(rev6.getAttribute('normal').array)).not.toEqual(Array.from(legacy.getAttribute('normal').array));
      expect(rev6.getAttribute('position').count).toBe(legacy.getAttribute('position').count);
    }finally{legacy.dispose();rev6.dispose();}
  });

  it('adds deterministic revision-6 outcrop silhouette breakup without increasing triangle count',()=>{
    const legacy=rockGeometry(114,true),revision6=rockGeometry(114,true,true),repeat=rockGeometry(114,true,true);
    try{
      expect(Array.from(revision6.getAttribute('position').array)).not.toEqual(Array.from(legacy.getAttribute('position').array));
      expect(Array.from(revision6.getAttribute('normal').array)).not.toEqual(Array.from(legacy.getAttribute('normal').array));
      expect(Array.from(revision6.getAttribute('position').array)).toEqual(Array.from(repeat.getAttribute('position').array));
      expect(revision6.getAttribute('position').count).toBe(legacy.getAttribute('position').count);
      expect((revision6.index?.count??revision6.getAttribute('position').count)).toBe(legacy.index?.count??legacy.getAttribute('position').count);
      const positions=revision6.getAttribute('position'),normals=revision6.getAttribute('normal'),indices=revision6.index,minFaceAlignment=()=>{let minimum=1;for(let triangle=0;triangle<(indices?.count??positions.count);triangle+=3){const points=[0,1,2].map(offset=>new THREE.Vector3().fromBufferAttribute(positions,indices?indices.getX(triangle+offset):triangle+offset)),face=points[1]!.clone().sub(points[0]!).cross(points[2]!.clone().sub(points[0]!)).normalize();for(let offset=0;offset<3;offset++){const normal=new THREE.Vector3().fromBufferAttribute(normals,indices?indices.getX(triangle+offset):triangle+offset).normalize();minimum=Math.min(minimum,normal.dot(face));}}return minimum;};expect(minFaceAlignment()).toBeGreaterThan(.84);
    }finally{legacy.dispose();revision6.dispose();repeat.dispose();}
  });

  it('keeps facet colors optional for legacy rock materials',()=>{
    expect(rockMaterialStyle(1)).toEqual({resourceTint:0xd5d0bf,outcropTint:0xd5d0bf,vertexColors:false});
    expect(rockMaterialStyle(5)).toEqual({resourceTint:0xd5d0bf,outcropTint:0xd5d0bf,vertexColors:false});
    expect(rockMaterialStyle(6)).toEqual({resourceTint:0x999b93,outcropTint:0xd5d0bf,vertexColors:true});
  });

  it('keeps Revision-6 biome rock tints bright enough for layered albedo and facet colors',()=>{
    const temperate=rockInstanceTint('TEMPERATE FOREST',0,0,.45),arid=rockInstanceTint('ARID',0,0,.45),alpine=rockInstanceTint('SNOW / ALPINE',0,0,.45),repeat=rockInstanceTint('TEMPERATE FOREST',0,0,.45);
    expect([temperate.r,temperate.g,temperate.b]).toEqual([repeat.r,repeat.g,repeat.b]);
    for(const color of [temperate,arid,alpine])expect(Math.min(color.r,color.g,color.b)).toBeGreaterThan(.45);
    expect(arid.r).toBeGreaterThan(arid.b);expect(alpine.b).toBeGreaterThan(alpine.r);expect(temperate.g).toBeGreaterThan(temperate.r);
  });

  it('aligns only the rendered up axis to a slope and preserves yaw around it',()=>{
    const normal=new THREE.Vector3(-.4,1,-.2).normalize();
    const quaternion=surfaceAlignedQuaternion(normal,1.17),up=new THREE.Vector3(0,1,0).applyQuaternion(quaternion);
    expect(up.dot(normal)).toBeCloseTo(1,6);
  });

  it('seats only the rendered rock mesh against a sloped terrain surface',()=>{
    const geometry=new THREE.IcosahedronGeometry(1,1),rotation=surfaceAlignedQuaternion(new THREE.Vector3(-.24,1,.16),.63),matrix=new THREE.Matrix4().compose(new THREE.Vector3(8,5,-11),rotation,new THREE.Vector3(1.7,.9,1.25)),heightAt=(x:number,z:number)=>1.2+.12*x-.08*z,offset=terrainContactOffset(geometry,matrix,heightAt,.035);
    matrix.setPosition(8,5+offset,-11);const position=geometry.getAttribute('position'),point=new THREE.Vector3();let lowest=Infinity;
    for(let i=0;i<position.count;i++){point.fromBufferAttribute(position,i).applyMatrix4(matrix);lowest=Math.min(lowest,point.y-heightAt(point.x,point.z));}
    expect(lowest).toBeCloseTo(.035,5);geometry.dispose();
  });

  it('seats every rock LOD against terrain when a lower-detail silhouette extends farther down',()=>{
    const lod0=new THREE.BoxGeometry(2,2,2),lod2=new THREE.BoxGeometry(2,2.08,2),matrix=new THREE.Matrix4(),offset=terrainContactOffset([lod0,lod2],matrix,()=>0,.035);
    expect(offset).toBeCloseTo(1.075,6);matrix.setPosition(0,offset,0);
    const lowest=(geometry:THREE.BufferGeometry)=>{const position=geometry.getAttribute('position'),point=new THREE.Vector3();let value=Infinity;for(let i=0;i<position.count;i++){point.fromBufferAttribute(position,i).applyMatrix4(matrix);value=Math.min(value,point.y);}return value;};
    expect(lowest(lod2)).toBeCloseTo(.035,6);expect(lowest(lod0)).toBeLessThan(.08);expect(lowest(lod0)).toBeGreaterThan(.03);lod0.dispose();lod2.dispose();
  });

  it('does not pull a resource mesh toward out-of-world fallback heights',()=>{
    const geometry=new THREE.IcosahedronGeometry(1,0);
    expect(terrainContactOffset(geometry,new THREE.Matrix4(),()=>-10)).toBe(0);geometry.dispose();
  });
});
