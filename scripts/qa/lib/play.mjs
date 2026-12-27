import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

/** Starts a browser on the QA build and collects errors. `world` opens a new world with the fixed test seed and locks the pointer. */
export async function openGame({name,width=1280,height=720,args=[],query=''}){
  // TIDELAND_QA_SIZE=1920x1080 takes the same run in sharp pictures for the documents.
  const size=/^(\d+)x(\d+)$/.exec(process.env.TIDELAND_QA_SIZE??'');if(size&&width===1280&&height===720){width=Number(size[1]);height=Number(size[2]);}
  // A QA build keeps the first hands and tools unless asked; the tests and pictures use those of the published game.
  query+=`${query?'&':'?'}viewmodel=production`;
  const base=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4183/',out=path.resolve(process.env.TIDELAND_QA_DIR||`test-results/${name}`),angle=process.env.TIDELAND_QA_ANGLE||'swiftshader';fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({headless:process.env.TIDELAND_QA_HEADED!=='1',executablePath:process.env.CHROME_BIN,args:['--enable-webgl','--use-gl=angle',`--use-angle=${angle}`,'--autoplay-policy=no-user-gesture-required',...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[]),...args]});
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errors=[],checks=[];await page.emulateMedia({reducedMotion:'no-preference'});
  page.on('pageerror',error=>errors.push(`pageerror: ${error.message}`));page.on('console',message=>{if(message.type()==='error')errors.push(`console: ${message.text()}`);});
  const game={page,browser,out,errors,checks,base,home:base+query,
    pass(label,detail=''){checks.push({label,detail});console.log(`PASS ${label}${detail?` · ${detail}`:''}`);},
    check(value,label,detail=''){assert.ok(value,`${label}${detail?` · ${detail}`:''}`);this.pass(label,detail);},
    api:(source,arg)=>page.evaluate(source,arg),
    wait:ms=>page.waitForTimeout(ms),
    until:(source,arg,timeout=15000)=>page.waitForFunction(source,arg,{timeout,polling:50}),
    async menu(){await page.goto(base+query,{waitUntil:'domcontentloaded',timeout:60000});await this.ready('menu');},
    ready:screen=>page.waitForFunction(value=>window.__TIDELAND?.getScreen?.()===value&&document.querySelector('.loading-screen')?.hidden===true,screen,{timeout:360000,polling:250}),
    async world(seed='731942'){await this.menu();await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill(seed);await page.locator('[data-save-action="new"][data-save-slot="1"]').click();await this.ready('playing');await this.lock();},
    /** The Development Island; it never saves. */
    async island(){await this.menu();await page.locator('[data-action="developmentIsland"]').first().click();await this.ready('playing');await page.waitForTimeout(1500);await this.lock();},
    async lock(){for(let i=0;i<12;i++){if(await page.evaluate(()=>window.__TIDELAND.inputStateForTest().pointerLocked))return true;await page.mouse.click(width/2,height/2);await page.waitForTimeout(300);}return false;},
    shot:file=>page.screenshot({path:path.join(out,`${file}.png`)}),
    async finish(extra={}){assert.deepEqual(errors,[],'no page or console errors');const device=await page.evaluate(()=>window.__TIDELAND?.graphicsDeviceInfo?.()??null);fs.writeFileSync(path.join(out,`${name}.json`),JSON.stringify({device,checks,errors,...extra},null,2));console.log(`QA PASS ${checks.length}/${checks.length} · ${device?.renderer??''}`);},
  };
  return game;
}
