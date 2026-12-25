// Renders every sound of the game offline and lists its length, loudness and range. `--write` puts the table into docs/AUDIO.md.
import fs from 'node:fs';
import {createServer} from 'vite';
const server=await createServer({logLevel:'error',server:{middlewareMode:true,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true}});
const {CUES}=await server.ssrLoadModule('/src/audio/cues.ts'),{runSynthRequest}=await server.ssrLoadModule('/src/audio/synthJobs.ts'),{LOOP_SECONDS}=await server.ssrLoadModule('/src/audio/synth.ts');
const rate=22050,db=v=>v>0?20*Math.log10(v):-99;
/** Loudest 100 ms after a simple high-pass that stands for the ear's weakness in the bass. */
const loud=data=>{let last=0,out=0;const n=Math.round(rate*.1),k=Math.exp(-2*Math.PI*180/rate);let sum=0,best=0;const q=[];for(const v of data){out=k*(out+v-last);last=v;q.push(out*out);sum+=out*out;if(q.length>n)sum-=q[q.length-n-1];best=Math.max(best,sum/n);}return Math.sqrt(best);};
const rows=Object.entries(CUES).map(([id,cue])=>{let peak=0,level=0,ms=0;for(let i=0;i<cue.variations;i++){const r=runSynthRequest({id:0,type:'cue',cueId:id,index:i,sampleRate:rate});ms+=r.ms;for(const v of r.data)peak=Math.max(peak,Math.abs(v));level+=loud(r.data)/cue.variations;}return{id,bus:cue.bus,variations:cue.variations,seconds:cue.recipe.duration,peak:db(peak*cue.gain),level:db(level*cue.gain),ref:cue.ref,max:cue.max,ms};});
const loops=Object.entries(LOOP_SECONDS).map(([kind,seconds])=>{const r=runSynthRequest({id:0,type:'loop',kind,sampleRate:rate});return{kind,seconds,level:db(loud(r.data))};});await server.close();
const table=['| Sound | Bus | Variations | Length | Loudness | Heard to |','| --- | --- | ---: | ---: | ---: | ---: |',...rows.map(r=>`| \`${r.id}\` | ${r.bus} | ${r.variations} | ${r.seconds.toFixed(2)} s | ${r.level.toFixed(0)} dB | ${r.bus==='ui'?'–':`${r.max} m`} |`),'','| Loop | Length | Loudness |','| --- | ---: | ---: |',...loops.map(l=>`| \`${l.kind}\` | ${l.seconds} s | ${l.level.toFixed(0)} dB |`)].join('\n');
if(process.argv.includes('--write')){const file='docs/AUDIO.md',text=fs.readFileSync(file,'utf8'),start='<!-- catalog:start -->',end='<!-- catalog:end -->';fs.writeFileSync(file,`${text.slice(0,text.indexOf(start)+start.length)}\n${table}\n${text.slice(text.indexOf(end))}`);}
else console.log(rows.sort((a,b)=>a.level-b.level).map(r=>`${r.level.toFixed(1).padStart(6)} ${r.peak.toFixed(1).padStart(6)} ${r.id} ${r.seconds}s x${r.variations}`).join('\n'));
console.log(`${rows.length} sounds, ${rows.reduce((n,r)=>n+r.variations,0)} variations, ${loops.length} loops, rendered in ${Math.round(rows.reduce((n,r)=>n+r.ms,0))} ms`);
