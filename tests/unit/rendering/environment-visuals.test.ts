import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {fernGeometry,forestShrubGeometry,twigGeometry,fallenLogGeometry,seaweedGeometry,reedGeometry,marshPoolGeometry,surfaceAlignedQuaternion,terrainContactOffset} from '../../../src/world/models';
import {Atmosphere} from '../../../src/world/atmosphere';
import {naturalWeatherKind,Weather,rainStreakLength,stormLightningRoll,WEATHER} from '../../../src/survival/Weather';
import {mountainLayer} from '../../../src/world/horizon';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {ensureProgression} from '../../../src/survival/progression';
import {stoneWeatherShader} from '../../../src/world/materials';

describe('environment visual building blocks',()=>{
  it('makes revision-6 stone surfaces gradually darker and smoother in rain',()=>{
    const rev6=stoneWeatherShader(true),legacy=stoneWeatherShader(false);
    expect(rev6.diffuse).toContain('surfaceWetness*1.');expect(rev6.diffuse).toContain('mix(1.,.78');expect(rev6.roughness).toContain(',.56,');
    expect(legacy.diffuse).toContain('surfaceWetness*0.');expect(rev6.uniform).toBe('uniform float surfaceWetness;');
  });

  it('builds non-empty low-cost understory and coast geometry',()=>{
    for(const geometry of [fernGeometry(),twigGeometry(),seaweedGeometry(),reedGeometry()]){expect(geometry.getAttribute('position').count).toBeGreaterThan(20);expect(Array.from(geometry.getAttribute('position').array).every(Number.isFinite)).toBe(true);geometry.dispose();}
  });

  it('keeps the shared marsh reed tuft low-poly while retaining its tall clustered silhouette',()=>{
    const reeds=reedGeometry();
    try{reeds.computeBoundingBox();expect(reeds.index!.count/3).toBeLessThanOrEqual(180);expect(reeds.boundingBox!.getSize(new THREE.Vector3()).y).toBeGreaterThan(1.25);expect(reeds.boundingBox!.getSize(new THREE.Vector3()).x).toBeGreaterThan(.55);}
    finally{reeds.dispose();}
  });

  it('keeps fuller revision-6 ferns broad while removing redundant leaf tessellation',()=>{
    const legacy=fernGeometry(),fuller=fernGeometry(true);
    try{legacy.computeBoundingBox();fuller.computeBoundingBox();const legacySize=legacy.boundingBox!.getSize(new THREE.Vector3()),fullerSize=fuller.boundingBox!.getSize(new THREE.Vector3());expect(Math.hypot(fullerSize.x,fullerSize.z)).toBeGreaterThan(Math.hypot(legacySize.x,legacySize.z)*1.1);expect(fullerSize.y).toBeGreaterThan(legacySize.y*1.1);expect(fuller.index!.count).toBe(legacy.index!.count*.25);expect(Array.from(fuller.getAttribute('position').array).every(Number.isFinite)).toBe(true);}
    finally{legacy.dispose();fuller.dispose();}
  });

  it('builds a solid shared shrub silhouette within a small triangle budget',()=>{
    const shrub=forestShrubGeometry();
    try{
      const positions=shrub.getAttribute('position');
      expect(positions.count/3).toBeLessThanOrEqual(147);
      expect(Array.from(positions.array).every(Number.isFinite)).toBe(true);
      shrub.computeBoundingBox();
      expect(shrub.boundingBox!.min.y).toBeGreaterThan(.04);
      expect(shrub.boundingBox!.getSize(new THREE.Vector3()).y).toBeGreaterThan(.35);
      expect(shrub.boundingBox!.getSize(new THREE.Vector3()).x).toBeGreaterThan(.65);
    }finally{shrub.dispose();}
  });

  it('builds a stable low-cost fallen log with broken branch stubs',()=>{
    const log=fallenLogGeometry();
    try{
      const positions=log.getAttribute('position');log.computeBoundingBox();
      expect(log.index!.count/3).toBeLessThanOrEqual(180);
      expect(log.boundingBox!.getSize(new THREE.Vector3()).z).toBeGreaterThan(2.3);
      expect(log.boundingBox!.getSize(new THREE.Vector3()).y).toBeGreaterThan(.4);
      expect(Array.from(positions.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(log.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
    }finally{log.dispose();}
  });

  it('seats tilted fallen logs against the sampled curved terrain instead of using a fixed lift',()=>{
    const log=fallenLogGeometry(),heightAt=(x:number,z:number)=>1.7+Math.sin(x*.17)*.34+Math.cos(z*.21)*.22,position=new THREE.Vector3(8,heightAt(8,-5),-5),gradeX=(heightAt(9.5,-5)-heightAt(6.5,-5))/3,gradeZ=(heightAt(8,-3.5)-heightAt(8,-6.5))/3,normal=new THREE.Vector3(-gradeX,1,-gradeZ).normalize(),transform=new THREE.Matrix4().compose(position,surfaceAlignedQuaternion(normal,1.23),new THREE.Vector3(.86,.86,.86));
    try{const correction=terrainContactOffset(log,transform,heightAt,.025),elements=transform.elements;transform.setPosition(elements[12]!,elements[13]!+correction,elements[14]!);const vertices=log.getAttribute('position'),point=new THREE.Vector3();let clearance=Infinity;for(let i=0;i<vertices.count;i++){point.fromBufferAttribute(vertices,i).applyMatrix4(transform);clearance=Math.min(clearance,point.y-heightAt(point.x,point.z));}expect(clearance).toBeCloseTo(.025,4);}
    finally{log.dispose();}
  });

  it('builds a deterministic shallow marsh bowl with a silty vertex-color edge',()=>{
    const a=marshPoolGeometry(88217),b=marshPoolGeometry(88217),other=marshPoolGeometry(88218);
    try{
      const positions=a.getAttribute('position'),colors=a.getAttribute('color'),normals=a.getAttribute('normal');
      expect(a.index!.count/3).toBe(600);expect(positions.count).toBe(321);expect(colors.count).toBe(positions.count);
      expect(Array.from(positions.array)).toEqual(Array.from(b.getAttribute('position').array));expect(Array.from(colors.array)).toEqual(Array.from(b.getAttribute('color').array));
      expect(Array.from(positions.array)).not.toEqual(Array.from(other.getAttribute('position').array));
      expect(colors.getX(0)+colors.getY(0)+colors.getZ(0)).toBeGreaterThan(.35);
      expect(Array.from(positions.array).every(Number.isFinite)&&Array.from(normals.array).every(Number.isFinite)).toBe(true);
      expect(Math.min(...Array.from({length:positions.count},(_,i)=>positions.getY(i)))).toBeCloseTo(-.029,3);
      expect(Math.max(...Array.from({length:positions.count},(_,i)=>positions.getY(i)))).toBeLessThanOrEqual(.002);
      expect(colors.getX(0)).not.toBeCloseTo(colors.getX(positions.count-1),2);
      const ringColor=(ring:number)=>{const start=1+ring*40,mean=[0,0,0];for(let i=0;i<40;i++)for(let channel=0;channel<3;channel++)mean[channel]!+=colors.getComponent(start+i,channel)/40;return new THREE.Color().setRGB(mean[0]!,mean[1]!,mean[2]!);};
      for(let ring=0;ring<7;ring++){const current=ringColor(ring),next=ringColor(ring+1);expect(Math.hypot(current.r-next.r,current.g-next.g,current.b-next.b)).toBeLessThan(.18);}
      const center=new THREE.Color().setRGB(colors.getX(0),colors.getY(0),colors.getZ(0)),waterEdge=ringColor(2),siltEdge=ringColor(5),distance=(color:THREE.Color)=>Math.hypot(color.r-center.r,color.g-center.g,color.b-center.b);
      expect(distance(waterEdge)).toBeLessThan(distance(siltEdge));
    }finally{a.dispose();b.dispose();other.dispose();}
  });

  it('keeps distant mountain silhouettes deterministic, irregular and low-cost',()=>{
    const a=mountainLayer(731942,1,true),b=mountainLayer(731942,1,true),c=mountainLayer(731943,1,true),rev4=mountainLayer(731942,1,true,4),rev5=mountainLayer(731942,1,true,5),rev6=mountainLayer(731942,1,true,6),rev6b=mountainLayer(731942,1,true,6);
    try {
      expect(Array.from(a.getAttribute('position').array)).toEqual(Array.from(b.getAttribute('position').array));
      expect(Array.from(a.getAttribute('position').array)).not.toEqual(Array.from(c.getAttribute('position').array));
      expect(Array.from(a.getAttribute('position').array)).toEqual(Array.from(rev4.getAttribute('position').array));expect(Array.from(a.getAttribute('position').array)).toEqual(Array.from(rev5.getAttribute('position').array));
      expect(Array.from(a.getAttribute('color').array)).toEqual(Array.from(rev5.getAttribute('color').array));
      expect(a.index!.count/3).toBe(5184);expect(a.boundingBox).toBeNull();a.computeBoundingBox();
      expect(a.boundingBox!.max.y).toBeGreaterThan(260);expect(a.boundingBox!.getSize(new THREE.Vector3()).y).toBeGreaterThan(260);expect(a.boundingSphere!.radius).toBeLessThan(1800);
      expect(rev6.index!.count).toBe(a.index!.count);expect(Array.from(rev6.getAttribute('position').array)).toEqual(Array.from(rev6b.getAttribute('position').array));expect(Array.from(rev6.getAttribute('position').array)).not.toEqual(Array.from(a.getAttribute('position').array));rev6.computeBoundingBox();rev6.computeBoundingSphere();expect(rev6.boundingBox!.max.y).toBeGreaterThan(a.boundingBox!.max.y*1.08);expect(rev6.boundingSphere!.radius).toBeLessThan(1800);const ridgeColor=rev6.getAttribute('color');expect(Array.from({length:ridgeColor.count},(_,index)=>ridgeColor.getY(index)>ridgeColor.getX(index)*1.02&&ridgeColor.getZ(index)>ridgeColor.getX(index)*1.04).some(Boolean)).toBe(true);
      const reliefRange=(geometry:THREE.BufferGeometry)=>Math.max(...Array.from({length:6},(_,group)=>{const start=group*73*7+73*3,values=Array.from({length:73},(_,index)=>geometry.getAttribute('position').getY(start+index));return Math.max(...values)-Math.min(...values);}));expect(reliefRange(rev6)).toBeGreaterThan(reliefRange(rev5)*1.10);
      const rowSize=73,groupSize=rowSize*7,ridges=Array.from({length:6},(_,group)=>Array.from({length:rowSize},(_,i)=>a.getAttribute('position').getY(group*groupSize+rowSize*3+i)));
      const peakCounts=ridges.map(profile=>profile.slice(1,-1).filter((height,index)=>height>profile[index]&&height>=profile[index+2]).length);
      expect(peakCounts.some(count=>count>=3)).toBe(true);
      const steepestRidgeStep=Math.max(...ridges.flatMap(profile=>profile.slice(1).map((height,index)=>Math.abs(height-profile[index]))));expect(steepestRidgeStep).toBeLessThan(90);
      const rev6Ridges=Array.from({length:6},(_,group)=>Array.from({length:rowSize},(_,i)=>rev6.getAttribute('position').getY(group*groupSize+rowSize*3+i))),rev6PeakCounts=rev6Ridges.map(profile=>profile.slice(1,-1).filter((height,index)=>height>profile[index]&&height>=profile[index+2]).length);expect(rev6PeakCounts.some(count=>count>=2)).toBe(true);expect(rev6PeakCounts.reduce((sum,count)=>sum+count,0)).toBeGreaterThanOrEqual(6);const rev6SteepestStep=Math.max(...rev6Ridges.flatMap(profile=>profile.slice(1).map((height,index)=>Math.abs(height-profile[index]))));expect(rev6SteepestStep).toBeLessThan(90);
      const innerValleyAverage=(profile:number[])=>profile.slice(22,51).sort((x,y)=>x-y).slice(0,7).reduce((sum,height)=>sum+height,0)/7;expect(rev6Ridges.reduce((sum,profile)=>sum+innerValleyAverage(profile),0)/6).toBeLessThan(ridges.reduce((sum,profile)=>sum+innerValleyAverage(profile),0)/6*.8);
      const angularSpan=(geometry:THREE.BufferGeometry,group:number)=>{const positions=geometry.getAttribute('position'),angles=Array.from({length:rowSize},(_,i)=>Math.atan2(positions.getZ(group*groupSize+rowSize*3+i),positions.getX(group*groupSize+rowSize*3+i))),anchor=angles[0]!,unwrapped=angles.map(angle=>{let delta=angle-anchor;while(delta>Math.PI)delta-=Math.PI*2;while(delta< -Math.PI)delta+=Math.PI*2;return delta;});return Math.max(...unwrapped)-Math.min(...unwrapped);};expect(Math.min(...Array.from({length:6},(_,group)=>angularSpan(rev6,group)))).toBeGreaterThan(.4);
      const widestAngularGap=(geometry:THREE.BufferGeometry)=>{const positions=geometry.getAttribute('position'),angles=Array.from({length:6},(_,group)=>{const i=group*groupSize+rowSize*3+36;return (Math.atan2(positions.getZ(i),positions.getX(i))+Math.PI*2)%(Math.PI*2);}).sort((x,y)=>x-y);return Math.max(...angles.map((angle,index)=>((angles[(index+1)%angles.length]!+(index===angles.length-1?Math.PI*2:0))-angle)));};expect(widestAngularGap(rev6)).toBeGreaterThan(widestAngularGap(a)+.25);
      const tonalRange=(geometry:THREE.BufferGeometry)=>{const color=geometry.getAttribute('color'),values=Array.from({length:color.count},(_,index)=>color.getX(index)*.2126+color.getY(index)*.7152+color.getZ(index)*.0722);return Math.max(...values)-Math.min(...values);};expect(tonalRange(rev6)).toBeGreaterThan(tonalRange(rev5)*1.4);
      const snowVertices=Array.from({length:ridgeColor.count},(_,index)=>ridgeColor.getZ(index)>ridgeColor.getY(index)*1.035&&ridgeColor.getY(index)>ridgeColor.getX(index)*1.035).filter(Boolean).length;expect(snowVertices).toBeGreaterThan(0);expect(snowVertices).toBeLessThan(ridgeColor.count*.12);
      for(let group=0;group<6;group++)for(let row=0;row<7;row++){expect(a.getAttribute('position').getY(group*groupSize+row*rowSize)).toBeLessThan(-50);expect(a.getAttribute('position').getY(group*groupSize+row*rowSize+rowSize-1)).toBeLessThan(-50);}
    }finally{a.dispose();b.dispose();c.dispose();rev4.dispose();rev5.dispose();rev6.dispose();rev6b.dispose();}
  });

  it('exposes upgraded sky/ocean uniforms and scales shadow quality through ultra',()=>{
    const data=new Uint8Array(4*4*4);const height=new THREE.DataTexture(data,4,4,THREE.RGBAFormat);height.needsUpdate=true;const scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height);
    expect(atmosphere.sky.material.uniforms.weather).toBeTruthy();expect(atmosphere.sky.material.uniforms.storm.value).toBe(0);expect(atmosphere.ocean.material.uniforms.storm.value).toBe(0);expect(atmosphere.ocean.material.uniforms.heightMap.value).toBe(height);expect(atmosphere.ocean.material.vertexShader).toContain('storm*sin(p.x*.014-p.z*.021');expect(atmosphere.ocean.material.fragmentShader).toContain('stormCrest=smoothstep');
    atmosphere.update(0,0,new THREE.Vector3());expect(atmosphere.daylightAmount).toBeLessThan(.1);const nightFill=atmosphere.fill.intensity;expect(nightFill).toBeGreaterThan(1.35);expect(atmosphere.fill.groundColor.r).toBeGreaterThan(.4);expect(atmosphere.sun.position.y).toBeGreaterThan(atmosphere.sun.target.position.y);
    atmosphere.sky.material.uniforms.storm.value=.8;atmosphere.update(0,12,new THREE.Vector3());expect(atmosphere.daylightAmount).toBeGreaterThan(.9);expect(atmosphere.fill.intensity).toBeGreaterThan(1.9);expect(atmosphere.fill.intensity).toBeGreaterThan(nightFill);expect(atmosphere.ocean.material.uniforms.storm.value).toBeCloseTo(.8);
    atmosphere.setQuality('ultra');expect(atmosphere.sun.castShadow).toBe(true);expect(atmosphere.sun.shadow.mapSize.x).toBe(3072);
    atmosphere.setQuality('low');expect(atmosphere.sun.castShadow).toBe(false);atmosphere.dispose();height.dispose();
  });

  it('keeps the ocean rain signal owned by Weather instead of replacing it with the sky blend',()=>{
    const data=new Uint8Array(64),height=new THREE.DataTexture(data,4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height),weather=new Weather(scene),state=new GameSimulation(731942,{x:0,y:4,z:0}).state,weatherState=ensureProgression(state).weather,camera=new THREE.Vector3();
    Object.assign(weatherState,{kind:'rain',remaining:300,blend:1,rain:1,storm:0,mist:0});
    try{
      weather.update(0,state,atmosphere,camera,'high');expect(atmosphere.ocean.material.uniforms.weather.value).toBeCloseTo(.6);
      atmosphere.update(0,12,camera);expect(atmosphere.ocean.material.uniforms.weather.value).toBeCloseTo(.6);
    }finally{weather.dispose();atmosphere.dispose();height.dispose();}
  });

  it('enables long ocean swells only for Revision 6 without changing legacy water',()=>{
    const data=new Uint8Array(64),legacy=new Atmosphere(new THREE.Scene(),new THREE.DataTexture(data,4,4,THREE.RGBAFormat),1280,731942,5),rev6=new Atmosphere(new THREE.Scene(),new THREE.DataTexture(data,4,4,THREE.RGBAFormat),1280,731942,6);
    try{
      expect(legacy.ocean.material.uniforms.revision6.value).toBe(0);
      expect(rev6.ocean.material.uniforms.revision6.value).toBe(1);
      expect(rev6.ocean.material.vertexShader).toContain('revision6*(sin(p.x*.024');
      expect(rev6.ocean.material.vertexShader).toContain('sin(p.x*.032+p.z*.009+clock*.18)*.55');
      expect(rev6.ocean.material.fragmentShader).toContain('if(waterDetail>.4)choppy+=n(p*4.3+d*1.3)*.11');
      expect(rev6.ocean.material.fragmentShader).toContain('rainGradient.x*(2.*eps)');
      expect(rev6.ocean.material.fragmentShader).toContain('return choppy+baseWaves+revisionWaves');
      expect(rev6.ocean.material.fragmentShader).toContain('depthBlend=smoothstep(0.,24.,waterDepth)');
      expect(rev6.ocean.material.fragmentShader).toContain('vec3 depthWater=mix(shallows,deep,depthBlend)');
      expect(rev6.ocean.material.fragmentShader).toContain('shorelineBlend=mix(legacyShallow,1.,revision6)');
      expect(legacy.ocean.material.uniforms.revision6.value).toBe(0);
    }finally{legacy.dispose();rev6.dispose();}
  });

  it('builds taller layered horizon geometry for Rev6 while preserving legacy layers and draw topology',()=>{
    const pixels=new Uint8Array(64),legacyHeight=new THREE.DataTexture(pixels,4,4,THREE.RGBAFormat),rev6Height=new THREE.DataTexture(pixels,4,4,THREE.RGBAFormat),legacy=new Atmosphere(new THREE.Scene(),legacyHeight,1280,731942,5),rev6=new Atmosphere(new THREE.Scene(),rev6Height,1280,731942,6);
    try{
      const legacyRidge=(legacy.horizon.children[1] as THREE.Mesh).geometry,rev6Ridge=(rev6.horizon.children[1] as THREE.Mesh).geometry;
      expect((legacy.horizon.children[1] as THREE.Mesh).material).toBeInstanceOf(THREE.MeshBasicMaterial);
      expect((rev6.horizon.children[1] as THREE.Mesh).material).toBeInstanceOf(THREE.MeshLambertMaterial);
      const litRidge=(rev6.horizon.children[1] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>).material;
      rev6.update(0,12,new THREE.Vector3());const daytimeHorizonFill=litRidge.emissiveIntensity;
      rev6.update(0,0,new THREE.Vector3());expect(litRidge.emissiveIntensity).toBeGreaterThan(daytimeHorizonFill);expect(litRidge.emissiveIntensity).toBeLessThan(1);
      legacyRidge.computeBoundingBox();rev6Ridge.computeBoundingBox();
      expect(legacyRidge.index!.count).toBe(rev6Ridge.index!.count);
      expect(rev6Ridge.boundingBox!.max.y).toBeGreaterThan(legacyRidge.boundingBox!.max.y*1.08);
      expect(rev6.horizon.children).toHaveLength(legacy.horizon.children.length);
    }finally{legacy.dispose();rev6.dispose();legacyHeight.dispose();rev6Height.dispose();}
  });

  it('keeps rain/fog from tinting distant mountains as a storm',()=>{
    const height=new THREE.DataTexture(new Uint8Array(64),4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height),camera=new THREE.Vector3();
    try{
      atmosphere.update(0,10,camera);const clearFog=atmosphere.fog.color.clone(),clearMountain=(atmosphere.horizon.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>).material.color.clone(),clearDensity=atmosphere.fog.density;
      atmosphere.sky.material.uniforms.weather.value=1;atmosphere.sky.material.uniforms.storm.value=0;atmosphere.update(0,10,camera);const rainMountain=(atmosphere.horizon.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>).material.color.clone();
      expect(rainMountain.equals(clearMountain)).toBe(true);expect(atmosphere.fog.color.equals(clearFog)).toBe(true);expect(atmosphere.fog.density).toBeGreaterThan(clearDensity);
      atmosphere.sky.material.uniforms.storm.value=1;atmosphere.update(0,10,camera);const stormMountain=(atmosphere.horizon.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>).material.color;
      expect(stormMountain.equals(clearMountain)).toBe(false);expect(stormMountain.r+stormMountain.g+stormMountain.b).toBeLessThan(clearMountain.r+clearMountain.g+clearMountain.b);expect(atmosphere.fog.color.equals(clearFog)).toBe(false);
    }finally{atmosphere.dispose();height.dispose();}
  });

  it('applies stronger atmospheric perspective to farther Revision-6 mountain layers',()=>{
    const height=new THREE.DataTexture(new Uint8Array(64),4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height,1664,731942,6);
    try{
      atmosphere.update(0,10,new THREE.Vector3());const fog=atmosphere.fog.color,far=(atmosphere.horizon.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>).material.color,near=(atmosphere.horizon.children[2] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>).material.color,distance=(color:THREE.Color)=>Math.hypot(color.r-fog.r,color.g-fog.g,color.b-fog.b);
      expect(distance(far)).toBeLessThan(distance(near));
    }finally{atmosphere.dispose();height.dispose();}
  });

  it('shares Rev6 mist across sky and opaque horizon, then restores clear weather without affecting legacy worlds',()=>{
    for(const revision of [5,6]){
      const scene=new THREE.Scene(),height=new THREE.DataTexture(new Uint8Array(64),4,4,THREE.RGBAFormat),atmosphere=new Atmosphere(scene,height,1664,731942,revision),weather=new Weather(scene),state=new GameSimulation(731942,{x:0,y:4,z:0}).state,w=ensureProgression(state).weather,camera=new THREE.Vector3();
      try{
        atmosphere.update(0,10,camera);const clearColors=atmosphere.horizon.children.map(m=>(m as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>).material.color.clone());
        Object.assign(w,{kind:'fog',blend:1,rain:0,storm:0,mist:.35,remaining:300});
        weather.update(0,state,atmosphere,camera,'high');expect(atmosphere.sky.material.uniforms.mist.value).toBe(revision===6?.35:0);
        w.mist=1;atmosphere.update(0,10,camera);weather.update(0,state,atmosphere,camera,'high');expect(atmosphere.sky.material.uniforms.mist.value).toBe(revision===6?1:0);
        for(const mesh of atmosphere.horizon.children){const material=(mesh as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>).material;expect(material.transparent).toBe(false);expect(material.opacity).toBe(1);}
        Object.assign(w,{kind:'clear',blend:0,mist:0});atmosphere.update(0,10,camera);weather.update(0,state,atmosphere,camera,'high');
        expect(atmosphere.sky.material.uniforms.mist.value).toBe(0);expect(atmosphere.horizon.visible).toBe(true);
        atmosphere.horizon.children.forEach((mesh,index)=>expect((mesh as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>).material.color.equals(clearColors[index])).toBe(true));
      }finally{weather.dispose();atmosphere.dispose();height.dispose();}
    }
  });

  it('balances deterministic natural weather across repeated transitions',()=>{
    const counts=new Map(WEATHER.map(kind=>[kind,0])),seed=731942;let elapsed=240;
    for(let transition=0;transition<100;transition++){const kind=naturalWeatherKind(seed,elapsed);counts.set(kind,counts.get(kind)!+1);elapsed+=180+Math.abs(Math.sin(elapsed))*180;}
    expect(WEATHER.every(kind=>counts.get(kind)!>=15&&counts.get(kind)!<=35)).toBe(true);
    expect(naturalWeatherKind(seed,240)).toBe(naturalWeatherKind(seed,240));
  });

  it('adds broad storm cloud cover with restrained, muted rain streaks',()=>{
    const data=new Uint8Array(64),height=new THREE.DataTexture(data,4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height);
    try{
      expect(atmosphere.sky.material.fragmentShader).toContain('stormCover*.88*storm');
      const clear=Array.from({length:11},(_,index)=>rainStreakLength(index,0)),gust=Array.from({length:11},(_,index)=>rainStreakLength(index,1));
      expect(Math.min(...clear)).toBeCloseTo(.18);expect(Math.max(...clear)).toBeCloseTo(.32);expect(Math.min(...gust)).toBeCloseTo(.26);expect(Math.max(...gust)).toBeCloseTo(.40);
    }finally{atmosphere.dispose();height.dispose();}
  });

  it('renders the ocean underside with a restrained submerged tint and stable surface threshold',()=>{
    const height=new THREE.DataTexture(new Uint8Array(64),4,4,THREE.RGBAFormat),atmosphere=new Atmosphere(new THREE.Scene(),height,1280,731942,6),camera=new THREE.Vector3();
    try{
      expect(atmosphere.ocean.material.side).toBe(THREE.DoubleSide);expect(atmosphere.ocean.material.fragmentShader).toContain('underwater*.78');
      atmosphere.update(0,10,camera);const clearFog=atmosphere.fog.density;
      atmosphere.setSubmerged(-.5);atmosphere.update(.5,10,camera);const submerged=atmosphere.ocean.material.uniforms.underwater.value as number,wetFog=atmosphere.fog.density;
      expect(submerged).toBeGreaterThan(.7);expect(wetFog).toBeGreaterThan(clearFog);
      atmosphere.setSubmerged(-.1);atmosphere.update(.3,10,camera);expect(atmosphere.ocean.material.uniforms.underwater.value).toBeGreaterThan(submerged);
      atmosphere.setSubmerged(.4);atmosphere.update(.5,10,camera);expect(atmosphere.ocean.material.uniforms.underwater.value).toBeLessThan(submerged);
    }finally{atmosphere.dispose();height.dispose();}
  });

  it('keeps surfaces wet briefly after rainfall and then dries them gradually',()=>{
    const state=new GameSimulation(731942,{x:0,y:4,z:0}).state,w=ensureProgression(state).weather;
    Object.assign(w,{kind:'rain',remaining:3600,blend:1,rain:0,storm:0,mist:0});
    const height=new THREE.DataTexture(new Uint8Array(64),4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height),weather=new Weather(scene),camera=new THREE.Vector3();
    try{
      /* a shower sets in over some seconds and does not start at full strength */atmosphere.update(0,10,camera);weather.update(5,state,atmosphere,camera,'low');const during=weather.update(5,state,atmosphere,camera,'low').surfaceWetness;expect(during).toBeGreaterThan(.65);
      Object.assign(w,{kind:'clear',remaining:3600,rain:0,storm:0,mist:0});const drying=weather.update(5,state,atmosphere,camera,'low').surfaceWetness;
      expect(drying).toBeGreaterThan(0);expect(drying).toBeLessThan(during);
      expect(weather.update(30,state,atmosphere,camera,'low').surfaceWetness).toBe(0);
    }finally{weather.dispose();atmosphere.dispose();height.dispose();}
  });

  it('adds deterministic, brief lightning flashes only during storms',()=>{
    const seed=731942,bucket=Array.from({length:2000},(_,index)=>index).find(index=>stormLightningRoll(seed,index)>.88)!;
    expect(bucket).toBeDefined();expect(stormLightningRoll(seed,bucket)).toBe(stormLightningRoll(seed,bucket));expect(stormLightningRoll(seed,bucket)).toBeGreaterThanOrEqual(0);expect(stormLightningRoll(seed,bucket)).toBeLessThan(1);
    const state=new GameSimulation(seed,{x:0,y:4,z:0}).state,weatherState=ensureProgression(state).weather;weatherState.kind='storm';weatherState.remaining=3600;weatherState.blend=1;weatherState.rain=1;weatherState.storm=1;state.elapsed=bucket*11;
    const data=new Uint8Array(64),height=new THREE.DataTexture(data,4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height),weather=new Weather(scene),camera=new THREE.Vector3();let peak=0;
    try{for(let frame=0;frame<20;frame++){atmosphere.update(1/60,10,camera);const output=weather.update(1/60,state,atmosphere,camera,'high');peak=Math.max(peak,output.lightning);state.elapsed+=1/60;}expect(peak).toBeGreaterThan(.35);expect(atmosphere.sky.material.uniforms.lightning.value).toBeGreaterThanOrEqual(0);expect(atmosphere.sky.material.uniforms.storm.value).toBe(weatherState.storm);expect(weatherState.storm).toBeGreaterThan(0);weatherState.kind='clear';expect(weather.update(1/60,state,atmosphere,camera,'high').lightning).toBe(0);}
    finally{weather.dispose();atmosphere.dispose();height.dispose();}
  });

  it('does not upload hidden rain geometry during clear weather',()=>{
    const state=new GameSimulation(731942,{x:0,y:4,z:0}).state,weatherState=ensureProgression(state).weather;weatherState.kind='clear';weatherState.remaining=3600;weatherState.blend=0;weatherState.rain=0;weatherState.storm=0;weatherState.mist=0;
    const data=new Uint8Array(64),height=new THREE.DataTexture(data,4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height),weather=new Weather(scene),camera=new THREE.Vector3(),geometry=(weather as unknown as {geometry:THREE.BufferGeometry}).geometry,position=geometry.getAttribute('position') as THREE.BufferAttribute;
    try{
      atmosphere.update(1/60,10,camera);weather.update(1/60,state,atmosphere,camera,'high');
      expect(scene.children.some(child=>child.name==='Rain streaks'&&child.visible)).toBe(false);expect(position.version).toBe(0);
      const dryPositions=position.array.slice();weatherState.kind='storm';weatherState.remaining=3600;weatherState.rain=1;weatherState.storm=1;weatherState.blend=1;
      atmosphere.update(1/60,10,camera);weather.update(1/60,state,atmosphere,camera,'low');
      expect(scene.children.some(child=>child.name==='Rain streaks'&&child.visible)).toBe(true);expect(position.version).toBe(1);expect(geometry.drawRange.count).toBe(700);expect(position.array.slice(350*6)).toEqual(dryPositions.slice(350*6));
      expect((weather as unknown as {material:THREE.LineBasicMaterial}).material.opacity).toBeCloseTo(.29);
    }finally{weather.dispose();atmosphere.dispose();height.dispose();}
  });

  it('uses one bounded instanced pool for rain splashes and emits none on low quality',()=>{
    const seed=731942,state=new GameSimulation(seed,{x:0,y:4,z:0}).state,w=ensureProgression(state).weather;
    Object.assign(w,{kind:'rain',remaining:3600,blend:1,rain:1,storm:0,mist:0});
    const height=new THREE.DataTexture(new Uint8Array(64),4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height),weather=new Weather(scene),camera=new THREE.Vector3(3,4,-2);
    try{
      const splash=scene.children.find((child):child is THREE.InstancedMesh=>child instanceof THREE.InstancedMesh);
      expect(splash).toBeDefined();expect(splash!.count).toBe(40);expect(splash!.geometry).toBeInstanceOf(THREE.RingGeometry);
      expect(atmosphere.ocean.material.fragmentShader).toContain('rainRing');
      atmosphere.update(.2,10,camera);weather.update(.2,state,atmosphere,camera,'low');
      expect(splash!.visible).toBe(false);
      weather.update(.2,state,atmosphere,camera,'ultra');
      expect(splash!.visible).toBe(true);expect(splash!.count).toBe(40);
      const matrix=new THREE.Matrix4();let visibleInstances=0;
      for(let i=0;i<splash!.count;i++){splash!.getMatrixAt(i,matrix);if(matrix.elements[13]!>-100)visibleInstances++;}
      expect(visibleInstances).toBeGreaterThan(0);expect(visibleInstances).toBeLessThanOrEqual(2);
      Object.assign(w,{kind:'clear',remaining:3600,rain:0,storm:0});atmosphere.update(.7,10,camera);weather.update(.7,state,atmosphere,camera,'ultra');
      expect(splash!.visible).toBe(false);
    }finally{weather.dispose();atmosphere.dispose();height.dispose();}
  });

  it('places pooled splashes on sampled solid surfaces with an independent surface normal per instance',()=>{
    const seed=901,state=new GameSimulation(seed,{x:0,y:4,z:0}).state,w=ensureProgression(state).weather;
    Object.assign(w,{kind:'rain',remaining:3600,blend:1,rain:1,storm:0,mist:0});
    const height=new THREE.DataTexture(new Uint8Array(64),4,4,THREE.RGBAFormat),scene=new THREE.Scene(),atmosphere=new Atmosphere(scene,height),weather=new Weather(scene),camera=new THREE.Vector3(),surface=new THREE.Vector3(),normal=new THREE.Vector3();let sample=0;
    const surfaceAt=(x:number,z:number,point:THREE.Vector3,n:THREE.Vector3)=>{point.set(x,2,z);const sloped=sample++===0;n.set(sloped?0.6:0,sloped?0.8:1,0);return true;};
    try{
      atmosphere.update(.4,10,camera);weather.update(.4,state,atmosphere,camera,'ultra',undefined,surfaceAt);
      const splash=scene.children.find((child):child is THREE.InstancedMesh=>child instanceof THREE.InstancedMesh)!;
      expect(sample).toBe(2);let found=0;const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3();
      for(let i=0;i<splash.count;i++){splash.getMatrixAt(i,matrix);matrix.decompose(position,rotation,scale);if(position.y<0)continue;found++;expect(position.y).toBeCloseTo(2.025,3);const orientedNormal=new THREE.Vector3(0,0,1).applyQuaternion(rotation);if(found===1){expect(orientedNormal.x).toBeCloseTo(.6,3);expect(orientedNormal.y).toBeCloseTo(.8,3);}else{expect(orientedNormal.x).toBeCloseTo(0,3);expect(orientedNormal.y).toBeCloseTo(1,3);}}
      expect(found).toBe(2);
    }finally{weather.dispose();atmosphere.dispose();height.dispose();}
  });
});
