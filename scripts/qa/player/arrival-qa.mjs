/**
 * What a player really sees first: waking up, getting up with the hands on the ground, and the hands of the published game afterwards.
 * Only the keyboard, the mouse and the picture are used, so it runs on the ordinary production build, on `npm run dev` and on a QA build:
 *   TIDELAND_QA_URL=http://127.0.0.1:4173/ node scripts/qa/player/arrival-qa.mjs
 * Skin is counted only where the hands are bare: a brown rock or a torch looks like skin, so those pictures are for the eye.
 * TIDELAND_QA_PART=start stops after getting up (CI draws in software). TIDELAND_QA_EXPECT=first expects the first hands, as with `?viewmodel=legacy`.
 */
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright-core';
const url=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4173/',out=path.resolve(process.env.TIDELAND_QA_DIR||'test-results/arrival'),angle=process.env.TIDELAND_QA_ANGLE||'swiftshader',start=process.env.TIDELAND_QA_PART==='start',first=process.env.TIDELAND_QA_EXPECT==='first',slow=angle==='swiftshader'?40:1;
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:process.env.TIDELAND_QA_HEADED!=='1',executablePath:process.env.CHROME_BIN,args:['--enable-webgl','--use-gl=angle',`--use-angle=${angle}`,...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[])]});
const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await context.newPage(),errors=[],checks=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(m.text());});
let arms=false;page.on('response',r=>{if(/fp_arms_v4\.glb/.test(r.url())&&r.ok())arms=true;});
const check=(ok,label,detail='')=>{assert.ok(ok,`${label} · ${detail}`);checks.push(label);console.log(`PASS ${label}${detail?` · ${detail}`:''}`);};
const until=(f,arg,ms=20000)=>page.waitForFunction(f,arg,{timeout:ms*slow,polling:50}),waking=()=>page.evaluate(()=>!document.querySelector('.wake').hidden);
/** Share of the lower half of the picture that has the colour of bare skin; the first hands wear dark gloves. */
const skin=async name=>{const png=await page.screenshot({path:path.join(out,`${name}.png`),timeout:120000});return page.evaluate(async data=>{const img=new Image();img.src=`data:image/png;base64,${data}`;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);const w=img.width,h=img.height,d=g.getImageData(0,Math.floor(h*.4),w,Math.floor(h*.6)).data;let n=0;for(let i=0;i<d.length;i+=4){const [r,gr,b]=[d[i],d[i+1],d[i+2]];if(r>70&&r<215&&r-gr>r*.16&&gr-b>r*.12&&b<r*.62)n++;}return n/(d.length/4)*100;},png.toString('base64'));};
const seen=(value,label)=>first?check(value<1.2,`${label}: the first hands`,`${value.toFixed(2)} % skin`):check(value>=1.5,`${label}: the hands of the published game`,`${value.toFixed(2)} % skin`);
const menu=async()=>{await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});await until(()=>document.querySelector('.loading-screen')?.hidden===true&&getComputedStyle(document.querySelector('.menu-screen')).display!=='none',null,60000);};
const playing=()=>until(()=>document.querySelector('.loading-screen')?.hidden===true&&getComputedStyle(document.querySelector('.game-screen')).display!=='none',null,60000);
try{
  await menu();await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill('4242');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await until(()=>document.querySelector('.wake')?.hidden===false,null,60000);check(true,'a new survivor wakes up');
  await until(()=>document.querySelector('.loading-screen')?.hidden===true&&document.querySelector('.wake-prompt.shown'));await page.screenshot({path:path.join(out,'1-lying.png'),timeout:120000});check(true,'lies with open eyes until a key is pressed',await page.locator('.wake-prompt').innerText());
  await page.keyboard.press('e');let best=0;for(let i=0;i<14&&await waking();i++){const value=await skin(`2-getting-up-${String(i).padStart(2,'0')}`);best=Math.max(best,value);if(angle!=='swiftshader')await page.waitForTimeout(60);}
  seen(best,'on the ground while getting up');await until(()=>document.querySelector('.wake').hidden===true);check(true,'stands and plays');
  if(!start){
    await page.waitForTimeout(900);await skin('3-holding-rock');check(arms===!first,first?'only the first hands are loaded':'the model of the published hands is loaded');
    for(let i=0;i<12&&!await page.evaluate(()=>!!document.pointerLockElement);i++){await page.mouse.click(640,360);await page.waitForTimeout(300);}check(await page.evaluate(()=>!!document.pointerLockElement),'the mouse looks around');await page.waitForTimeout(800);await page.mouse.down();for(let i=0;i<8;i++){await page.waitForTimeout(40);await skin(`4-striking-${i}`);}await page.mouse.up();
    await page.keyboard.press('2');await page.waitForTimeout(1000);await skin('5-holding-torch');await page.keyboard.press('1');
    // The beach of this seed faces the sea.
    await page.keyboard.down('w');let swim=0;await page.waitForTimeout(14000);for(let i=0;i<12;i++){await page.waitForTimeout(250);swim=Math.max(swim,await skin(`6-swimming-${String(i).padStart(2,'0')}`));}await page.keyboard.up('w');seen(swim,'swimming');
    await page.keyboard.press('Escape');await page.waitForTimeout(700);const save=page.locator('.pause-screen [data-action="save"]');if(await save.count())await save.first().click();await page.waitForTimeout(500);
    arms=false;await menu();await page.locator('.menu-screen [data-action="continue"]').first().click();await playing();await page.waitForTimeout(1500);check(!await waking(),'a loaded save starts on the feet, not asleep');check(arms===!first,'with the same hands');await page.screenshot({path:path.join(out,'7-loaded-save.png')});
    // A file that does not arrive must not leave the player with the first hands for good.
    if(!first){let lost=0;await page.route(/fp_arms_v4\.glb/,route=>lost++?route.continue():route.abort());await menu();await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill('4242');await page.locator('[data-save-action="new"][data-save-slot="2"]').click();await until(()=>document.querySelector('.wake-prompt.shown'),null,60000);await page.waitForTimeout(1500);await page.keyboard.press('e');await page.waitForTimeout(1100);seen(await skin('8-after-lost-file'),`after a lost file (${lost} requests)`);}
  }
  assert.deepEqual(errors,[]);console.log(`QA PASS ${checks.length}/${checks.length} · ${angle}`);
}catch(error){await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});console.error(String(error).slice(0,900));process.exitCode=1;}finally{await browser.close();}
