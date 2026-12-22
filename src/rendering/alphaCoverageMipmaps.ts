import * as THREE from 'three';

export interface AlphaCoverageMipLevel {width:number;height:number;data:Uint8Array;coverage:number;alphaScale:number;}

const SRGB=Float64Array.from({length:256},(_,value)=>{const channel=value/255;return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4;});
const decodeSrgb=(value:number)=>SRGB[value]!;
const encodeSrgb=(value:number)=>{const channel=value<=.0031308?12.92*value:1.055*value**(1/2.4)-.055;return Math.max(0,Math.min(255,Math.round(channel*255)));};
const coverageOf=(data:Uint8Array,threshold:number)=>{let covered=0;for(let i=3;i<data.length;i+=4)if(data[i]!>=threshold)covered++;return covered/(data.length/4);};

function correctCoverage(data:Uint8Array,target:number,threshold:number):{data:Uint8Array;coverage:number;alphaScale:number}{
  let low=0,high=4,bestScale=1,bestData=data,bestDifference=Infinity,bestCoverage=coverageOf(data,threshold);
  for(let iteration=0;iteration<18;iteration++){
    const scale=(low+high)*.5,candidate=data.slice();
    for(let i=3;i<candidate.length;i+=4)candidate[i]=Math.min(255,Math.round(data[i]!*scale));
    const coverage=coverageOf(candidate,threshold),difference=Math.abs(coverage-target);
    if(difference<bestDifference){bestDifference=difference;bestScale=scale;bestData=candidate;bestCoverage=coverage;}
    if(coverage<target)low=scale;else high=scale;
  }
  // Eight-bit alpha histograms can have gaps: a uniform scale may jump several
  // texels across the target. Move only the nearest threshold texels so each
  // mip reaches the closest representable covered-pixel count.
  const pixelCount=bestData.length/4,targetCount=Math.round(target*pixelCount),covered:number[]=[],uncovered:number[]=[];
  for(let offset=3,index=0;offset<bestData.length;offset+=4,index++)(bestData[offset]!>=threshold?covered:uncovered).push(index);
  const tieBreak=(index:number)=>Math.imul(index^0x9e3779b9,0x85ebca6b)>>>0;
  if(covered.length>targetCount){
    covered.sort((a,b)=>bestData[a*4+3]!-bestData[b*4+3]!||tieBreak(a)-tieBreak(b));
    for(let i=0;i<covered.length-targetCount;i++)bestData[covered[i]!*4+3]=threshold-1;
  }else if(covered.length<targetCount){
    uncovered.sort((a,b)=>bestData[b*4+3]!-bestData[a*4+3]!||tieBreak(a)-tieBreak(b));
    for(let i=0;i<targetCount-covered.length;i++)bestData[uncovered[i]!*4+3]=threshold;
  }
  bestCoverage=coverageOf(bestData,threshold);
  return{data:bestData,coverage:bestCoverage,alphaScale:bestScale};
}

function downsample(source:Uint8Array,width:number,height:number):{data:Uint8Array;width:number;height:number}{
  const nextWidth=Math.max(1,width>>1),nextHeight=Math.max(1,height>>1),data=new Uint8Array(nextWidth*nextHeight*4);
  for(let y=0;y<nextHeight;y++)for(let x=0;x<nextWidth;x++){
    let alphaSum=0,red=0,green=0,blue=0;
    for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
      const sx=Math.min(width-1,x*2+dx),sy=Math.min(height-1,y*2+dy),offset=(sy*width+sx)*4,alpha=source[offset+3]!/255;
      alphaSum+=alpha;red+=decodeSrgb(source[offset]!)*alpha;green+=decodeSrgb(source[offset+1]!)*alpha;blue+=decodeSrgb(source[offset+2]!)*alpha;
    }
    const offset=(y*nextWidth+x)*4;
    if(alphaSum>0){data[offset]=encodeSrgb(red/alphaSum);data[offset+1]=encodeSrgb(green/alphaSum);data[offset+2]=encodeSrgb(blue/alphaSum);}
    data[offset+3]=Math.round(alphaSum*255/4);
  }
  return{data,width:nextWidth,height:nextHeight};
}

/** Build a complete CPU mip chain while matching source alpha-test coverage
 * to the closest representable texel count at every level. */
export function buildAlphaCoverageMipmaps(source:Uint8Array,width:number,height:number,alphaTest=.5):AlphaCoverageMipLevel[]{
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||source.length!==width*height*4)throw new Error('Expected tightly packed RGBA source pixels');
  if(!(alphaTest>0&&alphaTest<1))throw new Error('Alpha test threshold must be between zero and one');
  const threshold=Math.ceil(alphaTest*255),baseCoverage=coverageOf(source,threshold),mips:AlphaCoverageMipLevel[]=[{width,height,data:source.slice(),coverage:baseCoverage,alphaScale:1}];let previous=source,previousWidth=width,previousHeight=height;
  while(previousWidth>1||previousHeight>1){const raw=downsample(previous,previousWidth,previousHeight),corrected=correctCoverage(raw.data,baseCoverage,threshold);mips.push({width:raw.width,height:raw.height,...corrected});previous=corrected.data;previousWidth=raw.width;previousHeight=raw.height;}
  return mips;
}

/** Create a WebGL DataTexture from a decoded RGBA image with explicit coverage-
 * preserved mip levels. Intended for isolated cutout model candidates. */
export function createAlphaCoverageDataTexture(source:THREE.Texture,alphaTest=.5):THREE.DataTexture{
  const image=source.image as CanvasImageSource&{width:number;height:number};
  if(!image||!image.width||!image.height)throw new Error('Alpha atlas image is not decoded');
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw new Error('Canvas 2D context unavailable for alpha mip generation');
  context.drawImage(image,0,0,image.width,image.height);
  const pixels=context.getImageData(0,0,image.width,image.height).data,mipmaps=buildAlphaCoverageMipmaps(new Uint8Array(pixels),image.width,image.height,alphaTest);
  const dataTexture=new THREE.DataTexture(mipmaps[0]!.data,image.width,image.height,THREE.RGBAFormat,THREE.UnsignedByteType);dataTexture.copy(source);
  dataTexture.image={data:mipmaps[0]!.data,width:image.width,height:image.height};dataTexture.mipmaps=mipmaps.map(({data,width,height})=>({data,width,height}));
  dataTexture.generateMipmaps=false;dataTexture.unpackAlignment=1;dataTexture.minFilter=source.minFilter;dataTexture.magFilter=source.magFilter;dataTexture.colorSpace=source.colorSpace;dataTexture.name=`${source.name} · alpha-coverage mip chain`;
  const target=mipmaps[0]!.coverage;dataTexture.userData.tidelandAlphaCoverage={alphaTest,base:target,levels:mipmaps.map(({width,height,coverage,alphaScale})=>({width,height,coverage,error:Math.abs(coverage-target),alphaScale}))};dataTexture.needsUpdate=true;
  return dataTexture;
}

/**
 * Mip chain of a plant atlas that keeps the leaf cover of every cell on its own. Ordinary mips average a thin spray
 * to an alpha below the cutout threshold, so distant pines and birches lost all leaves. A cell a few pixels wide can
 * only be shown or hidden as a whole, so there the cover is raised to about a third.
 */
export function buildAtlasCoverageMipmaps(source:Uint8Array,size:number,cells:number,alphaTest:number):{data:Uint8Array;width:number;height:number}[]{
  if(!Number.isInteger(size/cells)||source.length!==size*size*4)throw new Error('Expected a square atlas with whole cells');
  const threshold=Math.ceil(alphaTest*255),mips=[{data:source,width:size,height:size}],histogram=new Uint32Array(256);let raw=mips[0]!;
  const eachTexel=(width:number,column:number,row:number,visit:(x:number,y:number)=>void)=>{const cell=width/cells;for(let y=row*cell;y<(row+1)*cell;y++)for(let x=column*cell;x<(column+1)*cell;x++)visit(x,y);};
  const target=Array.from({length:cells*cells},(_,index)=>{let covered=0;eachTexel(size,index%cells,Math.floor(index/cells),(x,y)=>{if(source[(y*size+x)*4+3]!>=threshold)covered++;});return covered/(size/cells)**2;});
  while(raw.width>1){
    raw=downsample(raw.data,raw.width,raw.height);const width=raw.width,data=raw.data.slice(),cell=width/cells,alpha=(x:number,y:number)=>raw.data[(y*width+x)*4+3]!;
    if(cell>=1)for(let index=0;index<cells*cells;index++){
      if(!target[index])continue;const column=index%cells,row=Math.floor(index/cells),endX=(column+1)*cell-1,endY=(row+1)*cell-1;let samples=0;
      // The GPU blends between texels, so the cover is measured on blended samples; texels alone would make leaves too fat.
      histogram.fill(0);eachTexel(width,column,row,(x,y)=>{const right=Math.min(endX,x+1),below=Math.min(endY,y+1),a=alpha(x,y),b=alpha(right,y),c=alpha(x,below),d=alpha(right,below);for(const value of [a,(a+b)/2,(a+c)/2,(a+b+c+d)/4]){histogram[Math.round(value)]!++;samples++;}});
      const wanted=Math.max(1,Math.round((cell<=8?Math.max(target[index]!,.3):target[index]!)*samples));
      let cut=255,covered=histogram[255]!;while(cut>1&&covered<wanted)covered+=histogram[--cut]!;
      if(cut<threshold){const scale=threshold/cut;eachTexel(width,column,row,(x,y)=>{const offset=(y*width+x)*4+3;data[offset]=Math.min(255,Math.ceil(data[offset]!*scale));});}
    }
    mips.push({data,width,height:raw.height});
  }
  return mips;
}

/** The decoded atlas with cover-preserving mips; takes the same texture memory as the automatic chain. */
export function createAtlasCoverageTexture(source:THREE.Texture,cells:number,alphaTest:number):THREE.DataTexture{
  const image=source.image as CanvasImageSource&{width:number;height:number},canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw new Error('Canvas 2D context unavailable for alpha mip generation');context.drawImage(image,0,0);
  const mipmaps=buildAtlasCoverageMipmaps(new Uint8Array(context.getImageData(0,0,image.width,image.height).data.buffer),image.width,cells,alphaTest),texture=new THREE.DataTexture(mipmaps[0]!.data,image.width,image.height,THREE.RGBAFormat,THREE.UnsignedByteType);
  texture.copy(source as THREE.DataTexture);texture.image={data:mipmaps[0]!.data,width:image.width,height:image.height};texture.mipmaps=mipmaps;texture.generateMipmaps=false;texture.unpackAlignment=1;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  return texture;
}
