// CP04 Spatial Audio 2.0 — in-game QA on a VITE_TIDELAND_QA=1 build (headed Chrome, ANGLE Metal).
// Verifies settings, footsteps, gathering, world emitters, shore surf, weather beds, tab
// visibility suspend/resume and voice/node lifecycle, measures frame pacing, and records a short
// review clip of the post-limiter mix. With --baseline it only measures frame pacing (old mixer).
// Usage: node scripts/qa-server.mjs --mode=vite --port=4193 -- node tools/audio/cp04-audio-qa.mjs --url=http://127.0.0.1:4193/ --out=test-results/cp04-audio/qa
import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args=Object.fromEntries(process.argv.slice(2).map(a=>{const [k,...v]=a.replace(/^--/,'').split('=');return [k,v.join('=')||'1'];}));
const url=args.url??'http://127.0.0.1:4193/';
const out=path.resolve(args.out??'test-results/cp04-audio/qa');
const baseline=args.baseline==='1';
await fs.mkdir(out,{recursive:true});

const userDataDir=await fs.mkdtemp(path.join(os.tmpdir(),'tideland-cp04-'));
const context=await chromium.launchPersistentContext(userDataDir,{
  headless:false,
  executablePath:process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args:['--enable-webgl','--use-gl=angle',`--use-angle=${args.angle??'metal'}`,'--autoplay-policy=no-user-gesture-required','--disable-frame-rate-limit','--disable-gpu-vsync'],
  viewport:{width:1280,height:720},deviceScaleFactor:1,
});
await context.addInitScript(()=>{
  if(sessionStorage.getItem('qa-init'))return;sessionStorage.setItem('qa-init','1');
  for(const k of Object.keys(localStorage))localStorage.removeItem(k);
  localStorage.setItem('tideland:settings:v1',JSON.stringify({quality:'high',vsync:false,language:'en',menuMotion:false,menuBackdrop:'forest',masterVolume:.8,effectsVolume:.8,ambientVolume:.7,musicVolume:.5}));
});
// Independent output meter for both the old and the new mixer: taps whatever connects to destination.
await context.addInitScript(()=>{
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(dest,...rest){const r=connect.call(this,dest,...rest);try{if(dest&&dest===this.context.destination){const ctx=this.context;if(!ctx.__qaMeter){ctx.__qaMeter=ctx.createAnalyser();ctx.__qaMeter.fftSize=4096;window.__qaMeter=ctx.__qaMeter;}connect.call(this,ctx.__qaMeter);}}catch{}return r;};
});
const page=context.pages()[0]||await context.newPage();
const errors=[],audioErrors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());if(/audio/i.test(m.text()))audioErrors.push(m.text());}});

const result={url,baseline,startedAt:new Date().toISOString(),device:null,checks:[],measurements:{},notes:[]};let failed=0;
const check=(label,ok,detail)=>{result.checks.push({label,ok:!!ok,detail});if(!ok)failed++;console.log(`${ok?'PASS':'FAIL'} ${label}${detail===undefined?'':' '+JSON.stringify(detail)}`);};
const T=(fn,arg)=>page.evaluate(fn,arg);
const wait=ms=>page.waitForTimeout(ms);
const diag=()=>T(()=>window.__TIDELAND.audioDiagnosticsForTest());
const outputLevel=ms=>T(async dur=>{const an=window.__qaMeter;if(!an)return null;const buf=new Float32Array(an.fftSize);let sum=0,n=0,peak=0;const end=performance.now()+dur;while(performance.now()<end){an.getFloatTimeDomainData(buf);for(const v of buf){sum+=v*v;peak=Math.max(peak,Math.abs(v));}n+=buf.length;await new Promise(r=>setTimeout(r,90));}const db=v=>v>0?+(20*Math.log10(v)).toFixed(1):null;return {rmsDb:db(Math.sqrt(sum/n)),peakDb:db(peak),seconds:dur/1000};},ms);
const sampleFrames=ms=>T(async dur=>{const s=[];const start=performance.now();while(performance.now()-start<dur)s.push(await new Promise(requestAnimationFrame));const iv=s.slice(1).map((v,i)=>v-s[i]),o=[...iv].sort((a,b)=>a-b);return {frames:iv.length,meanMs:+(iv.reduce((a,b)=>a+b,0)/iv.length).toFixed(3),p95Ms:+o[Math.ceil(o.length*.95)-1].toFixed(2),maxMs:+o.at(-1).toFixed(2)};},ms);

// ---- Boot a Testing Mode world (seed 731942) ----
await page.goto(url,{waitUntil:'domcontentloaded',timeout:180000});
await page.waitForFunction(()=>!!window.__TIDELAND,null,{timeout:180000});
await page.locator('.loading-screen').waitFor({state:'hidden',timeout:180000});
result.device=await T(()=>window.__TIDELAND.graphicsDeviceInfo?.()??null);
await page.locator('#world-seed').fill('731942');
await page.locator('[data-action="new"]').click();
await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',null,{timeout:360000});
await wait(4000);
await T(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('day');a.dev('weather:clear');a.dev('god');a.dev('equip:hatchet');});
const spawnPose=()=>{const a=window.__TIDELAND,p=a.world().spawn;a.teleport(p);a.lookAt({x:p.x+80,y:p.y+4,z:p.z-80});};
await T(spawnPose);await wait(2500);

// ---- Frame pacing at spawn (comparable between baseline and candidate) ----
result.measurements.framesSpawn=await sampleFrames(8000);
result.measurements.outputSpawn=await outputLevel(4000);console.log('[cp04] output',JSON.stringify(result.measurements.outputSpawn));
console.log('[cp04] frames',JSON.stringify(result.measurements.framesSpawn));
if(baseline){
  result.measurements.audioState=await T(()=>{const w=window;return typeof w.__TIDELAND.audioDiagnosticsForTest==='function'?w.__TIDELAND.audioDiagnosticsForTest().state:'old-mixer';});
  await fs.writeFile(path.join(out,'baseline-frames.json'),JSON.stringify(result,null,2));await context.close();process.exit(0);
}

// ---- Graph and settings ----
let d=await diag();
check('AudioContext runs in the game',d.state==='running',{state:d.state,sampleRate:d.sampleRate,baseLatency:d.baseLatency});
check('master mix carries ambience at spawn',Number.isFinite(d.meter.rmsDb)&&d.meter.rmsDb>-70,{rmsDb:d.meter.rmsDb,beds:d.beds});
result.measurements.spawnMix=d.meter;
check('bus levels follow the saved settings',d.buses.master===.8&&d.buses.sfx===.8&&d.buses.ambience===.7&&Math.abs(d.buses.music-.5*.045)<1e-3,d.buses);
await T(()=>window.__TIDELAND.settingsForTest({masterVolume:0}));await wait(700);
const muted=await diag();
check('master volume 0 silences the output',muted.buses.master<.01&&(!Number.isFinite(muted.meter.rmsDb)||muted.meter.rmsDb<-80),{master:muted.buses.master,rmsDb:muted.meter.rmsDb});
await T(()=>window.__TIDELAND.settingsForTest({masterVolume:.8,effectsVolume:0}));await wait(500);
d=await diag();check('effects volume 0 mutes the sfx and ui buses only',d.buses.sfx<.01&&d.buses.ui<.01&&d.buses.ambience>.6,d.buses);
await T(()=>window.__TIDELAND.settingsForTest({effectsVolume:.8,ambientVolume:0}));await wait(500);
d=await diag();check('ambient volume 0 mutes beds and world emitters',d.buses.ambience<.01&&d.buses.sfx>.7,d.buses);
await T(()=>window.__TIDELAND.settingsForTest({ambientVolume:.7}));await wait(400);

// ---- Recording of the review tour starts here ----
await T(()=>{const stream=window.__TIDELAND.audioCaptureForTest();if(!stream)return;const rec=new MediaRecorder(stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});const chunks=[];rec.ondataavailable=e=>chunks.push(e.data);rec.start(250);window.__cp04Rec={rec,chunks,marks:[],t0:performance.now()};});
const mark=label=>T(l=>{const r=window.__cp04Rec;if(r)r.marks.push({t:+((performance.now()-r.t0)/1000).toFixed(2),label:l});},label);

// ---- Footsteps (CP02 movement drives onStep) ----
await mark('footsteps on grass, walk then sprint');
let before=(await diag()).stats.voicesStarted;
await page.keyboard.down('KeyW');await wait(1800);await page.keyboard.down('ShiftLeft');await wait(1600);await page.keyboard.up('ShiftLeft');await page.keyboard.up('KeyW');await wait(500);
d=await diag();check('walking and sprinting play footsteps',d.stats.voicesStarted-before>=5,{steps:d.stats.voicesStarted-before});
await mark('jump and landing');before=d.stats.voicesStarted;
await page.keyboard.press('Space');await wait(1300);
d=await diag();check('landing plays a thud',d.stats.voicesStarted>before,{voices:d.stats.voicesStarted-before});

// ---- Gathering at the tree position ----
const treeId=await T(()=>{const a=window.__TIDELAND,s=a.world().spawn;return a.nodes().filter(n=>n.kind==='tree').map(n=>({n,d:Math.hypot(n.position.x-s.x,n.position.z-s.z)})).filter(e=>e.d>10).sort((x,y)=>x.d-y.d)[0]?.n.id??null;});
await T(id=>{const a=window.__TIDELAND,tree=a.nodes().find(n=>n.id===id);const x=tree.position.x+1.6,z=tree.position.z+.2;a.teleport({x,y:a.height(x,z)+.2,z});a.lookAt({x:tree.position.x,y:a.height(x,z)+1.4,z:tree.position.z});},treeId);
await wait(1200);await mark('hatchet chops on a tree (spatial, front)');before=(await diag()).stats.voicesStarted;
for(let i=0;i<4;i++){await T(id=>window.__TIDELAND.gather(id),treeId);await wait(750);}
d=await diag();check('gathering plays spatial impacts',d.stats.voicesStarted-before>=4,{impacts:d.stats.voicesStarted-before});

// ---- Spatial placement: a cue left vs right of the listener (panner, not just volume) ----
await mark('spatial test: impact left, then right');
const side=await T(()=>{const a=window.__TIDELAND,c=a.cameraDebug(),f=c.forward,p=c.world,rx=-f[2],rz=f[0],len=Math.hypot(rx,rz)||1;const at=s=>({x:p[0]+rx/len*s*6,y:p[1],z:p[2]+rz/len*s*6});return {left:a.audioEmitForTest('impact.stone.pick',at(-1)),right:a.audioEmitForTest('impact.stone.pick',at(1))};});
await wait(700);check('cues at a position are accepted on both sides',side.left&&side.right,side);
const far=await T(()=>{const a=window.__TIDELAND,p=a.cameraDebug().world;return a.audioEmitForTest('impact.wood.axe',{x:p[0]+400,y:p[1],z:p[2]});});
check('cues beyond their range are culled',far===false,{far});

// ---- Campfire emitter: approach, then leave ----
const fire=await T(()=>{const a=window.__TIDELAND,g=a.sim(),p=g.state.player.position,s=a.stationPlace('campfire',{x:p.x+3,y:a.height(p.x+3,p.z),z:p.z});const st=g.state.progression.stations.find(x=>x.id===s.id);st.active=true;st.inventory[0]={itemId:'wood',count:20};return {id:s.id,position:st.position};});
await mark('lit campfire 3 m away');await wait(1500);
d=await diag();const fireLoop=d.loops.find(l=>l.id===`station:${fire.id}`);
check('a lit campfire plays a spatial crackle loop',!!fireLoop&&fireLoop.gain>.1,{loop:fireLoop});
await T(f=>{const a=window.__TIDELAND,x=f.position.x+35,z=f.position.z;a.teleport({x,y:a.height(x,z)+.2,z});},fire);
await mark('walked 35 m away from the fire');await wait(1800);
d=await diag();check('the fire loop fades out and is released beyond range',!d.loops.some(l=>l.id===`station:${fire.id}`),{loops:d.loops,released:d.stats.loopsReleased});

// ---- Shore: find a beach, check directional surf, then go inland ----
const beach=await T(()=>{const a=window.__TIDELAND,s=a.world().spawn;for(let r=20;r<400;r+=6)for(let k=0;k<24;k++){const ang=k/24*Math.PI*2,x=s.x+Math.cos(ang)*r,z=s.z+Math.sin(ang)*r;if(a.height(x,z)<-.5){for(let b=2;b<40;b+=1){const bx=x-Math.cos(ang)*b,bz=z-Math.sin(ang)*b,h=a.height(bx,bz);if(h>.4&&h<3)return {x:bx,z:bz,sea:{x,z}};}}}return null;});
if(beach){
  await T(b=>{const a=window.__TIDELAND;a.teleport({x:b.x,y:a.height(b.x,b.z)+.2,z:b.z});a.lookAt({x:b.sea.x,y:0,z:b.sea.z});},beach);
  await mark('beach facing the sea: surf ahead');await wait(2500);
  d=await diag();const surf=d.loops.find(l=>l.id==='__surf');
  check('the shore probe places a directional surf emitter on the beach',d.shore.proximity>.3&&!!surf&&surf.gain>.05,{shore:d.shore,surf});
  result.measurements.beachMix=d.meter;
  await T(spawnPose);await mark('back inland at spawn');await wait(2500);
  d=await diag();check('surf fades out inland',!d.loops.some(l=>l.id==='__surf')||d.shore.proximity<.05,{shore:d.shore});
}else check('found a beach near spawn',false);

// ---- Weather beds ----
await T(()=>window.__TIDELAND.dev('weather:storm'));await mark('storm: rain and wind rise');await wait(6000);
d=await diag();check('storm raises rain and wind beds smoothly',d.beds.rain>.2&&d.beds.wind>.25&&d.weather.storm>0,{beds:d.beds,weather:d.weather});
result.measurements.stormMix=d.meter;
await T(()=>window.__TIDELAND.dev('weather:clear'));await mark('clear again');await wait(6000);
d=await diag();check('clearing weather lowers the rain bed',d.beds.rain<.2,{beds:d.beds,weather:d.weather});

// ---- Wildlife vocal hook (emitted on alert transitions; checked through the cue path) ----
const vocal=await T(()=>{const a=window.__TIDELAND,p=a.cameraDebug().world;return ['wildlife.wolf.growl','wildlife.boar.grunt','wildlife.deer.snort','wildlife.scavenger.whistle'].map(c=>a.audioEmitForTest(c,{x:p[0]+8,y:p[1],z:p[2]+4}));});
await mark('wildlife vocal cues');await wait(1200);
check('wildlife vocal cues render and play',vocal.every(Boolean),vocal);

// ---- Stop recording ----
const clip=await T(async()=>{const r=window.__cp04Rec;if(!r)return null;await new Promise(res=>{r.rec.onstop=res;r.rec.stop();});const blob=new Blob(r.chunks,{type:'audio/webm'});const buf=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=0x8000)s+=String.fromCharCode(...buf.subarray(i,i+0x8000));return {b64:btoa(s),marks:r.marks,bytes:buf.length};});
if(clip){await fs.writeFile(path.join(out,'cp04-audio-tour.webm'),Buffer.from(clip.b64,'base64'));result.recording={file:'cp04-audio-tour.webm',bytes:clip.bytes,marks:clip.marks};}
check('recorded a review clip of the master mix',!!clip&&clip.bytes>20000,{bytes:clip?.bytes});

// ---- Visibility suspend / resume ----
const vis=async hidden=>{await T(h=>{Object.defineProperty(document,'visibilityState',{value:h?'hidden':'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'));},hidden);await wait(600);return (await diag()).state;};
const hiddenState=await vis(true),visibleState=await vis(false);
check('hidden tab suspends and visible tab resumes the AudioContext',hiddenState==='suspended'&&visibleState==='running',{hiddenState,visibleState});

// ---- Lifecycle stress: 400 cues, then everything must be released ----
await T(async()=>{const a=window.__TIDELAND,p=a.cameraDebug().world,ids=['impact.wood.axe','impact.stone.pick','combat.flesh','foley.build','foley.door','foley.step.rock','weapon.revolver','foley.pickup'];for(let i=0;i<400;i++){a.audioEmitForTest(ids[i%ids.length],{x:p[0]+Math.sin(i)*8,y:p[1],z:p[2]+Math.cos(i)*8},.25);if(i%20===19)await new Promise(r=>setTimeout(r,60));}});
await wait(2500);
d=await diag();
check('voice pool stays bounded under stress',d.stats.peakVoices<=24,{peakVoices:d.stats.peakVoices,stolen:d.stats.voicesStolen});
check('every one-shot voice is released (no node leak)',d.activeVoices===0&&d.stats.voicesReleased===d.stats.voicesStarted,{active:d.activeVoices,started:d.stats.voicesStarted,released:d.stats.voicesReleased});
check('the limiter keeps the stressed mix below clipping',d.meter.peakDb<=0,{meter:d.meter});

// ---- Cost ----
const warmState=(await diag()).stats;check('cue pools render in a worker before first use; main thread only copies PCM',warmState.warmComplete===true&&warmState.warmSliceMaxMs<4&&warmState.synthesis==='worker'&&warmState.syncRenders===0,{synthesis:warmState.synthesis,syncRenders:warmState.syncRenders,workerRenderMs:+warmState.workerRenderMs.toFixed(1),warmComplete:warmState.warmComplete,warmSliceMaxMs:+warmState.warmSliceMaxMs.toFixed(2),renderMsTotal:+warmState.renderMs.toFixed(1)});
const warm=await T(()=>window.__TIDELAND.audioWarmForTest());
await T(spawnPose);await wait(2500);
result.measurements.framesSpawnAfter=await sampleFrames(8000);
d=await diag();
result.measurements.audio={renderMsTotal:+warm.toFixed(1),warmSliceMaxMs:+d.stats.warmSliceMaxMs.toFixed(2),renderedBuffers:d.stats.renderedBuffers,updateMsAverage:+d.stats.updateMsAverage.toFixed(4),updates:d.stats.updates,peakVoices:d.stats.peakVoices,peakLoops:d.stats.peakLoops,voicesStarted:d.stats.voicesStarted,loopsStarted:d.stats.loopsStarted,loopsReleased:d.stats.loopsReleased};
console.log('[cp04] audio',JSON.stringify(result.measurements.audio));

result.consoleErrors=errors;result.audioConsoleErrors=audioErrors;
check('no AudioContext or application console errors',errors.length===0,errors.slice(0,5));
result.finishedAt=new Date().toISOString();result.failed=failed;
await fs.writeFile(path.join(out,'audio-qa.json'),JSON.stringify(result,null,2));
console.log(`[cp04] ${result.checks.length-failed}/${result.checks.length} checks passed`);
await context.close();
process.exit(failed?1:0);
