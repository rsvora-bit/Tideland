// Packs the baked foliage cells into one shared 4x4 atlas. node tools/world-art/pack-foliage-atlas.mjs <cellsDir> <outDir>
// albedo-alpha-{2048,1024,512}.webp : sRGB colour (dilated under transparent texels, no dark fringes) + coverage alpha.
// normal-1024.webp : camera-space normal of the modelled sprays (OpenGL, +Y up), flat outside the silhouette.
import sharp from 'sharp';import {createHash} from 'node:crypto';import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
export const CELLS=['spruce','fir','pine','dead','oak','birch','beech','palm','fern','bilberry','grass','drygrass','meadow','flax','heather','reed'];
const [src,out]=process.argv.slice(2),S=512,G=4,N=S*G;mkdirSync(out,{recursive:true});
const rgba=Buffer.alloc(N*N*4),nrm=Buffer.alloc(N*N*3);
await Promise.all(CELLS.map(async(name,index)=>{
  const load=f=>sharp(`${src}/${name}-${f}.png`).resize(S,S,{kernel:'lanczos3'}).raw().toBuffer({resolveWithObject:true});
  const [{data:c,info},{data:n,info:ni}]=await Promise.all([load('col'),load('nrm')]),ch=info.channels,nc=ni.channels;
  const col=new Float32Array(S*S*3),w=new Float32Array(S*S);
  for(let i=0;i<S*S;i++){const a=c[i*ch+3]/255;w[i]=a>.5?1:0;for(let k=0;k<3;k++)col[i*3+k]=c[i*ch+k];}
  // push-pull style dilation: repeatedly average known neighbours outwards
  let known=Uint8Array.from(w);const avg=[0,0,0];let cnt=0;for(let i=0;i<S*S;i++)if(known[i]){cnt++;for(let k=0;k<3;k++)avg[k]+=col[i*3+k];}for(let k=0;k<3;k++)avg[k]/=cnt||1;
  for(let pass=0;pass<24;pass++){const next=Uint8Array.from(known);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x;if(known[i])continue;let m=0,r=0,g=0,b=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=S||Y>=S)continue;const j=Y*S+X;if(known[j]){m++;r+=col[j*3];g+=col[j*3+1];b+=col[j*3+2];}}if(m){col[i*3]=r/m;col[i*3+1]=g/m;col[i*3+2]=b/m;next[i]=1;}}known=next;}
  const ox=(index%G)*S,oy=Math.floor(index/G)*S;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x,o=(oy+y)*N+ox+x,a=c[i*ch+3];for(let k=0;k<3;k++)rgba[o*4+k]=known[i]?col[i*3+k]:avg[k];
    // keep a clean border so mip levels never bleed between cells; the stem still touches the bottom edge
    rgba[o*4+3]=x<3||x>=S-3||y<3?0:a;const inside=a>127;nrm[o*3]=inside?n[i*nc]:128;nrm[o*3+1]=inside?n[i*nc+1]:128;nrm[o*3+2]=inside?Math.max(128,n[i*nc+2]):255;}
}));
const files={};const save=async(name,img)=>{const f=`${out}/${name}`;await img.toFile(f);const d=readFileSync(f);files[name]={bytes:d.length,sha256:createHash('sha256').update(d).digest('hex')};};
const base=()=>sharp(rgba,{raw:{width:N,height:N,channels:4}});
await Promise.all([save('albedo-alpha-2048.webp',base().webp({quality:86,alphaQuality:90,exact:true})),save('albedo-alpha-1024.webp',base().resize(1024).webp({quality:88,alphaQuality:92,exact:true})),save('albedo-alpha-512.webp',base().resize(512).webp({quality:88,alphaQuality:92,exact:true})),save('normal-1024.webp',sharp(nrm,{raw:{width:N,height:N,channels:3}}).resize(1024).webp({quality:90}))]);
writeFileSync(`${out}/manifest.json`,JSON.stringify({family:'foliage-atlas-v4',grid:[4,4],cells:CELLS,cellOrigin:'top-left',stemRoot:'bottom centre of each cell',alphaTest:.42,license:'Original Tideland work (procedural Blender geometry)',source:['tools/world-art/bake_foliage_atlas.py','tools/world-art/pack-foliage-atlas.mjs'],files},null,1));
console.log(JSON.stringify(files,null,0));
