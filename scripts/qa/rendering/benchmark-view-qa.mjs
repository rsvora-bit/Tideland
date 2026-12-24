// Looks at the picture during a real benchmark run: the world must be on screen the whole time, never the menu and never black.
// Uses no QA hooks, so it also runs against the ordinary production build. TIDELAND_BENCHMARK_MODE=quick|cinematic.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import sharp from 'sharp';
const mode=process.env.TIDELAND_BENCHMARK_MODE??'quick',scenes=mode==='quick'?6:14,out=process.env.TIDELAND_QA_DIR??'test-results/benchmark-view';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:process.env.TIDELAND_QA_HEADED!=='1',executablePath:process.env.CHROME_BIN,args:process.platform==='darwin'?['--use-angle=metal']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
try{
  await page.goto(process.env.TIDELAND_QA_URL??'http://127.0.0.1:4173/');await page.locator('.loading-screen').waitFor({state:'hidden',timeout:180000});
  await page.locator('.menu-screen [data-action="benchmark"]').click();await page.locator(`[data-action="benchmarkMode"][data-mode="${mode}"]`).click();
  await page.locator('.benchmark-progress-card').waitFor({timeout:180000});
  const seen=new Map(),limit=Date.now()+(mode==='quick'?120000:460000);let looks=0,darkest=1;
  while(Date.now()<limit&&!await page.locator('[data-action="benchmarkClose"]').isVisible()){
    const state=await page.evaluate(()=>({scene:document.querySelector('[data-benchmark-scene]')?.textContent,phase:document.querySelector('.benchmark-overlay')?.dataset.phase,menu:!!document.querySelector('.menu-screen')?.checkVisibility(),loader:!!document.querySelector('.loading-screen')?.checkVisibility()}));
    if(!state.scene)break;assert.equal(state.menu,false,`the menu covers ${state.scene}`);assert.equal(state.loader,false,'the loader covers the run');
    const shot=await page.screenshot({type:'jpeg',quality:82}),{channels}=await sharp(shot).extract({left:420,top:120,width:820,height:560}).stats(),light=channels.slice(0,3).reduce((sum,c)=>sum+c.mean,0)/765,detail=Math.max(...channels.map(c=>c.stdev));
    if(await page.locator('[data-action="benchmarkClose"]').isVisible())break;
    assert.ok(light>(/Torch|pochodeň/.test(state.scene)?.012:.05)&&detail>(/Torch|pochodeň/.test(state.scene)?3:6),`${state.scene} (${state.phase}) is not a picture of the world: light ${light.toFixed(3)}, detail ${detail.toFixed(1)}`);darkest=Math.min(darkest,light);looks++;
    if(state.phase==='measure'&&!seen.has(state.scene)){seen.set(state.scene,channels.map(c=>c.mean));await sharp(shot).toFile(`${out}/${mode}-${seen.size}.jpg`);}
    await page.waitForTimeout(mode==='quick'?350:900);
  }
  assert.equal(seen.size,scenes,`${scenes} scenes seen, got ${[...seen.keys()]}`);const colours=[...seen.values()].map(c=>c.map(v=>Math.round(v/3)).join());assert.equal(new Set(colours).size,scenes,'every scene has its own picture');
  await page.waitForTimeout(500);await page.screenshot({path:`${out}/${mode}-result.jpg`,type:'jpeg',quality:88});
  assert.equal(await page.locator('.benchmark-cards li').count(),scenes);assert.equal(await page.locator('.benchmark-cards img').count(),scenes);assert.equal(await page.locator('.benchmark-curve polyline').count(),scenes);
  console.log(`PASS ${mode}: the world was on screen in all ${looks} looks (darkest ${darkest.toFixed(2)}), ${scenes} scenes and as many result cards`);
  console.log(`INFO ${(await page.locator('.benchmark-verdict').innerText()).replace(/\s+/g,' ')} · ${(await page.locator('.benchmark-figures').innerText()).replace(/\s+/g,' ')}`);
  await page.locator('[data-action="benchmarkClose"]').click();assert.equal(await page.locator('.menu-screen').isVisible(),true);console.log('PASS the menu is back after the results');assert.deepEqual(errors,[]);
}finally{await browser.close();}
