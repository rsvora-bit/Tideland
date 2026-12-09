import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const baselineUrl=process.env.TIDELAND_BASELINE_URL||'http://127.0.0.1:4175/';
const candidateUrl=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4173/';
const seeds=(process.env.TIDELAND_PARITY_SEEDS||'731942,314159').split(',').map(Number);
const output='test-results/cp28-legacy-parity',timeout=360000;
const legacyManifest=JSON.parse(await readFile('public/assets/world/legacy-v0.16/manifest.json','utf8'));
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const records=[];
async function capture(url,seed,candidate){
  const context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage(),errors=[],requests=[];
  page.setDefaultTimeout(60000);
  page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('response',response=>{if(response.url().includes('/assets/world/')&&response.url().endsWith('.glb'))requests.push({path:new URL(response.url()).pathname,status:response.status()});});
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!window.__TIDELAND,undefined,{timeout,polling:200});
    await page.locator('.loading-screen').waitFor({state:'hidden',timeout});
    await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu',undefined,{timeout,polling:200});
    await page.locator('#world-seed').fill(String(seed));
    await page.locator('[data-action="new"]').click();
    await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
    if(await page.locator('.new-game-confirm:not([hidden])').count())await page.locator('.new-game-confirm [data-action="confirmNew"]').click();
    await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout,polling:200});
    await page.locator('.loading-screen').waitFor({state:'hidden',timeout});
    const snapshot=await page.evaluate(()=>{
      const api=window.__TIDELAND;api.setCapturePaused(true);
      const state=api.snapshot(),art=api.worldArt(),world=api.world();
      const nodes=api.nodes().map(({id,kind,position})=>({id,kind,position}));
      const getModels=m=>({instances:m.instances,batches:m.batches,assets:m.assets});
      return {seed:state.seed,generation:state.worldGeneration,revision:world.revision,nodes,outcrops:art.outcropInstances,cliffs:art.cliffInstances,rockColliders:art.generatedRockColliderBounds,cliffColliders:art.generatedCliffColliderBounds,resourceColliders:art.resourceRockColliderBounds,rockModels:getModels(art.generatedRockModels),cliffModels:getModels(art.generatedCliffModels),geometry:api.developmentGeometrySnapshotForTest?.()??null,build:api.renderingSnapshotForTest?.().build??null};
    });
    const data={snapshot,requests,errors};await writeFile(output+'/'+seed+'-'+(candidate?'candidate':'baseline')+'.json',JSON.stringify(data,null,2));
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
  }finally{await context.close();}
}
try{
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
}finally{await browser.close();}
