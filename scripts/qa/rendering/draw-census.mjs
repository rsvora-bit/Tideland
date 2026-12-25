/**
 * What the draw calls of one frame are spent on: every call by render target and object, High at 1600×900, seed 731942, first view.
 *   TIDELAND_QA_URL=http://127.0.0.1:5124/ node scripts/qa/rendering/draw-census.mjs [frames]
 * Counts are averages over the frames. Needs a QA build; it is a tool, not a check.
 */
import fs from 'node:fs';import {openGame} from '../lib/play.mjs';
const frames=Number(process.argv[2]??60),game=await openGame({name:'draw-census',width:1600,height:900}),{page,api}=game;
// Three.js announces every renderer and scene to its developer tools; that is the only door to them in a built game.
await page.addInitScript(()=>{
  const hub=new EventTarget();window.__THREE_DEVTOOLS__=hub;window.__census={on:false,rows:new Map(),frames:0};
  hub.addEventListener('observe',e=>{const r=e.detail;if(!r?.renderBufferDirect||!r.getRenderTarget)return;const draw=r.renderBufferDirect;
    r.renderBufferDirect=function(camera,scene,geometry,material,object,group){const c=window.__census;if(c.on){const before=r.info.render.calls,tris=r.info.render.triangles;draw.apply(this,arguments);const t=r.getRenderTarget(),pass=t?`${t.texture?.name||(t.depthTexture?'target+depth':'target')} ${t.width}x${t.height}`:'screen';let path=object.name||'',p=object.parent;for(let i=0;p&&i<3;i++,p=p.parent)if(p.name)path=`${p.name}/${path}`;const key=`${pass}|${path||object.type}|${material.name||material.type}`,row=c.rows.get(key)??{calls:0,tris:0,instances:0};row.calls+=r.info.render.calls-before;row.tris+=r.info.render.triangles-tris;row.instances+=object.count??1;c.rows.set(key,row);}else draw.apply(this,arguments);};});
});
await game.menu();await page.evaluate(()=>{window.__TIDELAND.setGraphicsPreset?.('high');});await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill('731942');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();await game.ready('playing');await game.lock();await game.wait(8000);
const result=await api(async frames=>{const c=window.__census;c.rows.clear();c.on=true;for(let i=0;i<frames;i++)await new Promise(requestAnimationFrame);c.on=false;const rows=[...c.rows].map(([key,row])=>({key,calls:row.calls/frames,ktris:row.tris/frames/1000,instances:row.instances/frames})).sort((a,b)=>b.calls-a.calls);return {render:window.__TIDELAND.gpuDiagnosticsForTest().render,preset:window.__TIDELAND.settingsForTest?.()?.quality,rows};},frames);
const passes={};for(const row of result.rows){const pass=row.key.split('|')[0];(passes[pass]??={calls:0,ktris:0});passes[pass].calls+=row.calls;passes[pass].ktris+=row.ktris;}
console.log(JSON.stringify(result.render));for(const [pass,v] of Object.entries(passes))console.log(pass.padEnd(34),v.calls.toFixed(1).padStart(7),`${v.ktris.toFixed(0)}k`);
console.log('');for(const row of result.rows.slice(0,70))console.log(row.calls.toFixed(1).padStart(6),`${row.ktris.toFixed(1)}k`.padStart(9),row.key.slice(0,150));
fs.writeFileSync(`${game.out}/rows.json`,JSON.stringify(result,null,1));await game.browser.close();
