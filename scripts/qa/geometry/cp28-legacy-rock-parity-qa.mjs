import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const baselineUrl=process.env.TIDELAND_BASELINE_URL||'http://127.0.0.1:4175/';
const candidateUrl=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4173/';
const seeds=(process.env.TIDELAND_PARITY_SEEDS||'731942,314159').split(',').map(Number);
const output=process.env.TIDELAND_PARITY_OUTPUT||'test-results/cp28-legacy-parity',timeout=360000;
const headed=process.env.TIDELAND_PARITY_HEADED==='1';
const angle=process.env.TIDELAND_QA_ANGLE||(process.platform==='darwin'?'metal':'swiftshader');
const legacyManifest=JSON.parse(await readFile('public/assets/world/legacy-v0.16/manifest.json','utf8'));
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:!headed,executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),args:['--enable-webgl',...(!headed?['--enable-unsafe-swiftshader']:[]),'--use-gl=angle',`--use-angle=${angle}`]});
const records=[];
const seatedKeys=new Set(['outcrops','cliffs']);
// New worlds are revision 7 now. The promise to keep v0.16 rocks is about islands that already exist, so the candidate opens the very save v0.16 wrote.
async function capture(url,seed,savedWorld){
  const candidate=!!savedWorld;
  const context=await browser.newContext({viewport:{width:1280,height:800}});if(candidate)await context.addInitScript(entries=>{for(const [key,value] of entries)localStorage.setItem(key,value);},savedWorld);
  const page=await context.newPage(),errors=[],requests=[];
  page.setDefaultTimeout(60000);
  page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('response',response=>{if(response.url().includes('/assets/world/')&&response.url().endsWith('.glb'))requests.push({path:new URL(response.url()).pathname,status:response.status()});});
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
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
    if(candidate)await activate('.menu-screen .continue-game');
    else{
      const seedOnMenu=await page.locator('#world-seed').isVisible();if(!seedOnMenu)await activate('.menu-screen [data-action="new"]');
      await page.locator('#world-seed').fill(String(seed),{timeout});
      assert.equal(await page.locator('#world-seed').inputValue(),String(seed));
      if(seedOnMenu)await activate('[data-action="new"]');
      await activate('[data-save-action="new"][data-save-slot="1"]');
      if(await page.locator('.new-game-confirm:not([hidden])').count())await activate('.new-game-confirm [data-action="confirmNew"]');
    }
    await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout,polling:200});
    await page.locator('.loading-screen').waitFor({state:'hidden',timeout});
    await page.waitForFunction(()=>window.__TIDELAND.stats().drawCalls>0,undefined,{timeout,polling:200});
    const elapsed=await page.evaluate(()=>window.__TIDELAND.snapshot().elapsed);
    await page.waitForFunction(value=>window.__TIDELAND.snapshot().elapsed>value,elapsed,{timeout,polling:250});
    const snapshot=await page.evaluate(()=>{
      const api=window.__TIDELAND;api.setCapturePaused(true);
      const state=api.snapshot(),art=api.worldArt(),world=api.world();
      const canvas=document.querySelector('#game-canvas'),gl=canvas?.getContext('webgl2')??canvas?.getContext('webgl'),debug=gl?.getExtension('WEBGL_debug_renderer_info');
      const gpu=gl?{vendor:String(gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL??gl.VENDOR)),renderer:String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER))}:null;
      const nodes=api.nodes().map(({id,kind,position})=>({id,kind,position}));
      const getModels=m=>({instances:m.instances,batches:m.batches,assets:m.assets});
      return {seed:state.seed,generation:state.worldGeneration,revision:world.revision,gpu,nodes,outcrops:art.outcropInstances,cliffs:art.cliffInstances,rockColliders:art.generatedRockColliderBounds,cliffColliders:art.generatedCliffColliderBounds,resourceColliders:art.resourceRockColliderBounds,rockModels:getModels(art.generatedRockModels),cliffModels:getModels(art.generatedCliffModels),geometry:api.developmentGeometrySnapshotForTest?.()??null,build:api.renderingSnapshotForTest?.().build??null};
    });
    const data={snapshot,requests,errors};await writeFile(output+'/'+seed+'-'+(candidate?'candidate':'baseline')+'.json',JSON.stringify(data,null,2));
    assert.deepEqual(errors,[],'unexpected browser errors');
    assert.equal(snapshot.seed,seed);assert.equal(snapshot.generation,5);assert.equal(snapshot.revision,6);
    if(headed){assert.ok(snapshot.gpu,'headed parity requires a readable WebGL renderer');assert.match(`${snapshot.gpu.vendor} ${snapshot.gpu.renderer}`,/apple|metal/i,'headed parity requires Apple hardware rendering');assert.doesNotMatch(`${snapshot.gpu.vendor} ${snapshot.gpu.renderer}`,/swiftshader/i,'SwiftShader is not accepted as Mac hardware evidence');}
    if(candidate){
      assert.equal(snapshot.build.commit,process.env.GITHUB_SHA,'candidate SHA');
      assert.equal(snapshot.geometry.library,'legacy-v0.16');assert.equal(snapshot.geometry.candidateInstances,0);assert.equal(snapshot.geometry.candidateApplied,false);
      for(const entry of legacyManifest.assets){
        assert.ok(requests.some(r=>r.path.endsWith('/legacy-v0.16/'+entry.id+'.glb')&&r.status===200),'legacy blob loaded '+entry.id);
        assert.ok(!requests.some(r=>r.path.endsWith('/world/'+entry.id+'.glb')),'ordinary world loaded CP28 asset '+entry.id);
      }
    }
    if(!candidate){snapshot.saved=await page.evaluate(()=>Object.entries(localStorage).filter(([key])=>key.includes(':slot:')));assert.equal(snapshot.saved.length,1,'v0.16 wrote its new world');}
    return snapshot;
  }catch(error){
    console.error('PARITY FAILURE',seed,candidate?'candidate':'baseline',String(error),JSON.stringify(errors));
    await writeFile(output+'/'+seed+'-'+(candidate?'candidate':'baseline')+'-failure.json',JSON.stringify({error:String(error),requests,errors},null,2));
    await page.screenshot({path:output+'/'+seed+'-'+(candidate?'candidate':'baseline')+'-failure.png',timeout:15000}).catch(()=>{});
    throw error;
  }finally{await context.close();}
}
try{
  for(const seed of seeds){
    const original=await capture(baselineUrl,seed),candidate=await capture(candidateUrl,seed,original.saved);
    if(headed)assert.equal(original.gpu.renderer,candidate.gpu.renderer,'baseline and candidate use the same reported GPU renderer');
    const keys=['nodes','outcrops','cliffs','rockColliders','cliffColliders','resourceColliders','rockModels','cliffModels'];
    for(const key of keys){
      // v0.19 seats floating rocks: they may only be lower than in v0.16, by less than their own height. Everything else is exact.
      if(key==='nodes'){
        // v0.19 moves driftwood, flax and bushes that grew through a rock or a trunk to the nearest free ground. Ids, kinds and order may not change,
        // only those three kinds may move, within the 6 m the game searches (Clearance.nearest) and in at most 1 % of all places. Trees and ores are exact.
        const loose=new Set(['wood','fiber','berries']);let moved=0,farthest=0;
        assert.deepEqual(candidate.nodes.map(({id,kind})=>({id,kind})),original.nodes.map(({id,kind})=>({id,kind})),seed+' node ids and kinds must match v0.16');
        candidate.nodes.forEach((node,index)=>{const before=original.nodes[index],shift=Math.hypot(node.position.x-before.position.x,node.position.z-before.position.z);
          if(!loose.has(node.kind)||shift===0){assert.deepEqual(node,before,`${seed} ${node.id} must match v0.16 exactly`);return;}
          moved++;farthest=Math.max(farthest,shift);assert.ok(shift<=6.02,`${seed} ${node.id} moved ${shift} m sideways`);});
        assert.ok(moved<=candidate.nodes.length*.01,`${seed} moved ${moved} of ${candidate.nodes.length} nodes`);console.log('CLEARED',seed,moved,'of',candidate.nodes.length,'farthest',farthest.toFixed(2),'m');
      }else if(key==='resourceColliders'){
        // v0.19 has new ore models, and the solid shape follows the model. Which ore stands where may not change: same ids, kinds and order,
        // and every new shape stays centred inside the old rock.
        assert.deepEqual(candidate[key].map(({nodeId,asset})=>({nodeId,asset})),original[key].map(({nodeId,asset})=>({nodeId,asset})),seed+' ore ids and kinds must match v0.16');let farthest=0;
        candidate[key].forEach((entry,index)=>{const before=original[key][index],shift=Math.hypot(entry.position.x-before.position.x,entry.position.z-before.position.z);farthest=Math.max(farthest,shift);assert.ok(shift<Math.min(before.halfExtents.x,before.halfExtents.z),`${seed} ${entry.nodeId} moved ${shift} m sideways`);});
        console.log('RESHAPED',seed,key,candidate[key].length,'farthest centre',farthest.toFixed(3),'m');
      }else if(key==='rockColliders'||key==='cliffColliders'){
        // Since v0.19 a rock is solid in the shape it is drawn, and small boulders are solid too. So every rock that was solid in v0.16 has to stay solid
        // in its place, no wider than it was, and every further solid shape has to belong to a rock that is drawn there.
        const flat=(a,b)=>Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z),radius=entry=>Math.hypot(entry.halfExtents.x,entry.halfExtents.z),drawn=candidate[key==='rockColliders'?'outcrops':'cliffs'],used=new Set();let farthest=0,widest=0;
        for(const before of original[key]){const at=candidate[key].reduce((best,entry,index)=>!used.has(index)&&entry.asset===before.asset&&(best<0||flat(entry,before)<flat(candidate[key][best],before))?index:best,-1);assert.ok(at>=0,`${seed} ${key} ${before.asset} is no longer solid`);
          const now=candidate[key][at],shift=flat(now,before),drop=before.position.y-now.position.y;used.add(at);farthest=Math.max(farthest,shift);widest=Math.max(widest,radius(now)/radius(before));assert.ok(shift<=.6,`${seed} ${before.asset} moved ${shift} m sideways`);assert.ok(drop>=-.5&&drop<=before.halfExtents.y*5,`${seed} ${before.asset} moved ${drop} m down`);assert.ok(radius(now)<=radius(before)*1.12,`${seed} ${before.asset} is ${radius(now)/radius(before)} times as wide`);}
        assert.ok(candidate[key].length<=drawn.length,`${seed} ${key} has more solid shapes than rocks`);
        candidate[key].forEach((entry,index)=>{if(!used.has(index))assert.ok(drawn.some(rock=>flat(rock,entry)<=radius(entry)),`${seed} ${key}[${index}] is solid without a rock`);});
        console.log('SOLID',seed,key,original[key].length,'kept, added',candidate[key].length-original[key].length,'farthest',farthest.toFixed(2),'m, widest',widest.toFixed(3));
      }else if(seatedKeys.has(key)){
        assert.equal(candidate[key].length,original[key].length,seed+' '+key+' count');let lowered=0,deepest=0,grown=0;
        const level=candidate[key].map((entry,index)=>{const before=original[key][index],drop=before.position.y-entry.position.y,limit=before.halfExtents?before.halfExtents.y*2:Infinity;assert.ok(drop>=-1e-6&&drop<=limit,`${seed} ${key}[${index}] moved ${drop} m down (allowed 0 to ${limit})`);if(drop>1e-6)lowered++;deepest=Math.max(deepest,drop);
          // A solid rock that still hung over the ground at step height grew downwards instead: only its drawn height is larger, its solid box is not.
          let scale=entry.scale;if((key==='outcrops'||key==='cliffs')&&before.scale&&JSON.stringify(entry.scale)!==JSON.stringify(before.scale)){grown++;for(const axis of ['x','z'])assert.ok(Math.abs(entry.scale[axis]/before.scale[axis]-1)<.12,`${seed} ${key}[${index}] ${axis} ${entry.scale[axis]/before.scale[axis]}`);const taller=entry.scale.y/before.scale.y;assert.ok(taller>.999&&taller<2.5,`${seed} ${key}[${index}] is ${taller} times as tall`);scale=before.scale;}
          return{...entry,...(scale?{scale}:{}),position:{...entry.position,y:before.position.y}};});
        assert.deepEqual(level,original[key],seed+' '+key+' may differ from immutable v0.16 in height only');console.log('SEATED',seed,key,lowered,'of',level.length,'deepest',deepest.toFixed(3),'m','taller',grown);
      }else assert.deepEqual(candidate[key],original[key],seed+' '+key+' must match immutable v0.16 exactly');
      console.log('PASS parity',seed,key,Array.isArray(candidate[key])?candidate[key].length:candidate[key].instances);
    }
    if(seed===731942){
      assert.equal(original.outcrops.length,192);assert.equal(original.cliffs.length,20);assert.equal(original.rockColliders.length,134);assert.equal(original.cliffColliders.length,20);assert.equal(original.resourceColliders.length,198);
    }
    records.push({seed,identicalExceptSeatedHeightSolidShapesAndClearedPlants:true,counts:Object.fromEntries(keys.map(key=>[key,Array.isArray(candidate[key])?candidate[key].length:candidate[key].instances]))});
  }
  await writeFile(output+'/summary.json',JSON.stringify({baseline:legacyManifest.baselineCommit,candidate:process.env.GITHUB_SHA,seeds:records},null,2));
  console.log('PASS v0.16 rock/cliff placement and collider parity, seated height, solid shapes and cleared driftwood and plants aside, on '+seeds.length+' seeds');
}finally{await browser.close();}
