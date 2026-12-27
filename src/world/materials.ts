import * as THREE from 'three';
import {Noise,randomSource} from './noise';
import {mineralMaps,type MineralSurface} from './mineralMaps';
import {addStartupCounter,measureSync} from '../benchmark/startupTrace';
import {acquireSharedProceduralData,acquireSharedTexture} from '../rendering/sharedTextureCache';
import {styleUniforms} from '../rendering/shaderStyle';

function canvas(size:number):[HTMLCanvasElement,CanvasRenderingContext2D]{const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');if(!ctx)throw new Error('Canvas 2D unavailable');return [c,ctx];}
function texture(c:HTMLCanvasElement,repeat=1):THREE.CanvasTexture {const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=8;return t;}
/** Match opposite edge pixels with a short feather so repeated ground maps do not form visible tile seams. */
function seamlessGroundEdges(ctx:CanvasRenderingContext2D,size:number,feather=18):void {
  const image=ctx.getImageData(0,0,size,size),source=image.data,output=new Uint8ClampedArray(source),width=Math.min(feather,Math.floor(size/4));
  const blend=(a:number,b:number,t:number)=>Math.round(a+(b-a)*t);
  for(let y=0;y<size;y++)for(let offset=0;offset<width;offset++){
    const left=(y*size+offset)*4,right=(y*size+size-1-offset)*4,t=offset/(width-1),smooth=t*t*(3-2*t);
    for(let channel=0;channel<3;channel++){
      const midpoint=(source[left+channel]!+source[right+channel]!)/2;
      output[left+channel]=blend(midpoint,source[left+channel]!,smooth);
      output[right+channel]=blend(midpoint,source[right+channel]!,smooth);
    }
  }
  source.set(output);
  const verticalSource=source.slice();
  for(let x=0;x<size;x++)for(let offset=0;offset<width;offset++){
    const top=(offset*size+x)*4,bottom=((size-1-offset)*size+x)*4,t=offset/(width-1),smooth=t*t*(3-2*t);
    for(let channel=0;channel<3;channel++){
      const midpoint=(verticalSource[top+channel]!+verticalSource[bottom+channel]!)/2;
      source[top+channel]=blend(midpoint,verticalSource[top+channel]!,smooth);
      source[bottom+channel]=blend(midpoint,verticalSource[bottom+channel]!,smooth);
    }
  }
  ctx.putImageData(image,0,0);
}
/** Reuse the existing texture budget and ownership model. */
export function mineralColorTexture(kind:MineralSurface,seed:number,size=512):THREE.DataTexture {
  addStartupCounter('tex.mineralColor',1);
  return measureSync(`tex.mineralColor.${kind}`,'world',()=>{
    return acquireSharedTexture(`world:mineralColor:${kind}:${seed}:${size}`,()=>{
      const color=acquireSharedProceduralData(`mineral:${kind}:${seed}:${size}`,()=>mineralMaps(kind,seed,size)).color;
      const map=new THREE.DataTexture(color,size,size,THREE.RGBAFormat);
      map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
      map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true;
      return map;
    });
  },{size,seed});
}
/** One shared terrain micro-normal texture; same sampler and dimensions as the legacy map. */
export function mineralTerrainNormalTexture(seed=8241,size=256):THREE.DataTexture {
  addStartupCounter('tex.mineralTerrainNormal',1);
  return measureSync('tex.mineralTerrainNormal','world',()=>{
    const soil=mineralMaps('soil',seed,size).normal,rock=mineralMaps('rock',seed^541,size).normal;
    for(let i=0;i<soil.length;i+=4){
      const x=(soil[i]!*0.65+rock[i]!*0.35)/127.5-1,y=(soil[i+1]!*0.65+rock[i+1]!*0.35)/127.5-1,z=(soil[i+2]!*0.65+rock[i+2]!*0.35)/127.5-1,len=Math.hypot(x,y,z)||1;
      soil[i]=Math.round((x/len*.5+.5)*255);soil[i+1]=Math.round((y/len*.5+.5)*255);soil[i+2]=Math.round((z/len*.5+.5)*255);
    }
    const map=new THREE.DataTexture(soil,size,size,THREE.RGBAFormat);
    map.colorSpace=THREE.NoColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(224,224);
    map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true;
    return map;
  },{size});
}
export function groundTexture(kind:'grass'|'dry'|'sand'|'rock'|'dirt'|'snow',seed:number,worldRevision=0):THREE.CanvasTexture {
  addStartupCounter('tex.groundCanvas2d',1);
  return measureSync(`tex.ground.${kind}`,'world',()=>{
    const [c,ctx]=canvas(512),n=new Noise(seed),rand=randomSource(seed),revision6Snow=kind==='snow'&&worldRevision>=6;const img=ctx.createImageData(512,512);
    const base=kind==='grass'?[88,98,69]:kind==='dry'?[139,122,76]:kind==='sand'?[172,162,138]:kind==='dirt'?[101,82,58]:kind==='snow'?(revision6Snow?[190,204,210]:[211,218,218]):[108,107,96];
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      const u=x/512,vv=y/512,u2=u*u*(3-2*u),v2=vv*vv*(3-2*vv);
      const sample=(dx:number,dy:number)=>n.fbm(dx*.025,dy*.025,4);
      const broad=(sample(x,y)*(1-u2)+sample(x-512,y)*u2)*(1-v2)+(sample(x,y-512)*(1-u2)+sample(x-512,y-512)*u2)*v2,fine=n.at(x*.6,y*.6),r=rand();
      const v=(broad-.5)*.5+(fine-.5)*.2+(r-.5)*.18;const i=(y*512+x)*4;
      for(let k=0;k<3;k++)img.data[i+k]=base[k]!*(1+v);img.data[i+3]=255;
    }
    ctx.putImageData(img,0,0);
    if(kind==='grass')for(let i=0;i<12500;i++){const x=rand()*512,y=rand()*512;ctx.strokeStyle=i%4===0?'rgba(151,143,89,.35)':'rgba(37,53,28,.22)';ctx.lineWidth=.5+rand();ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*5-2.5,y-rand()*7);ctx.stroke();}
    if(kind==='rock')for(let i=0;i<190;i++){let x=rand()*512,y=rand()*512;ctx.strokeStyle='rgba(34,37,31,.26)';ctx.lineWidth=.4+rand()*1.1;ctx.beginPath();ctx.moveTo(x,y);for(let j=0;j<6;j++){x+=rand()*29-12;y+=rand()*19;ctx.lineTo(x,y);}ctx.stroke();}
    if(revision6Snow){
      // Low-contrast, wind-combed sastrugi and ice grains add scale to the
      // bright alpine ground without introducing another shader sample.
      ctx.lineCap='round';
      for(let i=0;i<228;i++){
        const x=rand()*512,y=rand()*512,length=20+rand()*68,drift=(rand()-.5)*17;
        ctx.strokeStyle=i%4===0?'rgba(239,246,247,.42)':`rgba(54,83,101,${.10+rand()*.13})`;ctx.lineWidth=.9+rand()*2;
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+length*.48,y+drift*.35,x+length,y+drift);ctx.stroke();
      }
      for(let i=0;i<4200;i++){
        const x=rand()*512,y=rand()*512,r=.35+rand()*1.35;ctx.fillStyle=i%5===0?'rgba(239,246,247,.38)':'rgba(54,83,101,.19)';ctx.beginPath();ctx.ellipse(x,y,r,r*(.45+rand()*.65),rand()*6.28,0,Math.PI*2);ctx.fill();
      }
    }
    for(let i=0;i<2200;i++){const x=rand()*512,y=rand()*512,r=.3+rand()*(kind==='sand'?1.3:3);ctx.fillStyle=i%2?'rgba(25,27,21,.18)':'rgba(218,210,181,.24)';ctx.beginPath();ctx.ellipse(x,y,r,r*.63,rand()*6.28,0,Math.PI*2);ctx.fill();}
    seamlessGroundEdges(ctx,512);
    return texture(c);
  },{size:512,seed});
}
/** Seamless, linear-space tangent normals for sub-meter terrain grain. */
export function terrainDetailNormalTexture(seed=8241,size=256):THREE.DataTexture {
  const rand=randomSource(seed),waves=Array.from({length:9},()=>{
    const frequency=2+Math.floor(rand()*33),angle=rand()*Math.PI*2;
    return{kx:Math.round(Math.cos(angle)*frequency),ky:Math.round(Math.sin(angle)*frequency),phase:rand()*Math.PI*2,amplitude:.028/(.55+frequency*.055)};
  }),data=new Uint8Array(size*size*4),tau=Math.PI*2,strength=.42;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;let dx=0,dy=0;
    for(const wave of waves){const phase=tau*(wave.kx*u+wave.ky*v)+wave.phase,slope=Math.cos(phase)*wave.amplitude*tau;dx+=slope*wave.kx;dy+=slope*wave.ky;}
    let nx=-dx*strength,ny=-dy*strength,nz=1;const length=Math.hypot(nx,ny,nz);nx/=length;ny/=length;nz/=length;
    const offset=(y*size+x)*4;data[offset]=Math.round((nx*.5+.5)*255);data[offset+1]=Math.round((ny*.5+.5)*255);data[offset+2]=Math.round((nz*.5+.5)*255);data[offset+3]=255;
  }
  const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);map.colorSpace=THREE.NoColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(224,224);map.anisotropy=8;map.needsUpdate=true;return map;
}
/** Shared-shape, linear-space micro relief and roughness variation for stone. */
export function rockSurfaceMaps(seed=773,size=128):{normal:THREE.DataTexture;roughness:THREE.DataTexture}{
  const build=()=>{
    const rand=randomSource(seed),waves=Array.from({length:17},()=>({x:2+Math.floor(rand()*53),y:2+Math.floor(rand()*53),phase:rand()*Math.PI*2,amplitude:.006+rand()*.018})),normalData=new Uint8Array(size*size*4),roughData=new Uint8Array(size*size*4),tau=Math.PI*2;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/size,v=y/size;let dx=0,dy=0,rough=.82;
      for(let j=0;j<waves.length;j++){const w=waves[j]!,phase=tau*(w.x*u+w.y*v)+w.phase,s=Math.sin(phase),slope=Math.cos(phase)*w.amplitude*tau;dx+=slope*w.x;dy+=slope*w.y;rough+=s*([.012,.019,.026,.034][j%4]!);}
      const nx=-dx*.15,ny=-dy*.15,nz=1,length=Math.hypot(nx,ny,nz),i=(y*size+x)*4;normalData[i]=Math.round((nx/length*.5+.5)*255);normalData[i+1]=Math.round((ny/length*.5+.5)*255);normalData[i+2]=Math.round((nz/length*.5+.5)*255);normalData[i+3]=255;
      const value=Math.round(Math.max(.70,Math.min(.99,rough))*255);roughData[i]=roughData[i+1]=roughData[i+2]=value;roughData[i+3]=255;
    }
    return{normalData,roughData};
  };
  let cached:ReturnType<typeof build>|null=null;
  const data=()=>cached??(cached=build());
  const create=(bytes:Uint8Array)=>{const map=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);map.colorSpace=THREE.NoColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(3,3);map.anisotropy=4;map.needsUpdate=true;return map;};
  return{
    normal:acquireSharedTexture(`world:rockSurface:normal:${seed}:${size}`,()=>create(data().normalData)),
    roughness:acquireSharedTexture(`world:rockSurface:roughness:${seed}:${size}`,()=>create(data().roughData)),
  };
}
export function barkTexture(revision6=false):THREE.CanvasTexture {
  const [c,ctx]=canvas(512),rand=randomSource(449);ctx.fillStyle=revision6?'#88765d':'#75664f';ctx.fillRect(0,0,512,512);
  const streaks=revision6?['#625442','#ad9575','#9a8364','#7b674d']:['#50483a','#998568','#87765b','#695a43'];
  for(let i=0;i<1150;i++){const x=rand()*512,y=rand()*512,w=1+rand()*9;ctx.fillStyle=streaks[i%4]!;ctx.fillRect(x,y,w,8+rand()*72);ctx.fillStyle=revision6?'rgba(215,194,158,.28)':'rgba(196,173,132,.27)';ctx.fillRect(x,y,1,rand()*50);}
  for(let i=0;i<86;i++){const x=rand()*512,y=rand()*512;ctx.strokeStyle=i%2?'rgba(181,166,127,.2)':'rgba(48,57,39,.18)';ctx.lineWidth=1+rand()*2;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+(rand()-.5)*12,y+6,x+(rand()-.5)*5,y+14+rand()*24);ctx.stroke();}
  return texture(c);
}
export function grassTexture(seed:number,straw=false):THREE.CanvasTexture {
  const [c,ctx]=canvas(256),rand=randomSource(seed);
  for(let i=0;i<25;i++){
    const x=91+rand()*74,h=40+Math.pow(rand(),.65)*205,lean=(rand()-.5)*185,w=1.1+rand()*2.3;
    const gradient=ctx.createLinearGradient(x,256,x+lean,256-h);gradient.addColorStop(0,straw?'#605937':'#354424');gradient.addColorStop(.5,straw?'#85866c':'#637357');gradient.addColorStop(1,straw?'#aba68a':'#899379');
    ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(x-w,256);ctx.quadraticCurveTo(x+lean*.4,256-h*.63,x+lean,256-h);ctx.quadraticCurveTo(x+lean*.4,256-h*.5,x+w,256);ctx.fill();
    if(i%9===0){ctx.strokeStyle=straw?'#b9ad76':'#90955d';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,251);ctx.quadraticCurveTo(x+lean*.25,256-h*.6,x+lean*.7,256-h-10);ctx.stroke();for(let j=0;j<6;j++){ctx.fillStyle='#a69d69';ctx.beginPath();ctx.ellipse(x+lean*.7+(j%2?2:-2),256-h+j*3-10,1.6,3.5,j%2?.4:-.4,0,6.28);ctx.fill();}}
  }
  return texture(c);
}
export function pineTexture(fuller=false):THREE.CanvasTexture {
  const [c,ctx]=canvas(256),rand=randomSource(789);
  // Irregular bundles grow around secondary twigs rather than a comb-like fern.
  ctx.lineCap='round';ctx.strokeStyle='#655e4c';ctx.lineWidth=2.4;
  ctx.beginPath();ctx.moveTo(128,254);ctx.quadraticCurveTo(115,137,137,20);ctx.stroke();
  const palette=fuller?['#45613f','#587346','#6b824e','#7e9259','#8b9c63']:['#344d38','#45613f','#5a714a','#718258','#87935a'];
  for(let b=0;b<(fuller?23:19);b++){
    const y=40+rand()*184,side=b%2?1:-1,len=(24+y*.28)*(.55+rand()*.55);
    const ex=128+side*len,ey=y-18-rand()*32;
    ctx.strokeStyle='#676752';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(126,y+12);ctx.lineTo(ex,ey);ctx.stroke();
    for(let j=0;j<8;j++){
      const t=.15+j*.11,cx=126+(ex-126)*t,cy=y+12+(ey-y-12)*t;
      // Short, overlapping sprays make each bough read as evergreen foliage
      // at medium distance instead of a bare twig with isolated line needles.
      for(let k=0;k<(fuller?20:18);k++){
        const angle=-Math.PI*.5+side*.5+(rand()-.5)*2.9,length=(fuller?7:6)+rand()*(fuller?13:12);
        ctx.strokeStyle=palette[Math.floor(rand()*palette.length)]!;
        ctx.lineWidth=(fuller?1.65:1.2)+rand()*(fuller?1.35:1.15);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(angle)*(length+1),cy+Math.sin(angle)*(length+1));ctx.stroke();
      }
    }
  }
  return texture(c);
}
/** Original palm leaflet mask; UV length follows each bent frond. */
export function palmTexture(seed=905):THREE.CanvasTexture {
  const [c,ctx]=canvas(256),rand=randomSource(seed);ctx.lineCap='round';
  ctx.strokeStyle='#8b9859';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(128,255);ctx.lineTo(128,12);ctx.stroke();
  for(let i=0;i<33;i++){const y=25+i*6.7,width=Math.sin((y-12)/245*Math.PI)*108;
    for(const side of [-1,1]){ctx.strokeStyle=['#547041','#668047','#7d9457'][Math.floor(rand()*3)]!;ctx.lineWidth=3.5+rand()*2;ctx.beginPath();ctx.moveTo(128,y+14);ctx.quadraticCurveTo(128+side*width*.5,y+4,128+side*width,y-13);ctx.stroke();}}
  return texture(c);
}
export function leavesTexture(seed=667,revision6=false):THREE.CanvasTexture {
  if(revision6){
    const [c,ctx]=canvas(256),rand=randomSource(seed),palette=['#506b39','#648047','#78924d','#8da258','#a0ae65'];
    ctx.lineCap='round';ctx.strokeStyle='#596044';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(127,249);ctx.quadraticCurveTo(115,138,129,20);ctx.stroke();
    const drawLeaf=(x:number,y:number,dx:number,dy:number,width:number,color:string)=>{
      const length=Math.hypot(dx,dy)||1,px=-dy/length*width,py=dx/length*width,mx=x+dx*.5,my=y+dy*.5;
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(mx+px,my+py,x+dx,y+dy);ctx.quadraticCurveTo(mx-px,my-py,x,y);ctx.fill();
      ctx.strokeStyle='rgba(190,197,132,.38)';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke();
    };
    // Broad, forked shoots form a loose oval crown on each instanced card;
    // this avoids the narrow upright sprig silhouette at ordinary play distance.
    for(let branch=0;branch<10;branch++){
      const side=branch%2===0?-1:1,baseY=68+Math.floor(branch/2)*34+rand()*8,baseX=128+(rand()-.5)*12,reach=34+rand()*36,rise=22+rand()*28,endX=baseX+side*reach,endY=baseY-rise,controlX=baseX+side*reach*.52,controlY=baseY-rise*.12;
      ctx.strokeStyle=branch%3===0?'#665d3e':'#596044';ctx.lineWidth=1.2+rand()*.65;ctx.beginPath();ctx.moveTo(baseX,baseY);ctx.quadraticCurveTo(controlX,controlY,endX,endY);ctx.stroke();
      for(let leaf=0;leaf<6;leaf++){
        const t=.14+leaf*.125,u=1-t,x=(u*u*baseX+2*u*t*controlX+t*t*endX),y=(u*u*baseY+2*u*t*controlY+t*t*endY),out=side*(10+rand()*12),riseLeaf=5+rand()*10,width=13+rand()*5;
        const color=palette[Math.floor(rand()*palette.length)]!;drawLeaf(x,y,out,-riseLeaf,width,color);drawLeaf(x,y,out*.78,riseLeaf*.46,width*.88,palette[Math.floor(rand()*palette.length)]!);
      }
    }
    return texture(c);
  }
  const [c,ctx]=canvas(256),rand=randomSource(seed);ctx.strokeStyle='#686040';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(128,255);ctx.lineTo(133,34);ctx.stroke();
  for(let i=0;i<120;i++){const x=25+rand()*205,y=15+rand()*220,dx=x-128,dy=y-125;if(dx*dx/15000+dy*dy/15000>1)continue;const a=rand()*6.28,l=6+rand()*13;ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=['#384a2b','#4d6036','#657a3f','#7b8745','#849452'][Math.floor(rand()*5)]!;ctx.beginPath();ctx.moveTo(0,-l);ctx.quadraticCurveTo(l*.8,-l*.1,0,l);ctx.quadraticCurveTo(-l*.8,-l*.1,0,-l);ctx.fill();ctx.strokeStyle='rgba(175,180,107,.3)';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(0,-l);ctx.lineTo(0,l);ctx.stroke();ctx.restore();}
  return texture(c);
}
/** Opaque leaf breakup for the shaded volume behind Revision-6 cutout sprays. */
export function leafMassTexture(seed=741):THREE.CanvasTexture {
  const [c,ctx]=canvas(256),rand=randomSource(seed),palette=['#48623b','#5b7542','#70874a','#829653','#94a45e','#a2ad68'];
  // Lift the shaded opaque core so its low-poly form remains legible under a
  // canopy; leaf-card highlights retain the brighter, cooler accent.
  ctx.fillStyle='#627749';ctx.fillRect(0,0,256,256);
  const leaf=(x:number,y:number,w:number,h:number,angle:number,color:string)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,Math.PI*2);ctx.fill();
  };
  for(let i=0;i<1050;i++){
    const x=rand()*256,y=rand()*256,w=1.1+rand()*2.5,h=.55+rand()*1.3,angle=(rand()-.5)*2.8,color=palette[Math.floor(rand()*palette.length)]!;
    leaf(x,y,w,h,angle,color);
    if(x<4)leaf(x+256,y,w,h,angle,color);else if(x>252)leaf(x-256,y,w,h,angle,color);
  }
  return texture(c);
}
/**
 * Textures that are painted when a material is first compiled. The ordinary island covers its ground with the landscape surface before
 * anything is drawn, so the painted ground is needed only if that surface cannot be loaded; painting it took a quarter of a second of every start.
 */
function paintedOnDemand(){
  const waiting:(()=>void)[]=[];
  return {
    /** `data`: the painter returns a DataTexture, which is uploaded in another way than a canvas. */
    later(make:()=>THREE.Texture,data=false):THREE.Texture{const texture=data?new THREE.DataTexture():new THREE.Texture();waiting.push(()=>{texture.copy(make());texture.needsUpdate=true;});return texture;},
    paint():void{for(const make of waiting.splice(0))make();}
  };
}
export function terrainMaterial(worldRevision=0):THREE.MeshStandardMaterial {
  const {later,paint}=paintedOnDemand();
  const grass=later(()=>groundTexture('grass',184)),dry=later(()=>groundTexture('dry',318)),sand=later(()=>groundTexture('sand',921)),rock=later(()=>worldRevision>=6?mineralColorTexture('rock',541):groundTexture('rock',541),worldRevision>=6),dirt=later(()=>worldRevision>=6?mineralColorTexture('soil',712):groundTexture('dirt',712),worldRevision>=6),mud=later(()=>worldRevision>=6?mineralColorTexture('soil',1962):groundTexture('dirt',1962),worldRevision>=6),snow=later(()=>groundTexture('snow',1181,worldRevision)),detailNormal=later(()=>worldRevision>=6?mineralTerrainNormalTexture(8241):terrainDetailNormalTexture(8241),true);
  const revision6=worldRevision>=6,surfaceWetness={value:0},revision6Moss={value:revision6?1:0},mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98,metalness:0,normalMap:detailNormal,normalScale:new THREE.Vector2(.16,.16)});
  const coastalPreview={value:0};mat.userData.coastalPreview=coastalPreview;
  mat.customProgramCacheKey=()=>`tideland-terrain-v1-${revision6?'rev6':'legacy'}${coastalPreview.value?'-coastal-preview':''}`;
  mat.userData.surfaceWetness=surfaceWetness;
  mat.userData.textures=[grass,dry,sand,rock,dirt,mud,snow,detailNormal];
  mat.onBeforeCompile=shader=>{
    paint();
    const sharedRev6Fields=`float macro=groundNoise(gp.xz*.13+warp*2.)*.62+groundNoise(gp.xz*.034)*.38;float micro=groundNoise(gp.xz*3.7)*.72+groundNoise(gp.xz*11.3)*.28;float snowDrift=macro*.62+micro*.38;float duneField=macro*.72+micro*.28;float strata=macro*.42+micro*.58;`;
    const legacyFields=`float snowDrift=groundNoise(gp.xz*.12+warp*.35)*.62+groundNoise(gp.xz*.43+vec2(19.,-7.))*.38;float duneField=groundNoise(gp.xz*.035+warp*.24)*.62+groundNoise(gp.xz*.11+vec2(37.,-19.))*.38;float strata=groundNoise(gp.xz*.052+8.)*.62+groundNoise(gp.xz*.21-14.)*.38;`;
    const sharedFields=revision6?sharedRev6Fields:legacyFields,macroField=revision6?'':'float macro=groundNoise(gp.xz*.13+warp*2.)*.62+groundNoise(gp.xz*.034)*.38;',microField=revision6?'':'float micro=groundNoise(gp.xz*3.7)*.72+groundNoise(gp.xz*11.3)*.28;',mossField=revision6?'float mossNoise=macro*.68+micro*.32;':'float mossNoise=macro*.58+micro*.27+groundNoise(gp.xz*.47+vec2(29.,-13.))*.15;',reliefField=revision6?'float relief=(micro-.5)*.10;':'float relief=(groundNoise(vGroundPosition.xz*5.)*.044+groundNoise(vGroundPosition.xz*21.)*.010)*(1.-smoothstep(10.,72.,viewDist));';
    const slopeProjection=revision6?`float steepSurface=smoothstep(.14,.48,1.-abs(vGroundNormal.y));if(steepSurface>.005){vec2 uvX=gp.zy*.23+warp*.72,uvY=gp.xz*.23+warp*.72,uvZ=gp.xy*.23+warp*.72;vec3 grassTri=texture2D(grassTex,uvX).rgb*blend.x+texture2D(grassTex,uvY).rgb*blend.y+texture2D(grassTex,uvZ).rgb*blend.z;vec3 dryTri=texture2D(dryTex,uvX*.82).rgb*blend.x+texture2D(dryTex,uvY*.82).rgb*blend.y+texture2D(dryTex,uvZ*.82).rgb*blend.z;vec3 dirtTri=texture2D(dirtTex,uvX*.91).rgb*blend.x+texture2D(dirtTex,uvY*.91).rgb*blend.y+texture2D(dirtTex,uvZ*.91).rgb*blend.z;vec3 mudTri=texture2D(mudTex,uvX*.72).rgb*blend.x+texture2D(mudTex,uvY*.72).rgb*blend.y+texture2D(mudTex,uvZ*.72).rgb*blend.z;grassCol=mix(grassCol,mix(grassTri,rockCol,.58),steepSurface*.78);dryCol=mix(dryCol,mix(dryTri,rockCol,.62),steepSurface*.78);dirtCol=mix(dirtCol,mix(dirtTri,rockCol,.68),steepSurface*.84);mudCol=mix(mudCol,mix(mudTri*vec3(1.03,.98,.88),rockCol,.56),steepSurface*.78);}`:'';
    shader.uniforms.grassTex={value:grass};shader.uniforms.dryTex={value:dry};shader.uniforms.sandTex={value:sand};shader.uniforms.rockTex={value:rock};shader.uniforms.dirtTex={value:dirt};shader.uniforms.mudTex={value:mud};shader.uniforms.snowTex={value:snow};shader.uniforms.surfaceWetness=surfaceWetness;shader.uniforms.revision6Moss=revision6Moss;shader.uniforms.shaderStyle=styleUniforms.shaderStyle;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 surfaceWeights; attribute vec4 surfaceClimate; varying vec3 vGroundPosition; varying vec3 vGroundNormal; varying vec3 vGroundWeights; varying vec4 vGroundClimate;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGroundPosition=position; vGroundNormal=normal; vGroundWeights=surfaceWeights; vGroundClimate=surfaceClimate;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D grassTex; uniform sampler2D dryTex; uniform sampler2D sandTex; uniform sampler2D rockTex; uniform sampler2D dirtTex; uniform sampler2D mudTex; uniform sampler2D snowTex; uniform float surfaceWetness; uniform float revision6Moss; uniform float shaderStyle; varying vec3 vGroundPosition; varying vec3 vGroundNormal; varying vec3 vGroundWeights; varying vec4 vGroundClimate;\nfloat groundHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat groundNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(groundHash(i),groundHash(i+vec2(1.,0.)),f.x),mix(groundHash(i+vec2(0.,1.)),groundHash(i+1.),f.x),f.y);}');
    if(coastalPreview.value){
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`vec3 gp=vGroundPosition;vec3 blend=pow(abs(vGroundNormal),vec3(4.0));blend/=max(.001,blend.x+blend.y+blend.z);
      vec2 warp=vec2(groundNoise(gp.xz*.09),groundNoise(gp.zx*.07+17.));${sharedFields}vec2 guv=gp.xz*.23+warp*.28;
      vec3 grassCol=mix(texture2D(grassTex,guv).rgb,texture2D(grassTex,mat2(.8,.6,-.6,.8)*guv*.43+7.).rgb,.38);
      vec3 dryCol=mix(texture2D(dryTex,guv*.82).rgb,texture2D(dryTex,mat2(.6,.8,-.8,.6)*guv*.37+19.).rgb,.36);
      vec3 snowTri=texture2D(snowTex,gp.zy*.48).rgb*blend.x+texture2D(snowTex,gp.xz*.48).rgb*blend.y+texture2D(snowTex,gp.xy*.48).rgb*blend.z;vec3 snowCol=mix(snowTri,texture2D(snowTex,guv*1.9+31.).rgb,.18);snowCol*=mix(.88+.20*snowDrift,.72+.52*snowDrift,revision6Moss);
      // Reuse the snow texture's existing drift field to break up the Rev6
      // treeline/snowline. Legacy snapshots keep their original climate mask.
      float snowCover=mix(vGroundClimate.y,smoothstep(.24,.66,vGroundClimate.y+(snowDrift-.5)*.42),revision6Moss);
      vec3 sandCol=mix(texture2D(sandTex,gp.xz*.14+warp*.24).rgb,texture2D(sandTex,mat2(.54,-.84,.84,.54)*gp.xz*.095+warp*.35+13.7).rgb,smoothstep(.25,.75,macro)*.58);sandCol=mix(sandCol,texture2D(sandTex,gp.xz*.61+warp*.25).rgb,.22);sandCol*=mix(1.,.52+duneField*.96,revision6Moss);
      vec3 dirtCol=mix(texture2D(dirtTex,gp.xz*.27).rgb,texture2D(dirtTex,mat2(.6,-.8,.8,.6)*gp.xz*.19+13.).rgb,.38);vec3 mudCol=mix(texture2D(mudTex,guv*.72).rgb,texture2D(mudTex,mat2(.8,.6,-.6,.8)*guv*.42+29.).rgb,.38)*vec3(1.03,.98,.88);
      vec3 rockCol=texture2D(rockTex,gp.zy*.19).rgb*blend.x+texture2D(rockTex,gp.xz*.19).rgb*blend.y+texture2D(rockTex,gp.xy*.19).rgb*blend.z;rockCol*=mix(vec3(.53,.57,.55),vec3(.82,.79,.70),smoothstep(.28,.72,strata));
      ${macroField}float soil=smoothstep(.40,.67,macro)*(1.-vGroundWeights.x)*(1.-vGroundWeights.y*.65);grassCol=mix(grassCol,dirtCol,soil*.72);
      ${microField}float distMicroFade=1.-smoothstep(26.,84.,length(vViewPosition));float detailMicro=mix(.5,micro,.30+.70*distMicroFade);grassCol*=.78+.34*detailMicro;dirtCol*=.82+.28*detailMicro;sandCol*=.88+.22*detailMicro;${slopeProjection}
      float wetHeight=mix(gp.y,gp.y+(duneField-.5)*.85,revision6Moss);float shorelineWet=mix((1.-smoothstep(.08,2.6,gp.y))*.72,(1.-smoothstep(.08,1.35,wetHeight))*.78,revision6Moss);float wet=max(max(surfaceWetness*.58,shorelineWet),vGroundClimate.w*.62);float tidalBand=(1.-smoothstep(mix(1.1,.28,revision6Moss),mix(6.4,2.8,revision6Moss),wetHeight))*smoothstep(.16,.92,vGroundWeights.x)*revision6Moss;float sandWet=mix(max(wet*.64,tidalBand*.58),clamp(max(wet*.86,tidalBand*1.10),0.,1.),revision6Moss);sandCol=mix(sandCol,sandCol*vec3(.44,.52,.53),sandWet);dirtCol=mix(dirtCol,dirtCol*vec3(.65,.71,.74),wet*.50);mudCol=mix(mudCol,mudCol*vec3(.62,.70,.71),wet*.24);grassCol=mix(grassCol,grassCol*vec3(.71,.79,.75),wet*.26);rockCol=mix(rockCol,rockCol*vec3(.68,.75,.78),wet*.30);
      vec3 blendWeights=vGroundWeights;if(revision6Moss>.5){float edgeJitter=(macro-.5)*.32+(micro-.5)*.10;blendWeights=max(vec3(0.),vGroundWeights+vec3(edgeJitter*.65,edgeJitter*.80,-edgeJitter*.55));blendWeights/=max(.001,blendWeights.x+blendWeights.y+blendWeights.z);}
      vec3 climateGrass=mix(grassCol,dryCol,vGroundClimate.x);float shelteredSnow=snowCover*(1.-smoothstep(.20,.62,blendWeights.y))*(1.-smoothstep(.24,.72,1.-vGroundNormal.y));climateGrass=mix(climateGrass,snowCol,shelteredSnow);climateGrass=mix(climateGrass,climateGrass*vec3(.72,.88,.69),vGroundClimate.z*.24);climateGrass=mix(climateGrass,mudCol,vGroundClimate.w*.88);
      vec3 groundColor=sandCol*blendWeights.x+rockCol*blendWeights.y+climateGrass*blendWeights.z;float exposedSnow=snowCover*smoothstep(.16,.58,blendWeights.y)*smoothstep(.24,.72,1.-vGroundNormal.y)*.20;groundColor=mix(groundColor,snowCol,exposedSnow);
      float mossClimate=max(vGroundClimate.z*.62,vGroundClimate.w*.84)*(1.-vGroundClimate.x*.82)*(1.-vGroundClimate.y*.92);${mossField}float mossMask=smoothstep(.49,.72,mossNoise)*mossClimate*(1.-smoothstep(.22,.66,vGroundWeights.y))*(1.-smoothstep(.36,.82,vGroundWeights.x));mossMask*=revision6Moss*.32;vec3 mossTint=groundColor*vec3(.76,.91,.67);groundColor=mix(groundColor,mossTint,mossMask);
      // Reuse existing macro/micro fields to break up uniform Rev6 marsh mud
      // without adding texture fetches or changing any legacy revision.
      float mirePatch=macro*.62+micro*.38;float mireWetness=revision6Moss*smoothstep(.12,.46,vGroundClimate.w)*smoothstep(.34,.72,mirePatch);float mireSediment=smoothstep(.25,.78,mirePatch);vec3 mireTint=groundColor*mix(vec3(.54,.70,.68),vec3(.78,.80,.69),mireSediment);groundColor=mix(groundColor,mireTint,mireWetness*.62);
      // Revision 6 gives each ground family a different specular response,
      // reusing existing climate and moisture fields without extra samples.
      float sandRoughness=mix(.90,.54,sandWet);float rockRoughness=mix(.94,.68,wet*.72);float grassRoughness=mix(.94,.88,vGroundClimate.x);grassRoughness=mix(grassRoughness,.84,shelteredSnow*.72);grassRoughness=mix(grassRoughness,.83,vGroundClimate.w*.56);float groundRoughness=sandRoughness*vGroundWeights.x+rockRoughness*vGroundWeights.y+grassRoughness*vGroundWeights.z;groundRoughness=mix(groundRoughness,.83,exposedSnow);groundRoughness=mix(groundRoughness,.82,mireWetness*.7);groundRoughness=mix(groundRoughness,.97,mossMask*.55);diffuseColor.rgb*=groundColor;`);
    }else{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`vec3 gp=vGroundPosition;vec3 blend=pow(abs(vGroundNormal),vec3(4.0));blend/=max(.001,blend.x+blend.y+blend.z);
      vec2 warp=vec2(groundNoise(gp.xz*.09),groundNoise(gp.zx*.07+17.));${sharedFields}vec2 guv=gp.xz*.23+warp*.72;
      vec3 grassCol=mix(texture2D(grassTex,guv).rgb,texture2D(grassTex,mat2(.8,.6,-.6,.8)*guv*.43+7.).rgb,.38);
      vec3 dryCol=mix(texture2D(dryTex,guv*.82).rgb,texture2D(dryTex,mat2(.6,.8,-.8,.6)*guv*.37+19.).rgb,.36);
      vec3 snowTri=texture2D(snowTex,gp.zy*.48).rgb*blend.x+texture2D(snowTex,gp.xz*.48).rgb*blend.y+texture2D(snowTex,gp.xy*.48).rgb*blend.z;vec3 snowCol=mix(snowTri,texture2D(snowTex,guv*1.9+31.).rgb,.18);snowCol*=mix(.88+.20*snowDrift,.72+.52*snowDrift,revision6Moss);
      // Reuse the snow texture's existing drift field to break up the Rev6
      // treeline/snowline. Legacy snapshots keep their original climate mask.
      float snowCover=mix(vGroundClimate.y,smoothstep(.24,.66,vGroundClimate.y+(snowDrift-.5)*.42),revision6Moss);
      vec3 sandCol=mix(texture2D(sandTex,gp.xz*.16).rgb,texture2D(sandTex,gp.xz*.73+warp).rgb,.20);sandCol*=mix(1.,.38+duneField*1.24,revision6Moss);
      vec3 dirtCol=mix(texture2D(dirtTex,gp.xz*.27).rgb,texture2D(dirtTex,gp.xz*.91+13.).rgb,.25);vec3 mudCol=mix(texture2D(mudTex,guv*.72).rgb,texture2D(mudTex,mat2(.8,.6,-.6,.8)*guv*.42+29.).rgb,.32)*vec3(1.03,.98,.88);
      vec3 rockCol=texture2D(rockTex,gp.zy*.19).rgb*blend.x+texture2D(rockTex,gp.xz*.19).rgb*blend.y+texture2D(rockTex,gp.xy*.19).rgb*blend.z;rockCol*=mix(vec3(.53,.57,.55),vec3(.82,.79,.70),smoothstep(.28,.72,strata));
      ${macroField}float soil=smoothstep(.43,.69,macro)*(1.-vGroundWeights.x)*(1.-vGroundWeights.y*.65);grassCol=mix(grassCol,dirtCol,soil*.68);
      ${microField}float distMicroFade=1.-smoothstep(26.,84.,length(vViewPosition));float detailMicro=mix(.5,micro,.30+.70*distMicroFade);grassCol*=.83+.25*detailMicro;dirtCol*=.86+.22*detailMicro;${slopeProjection}
      float wetHeight=mix(gp.y,gp.y+(duneField-.5)*.85,revision6Moss);float shorelineWet=mix((1.-smoothstep(.08,2.6,gp.y))*.72,(1.-smoothstep(.08,1.35,wetHeight))*.78,revision6Moss);float wet=max(max(surfaceWetness*.58,shorelineWet),vGroundClimate.w*.62);float tidalBand=(1.-smoothstep(mix(1.1,.28,revision6Moss),mix(6.4,2.8,revision6Moss),wetHeight))*smoothstep(.16,.92,vGroundWeights.x)*revision6Moss;float sandWet=mix(max(wet*.64,tidalBand*.58),clamp(max(wet*.86,tidalBand*1.10),0.,1.),revision6Moss);sandCol=mix(sandCol,sandCol*vec3(.49,.57,.56),sandWet);dirtCol=mix(dirtCol,dirtCol*vec3(.67,.73,.75),wet*.48);mudCol=mix(mudCol,mudCol*vec3(.64,.72,.72),wet*.22);grassCol=mix(grassCol,grassCol*vec3(.73,.80,.76),wet*.24);rockCol=mix(rockCol,rockCol*vec3(.70,.76,.79),wet*.28);
      vec3 climateGrass=mix(grassCol,dryCol,vGroundClimate.x);float shelteredSnow=snowCover*(1.-smoothstep(.20,.62,vGroundWeights.y))*(1.-smoothstep(.24,.72,1.-vGroundNormal.y));climateGrass=mix(climateGrass,snowCol,shelteredSnow);climateGrass=mix(climateGrass,climateGrass*vec3(.72,.88,.69),vGroundClimate.z*.24);climateGrass=mix(climateGrass,mudCol,vGroundClimate.w*.88);
      vec3 groundColor=sandCol*vGroundWeights.x+rockCol*vGroundWeights.y+climateGrass*vGroundWeights.z;float exposedSnow=snowCover*smoothstep(.16,.58,vGroundWeights.y)*smoothstep(.24,.72,1.-vGroundNormal.y)*.20;groundColor=mix(groundColor,snowCol,exposedSnow);
      float mossClimate=max(vGroundClimate.z*.62,vGroundClimate.w*.84)*(1.-vGroundClimate.x*.82)*(1.-vGroundClimate.y*.92);${mossField}float mossMask=smoothstep(.49,.72,mossNoise)*mossClimate*(1.-smoothstep(.22,.66,vGroundWeights.y))*(1.-smoothstep(.36,.82,vGroundWeights.x));mossMask*=revision6Moss*.32;vec3 mossTint=groundColor*vec3(.76,.91,.67);groundColor=mix(groundColor,mossTint,mossMask);
      // Reuse existing macro/micro fields to break up uniform Rev6 marsh mud
      // without adding texture fetches or changing any legacy revision.
      float mirePatch=macro*.62+micro*.38;float mireWetness=revision6Moss*smoothstep(.12,.46,vGroundClimate.w)*smoothstep(.34,.72,mirePatch);float mireSediment=smoothstep(.25,.78,mirePatch);vec3 mireTint=groundColor*mix(vec3(.54,.70,.68),vec3(.78,.80,.69),mireSediment);groundColor=mix(groundColor,mireTint,mireWetness*.62);
      // Revision 6 gives each ground family a different specular response,
      // reusing existing climate and moisture fields without extra samples.
      float sandRoughness=mix(.90,.54,sandWet);float rockRoughness=mix(.94,.68,wet*.72);float grassRoughness=mix(.94,.88,vGroundClimate.x);grassRoughness=mix(grassRoughness,.84,shelteredSnow*.72);grassRoughness=mix(grassRoughness,.83,vGroundClimate.w*.56);float groundRoughness=sandRoughness*vGroundWeights.x+rockRoughness*vGroundWeights.y+grassRoughness*vGroundWeights.z;groundRoughness=mix(groundRoughness,.83,exposedSnow);groundRoughness=mix(groundRoughness,.82,mireWetness*.7);groundRoughness=mix(groundRoughness,.97,mossMask*.55);diffuseColor.rgb*=groundColor;`);
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float viewDist=length(vViewPosition);if(viewDist<72.){${reliefField}if(shaderStyle>2.5)relief*=1.72;vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);normal=normalize(abs(det)*normal-sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2));}`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,groundRoughness,revision6Moss);float surfaceWet= max(max(surfaceWetness*.68,(1.-smoothstep(.08,2.6,vGroundPosition.y))*.46),max(vGroundClimate.w*.50,mireWetness*.45)); roughnessFactor=mix(roughnessFactor,.44,surfaceWet);float swashHeight=vGroundPosition.y+(duneField-.5)*.28;float swashWet=revision6Moss*smoothstep(.38,1.,max(surfaceWetness*.92,(1.-smoothstep(.0,1.65,swashHeight))*.95));roughnessFactor=mix(roughnessFactor,.18,swashWet*.72*(1.-mossMask*.85));roughnessFactor=mix(roughnessFactor,.94,mossMask*.65);if(shaderStyle>2.5&&surfaceWetness>.04){float puddleNoise=groundNoise(vGroundPosition.xz*.21+vec2(groundNoise(vGroundPosition.xz*.07)*1.4));float puddleMask=smoothstep(.48,.70,puddleNoise)*smoothstep(.04,.52,surfaceWetness)*smoothstep(.90,.98,vGroundNormal.y)*(1.-vGroundWeights.x*.65);roughnessFactor=mix(roughnessFactor,.05,puddleMask);}');
  };return mat;
}

export interface TerrainCandidateLayer {
  id:string;
  albedo:THREE.Texture;
  normal:THREE.Texture|null;
  roughness:THREE.Texture|null;
  ao?:THREE.Texture|null;
  tileWidthMeters:number;
  tileHeightMeters:number;
  blend:'forest'|'grass'|'coast'|'snow'|'rock'|'mud'|'beach'|'meadow';
}
const terrainPreviewOriginals=new WeakMap<THREE.MeshStandardMaterial,{compile:THREE.Material['onBeforeCompile'];cacheKey:()=>string}>();
const terrainBlendExpression:Record<TerrainCandidateLayer['blend'],string>={
  forest:'smoothstep(.20,.62,vGroundClimate.z)*(1.-vGroundClimate.x*.72)*(1.-vGroundClimate.y*.88)*(1.-vGroundClimate.w*.62)',
  grass:'(1.-max(max(vGroundClimate.x*.76,vGroundClimate.y),max(vGroundClimate.z*.34,vGroundClimate.w*.66)))*smoothstep(.18,.48,vGroundWeights.z)',
  coast:'vGroundWeights.x*(1.-smoothstep(.75,5.2,gp.y))',
  snow:'smoothstep(.24,.66,vGroundClimate.y+(snowDrift-.5)*.24)',
  rock:'max(vGroundWeights.y,smoothstep(.22,.54,1.-abs(vGroundNormal.y))*.72)',
  mud:'smoothstep(.12,.48,vGroundClimate.w)*(.72+.28*groundNoise(gp.xz*.11+vec2(23.,-9.)))',
  // Coast showcase (QA/DEV only): full sand coverage at any height and every non-sand, non-snow, non-rock surface.
  beach:'smoothstep(.12,.55,vGroundWeights.x)',
  meadow:'vGroundWeights.z*(1.-snowCover)*(1.-vGroundClimate.w*.5)',
};
/** The landscape ground names its inputs differently and has no chunks left to hook into. This gives it the names and the places the candidate blend expects. */
function landscapeGroundHooks(source:string):string{
  const hook=(text:string,at:string,to:string)=>{if(!text.includes(at))throw new Error(`Terrain candidate preview: the landscape ground no longer contains "${at}"`);return text.replace(at,to);};
  let out=hook(source,'#include <common>',`#include <common>
#define vGroundNormal vLN
#define vGroundWeights vLW
#define vGroundClimate vLC
#define groundNoise lsF
#define snowCover snowW
#define macro mac
#define wet wetL
#define sandWet shore`);
  out=hook(out,'diffuseColor.rgb=col*mix(1.,ao,.35);','float snowDrift=lsF(gp.xz*.08);vec3 groundColor=col*mix(1.,ao,.35);diffuseColor.rgb*=groundColor;');
  out=hook(out,'roughnessFactor=mix(roughnessFactor,.04,pool);','roughnessFactor=mix(roughnessFactor,.04,pool);float mossMask=0.;roughnessFactor=mix(roughnessFactor,.94,mossMask*.65);');
  return hook(out,'normal=normalize(mat3(viewMatrix)*wN);','normal=normalize(mat3(viewMatrix)*wN);mat3 tbn=mat3(normalize(cross(mat3(viewMatrix)*vec3(0.,0.,1.),normal)*-1.),normalize(cross(normal,mat3(viewMatrix)*vec3(1.,0.,0.))*-1.),normal);\n#include <normal_fragment_maps>');
}
/** Temporarily blend a selected PBR surface into the existing biome-aware
 * terrain shader. It is only called by the null-save-slot Test World preview;
 * the original terrain material and its climate, wetness and slope logic stay
 * intact and are restored by passing an empty layer list. */
export function setTerrainCandidateLayers(material:THREE.MeshStandardMaterial,layers:readonly TerrainCandidateLayer[]):void{
  let original=terrainPreviewOriginals.get(material);
  if(!original){original={compile:material.onBeforeCompile,cacheKey:material.customProgramCacheKey.bind(material)};terrainPreviewOriginals.set(material,original);}
  if(!layers.length){material.onBeforeCompile=original.compile;material.customProgramCacheKey=original.cacheKey;material.userData.terrainCandidateLayers=[];material.needsUpdate=true;terrainPreviewOriginals.delete(material);return;}
  if(layers.length>2)throw new RangeError('Temporary terrain preview is limited to two PBR layers to bound fragment texture samplers');
  const entries=layers;
  material.onBeforeCompile=function(shader,renderer){
    Reflect.apply(original!.compile,this,[shader,renderer]);
    if(material.name==='landscape ground')shader.fragmentShader=landscapeGroundHooks(shader.fragmentShader);
    const declarations=entries.map((layer,i)=>`uniform sampler2D tidelandCandidateAlbedo${i};${layer.normal?`uniform sampler2D tidelandCandidateNormal${i};`:''}uniform sampler2D tidelandCandidateRoughness${i};${layer.ao?`uniform sampler2D tidelandCandidateAo${i};`:''}uniform vec2 tidelandCandidateScale${i};`).join('');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\n${declarations}`);
    const candidateSamples=entries.map((layer,i)=>`float tidelandCandidateWeight${i}=clamp(${terrainBlendExpression[layer.blend]}*(.88+.12*groundNoise(gp.xz*.37+vec2(${(i+1)*11}.0,${(i+3)*7}.0))),0.,.94);vec3 tidelandCandidateAxes${i}=pow(abs(vGroundNormal),vec3(4.));tidelandCandidateAxes${i}/=max(.001,tidelandCandidateAxes${i}.x+tidelandCandidateAxes${i}.y+tidelandCandidateAxes${i}.z);vec2 tidelandCandidateUvX${i}=gp.zy/tidelandCandidateScale${i};vec2 tidelandCandidateUvY${i}=gp.xz/tidelandCandidateScale${i};vec2 tidelandCandidateUvZ${i}=gp.xy/tidelandCandidateScale${i};vec3 tidelandCandidateColor${i}=texture2D(tidelandCandidateAlbedo${i},tidelandCandidateUvX${i}).rgb*tidelandCandidateAxes${i}.x+texture2D(tidelandCandidateAlbedo${i},tidelandCandidateUvY${i}).rgb*tidelandCandidateAxes${i}.y+texture2D(tidelandCandidateAlbedo${i},tidelandCandidateUvZ${i}).rgb*tidelandCandidateAxes${i}.z;${layer.blend==='beach'||layer.blend==='meadow'?`tidelandCandidateColor${i}=mix(tidelandCandidateColor${i},texture2D(tidelandCandidateAlbedo${i},mat2(.8,.6,-.6,.8)*tidelandCandidateUvY${i}*.23+vec2(.37,.11)).rgb,.42)*(.82+.30*macro);tidelandCandidateColor${i}=mix(tidelandCandidateColor${i},tidelandCandidateColor${i}*vec3(.52,.58,.58),${layer.blend==='beach'?'sandWet':'wet*.35'});`:''}`).join('\n');
    const candidateWeightTotal=entries.map((_,i)=>`tidelandCandidateWeight${i}`).join('+');
    const candidateComposite=entries.map((_,i)=>`tidelandCandidateColor${i}*tidelandCandidateWeight${i}`).join('+');
    const normalizedWeights=entries.map((_,i)=>`float tidelandCandidateApply${i}=tidelandCandidateWeight${i}*min(1.,.94/max(tidelandCandidateWeightTotal,.0001));`).join('');
    const colorBlend=`${candidateSamples}\nfloat tidelandCandidateWeightTotal=${candidateWeightTotal};${normalizedWeights}vec3 tidelandCandidateComposite=(${candidateComposite})/max(tidelandCandidateWeightTotal,.0001);diffuseColor.rgb=mix(diffuseColor.rgb,tidelandCandidateComposite,min(tidelandCandidateWeightTotal,.94));`;
    shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb*=groundColor;',`diffuseColor.rgb*=groundColor;\n${colorBlend}`);
    const normalEntries=entries.filter(layer=>layer.normal),normalBlend=normalEntries.map(layer=>{const i=entries.indexOf(layer);return `vec3 tidelandCandidateN${i}=texture2D(tidelandCandidateNormal${i},tidelandCandidateUvY${i}).xyz*2.-1.;vec3 tidelandCandidateWorldN${i}=normalize(tbn*tidelandCandidateN${i});float tidelandCandidateFlat${i}=1.-smoothstep(.15,.55,1.-abs(vGroundNormal.y));float tidelandCandidateNormalWeight${i}=tidelandCandidateApply${i}*tidelandCandidateFlat${i}*.52;`;}).join('\n');
    if(normalEntries.length){const total=normalEntries.map(layer=>`tidelandCandidateNormalWeight${entries.indexOf(layer)}`).join('+'),weighted=normalEntries.map(layer=>`tidelandCandidateWorldN${entries.indexOf(layer)}*tidelandCandidateNormalWeight${entries.indexOf(layer)}`).join('+');shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n${normalBlend}\nfloat tidelandCandidateNormalTotal=${total};vec3 tidelandCandidateNormalComposite=normal*max(0.,1.-tidelandCandidateNormalTotal)+${weighted};normal=normalize(tidelandCandidateNormalComposite);`);}
    const roughnessEntries=entries.filter(layer=>layer.roughness),roughnessBlend=roughnessEntries.map(layer=>{const i=entries.indexOf(layer);return `float tidelandCandidateRough${i}=texture2D(tidelandCandidateRoughness${i},tidelandCandidateUvX${i}).r*tidelandCandidateAxes${i}.x+texture2D(tidelandCandidateRoughness${i},tidelandCandidateUvY${i}).r*tidelandCandidateAxes${i}.y+texture2D(tidelandCandidateRoughness${i},tidelandCandidateUvZ${i}).r*tidelandCandidateAxes${i}.z;`;}).join('\n');
    if(roughnessEntries.length){const total=roughnessEntries.map(layer=>`tidelandCandidateApply${entries.indexOf(layer)}`).join('+'),weighted=roughnessEntries.map(layer=>`tidelandCandidateRough${entries.indexOf(layer)}*tidelandCandidateApply${entries.indexOf(layer)}`).join('+');shader.fragmentShader=shader.fragmentShader.replace('roughnessFactor=mix(roughnessFactor,.94,mossMask*.65);',`roughnessFactor=mix(roughnessFactor,.94,mossMask*.65);\n${roughnessBlend}\nfloat tidelandCandidateRoughnessTotal=${total};float tidelandCandidateRoughnessComposite=(${weighted})/max(tidelandCandidateRoughnessTotal,.0001);roughnessFactor=mix(roughnessFactor,tidelandCandidateRoughnessComposite,min(tidelandCandidateRoughnessTotal,.94));`);}
    const aoEntries=entries.filter(layer=>layer.ao),aoBlend=aoEntries.map(layer=>{const i=entries.indexOf(layer);return `float tidelandCandidateAo${i}=texture2D(tidelandCandidateAo${i},tidelandCandidateUvX${i}).r*tidelandCandidateAxes${i}.x+texture2D(tidelandCandidateAo${i},tidelandCandidateUvY${i}).r*tidelandCandidateAxes${i}.y+texture2D(tidelandCandidateAo${i},tidelandCandidateUvZ${i}).r*tidelandCandidateAxes${i}.z;`;}).join('\n');
    if(aoEntries.length){const total=aoEntries.map(layer=>`tidelandCandidateApply${entries.indexOf(layer)}`).join('+'),weighted=aoEntries.map(layer=>`tidelandCandidateAo${entries.indexOf(layer)}*tidelandCandidateApply${entries.indexOf(layer)}`).join('+');shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>\n${aoBlend}\nfloat tidelandCandidateAoWeightTotal=${total};float tidelandCandidateAoComposite=(${weighted})/max(tidelandCandidateAoWeightTotal,.0001);reflectedLight.indirectDiffuse*=mix(1.,tidelandCandidateAoComposite,min(tidelandCandidateAoWeightTotal,.94));`);}
    entries.forEach((layer,i)=>{
      shader.uniforms[`tidelandCandidateAlbedo${i}`]={value:layer.albedo};
      if(layer.normal)shader.uniforms[`tidelandCandidateNormal${i}`]={value:layer.normal};
      shader.uniforms[`tidelandCandidateRoughness${i}`]={value:layer.roughness};
      if(layer.ao)shader.uniforms[`tidelandCandidateAo${i}`]={value:layer.ao};
      shader.uniforms[`tidelandCandidateScale${i}`]={value:new THREE.Vector2(layer.tileWidthMeters,layer.tileHeightMeters)};
    });
  };
  material.customProgramCacheKey=()=>`${original!.cacheKey()}|tideland-test-world-terrain-candidates-${entries.map(layer=>`${layer.id}:${layer.blend}:${!!layer.normal}:${!!layer.roughness}:${!!layer.ao}`).join('|')}`;
  material.userData.terrainCandidateLayers=entries.map(({id,blend,ao,normal})=>({id,blend,hasAo:!!ao,hasNormal:!!normal}));material.needsUpdate=true;
}
export function rockMaterialStyle(worldRevision:number):{resourceTint:number;outcropTint:number;vertexColors:boolean} {
  const revision6=worldRevision>=6;return{resourceTint:revision6?0x999b93:0xd5d0bf,outcropTint:worldRevision>=7?0xa6a398:0xd5d0bf,vertexColors:revision6};
}
/** Linear vertex tint for instanced Revision-6 outcrops. Keep it near neutral
 * because it multiplies the material albedo and the rock's authored facet colors. */
export function rockInstanceTint(biome:string,x:number,z:number,tone:number):THREE.Color {
  const alpine=biome==='SNOW / ALPINE'||biome==='ROCKY MOUNTAIN',arid=biome==='ARID';
  const hue=alpine?.58:arid?.105:.17,saturation=alpine?.10:arid?.18:.14;
  const variation=Math.sin(x*1.71+z*.93)*.018,lightness=.58+THREE.MathUtils.clamp(tone,0,1)*.13;
  const tint=new THREE.Color().setHSL(hue+variation,saturation,lightness);
  // Reserve a tiny green-channel signature for the instanced shader's moss
  // eligibility. The offset stays subtle, while separating temperate from
  // arid/alpine rocks even across tone and hue variation.
  if(biome==='TEMPERATE FOREST'||biome==='TEMPERATE GRASSLAND'||biome==='WETLAND / MARSH')tint.g+=.04;
  else if(arid||biome==='COAST')tint.g-=.04;
  return tint;
}
/** Keep authored leaf hue/value relationships while preventing a dark GLB base factor from multiplying instance tint into near-black foliage. */
export function liftFoliageBaseColor(color:THREE.Color,targetPeak=.46):THREE.Color{
  const peak=Math.max(color.r,color.g,color.b);return peak>0&&peak<targetPeak?color.clone().multiplyScalar(targetPeak/peak):color.clone();
}
export function stoneWeatherShader(enabled:boolean):{uniform:string;diffuse:string;roughness:string}{
  return{uniform:'uniform float surfaceWetness;',diffuse:`float stoneWet=surfaceWetness*${enabled?'1.':'0.'};diffuseColor.rgb*=mix(1.,.78,clamp(stoneWet*.58,0.,.58));`,roughness:'roughnessFactor=mix(roughnessFactor,.56,clamp(stoneWet*.58,0.,.58));'};
}
export function stoneMaterial(tint=0xb0ada0,vertexColors=true,surfaceWetness?:{value:number}):THREE.MeshStandardMaterial {
  addStartupCounter('mat.stoneMaterial',1);
  return measureSync('mat.stoneMaterial','world',()=>{
    const worldSpaceDetail=!!surfaceWetness,tex=worldSpaceDetail?mineralColorTexture('rock',773):groundTexture('rock',773),wetnessUniform=surfaceWetness??{value:0};
    let roughnessMap:THREE.DataTexture;
    let normalMap:THREE.DataTexture|null=null;
    if(worldSpaceDetail){
      roughnessMap=acquireSharedTexture('world:stone:mineralRoughness:rock:773:128:r3',()=>{
        const size=128,roughness=acquireSharedProceduralData('mineral:rock:773:128',()=>mineralMaps('rock',773,size)).roughness;
        const map=new THREE.DataTexture(roughness,size,size,THREE.RGBAFormat);
        map.colorSpace=THREE.NoColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(3,3);
        map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
        return map;
      });
    }else{
      const detail=rockSurfaceMaps((Number(tint)^773)>>>0);
      roughnessMap=detail.roughness;
      normalMap=detail.normal;
    }
    const mat=new THREE.MeshStandardMaterial({map:tex,color:tint,vertexColors,roughness:.90,roughnessMap,normalMap,normalScale:new THREE.Vector2(.16,.16),metalness:.015});
    mat.customProgramCacheKey=()=>`tideland-stone-detail-v5-${worldSpaceDetail?'world':'local'}-${surfaceWetness?'weather':'static'}`;
    mat.userData.textures=normalMap?[tex,roughnessMap,normalMap]:[tex,roughnessMap];
    if(surfaceWetness)mat.userData.surfaceWetness=surfaceWetness;
    const weather=stoneWeatherShader(!!surfaceWetness);mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vStonePos; varying vec3 vStoneNormal; varying vec3 vStoneWorldNormal; varying float vStoneMossClimate;');
      if(worldSpaceDetail){
        shader.vertexShader=shader.vertexShader.replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\nmat3 stoneViewRotation=mat3(viewMatrix);vStoneNormal=normalize(vec3(dot(stoneViewRotation[0],transformedNormal),dot(stoneViewRotation[1],transformedNormal),dot(stoneViewRotation[2],transformedNormal)));');
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 stoneWorldPosition=vec4(transformed,1.);vec3 stoneWorldNormal=objectNormal;vStoneMossClimate=0.;\n#ifdef USE_INSTANCING\nstoneWorldPosition=instanceMatrix*stoneWorldPosition;stoneWorldNormal=mat3(instanceMatrix)*stoneWorldNormal;\n#endif\n#ifdef USE_INSTANCING_COLOR\nvStoneMossClimate=smoothstep(.08,.11,instanceColor.g-instanceColor.b);\n#endif\nvStonePos=(modelMatrix*stoneWorldPosition).xyz;vStoneWorldNormal=normalize(mat3(modelMatrix)*stoneWorldNormal);');
      }else shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStonePos=position;vStoneNormal=normal;vStoneWorldNormal=normal;vStoneMossClimate=0.;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\n${weather.uniform} varying vec3 vStonePos; varying vec3 vStoneNormal; varying vec3 vStoneWorldNormal; varying float vStoneMossClimate;`);shader.uniforms.surfaceWetness=wetnessUniform;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`// Projection weights use the stable world-space normal, not the camera-space shading normal.\nvec3 bn=pow(abs(vStoneWorldNormal),vec3(4.));bn/=max(.001,bn.x+bn.y+bn.z);vec3 stoneDetail=texture2D(map,vStonePos.yz*.7).rgb*bn.x+texture2D(map,vStonePos.xz*.7).rgb*bn.y+texture2D(map,vStonePos.xy*.7).rgb*bn.z;float stoneHeight=dot(stoneDetail,vec3(.333));diffuseColor.rgb*=.74+stoneDetail*1.05;// Generated rock albedo samples are linear-space values near .14, not unit white.\nfloat stoneMoss=smoothstep(.10,.19,stoneHeight)*smoothstep(.48,.82,max(0.,vStoneWorldNormal.y))*(1.-smoothstep(24.,42.,vStonePos.y))*vStoneMossClimate;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.68,.86,.53),stoneMoss*.42);${weather.diffuse}`);if(worldSpaceDetail)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n// World-space relief stays consistent as an instanced boulder changes scale.\nvec3 stoneDx=dFdx(vViewPosition),stoneDy=dFdy(vViewPosition),stoneR1=cross(stoneDy,normal),stoneR2=cross(normal,stoneDx);float stoneDet=dot(stoneDx,stoneR1);normal=normalize(abs(stoneDet)*normal-sign(stoneDet)*(.075*(dFdx(stoneHeight)*stoneR1+dFdy(stoneHeight)*stoneR2)));`);shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.96,stoneMoss*.35);\n${weather.roughness}`);
    };return mat;
  });
}


export function groundDecalTexture(seed:number,kind:'soil'|'leaves'|'stone'|'mud'|'moss'|'oil'|'rust'|'puddle'):THREE.CanvasTexture {
  const [c,ctx]=canvas(256),rand=randomSource(seed);ctx.clearRect(0,0,256,256);
  const base=kind==='soil'?'92,70,45':kind==='leaves'?'72,66,37':kind==='mud'?'53,54,46':kind==='moss'?'71,88,48':kind==='oil'?'25,29,28':kind==='rust'?'112,61,37':kind==='puddle'?'50,87,98':'88,91,84';
  for(let i=0;i<180;i++){const a=rand()*Math.PI*2,r=Math.sqrt(rand())*104,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r,s=kind==='leaves'?2+rand()*8:kind==='moss'?1.5+rand()*5:kind==='mud'?5+rand()*19:kind==='oil'?7+rand()*21:kind==='rust'?2+rand()*8:4+rand()*17;const alpha=(1-r/112)*(.035+rand()*(kind==='mud'?.15:kind==='oil'?.19:kind==='rust'?.17:.12));ctx.fillStyle=`rgba(${base},${Math.max(0,alpha)})`;ctx.beginPath();ctx.ellipse(x,y,s,s*(.3+rand()*.55),rand()*6.28,0,Math.PI*2);ctx.fill();}
  if(kind==='moss')for(let i=0;i<42;i++){const x=32+rand()*192,y=32+rand()*192;ctx.strokeStyle=`rgba(139,151,83,${.08+rand()*.16})`;ctx.lineWidth=.7+rand()*1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+(rand()-.5)*9,y-5-rand()*4,x+(rand()-.5)*13,y-7-rand()*8);ctx.stroke();}
  if(kind==='mud')for(let i=0;i<12;i++){const x=45+rand()*166,y=45+rand()*166;ctx.strokeStyle=`rgba(35,39,35,${.045+rand()*.08})`;ctx.lineWidth=2+rand()*5;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+(rand()-.5)*30,y+(rand()-.5)*14,x+(rand()-.5)*44,y+(rand()-.5)*24);ctx.stroke();}
  if(kind==='oil')for(let i=0;i<9;i++){const x=60+rand()*136,y=76+rand()*112;ctx.strokeStyle=`rgba(24,27,26,${.12+rand()*.14})`;ctx.lineWidth=1.5+rand()*5;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+(rand()-.5)*24,y+rand()*14,x+(rand()-.5)*38,y+rand()*30);ctx.stroke();}
  if(kind==='rust')for(let i=0;i<80;i++){const x=24+rand()*208,y=24+rand()*208,s=.8+rand()*3.5;ctx.fillStyle=`rgba(${rand()>.55?'151,85,46':'73,51,39'},${.06+rand()*.18})`;ctx.beginPath();ctx.ellipse(x,y,s,s*(.4+rand()*.8),rand()*6.28,0,Math.PI*2);ctx.fill();}
  const radial=ctx.createRadialGradient(128,128,18,128,128,122);radial.addColorStop(0,`rgba(${base},${kind==='mud'?.14:kind==='moss'?.08:kind==='oil'?.18:kind==='rust'?.12:kind==='puddle'?.96:.10})`);radial.addColorStop(.72,`rgba(${base},${kind==='puddle'?.46:.035})`);radial.addColorStop(1,`rgba(${base},0)`);ctx.fillStyle=radial;ctx.fillRect(0,0,256,256);
  if(kind==='puddle')for(let i=0;i<10;i++){const x=52+rand()*152,y=52+rand()*152,r=4+rand()*17;ctx.strokeStyle=`rgba(190,211,203,${.012+rand()*.025})`;ctx.lineWidth=.6+rand()*.8;ctx.beginPath();ctx.ellipse(x,y,r,r*(.3+rand()*.35),rand()*6.28,0,Math.PI*2);ctx.stroke();}
  return texture(c);
}
