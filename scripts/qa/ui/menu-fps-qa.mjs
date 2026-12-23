// The living menu picture (no dark frame, movement, frame limit, settings, return from a game) and the FPS counter.
import sharp from 'sharp';import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'menu-fps'}),{page}=g,api=g.api;
const raw=buffer=>sharp(buffer).resize(320,180).removeAlpha().raw().toBuffer();
const mean=data=>data.reduce((a,b)=>a+b,0)/data.length;
/** Mean difference of two pictures inside a box given in parts of the picture. */
const differs=(a,b,[x0,y0,x1,y1])=>{let sum=0,n=0;for(let y=Math.round(y0*180);y<y1*180;y++)for(let x=Math.round(x0*320);x<x1*320;x++)for(let c=0;c<3;c++){const i=(y*320+x)*3+c;sum+=Math.abs(a[i]-b[i]);n++;}return sum/n;};
await page.goto(g.base,{waitUntil:'commit'});const light=[];let ready=false;const started=Date.now();const done=g.ready('menu').then(()=>{ready=true;});
while(!ready&&Date.now()-started<120000){light.push(mean(await raw(await page.screenshot())));await g.wait(60);}await done;const first=light.findIndex(v=>v>45);
g.check(first>=0&&first<=2&&light.slice(first).every(v=>v>45),'loading shows the picture at once and never goes dark',`${light.length} pictures, darkest ${Math.min(...light.slice(Math.max(0,first))).toFixed(0)} of 255`);
const canvas=page.locator('.v19-veil canvas.on');await canvas.waitFor({timeout:15000});await g.wait(3500);
const a=await raw(await page.screenshot());await g.shot('menu-1');await g.wait(9000);const b=await raw(await page.screenshot());await g.shot('menu-2');
const sea=differs(a,b,[.0,.66,.14,.95]),sky=differs(a,b,[.45,.02,.75,.3]),grass=differs(a,b,[.75,.8,.99,.98]);g.check(sea>1.2&&sky>.4&&grass>.6,'water, clouds and grass move',`water ${sea.toFixed(1)}, clouds ${sky.toFixed(1)}, grass ${grass.toFixed(1)} of 255`);
const rate=Number(await canvas.getAttribute('data-rate'));g.check(rate>25&&rate<=66,'the picture keeps to its frame limit',`${rate} pictures a second`);
await page.locator('[data-action="settings"]:visible').first().click();await page.locator('[data-settings-tab="gameplay"]').click();const pick=page.locator('[data-setting-select="menuBackdrop"]');
await pick.selectOption('forest');await page.waitForFunction(()=>document.querySelector('.v19-veil canvas.on')&&document.querySelector('.v19-veil').style.backgroundImage.includes('forest'),null,{timeout:15000});await g.wait(600);await g.shot('settings-forest');await pick.selectOption('coast');await canvas.waitFor({timeout:15000});
g.check(await page.locator('.v19-veil canvas').count()===1,'changing the picture leaves one canvas');
await page.locator('.settings-screen [data-action="back"]:visible, [data-action="close-settings"]:visible, .settings-screen .back:visible').first().click().catch(()=>page.keyboard.press('Escape'));
await api(()=>{const key='tideland:settings:v1',s=JSON.parse(localStorage.getItem(key)??'{}');localStorage.setItem(key,JSON.stringify({...s,showFps:true,fpsScale:1}));});
await g.world();await g.wait(3500);
const read=()=>api(()=>{const box=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,r:r.right,b:r.bottom,h:r.height};},c=document.querySelector('.fps-counter'),t=n=>c.querySelector(`[data-f="${n}"]`).textContent,o=document.querySelector('.onboarding'),row=c.querySelector('[data-f="gpuRow"]');const inner=[...c.querySelectorAll('b,dt,dd')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect()),own=c.getBoundingClientRect();return{fits:inner.every(r=>r.top>=own.top&&r.bottom<=own.bottom&&r.left>=own.left&&r.right<=own.right),hidden:c.hidden,fps:t('fps'),avg:t('avg'),low:t('low'),ms:t('ms'),gpu:row.hidden?null:t('gpu'),gpuState:window.__TIDELAND.gpuTimingForTest?.()?.state??null,box:box(c),others:[...document.querySelectorAll('.onboarding:not(.empty),.compass-wrap,.toast,.notification')].filter(e=>e.offsetWidth).map(e=>({name:e.className,...box(e),...(e.className==='compass-wrap'?{x:box(e).x+(box(e).r-box(e).x)*.09}:{})})),px:parseFloat(getComputedStyle(c.querySelector('b')).fontSize)*(o?1:1)};});
const hits=s=>s.others.filter(o=>o.x<s.box.r&&o.r>s.box.x&&o.y<s.box.b&&o.b>s.box.y).map(o=>o.name);
let s=await read();g.check(!s.hidden&&[s.fps,s.avg,s.low].every(v=>/^\d+$/.test(v))&&/^\d+\.\d ms$/.test(s.ms),'the counter shows FPS, average, 1% low and frame time',JSON.stringify({fps:s.fps,avg:s.avg,low:s.low,ms:s.ms,gpu:s.gpu}));
g.check(s.fits&&hits(s).length===0,'the counter covers nothing',`${Math.round(s.box.h)} px high`);await g.shot("fps");
const size=async value=>{await api(v=>{window.__TIDELAND.settingsForTest({fpsScale:v});},value);await g.wait(400);return read();};
{const big=await size(1.8);g.check(big.fits&&big.box.h>s.box.h*1.6&&hits(big).length===0,'a larger counter still covers nothing',`${Math.round(big.box.h)} px high`);await g.shot('fps-large');await size(1);await api(()=>window.__TIDELAND.settingsForTest({showFps:false}));await g.wait(300);g.check((await read()).hidden,'the counter can be switched off');}
for(let i=0;i<6&&await api(()=>window.__TIDELAND.getScreen())!=='pause';i++){await page.keyboard.press('Escape');await g.wait(500);}
await page.locator('.pause-nav [data-v9="leave"]').click();await page.locator('.v9-leave [data-action="menu"]').click();await g.wait(2500);const back=mean(await raw(await page.screenshot()));await g.shot('returned');
g.check(await api(()=>window.__TIDELAND.getScreen())==='menu'&&back>25,'the menu is alive after a game',`brightness ${back.toFixed(0)}, picture ${await page.locator('.v19-veil canvas.on').count()?'moving':'live world'}`);
await g.finish();await g.browser.close();
