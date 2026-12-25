/**
 * Cuts the engine and horn loops of the trains out of CC0 field recordings.
 *   node tools/audio/build-train-sounds.mjs <folder with the recordings as 44.1 kHz mono 16-bit WAV>
 * Sources, authors and licences: public/assets/licenses/train-sounds.md. Needs `afconvert` (macOS) for FLAC.
 */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
const [,,from]=process.argv,OUT='public/assets/audio/trains',RATE=22050;
/** `at`: seconds in the source, `speed`: pitch, `low`: removes rumble below, `loud`: average level in dB. A loop is closed over `fade` seconds. */
const CUTS={
  'diesel-idle':{parts:[{file:'417553',at:12,speed:1,gain:1}],long:10,fade:.8,low:45,loud:-20},
  'diesel-work':{parts:[{file:'177703',at:51,speed:1,gain:1}],long:10,fade:.6,low:45,loud:-18},
  'heavy-idle':{parts:[{file:'146326',at:2,speed:1,gain:1}],long:12,fade:1,low:42,loud:-20},
  'heavy-work':{parts:[{file:'177703',at:54,speed:.72,gain:1},{file:'146326',at:28,speed:1.22,gain:.8}],long:9,fade:.8,low:42,loud:-18},
  'engine-start':{parts:[{file:'177703',at:14.7,speed:1,gain:1}],long:4,fade:0,low:45,loud:-19},
  'horn-high':{parts:[{file:'WABCO_E2-B1',at:5.05,speed:1,gain:1}],long:2.2,fade:.35,low:180,loud:-15},
  'horn-low':{parts:[{file:'Nathan_M5',at:7.3,speed:1,gain:1}],long:2.6,fade:.35,low:180,loud:-15},
};
const load=name=>{const b=fs.readFileSync(path.join(from,`${name}.wav`));if(b.readUInt32LE(24)!==44100||b.readUInt16LE(22)!==1)throw Error(`${name}: 44.1 kHz mono expected`);return new Int16Array(b.buffer.slice(b.byteOffset+44,b.byteOffset+b.length));};
/** Second-order filter, run twice. */
const pass=(x,hz,high)=>{for(let round=0;round<2;round++){const w=2*Math.PI*hz/44100,c=Math.cos(w),a=Math.sin(w)/Math.SQRT2,n=1+a,b0=(high?1+c:1-c)/2/n,b1=(high?-(1+c):1-c)/n,a1=-2*c/n,a2=(1-a)/n;let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const y=b0*x[i]+b1*x1+b0*x2-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=y;x[i]=y;}}return x;};
const wav=(x,file)=>{const b=Buffer.alloc(44+x.length*2);b.write('RIFF',0);b.writeUInt32LE(36+x.length*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(RATE,24);b.writeUInt32LE(RATE*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(x.length*2,40);x.forEach((v,i)=>b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2));fs.writeFileSync(file,b);};
fs.mkdirSync(OUT,{recursive:true});const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'train-sounds-'));
for(const [name,cut] of Object.entries(CUTS)){
  const lead=.3,need=Math.round((lead+cut.long+cut.fade+.12)*44100),mix=new Float64Array(need);
  for(const p of cut.parts){const src=load(p.file),part=new Float64Array(need);let e=0;for(let i=0;i<need;i++){const q=(p.at-lead)*44100+i*p.speed,k=Math.floor(q);part[i]=((src[k]??0)*(1-q+k)+(src[k+1]??0)*(q-k))/32768;e+=part[i]**2;}const g=p.gain/Math.sqrt(e/need);for(let i=0;i<need;i++)mix[i]+=part[i]*g;}
  pass(mix,cut.low,true);pass(mix,9500,false);const half=new Float64Array(Math.floor((need-lead*44100)/2)).map((_,i)=>mix[Math.round(lead*44100)+i*2]);
  const F=Math.round(cut.fade*RATE);let n=Math.round(cut.long*RATE),out;
  if(F){// The length at which the end runs into the beginning best.
    let best=-2;const base=n;for(let d=-Math.round(.05*RATE);d<=.05*RATE;d++){let s=0,a=0,b=0;for(let i=0;i<F;i+=2){const p=half[i],q=half[base+d+i];s+=p*q;a+=p*p;b+=q*q;}const c=s/Math.sqrt(a*b);if(c>best){best=c;n=base+d;}}
    out=half.slice(0,n);for(let i=0;i<F;i++){const t=i/F,x=t,y=1-t,norm=1/Math.sqrt(x*x+y*y+2*x*y*Math.max(0,best));out[i]=(half[i]*x+half[n+i]*y)*norm;}console.log(name,'seam correlation',best.toFixed(2));}
  else{out=half.slice(0,n);for(let i=0;i<n;i++)out[i]*=Math.min(1,i/(.35*RATE),(n-i)/(1.2*RATE));}
  let e=0;for(const v of out)e+=v*v;const g=10**(cut.loud/20)/Math.sqrt(e/out.length);let peak=0;for(let i=0;i<out.length;i++){out[i]=Math.tanh(out[i]*g*1.02)/1.02;peak=Math.max(peak,Math.abs(out[i]));}
  const raw=path.join(tmp,`${name}.wav`),flac=path.join(OUT,`${name}.flac`);wav(out,raw);execFileSync('afconvert',['-f','flac','-d','flac',raw,flac]);console.log(name,(out.length/RATE).toFixed(2)+' s','peak',peak.toFixed(2),Math.round(fs.statSync(flac).size/1024)+' KiB');
}
