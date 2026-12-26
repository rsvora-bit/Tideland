// lift-dark-icons.mjs <dir>…: icons whose picture is darker than the slot behind it are lifted to a readable level. The first folder is measured, all get the same file.
import {readdirSync,writeFileSync} from 'node:fs';import sharp from 'sharp';
const [first,...others]=process.argv.slice(2),TARGET=74;
for(const file of readdirSync(first).filter(name=>name.endsWith('.webp'))){
  const {data,info}=await sharp(`${first}/${file}`).ensureAlpha().raw().toBuffer({resolveWithObject:true});let sum=0,n=0;for(let i=0;i<data.length;i+=4)if(data[i+3]>128){sum+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];n++;}
  const mean=sum/n;if(mean>=TARGET)continue;const gamma=Math.log(TARGET/255)/Math.log(mean/255);for(let i=0;i<data.length;i+=4)for(let c=0;c<3;c++)data[i+c]=Math.round(255*(data[i+c]/255)**gamma);
  const out=await sharp(data,{raw:info}).webp({quality:90,alphaQuality:100}).toBuffer();for(const dir of [first,...others])writeFileSync(`${dir}/${file}`,out);console.log(file,mean.toFixed(0),'->',TARGET);
}
