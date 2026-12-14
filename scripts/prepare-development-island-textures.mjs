import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {mkdir,readFile,stat} from 'node:fs/promises';
import {dirname,join} from 'node:path';

const sourceRoot=process.env.TIDELAND_TEXTURE_SOURCE||'/tmp/tideland-approved-assets';
const outputRoot='public/assets/development-island/materials';
const materials={
  'rock-01':join(sourceRoot,'rock_01'),
  'ground-085':join(sourceRoot,'Ground085/selected')
};
const sizes=[512,1024,2048];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

for(const [id,folder] of Object.entries(materials))for(const channel of ['albedo','normal','roughness']){
  const input=join(folder,`${channel}.jpg`),inputBytes=await readFile(input),meta=await sharp(inputBytes).metadata();
  if(!meta.width||!meta.height||meta.width<2048||meta.height<2048)throw Error(`${input}: expected an approved 2K+ source map`);
  for(const size of sizes){
    const path=join(outputRoot,id,`${channel}-${size}.webp`);await mkdir(dirname(path),{recursive:true});
    if(channel==='normal'){
      const {data,info}=await sharp(inputBytes).resize(size,size,{fit:'fill',kernel:'lanczos3'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
      for(let i=0;i<data.length;i+=info.channels){let x=data[i]/127.5-1,y=data[i+1]/127.5-1,z=data[i+2]/127.5-1;const length=Math.hypot(x,y,z)||1;x/=length;y/=length;z/=length;data[i]=Math.round((x*.5+.5)*255);data[i+1]=Math.round((y*.5+.5)*255);data[i+2]=Math.round((z*.5+.5)*255);}
      await sharp(data,{raw:{width:info.width,height:info.height,channels:info.channels}}).webp({lossless:true}).toFile(path);
    }else await sharp(inputBytes).resize(size,size,{fit:'fill',kernel:'lanczos3'}).webp({quality:92,effort:6}).toFile(path);
    const bytes=await readFile(path),outputMeta=await sharp(bytes).metadata(),file=await stat(path);
    if(outputMeta.width!==size||outputMeta.height!==size)throw Error(`${path}: unexpected output dimensions`);
    console.log(JSON.stringify({id,channel,size,width:outputMeta.width,height:outputMeta.height,bytes:file.size,sha256:hash(bytes),sourceBytes:inputBytes.length,sourceSha256:hash(inputBytes),sourceWidth:meta.width,sourceHeight:meta.height,path}));
  }
}
