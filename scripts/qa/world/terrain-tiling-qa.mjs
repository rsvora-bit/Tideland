import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';

const root=process.cwd(),base=new URL(process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173/'),out=resolve(process.env.TIDELAND_TERRAIN_QA_DIR||'outputs/terrain-tiling-qa'),sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),angle=process.env.TIDELAND_QA_ANGLE||(process.platform==='darwin'?'metal':'swiftshader'),headless=process.env.TIDELAND_QA_HEADLESS==='1'||process.platform!=='darwin',requireMetal=process.env.TIDELAND_QA_REQUIRE_METAL==='1';
const variants=[{id:'original',cells:null},{id:'64',cells:64},{id:'128',cells:128},{id:'256',cells:256}],scenes=[{id:'center',x:0,z:0,targetX:120,targetZ:10},{id:'forest-edge',x:180,z:220,targetX:260,targetZ:300},{id:'coast',x:620,z:-80,targetX:430,targetZ:-100}],records=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless,args:['--enable-webgl','--use-gl=angle',`--use-angle=${angle}`]});
/** The measured thing is the terrain, so only its own numbers must hold still. Birds, animals and floating things change the totals of the whole picture all the time; how far those moved is written down with the sample. */
async function waitForStableTerrain(page,label,{timeoutMs=15000,stableForMs=2200,intervalMs=125}={}){
  const started=Date.now();let previous='',stableSince=started,last=null,calls=[Infinity,0];
  while(Date.now()-started<timeoutMs){
    const seen=await page.evaluate(()=>{const snapshot=window.__TIDELAND.renderingSnapshotForTest();return{terrain:snapshot.terrainRender,calls:snapshot.rendererSnapshot.calls};});last=seen.terrain;if(!(last?.meshes>0))throw new Error(`${label} reports no terrain meshes`);
    const now=Date.now(),current=JSON.stringify(last);if(current!==previous){stableSince=now;calls=[seen.calls,seen.calls];}previous=current;calls=[Math.min(calls[0],seen.calls),Math.max(calls[1],seen.calls)];
    if(now-stableSince>=stableForMs)return{terrain:last,totalDrawCallRange:calls};
    await page.waitForTimeout(intervalMs);
  }
  throw new Error(`${label} terrain statistics did not remain stable for ${stableForMs} ms within ${timeoutMs} ms: ${JSON.stringify({stableForMsObserved:Date.now()-stableSince,last})}`);
}
async function waitForStableCamera(page,label,timeoutMs=10000){
  await page.evaluate(()=>{window.__qaStableCamera={last:null,stable:0};});
  await page.waitForFunction(()=>{const camera=window.__TIDELAND.renderingSnapshotForTest().camera,previous=window.__qaStableCamera.last,delta=previous?Math.max(...camera.position.map((value,index)=>Math.abs(value-previous.position[index])),...camera.quaternion.map((value,index)=>Math.abs(value-previous.quaternion[index]))):Infinity;window.__qaStableCamera={last:camera,stable:delta<.0005?window.__qaStableCamera.stable+1:0};return window.__qaStableCamera.stable>=3;},undefined,{timeout:timeoutMs,polling:50}).catch(async error=>{const state=await page.evaluate(()=>window.__qaStableCamera);throw new Error(`${label} camera pose did not remain stable for three samples: ${JSON.stringify(state)}; ${error.message}`);});
  return page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().camera);
}
async function sampleAnimationFrameIntervals(page,durationMs=3000){
  const intervals=await page.evaluate(duration=>new Promise(resolve=>{
    const started=performance.now(),samples=[];let previous=null;
    const frame=now=>{if(previous!==null)samples.push(now-previous);previous=now;if(now-started<duration)requestAnimationFrame(frame);else resolve(samples);};
    requestAnimationFrame(frame);
  }),durationMs);
  assert.ok(intervals.length>=30,`RAF sample should contain at least 30 frame intervals; got ${intervals.length}`);
  const sorted=[...intervals].sort((a,b)=>a-b),averageFrameMs=intervals.reduce((sum,value)=>sum+value,0)/intervals.length,slowCount=Math.max(1,Math.ceil(intervals.length*.01));
  return{source:'requestAnimationFrame intervals; not presented FPS or GPU time',durationMs,frames:intervals.length,averageFps:1000/averageFrameMs,averageFrameMs,minimumFps:1000/Math.max(...intervals),maximumFps:1000/Math.min(...intervals),onePercentLow:1000/(sorted.slice(-slowCount).reduce((sum,value)=>sum+value,0)/slowCount),p95FrameMs:sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*.95)-1)],intervalsMs:intervals};
}
const median=values=>{const sorted=[...values].sort((a,b)=>a-b);return sorted.length?sorted[Math.floor(sorted.length/2)]:null;};
async function sampleRepeatedPerformance(page,label){
  const windows=[];
  for(let repeat=0;repeat<3;repeat++){
    const before=await page.evaluate(()=>window.__TIDELAND.gpuDiagnosticsForTest().gpu);
    if(before?.supported)assert.equal(await page.evaluate(()=>window.__TIDELAND.resetGpuMeasurementWindowForTest()),true,`${label} GPU window ${repeat+1} reset`);
    else assert.equal(before?.state,'unsupported',`${label} GPU timer fallback state`);
    await page.waitForTimeout(120);
    // Sample less often and for longer than the previous 4-frame / 3 s window.
    // On the M5, some saturated forest scenes filled the timer query queue
    // before results were available. Keep the 30-valid-samples requirement.
    const rafTiming=await sampleAnimationFrameIntervals(page,8000),diagnostics=await page.evaluate(()=>window.__TIDELAND.gpuDiagnosticsForTest());
    const droppedDelta=(diagnostics.gpu?.droppedCount??0)-(before?.droppedCount??0),disjointDelta=(diagnostics.gpu?.disjointCount??0)-(before?.disjointCount??0),gpuValid=!!before?.supported&&diagnostics.gpu.sampleCount>=30&&diagnostics.gpu.p50Ms>0&&diagnostics.gpu.p95Ms>=diagnostics.gpu.p50Ms&&droppedDelta===0&&disjointDelta===0;
    const invalidReasons=[];if(!before?.supported)invalidReasons.push('extension unsupported');if((diagnostics.gpu?.sampleCount??0)<30)invalidReasons.push('fewer than 30 completed queries');if(droppedDelta>0)invalidReasons.push(`${droppedDelta} timer queries dropped`);if(disjointDelta>0)invalidReasons.push(`${disjointDelta} disjoint timer windows`);
    windows.push({repeat:repeat+1,rafTiming,gpuTiming:{...diagnostics.gpu,valid:gpuValid,invalidReasons,droppedDelta,disjointDelta},drawCalls:diagnostics.render.drawCalls,triangles:diagnostics.render.triangles});
  }
  const gpuSupported=windows.every(window=>window.gpuTiming?.supported),gpuValid=gpuSupported&&windows.every(window=>window.gpuTiming.valid);
  return{rafTiming:{source:'median of 3 independent requestAnimationFrame windows; still subject to browser/display refresh',repeatCount:windows.length,averageFps:median(windows.map(window=>window.rafTiming.averageFps)),averageFrameMs:median(windows.map(window=>window.rafTiming.averageFrameMs)),onePercentLow:median(windows.map(window=>window.rafTiming.onePercentLow)),p95FrameMs:median(windows.map(window=>window.rafTiming.p95FrameMs)),windows:windows.map(window=>window.rafTiming)},gpuTiming:{supported:gpuSupported,valid:gpuValid,state:windows.at(-1).gpuTiming?.state??'unsupported',p50Ms:gpuValid?median(windows.map(window=>window.gpuTiming.p50Ms)):null,p95Ms:gpuValid?median(windows.map(window=>window.gpuTiming.p95Ms)):null,sampleCount:windows.reduce((sum,window)=>sum+(window.gpuTiming?.sampleCount??0),0),disjointCount:windows.at(-1).gpuTiming?.disjointCount??0,droppedCount:windows.at(-1).gpuTiming?.droppedCount??0,invalidReasons:gpuValid?[]:[...new Set(windows.flatMap(window=>window.gpuTiming.invalidReasons))],windowSamples:windows.map(window=>window.gpuTiming)},performanceWindows:windows};
}
try{
  for(const variant of variants){
    const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1}),page=await context.newPage(),errors=[];
    // This suite opens a visible window on macOS. With the pointer locked, the person's own mouse would turn the measured camera.
    await page.addInitScript(()=>{Element.prototype.requestPointerLock=async()=>{};});
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    const url=new URL(base);url.searchParams.set('qa-benchmark','1');if(variant.cells===null)url.searchParams.set('qa-terrain-tiles','off');else url.searchParams.set('qa-terrain-tiles',String(variant.cells));
    await page.goto(url.href);await page.waitForFunction(()=>window.__TIDELAND?.renderingSnapshotForTest,undefined,{timeout:120000});
    await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill('731942');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
    await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout:120000});
    assert.equal(await page.evaluate(()=>window.__TIDELAND.setGpuSamplingIntervalForTest(16)),true,`${variant.id} uses reduced-overhead GPU timer sampling every sixteenth render frame`);
    await page.evaluate(()=>{const a=window.__TIDELAND;a.settingsForTest({vsync:false});a.setCapturePaused(true);a.sim().state.timeOfDay=12;Object.assign(a.sim().state.progression.weather,{kind:'clear',blend:0,remaining:240,rain:0,storm:0,mist:0});});
    assert.equal(await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().settings.vsync),false,`${variant.id} uses the requested VSync-off benchmark setting`);
    for(const scene of scenes){
      await page.mouse.move(640,360);
      await page.evaluate(async({x,z,targetX,targetZ})=>{const a=window.__TIDELAND,h=a.height(x,z),focus=()=>a.lookAt({x:targetX,y:a.height(targetX,targetZ)+2,z:targetZ}),nextFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));a.sim().state.timeOfDay=12;Object.assign(a.sim().state.progression.weather,{kind:'clear',blend:0,remaining:240,rain:0,storm:0,mist:0});a.teleport({x,y:h+2,z});focus();await nextFrame();await nextFrame();focus();},scene);
      const fixedCamera=await waitForStableCamera(page,`${variant.id}/${scene.id}`);
      // Wait until the camera-driven terrain selection stops changing. A fixed
      // delay can sample a partially updated world on slower frames.
      const settled=await waitForStableTerrain(page,`${variant.id}/${scene.id}`);
      const timing=await sampleRepeatedPerformance(page,`${variant.id}/${scene.id}`);
      const sample=await page.evaluate(()=>{const api=window.__TIDELAND,world=api.worldArt(),terrainMesh=/^Island ground(?: tile \d+)?$/;const sceneBudget=api.sceneBudget().filter(mesh=>!terrainMesh.test(mesh.name)).map(({owner,name,triangles,instances,draws,paths})=>({owner,name,triangles,instances,draws,paths}));const /* birds, small animals and falling leaves live their own life, like the wildlife left out below */alive=mesh=>mesh.path.startsWith('Ambient birds')||mesh.path.startsWith('Critters')||mesh.name==='Falling leaves',allSceneObjects=api.sceneMeshParityForTest().filter(mesh=>!terrainMesh.test(mesh.name)&&!alive(mesh)),sceneObjects=allSceneObjects.filter(mesh=>mesh.dynamicEntityId===null),wildlifeState=api.wildlife().map(({id,species,archetype,home})=>({id,species,archetype,home}));return{snapshot:api.renderingSnapshotForTest(),stats:api.stats(),gpu:api.gpuDiagnosticsForTest(),device:api.graphicsDeviceInfo(),nonTerrainSceneBudget:sceneBudget,nonTerrainSceneObjects:sceneObjects,wildlifeState,treeState:{count:world.trees.length,visible:world.renderedTrees,instances:world.renderedTreeInstances,lodDistribution:world.generatedTreeModels.lodDistribution,identity:world.trees.map(tree=>[tree.id,tree.position.x,tree.position.y,tree.position.z,tree.species])}};});
      const expectedMeshes=variant.cells===null?1:Math.ceil(500/variant.cells)**2;
      assert.equal(sample.snapshot.build?.commit,sourceCommit,`${variant.id}/${scene.id} browser build commit`);
      assert.equal(sample.snapshot.seed,731942,`${variant.id}/${scene.id} seed`);
      assert.equal(sample.snapshot.worldRevision,10,`${variant.id}/${scene.id} world revision`);
      fixedCamera.position.forEach((value,index)=>assert.ok(Math.abs(value-sample.snapshot.camera.position[index])<.001,`${variant.id}/${scene.id} camera position stays fixed during sampling`));
      fixedCamera.quaternion.forEach((value,index)=>assert.ok(Math.abs(value-sample.snapshot.camera.quaternion[index])<.00001,`${variant.id}/${scene.id} camera orientation stays fixed during sampling`));
      assert.equal(sample.snapshot.terrainRender.tileCells,variant.cells,`${variant.id}/${scene.id} selected cell size`);
      assert.equal(sample.snapshot.terrainRender.meshes,expectedMeshes,`${variant.id}/${scene.id} terrain mesh count`);
      assert.ok(sample.snapshot.terrainRender.frustumIntersections>0,`${variant.id}/${scene.id} frustum should intersect terrain`);
      assert.ok(sample.stats.drawCalls>0&&sample.stats.triangles>0,`${variant.id}/${scene.id} renderer counts`);
      const file=`${variant.id}-${scene.id}.png`;
      await page.locator('#game-canvas').screenshot({path:join(out,file),animations:'disabled'});
      const {kind,blend,rain,storm,mist}=sample.snapshot.weather??{};
      records.push({totalDrawCallRange:settled.totalDrawCallRange,variant:variant.id,cells:variant.cells,scene:scene.id,build:sample.snapshot.build,seed:sample.snapshot.seed,worldRevision:sample.snapshot.worldRevision,timeOfDay:sample.snapshot.timeOfDay,weather:{kind,blend,rain,storm,mist},settings:sample.snapshot.settings,camera:sample.snapshot.camera,terrain:sample.snapshot.terrainRender,worldParity:{count:sample.treeState.count,visible:sample.treeState.visible,instances:sample.treeState.instances,lodDistribution:sample.treeState.lodDistribution,identityHash:createHash('sha256').update(JSON.stringify(sample.treeState.identity)).digest('hex')},wildlifeParity:sample.wildlifeState,nonTerrainSceneBudget:sample.nonTerrainSceneBudget,nonTerrainSceneObjects:sample.nonTerrainSceneObjects,drawCalls:sample.stats.drawCalls,renderedTriangles:sample.stats.triangles,rafTiming:timing.rafTiming,gpuTiming:timing.gpuTiming,performanceWindows:timing.performanceWindows,rendererMemory:sample.gpu.memory,device:sample.device,screenshot:file,errors:[...errors]});
    }
    assert.deepEqual(errors,[],`${variant.id} browser errors`);await context.close();
  }
  for(const variant of variants.slice(1))for(const scene of scenes){
    const baseline=records.find(record=>record.variant==='original'&&record.scene===scene.id),candidate=records.find(record=>record.variant===variant.id&&record.scene===scene.id);
    assert.equal(candidate.timeOfDay,baseline.timeOfDay,`${variant.id}/${scene.id} time of day`);
    assert.deepEqual(candidate.weather,baseline.weather,`${variant.id}/${scene.id} weather`);
    assert.deepEqual(candidate.settings,baseline.settings,`${variant.id}/${scene.id} graphics settings`);
    candidate.camera.position.forEach((value,index)=>assert.ok(Math.abs(value-baseline.camera.position[index])<.001,`${variant.id}/${scene.id} camera position`));
    candidate.camera.quaternion.forEach((value,index)=>assert.ok(Math.abs(value-baseline.camera.quaternion[index])<.00001,`${variant.id}/${scene.id} camera orientation`));
    assert.deepEqual(candidate.worldParity,baseline.worldParity,`${variant.id}/${scene.id} world tree identity, transform and LOD parity`);
    assert.deepEqual(candidate.wildlifeParity,baseline.wildlifeParity,`${variant.id}/${scene.id} seeded wildlife identity, species and home-position parity`);
    assert.deepEqual(candidate.nonTerrainSceneObjects,baseline.nonTerrainSceneObjects,`${variant.id}/${scene.id} non-terrain object path, transform, geometry, instance, shadow and material parity`);
  }
  const renderer=records[0].device.renderer;
  if(requireMetal)assert.match(renderer,/ANGLE Metal Renderer: Apple M\d+/,'requested Apple Metal renderer must be present');
  const report={sourceCommit,createdAt:new Date().toISOString(),browser:{userAgent:records[0].device.browser,platform:records[0].device.platform,angle,renderer,headless},method:'Same-seed benchmark preview routes and graphics settings. RAF timing windows preserve every observed interval and report animation scheduling only; they are not presented FPS or GPU time. VSync/refresh caps can limit RAF. gpuTiming records the renderer GPU timer-query snapshot (supported/state/p50/p95/sample/disjoint/drop counters); unsupported or invalid states stay explicit. Frustum triangle counts are geometry estimates; renderer draw-call/triangle counts are per-frame snapshots.',records};
  await writeFile(join(out,'terrain-tiling-qa.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({sourceCommit,renderer,variants:variants.map(v=>v.id),scenes:scenes.length,samples:records.length,output:out,summary:records.map(r=>({variant:r.variant,scene:r.scene,terrainMeshes:r.terrain.meshes,frustumIntersections:r.terrain.frustumIntersections,estimatedTerrainTriangles:r.terrain.intersectingTriangles,drawCalls:r.drawCalls,renderedTriangles:r.renderedTriangles,rafAverageFps:r.rafTiming.averageFps,rafOnePercentLow:r.rafTiming.onePercentLow,rafAverageFrameMs:r.rafTiming.averageFrameMs,rafP95FrameMs:r.rafTiming.p95FrameMs,gpuSupported:r.gpuTiming.supported,gpuState:r.gpuTiming.state,gpuP50Ms:r.gpuTiming.p50Ms,gpuP95Ms:r.gpuTiming.p95Ms,gpuSamples:r.gpuTiming.sampleCount,gpuDisjoint:r.gpuTiming.disjointCount,gpuDropped:r.gpuTiming.droppedCount}))},null,2));
}catch(error){
  const failureReport={sourceCommit,createdAt:new Date().toISOString(),status:'failed',failure:{name:error instanceof Error?error.name:typeof error,message:error instanceof Error?error.message:String(error),stack:error instanceof Error?error.stack:undefined},browser:records[0]?.device?{userAgent:records[0].device.browser,platform:records[0].device.platform,angle,renderer:records[0].device.renderer,headless}:null,records};
  try{await writeFile(join(out,'terrain-tiling-qa.failure.json'),JSON.stringify(failureReport,null,2));}catch(writeError){console.error('TERRAIN QA FAILURE REPORT WRITE FAILED',writeError);}
  console.error('TERRAIN QA FAILURE',JSON.stringify({sourceCommit,error:failureReport.failure,recordCount:records.length,output:out}));
  throw error;
}finally{await browser.close();}
