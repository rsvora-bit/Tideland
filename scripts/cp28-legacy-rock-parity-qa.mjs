import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const baselineUrl=process.env.TIDELAND_BASELINE_URL||'http://127.0.0.1:4175/';
const candidateUrl=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4173/';
const seeds=(process.env.TIDELAND_PARITY_SEEDS||'731942,314159').split(',').map(Number);
const output='test-results/cp28-legacy-parity',timeout=360000;
const legacyManifest=JSON.parse(await readFile('public/assets/world/legacy-v0.16/manifest.json','utf8'));
await mkdir(output,{recursive:true});
const launch=()=>chromium.launch({headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const records=[];
async function capture(url,seed,candidate){
  const browser=await launch();
  const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[],requests=[],progress=[];
  const label=seed+'-'+(candidate?'candidate':'baseline'),started=Date.now();
  page.on('console',message=>{
    if(message.text().startsWith('[PARITY BOOT]')){
      const row={elapsedMs:Date.now()-started,state:message.text().slice(14)};progress.push(row);console.log(label,JSON.stringify(row));
    }
  });
  page.on('requestfailed',request=>{const row={url:request.url(),error:request.failure()?.errorText};requests.push(row);console.log(label,'REQUEST FAILED',JSON.stringify(row));});
  page.on('crash',()=>console.error(label,'PAGE CRASH'));
  await page.addInitScript(()=>{
    let previous='',last=0;
    setInterval(()=>{
      const loading=document.querySelector('.loading-screen'),dialog=document.querySelector('.new-game-confirm'),api=window.__TIDELAND;
      const snapshot={screen:api?.getScreen?.()??null,loading:loading?!loading.hidden:null,percent:loading?.querySelector('.loading-percent')?.textContent,status:loading?.querySelector('.loading-status')?.textContent,detail:loading?.querySelector('.loading-detail')?.textContent,dialog:dialog?!dialog.hidden:null,visibility:document.visibilityState,focus:document.hasFocus()};
      const current=JSON.stringify(snapshot),now=performance.now();
      if(current!==previous||now-last>15000){previous=current;last=now;console.info('[PARITY BOOT] '+current);}
    },1000);
  });
  page.setDefaultTimeout(60000);
  page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('response',response=>{if(response.url().includes('/assets/world/')&&response.url().endsWith('.glb'))requests.push({path:new URL(response.url()).pathname,status:response.status()});});
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.bringToFront();
    await page.waitForFunction(()=>!!window.__TIDELAND,undefined,{timeout,polling:200});
    await page.locator('.loading-screen').waitFor({state:'hidden',timeout});
    await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu',undefined,{timeout,polling:200});
    // This is a world-data comparison, not pointer hit-testing QA. Activate the
    // real menu actions without Playwright's animation-stability sampling;
    // software WebGL can starve those samples even when the button is available.
    const activate=async selector=>{
      const button=page.locator(selector);
      await button.waitFor({state:'visible',timeout});
      await page.waitForFunction(selector=>{
        const element=document.querySelector(selector);
        return element instanceof HTMLButtonElement&&!element.disabled&&element.getClientRects().length>0;
      },selector,{timeout,polling:200});
      await button.evaluate(element=>{
        if(!(element instanceof HTMLButtonElement)||element.disabled||!element.getClientRects().length)throw Error('Menu button unavailable');
        element.click();
      },undefined,{timeout});
      console.log('MENU ACTION',seed,candidate?'candidate':'baseline',selector);
    };
    await page.locator('#world-seed').fill(String(seed),{timeout});
    assert.equal(await page.locator('#world-seed').inputValue(),String(seed));
    await activate('[data-action="new"]');
    await activate('[data-save-action="new"][data-save-slot="1"]');
    await page.waitForFunction(()=>{
      const api=window.__TIDELAND;
      return api.getScreen()==='playing'||document.querySelector('.new-game-confirm:not([hidden])')!==null||document.querySelector('.loading-screen:not([hidden])')!==null;
    },undefined,{timeout:90000,polling:200});
    if(await page.locator('.new-game-confirm:not([hidden])').count())await activate('.new-game-confirm [data-action="confirmNew"]');
    await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout,polling:200});
    await page.locator('.loading-screen').waitFor({state:'hidden',timeout});
    await page.waitForFunction(()=>window.__TIDELAND.stats().drawCalls>0,undefined,{timeout,polling:200});
    const elapsed=await page.evaluate(()=>window.__TIDELAND.snapshot().elapsed);
    await page.waitForFunction(value=>window.__TIDELAND.snapshot().elapsed>value,elapsed,{timeout,polling:250});
    const snapshot=await page.evaluate(()=>{
      const api=window.__TIDELAND;api.setCapturePaused(true);
      const state=api.snapshot(),art=api.worldArt(),world=api.world();
      const nodes=api.nodes().map(({id,kind,position})=>({id,kind,position}));
      const getModels=m=>({instances:m.instances,batches:m.batches,assets:m.assets});
      return {seed:state.seed,generation:state.worldGeneration,revision:world.revision,nodes,outcrops:art.outcropInstances,cliffs:art.cliffInstances,rockColliders:art.generatedRockColliderBounds,cliffColliders:art.generatedCliffColliderBounds,resourceColliders:art.resourceRockColliderBounds,rockModels:getModels(art.generatedRockModels),cliffModels:getModels(art.generatedCliffModels),geometry:api.developmentGeometrySnapshotForTest?.()??null,build:api.renderingSnapshotForTest?.().build??null};
    });
    const data={snapshot,requests,errors,progress};await writeFile(output+'/'+seed+'-'+(candidate?'candidate':'baseline')+'.json',JSON.stringify(data,null,2));
    assert.deepEqual(errors,[],'unexpected browser errors');
    assert.equal(snapshot.seed,seed);assert.equal(snapshot.generation,5);assert.equal(snapshot.revision,6);
    if(candidate){
      assert.equal(snapshot.build.commit,process.env.GITHUB_SHA,'candidate SHA');
      assert.equal(snapshot.geometry.library,'legacy-v0.16');assert.equal(snapshot.geometry.candidateInstances,0);assert.equal(snapshot.geometry.candidateApplied,false);
      for(const entry of legacyManifest.assets){
        assert.ok(requests.some(r=>r.path.endsWith('/legacy-v0.16/'+entry.id+'.glb')&&r.status===200),'legacy blob loaded '+entry.id);
        assert.ok(!requests.some(r=>r.path.endsWith('/world/'+entry.id+'.glb')),'ordinary world loaded CP28 asset '+entry.id);
      }
    }
    return snapshot;
  }catch(error){
    console.error('PARITY FAILURE',seed,candidate?'candidate':'baseline',String(error),JSON.stringify(errors));
    await writeFile(output+'/'+seed+'-'+(candidate?'candidate':'baseline')+'-failure.json',JSON.stringify({error:String(error),requests,errors,progress},null,2));
    await page.screenshot({path:output+'/'+seed+'-'+(candidate?'candidate':'baseline')+'-failure.png',timeout:15000}).catch(()=>{});
    throw error;
  }finally{await browser.close();}
}
{
  for(const seed of seeds){
    const original=await capture(baselineUrl,seed,false),candidate=await capture(candidateUrl,seed,true);
    const keys=['nodes','outcrops','cliffs','rockColliders','cliffColliders','resourceColliders','rockModels','cliffModels'];
    for(const key of keys){
      assert.deepEqual(candidate[key],original[key],seed+' '+key+' must match immutable v0.16 exactly');
      console.log('PASS parity',seed,key,Array.isArray(candidate[key])?candidate[key].length:candidate[key].instances);
    }
    if(seed===731942){
      assert.equal(original.outcrops.length,192);assert.equal(original.cliffs.length,20);assert.equal(original.rockColliders.length,134);assert.equal(original.cliffColliders.length,20);assert.equal(original.resourceColliders.length,198);
    }
    records.push({seed,identical:true,counts:Object.fromEntries(keys.map(key=>[key,Array.isArray(candidate[key])?candidate[key].length:candidate[key].instances]))});
  }
  await writeFile(output+'/summary.json',JSON.stringify({baseline:legacyManifest.baselineCommit,candidate:process.env.GITHUB_SHA,seeds:records},null,2));
  console.log('PASS exact v0.16 rock/cliff placement and collider parity on '+seeds.length+' seeds');
}
