/** Mixes the composed pieces of `src/audio/music.ts` into WAV files, for listening outside the game, and prints their levels.
 *   node tools/audio/preview-music.mjs <outDir> [seed] */
import {writeFileSync,mkdirSync} from 'node:fs';
import {build} from 'esbuild';
const out=process.argv[2],seed=Number(process.argv[3]??11);if(!out)throw new Error('Usage: preview-music.mjs <outDir> [seed]');mkdirSync(out,{recursive:true});
const code=await build({stdin:{contents:"export * from './src/audio/music';export {runSynthRequest} from './src/audio/synthJobs';",resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',write:false}),{compose,runSynthRequest,INSTRUMENT_HZ,MOOD_NAMES}=await import(`data:text/javascript;base64,${Buffer.from(code.outputFiles[0].text).toString('base64')}`);
const RATE=32000,bank={};for(const id of Object.keys(INSTRUMENT_HZ))bank[id]=runSynthRequest({id:0,type:'cue',cueId:`music.${id}`,index:0,sampleRate:RATE}).data;
for(const mood of MOOD_NAMES){
  const piece=compose(mood,seed),n=Math.ceil((piece.seconds+6)*RATE),l=new Float32Array(n),r=new Float32Array(n);
  for(const note of piece.notes){const data=bank[note.instrument],step=note.hz/INSTRUMENT_HZ[note.instrument],a=(note.pan+1)*Math.PI/4;let at=Math.floor(note.at*RATE);for(let q=0;q<data.length-1&&at<n;q+=step,at++){const i=Math.floor(q),v=(data[i]+(data[i+1]-data[i])*(q-i))*note.gain;l[at]+=v*Math.cos(a);r[at]+=v*Math.sin(a);}}
  let sum=0,peak=0;for(let i=0;i<n;i++){sum+=l[i]**2+r[i]**2;peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));}const db=v=>(20*Math.log10(v)).toFixed(1);console.log(mood,`${piece.seconds.toFixed(0)} s, ${piece.notes.length} notes, rms ${db(Math.sqrt(sum/n/2))} dB, peak ${db(peak)} dB`);
  const gain=.7/peak,b=Buffer.alloc(44+n*4);b.write('RIFF',0);b.writeUInt32LE(36+n*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(RATE,24);b.writeUInt32LE(RATE*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*4,40);for(let i=0;i<n;i++){b.writeInt16LE(Math.round(l[i]*gain*32767),44+i*4);b.writeInt16LE(Math.round(r[i]*gain*32767),46+i*4);}writeFileSync(`${out}/${mood}.wav`,b);
}
