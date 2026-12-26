/**
 * The 400-piece base in the game: what it costs to draw, and that it survives saving and loading unchanged.
 *   TIDELAND_QA_ANGLE=metal TIDELAND_QA_URL=http://127.0.0.1:5124/ node scripts/qa/rendering/large-base-qa.mjs
 */
import {build} from 'esbuild';import {openGame} from '../lib/play.mjs';
const DRAW_LIMIT=60;
const bundle=await build({entryPoints:['tests/fixtures/largeBase.ts'],bundle:true,format:'esm',write:false}),{largeBase}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const game=await openGame({name:'large-base',width:1600,height:900}),{api,page}=game;
await page.addInitScript(()=>{
  const hub=new EventTarget();window.__THREE_DEVTOOLS__=hub;window.__census={on:false,rows:new Map(),frames:0};
  hub.addEventListener('observe',e=>{const r=e.detail;if(!r?.renderBufferDirect||!r.getRenderTarget)return;const draw=r.renderBufferDirect;
    r.renderBufferDirect=function(camera,scene,geometry,material,object,group){const c=window.__census;if(c.on){const before=r.info.render.calls,tris=r.info.render.triangles;draw.apply(this,arguments);const t=r.getRenderTarget(),pass=t?`${t.texture?.name||(t.depthTexture?'target+depth':'target')} ${t.width}x${t.height}`:'screen';let path=object.name||'',p=object.parent;for(let i=0;p&&i<3;i++,p=p.parent)if(p.name)path=`${p.name}/${path}`;const key=`${pass}|${path||object.type}|${material.name||material.type}`,row=c.rows.get(key)??{calls:0,tris:0,instances:0};row.calls+=r.info.render.calls-before;row.tris+=r.info.render.triangles-tris;row.instances+=object.count??1;c.rows.set(key,row);}else draw.apply(this,arguments);};});
});
await game.world();
const spot=await api(()=>{const a=window.__TIDELAND;a.settingsForTest({quality:'high',vsync:false});a.sim().state.timeOfDay=11;let best=null;const s=a.world().spawn;
  for(let x=-240;x<=240;x+=8)for(let z=-240;z<=240;z+=8){let low=1e9,high=-1e9;for(let i=-1;i<9;i++)for(let k=-1;k<7;k++){const h=a.height(s.x+x+i*3,s.z+z+k*3);low=Math.min(low,h);high=Math.max(high,h);}if(low>2.2&&(!best||high-low<best.spread))best={x:s.x+x,z:s.z+z,y:high-.1,spread:high-low};}return best;});
console.log('site',JSON.stringify(spot));const base=largeBase(spot);game.check(base.length===400,'the rules allow a base of 400 pieces');
const look=()=>api(p=>{const a=window.__TIDELAND,x=p.x-9,z=p.z-12;a.teleport({x,y:a.height(x,z)+.1,z});a.lookAt({x:p.x+10,y:p.y+3,z:p.z+7});},spot);
const cost=async()=>{const runs=[];for(let i=0;i<3;i++)runs.push(await api(()=>{const a=window.__TIDELAND,b=a.gpuDiagnosticsForTest().render,r=a.renderCostForTest(60),e=a.gpuDiagnosticsForTest().render;return {ms:r.median,p95:r.p95,calls:Math.round((e.drawCalls-b.drawCalls)/70),triangles:Math.round((e.triangles-b.triangles)/70)};}));return runs.sort((a,b)=>a.ms-b.ms)[1];};
const settle=async()=>{await api(()=>{const a=window.__TIDELAND;a.settingsForTest({quality:'high',vsync:false});a.sim().state.timeOfDay=11;});await look();await game.wait(4500);await api(()=>{window.__TIDELAND.sim().state.timeOfDay=11;});await look();await game.wait(300);};
const reopen=async()=>{await api(()=>window.__TIDELAND.save());await game.page.reload();await game.ready('menu');await game.page.locator('.menu-screen [data-action="continue"]').click();await game.ready('playing');await settle();};
await look();await reopen();const empty=await cost();await game.shot('site');
// The state takes the pieces as a save would; loading builds them.
await api(list=>{window.__TIDELAND.sim().state.structures.push(...list);},base);const before=await api(()=>window.__TIDELAND.sim().state.structures);await reopen();
const built=await cost();await game.shot('base-outside');const loaded=await api(()=>window.__TIDELAND.sim().state.structures);
game.check(loaded.length===400&&JSON.stringify(sorted(loaded))===JSON.stringify(sorted(before)),'the base is the same after saving and loading');
await api(p=>{const a=window.__TIDELAND;a.teleport({x:p.x+4.5,y:p.y+.7,z:p.z+4.5});a.lookAt({x:p.x+12,y:p.y+1.6,z:p.z+9});},spot);await game.wait(2000);const inside=await cost();await game.shot('base-inside');
if(process.argv.includes('--census')){await look();await game.wait(1500);const rows=await api(async()=>{const c=window.__census;c.rows.clear();c.on=true;for(let i=0;i<20;i++)await new Promise(requestAnimationFrame);c.on=false;return [...c.rows].map(([key,r])=>[key,r.calls/20,r.tris/20000]);});const sum={};for(const [key,calls,k] of rows){if(!/structure|Structure/.test(key)&&!/base-/.test(key))continue;const [pass,path,mat]=key.split('|'),id=`${/shadow|target\+depth/i.test(pass)?'shadow':'picture'} ${path.replace(/base-\d+/,'base').slice(-60)} ${mat}`;(sum[id]??=[0,0]);sum[id][0]+=calls;sum[id][1]+=k;}for(const [id,[n,k]] of Object.entries(sum).sort((a,b)=>b[1][0]-a[1][0]))console.log(n.toFixed(1).padStart(6),`${k.toFixed(1)}k`,id);}
const extra=built.calls-empty.calls;for(const [name,v] of Object.entries({empty,built,inside}))console.log(name,JSON.stringify(v));
game.check(extra<=DRAW_LIMIT,`the base adds at most ${DRAW_LIMIT} draw calls`,`${extra}`);
await game.finish({spot,empty,built,inside,extra});
// The service of esbuild would keep the process open.
process.exit(0);
function sorted(v){return Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;}
