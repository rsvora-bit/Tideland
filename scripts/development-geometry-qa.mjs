import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import sharp from 'sharp';

const url=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4173';
const output=process.env.TIDELAND_GEOMETRY_QA_DIR||'test-results/development-geometry';
const headed=process.env.TIDELAND_GEOMETRY_QA_HEADED==='1';
const branch=process.env.GITHUB_HEAD_REF||process.env.GITHUB_REF_NAME||execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim();
const browser=await chromium.launch({headless:!headed,executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),args:headed?['--enable-webgl']:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[];
page.setDefaultTimeout(180000);page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
await mkdir(output,{recursive:true});
// Match the existing full-island QA startup budget on software-rendered CI.
const startupTimeout=360000;
const bootStart=Date.now();
let lastBootPhase='not started';
page.on('console',message=>{if(message.text().startsWith('[QA BOOT]')){lastBootPhase=message.text();console.log(lastBootPhase,'elapsedMs',Date.now()-bootStart);}});
page.on('requestfailed',request=>console.log('QA REQUEST FAILED',request.url(),request.failure()?.errorText));
page.on('response',response=>{if(response.status()>=400)console.log('QA HTTP ERROR',response.status(),response.url());});
await page.addInitScript(()=>{
  let last='';
  setInterval(()=>{
    const loading=document.querySelector('.loading-screen');
    const phase=loading&&!loading.hidden?[loading.querySelector('.loading-percent')?.textContent,loading.querySelector('.loading-status')?.textContent,loading.querySelector('.loading-detail')?.textContent].join(' | '):window.__TIDELAND?'API ready / loading hidden':'waiting for application';
    if(phase!==last){last=phase;console.info('[QA BOOT]',phase);}
  },1000);
});
const ready=async()=>{
  console.log('QA WAIT API',startupTimeout);
  await page.waitForFunction(()=>!!window.__TIDELAND,undefined,{timeout:startupTimeout});
  console.log('QA API READY',Date.now()-bootStart);
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:startupTimeout});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu',undefined,{timeout:60000});
  console.log('QA MENU READY',Date.now()-bootStart);
};

const pass=(name,value)=>{assert.ok(value,name);console.log('PASS',name);};
const measureRaf=()=>page.evaluate(()=>new Promise(resolve=>{const values=[];let prior=0,start=0;const tick=now=>{if(!start)start=now;if(prior)values.push(now-prior);prior=now;if(now-start<2500)requestAnimationFrame(tick);else{const sorted=[...values].sort((a,b)=>a-b),at=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??0;resolve({frames:values.length,averageIntervalMs:values.reduce((sum,value)=>sum+value,0)/Math.max(1,values.length),p95IntervalMs:at(.95),refreshCapped:at(.5)>=15});}};requestAnimationFrame(tick);}));
try{
  await page.goto(url,{waitUntil:'domcontentloaded'});await ready();
  const build=await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().build);assert.equal(build.commit.length,40,'QA screenshot must identify its exact source commit');if(process.env.TIDELAND_EXPECTED_SHA)assert.equal(build.commit,process.env.TIDELAND_EXPECTED_SHA,'Embedded build must match the pinned runtime source');
  console.log('QA LAUNCH ISLAND');await page.locator('[data-action="developmentIsland"]').click();await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});await page.waitForFunction(()=>window.__TIDELAND.developmentIsland().active&&window.__TIDELAND.developmentIsland().environmentFlag,undefined,{timeout:360000});
  pass('Development Island runs in its isolated test session',await page.evaluate(()=>window.__TIDELAND.developmentIsland().settings!==null));
  console.log('QA ISLAND READY',Date.now()-bootStart);await page.keyboard.press('Shift+F3');await page.waitForFunction(()=>window.__TIDELAND.inputStateForTest().diagnosticsVisible,undefined,{timeout:30000,polling:200});
  await page.evaluate(()=>{const api=window.__TIDELAND;api.developmentPresetForTest('ultra');api.setCapturePaused(true);const state=api.sim().state;state.timeOfDay=10;Object.assign(state.progression.weather,{kind:'clear',remaining:3600,blend:0,storm:0,rain:0,mist:0});});
  await page.keyboard.press('F4');await page.locator('.development-material-dock').waitFor({state:'visible'});
  const materialId=page.locator('[data-development-material="id"]'),materialMode=page.locator('[data-development-material="mode"]'),materialQuality=page.locator('[data-development-material="quality"]');
  await materialId.selectOption('rock-01');await materialQuality.selectOption('2048');await materialMode.selectOption('candidate');
  await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material==='rock-01'&&s.resolution===2048&&s.candidateUploads.length===3&&s.candidateUploads.every(map=>map.uploaded);},undefined,{timeout:60000,polling:200});
  const placements=await page.evaluate(()=>window.__TIDELAND.developmentGeometrySnapshotForTest().placements),large=placements.filter(item=>item.asset==='large_boulder_a').sort((a,b)=>Math.max(b.scale.x,b.scale.y,b.scale.z)-Math.max(a.scale.x,a.scale.y,a.scale.z))[0];
  assert.ok(large,'Development Island provides a real large_boulder_a placement');
  const camera={x:large.position.x+Math.max(5,large.scale.x*1.8),y:large.position.y+Math.max(3,large.scale.y*1.25),z:large.position.z+Math.max(6,large.scale.z*2.2)},target={x:large.position.x,y:large.position.y+large.scale.y*.28,z:large.position.z};
  const fixedPose=async()=>page.evaluate(({camera,target})=>{const api=window.__TIDELAND,p={...camera,y:Math.max(camera.y,api.height(camera.x,camera.z)+1)};api.teleport(p);api.lookAt(target);},{camera,target});
  const selectGeometry=async mode=>{
    await page.locator('[data-development-geometry]').selectOption(mode);
    await fixedPose();
    const previousFrame=await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().postFX.renderedFrames);
    await page.waitForFunction(({mode,previousFrame})=>{const api=window.__TIDELAND,g=api.developmentGeometrySnapshotForTest();return g.mode===mode&&g.candidateApplied===(mode==='candidate')&&api.renderingSnapshotForTest().postFX.renderedFrames>previousFrame;},{mode,previousFrame},{timeout:60000,polling:200});
    await fixedPose();
  };
  await fixedPose();
  const sceneState=()=>page.evaluate(()=>{const api=window.__TIDELAND,render=api.renderingSnapshotForTest();return{geometry:api.developmentGeometrySnapshotForTest(),material:api.developmentMaterialStats(),camera:render.camera,time:render.timeOfDay,weather:(()=>{const{remaining,...visualWeather}=render.weather;return visualWeather;})(),light:render.light,shadow:render.shadow,color:render.color,postFX:(()=>{const{renderedFrames,...visualPostFX}=render.postFX;return visualPostFX;})(),settings:render.settings,device:api.graphicsDeviceInfo(),triangles:render.rendererSnapshot.triangles,drawCalls:render.rendererSnapshot.calls};});
  await selectGeometry('original');
  const original=await sceneState();assert.equal(original.geometry.mode,'original');assert.equal(original.material.material,'rock-01');assert.equal(original.material.resolution,2048);
  await page.locator('.tide-ui').evaluate(element=>{element.style.visibility='hidden';});
  await page.screenshot({path:`${output}/geometry-large-boulder-original.png`,timeout:60000});
  const originalRaf=await measureRaf();
  await page.locator('.tide-ui').evaluate(element=>{element.style.visibility='visible';});
  await selectGeometry('candidate');
  const candidate=await sceneState();assert.equal(candidate.geometry.mode,'candidate');
  assert.equal(candidate.geometry.candidateApplied,true);assert.ok(candidate.geometry.candidateInstances>0,'candidate must contain real instances');
  assert.deepEqual(candidate.geometry.placements,original.geometry.placements,'Candidate toggle does not move or rescale any instance');
  assert.deepEqual(candidate.geometry.colliders,original.geometry.colliders,'Candidate toggle does not alter rock, cliff or resource collision envelopes');
  assert.ok(original.material.targets.rockMaterialSignature,'Original geometry must expose its actual assigned material and texture maps');
  assert.deepEqual(candidate.material.targets.rockMaterialSignature,original.material.targets.rockMaterialSignature,'Geometry toggle must retain the exact same material object and texture maps');
  assert.equal(original.material.targets.rockMaterialSignature.name,'Poly Haven · rock_01 · 2048px');
  assert.ok(original.material.targets.rockMaterialSignature.map&&original.material.targets.rockMaterialSignature.normalMap&&original.material.targets.rockMaterialSignature.roughnessMap,'All three rock_01 maps must be attached to the inspected runtime rock mesh');
  assert.deepEqual(candidate.camera,original.camera,'A/B camera transform remains identical');assert.equal(candidate.camera.fov,original.camera.fov);assert.equal(candidate.time,original.time);assert.deepEqual(candidate.weather,original.weather,'A/B weather effects remain identical; the natural weather countdown is excluded');assert.deepEqual(candidate.light,original.light,'A/B lighting remains identical');assert.deepEqual(candidate.shadow,original.shadow,'A/B shadow state remains identical');assert.deepEqual(candidate.color,original.color,'A/B color pipeline remains identical');assert.deepEqual(candidate.postFX,original.postFX,'A/B post-processing remains identical');assert.deepEqual(candidate.settings,original.settings);assert.equal(candidate.material.material,original.material.material);assert.equal(candidate.material.resolution,original.material.resolution);
  pass('Original/Candidate geometry A/B keeps the same material, camera, environment, instance transforms and colliders',true);
  await page.locator('.tide-ui').evaluate(element=>{element.style.visibility='hidden';});
  await page.screenshot({path:`${output}/geometry-large-boulder-candidate-lod0.png`,timeout:60000});
  const candidateRaf=await measureRaf();
  await page.locator('.tide-ui').evaluate(element=>{element.style.visibility='visible';});
  pass('CP28 detail and economical distant LODs are exposed for the pilot model',await page.evaluate(()=>{const api=window.__TIDELAND;api.developmentPresetForTest('ultra');const a=api.developmentGeometrySnapshotForTest();api.developmentPresetForTest('low');const b=api.developmentGeometrySnapshotForTest();api.developmentPresetForTest('ultra');return a.mode==='candidate'&&a.candidateApplied&&a.lod===0&&b.lod===2&&a.candidateTriangles>b.candidateTriangles&&a.assets.includes('large_boulder_a')&&JSON.stringify(a.placements)===JSON.stringify(b.placements)&&JSON.stringify(a.colliders)===JSON.stringify(b.colliders);}));
  // Geometry is reversible after LOD changes, not merely an initialized selector.
  await selectGeometry('original');const restored=await sceneState();
  assert.equal(restored.geometry.candidateApplied,false);assert.deepEqual(restored.geometry.placements,original.geometry.placements);assert.deepEqual(restored.geometry.colliders,original.geometry.colliders);
  pass('Original geometry restores after candidate and LOD changes without moving colliders',true);
  const originalTriangles=original.geometry.originalTriangles,candidateTriangles=original.geometry.candidateTriangles;
  assert.ok(candidateTriangles>0&&originalTriangles>0);const comparison={build,branch,device:candidate.device,material:'Poly Haven rock_01 · candidate maps · 2048 px',weather:'clear',timeOfDay:10,quality:'Ultra',renderScale:candidate.settings.renderScale,geometry:{originalTriangles,candidateTriangles,pilotLargeBoulderLod0Triangles:960,lod1Triangles:152,lod2Triangles:80,placementsCompared:original.geometry.placements.length,rockColliderCount:original.geometry.colliders.rocks.length,cliffColliderCount:original.geometry.colliders.cliffs.length,resourceColliderCount:original.geometry.colliders.resources.length,terrainContact:original.geometry.contact},frameTiming:{source:'requestAnimationFrame intervals; not GPU timing',original:originalRaf,candidate:candidateRaf,refreshCapped:originalRaf.refreshCapped||candidateRaf.refreshCapped},renderer:{original:{triangles:original.triangles,drawCalls:original.drawCalls},candidate:{triangles:candidate.triangles,drawCalls:candidate.drawCalls}},screenshots:['geometry-large-boulder-original.png','geometry-large-boulder-candidate-lod0.png']};
  await writeFile(`${output}/geometry-comparison.json`,JSON.stringify(comparison,null,2));
  await sharp({create:{width:1920,height:576,channels:3,background:'#131914'}}).composite([
    {input:await sharp(`${output}/geometry-large-boulder-original.png`).resize(960,540).png().toBuffer(),left:0,top:36},
    {input:await sharp(`${output}/geometry-large-boulder-candidate-lod0.png`).resize(960,540).png().toBuffer(),left:960,top:36},
    {input:Buffer.from('<svg width="1920" height="36"><rect width="1920" height="36" fill="#131914"/><text x="24" y="25" fill="#f2f2ed" font-family="Arial" font-size="19">Original procedural geometry</text><text x="984" y="25" fill="#f2f2ed" font-family="Arial" font-size="19">Candidate CP28 geometry · LOD0</text></svg>'),left:0,top:0}
  ]).png().toFile(`${output}/geometry-ab-contact-sheet.png`);
  await writeFile(`${output}/geometry-qa-results.json`,JSON.stringify({passed:errors.length===0,errors,comparison},null,2));
  assert.equal(errors.length,0,errors.join('\n'));console.log('GEOMETRY COMPARISON',JSON.stringify(comparison,null,2));
}catch(error){await writeFile(`${output}/geometry-qa-results.json`,JSON.stringify({passed:false,errors,lastBootPhase,elapsedMs:Date.now()-bootStart,error:error instanceof Error?error.message:String(error)},null,2));throw error;}finally{await browser.close();}
