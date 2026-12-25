import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import sharp from 'sharp';

const output=path.resolve(process.env.TIDELAND_IMPOSTOR_DISTANCE_OUTPUT||'outputs/day-sprint/2026-12-16/cp03-impostor-distance-qa'),url=process.env.TIDELAND_IMPOSTOR_PREVIEW_URL||'http://127.0.0.1:5178/tools/development-impostor-preview.html';
assert.equal(process.env.TIDELAND_QA_HEADED,'1','Distance QA requires visible Chrome on the hardware renderer.');
assert.equal(process.env.TIDELAND_QA_ANGLE||'metal','metal','Distance QA is intended for Apple ANGLE Metal.');
assert.equal(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(),'','Distance QA requires a clean committed source tree.');
const buildCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),distances=[10,18,26,34,42],views=[0,2,4,6];
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:false,executablePath:process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--use-gl=angle','--use-angle=metal']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
page.on('requestfailed',request=>errors.push(`request failed: ${request.url()} · ${request.failure()?.errorText??'unknown'}`));
page.on('response',response=>{if(response.status()>=400)errors.push(`HTTP ${response.status()}: ${response.url()}`);});
try{
  const response=await page.goto(url,{waitUntil:'networkidle',timeout:60000});assert.equal(response?.status(),200);
  await page.waitForFunction(()=>window.__TIDELAND_IMPOSTOR_PREVIEW__?.sourceTriangles>0,{timeout:30000});
  const base=await page.evaluate(()=>({renderer:window.__TIDELAND_IMPOSTOR_PREVIEW__.renderer,lod:window.__TIDELAND_IMPOSTOR_PREVIEW__.lod,previewMode:window.__TIDELAND_IMPOSTOR_PREVIEW__.previewMode,sourceTriangles:window.__TIDELAND_IMPOSTOR_PREVIEW__.sourceTriangles,billboardTriangles:window.__TIDELAND_IMPOSTOR_PREVIEW__.billboardTriangles,canvas:{width:document.querySelector('canvas').width,height:document.querySelector('canvas').height}}));
  assert.match(String(base.renderer),/ANGLE.*Metal.*Apple M\d+/,'expected native Apple M-series Metal renderer');assert.equal(base.lod,2);assert.equal(base.previewMode,'matched-unlit-source-albedo');assert.equal(base.billboardTriangles,2);
  const captures=[],samples=[];
  for(const distance of distances){
    for(const view of views){
      await page.evaluate(({distance,view})=>{const preview=window.__TIDELAND_IMPOSTOR_PREVIEW__;preview.setDistance(distance);preview.setView(view);}, {distance,view});
      await page.waitForTimeout(100);
      const sample=await page.evaluate(({distance,view})=>{const preview=window.__TIDELAND_IMPOSTOR_PREVIEW__,baseline=preview.measure(false,false),source=preview.measure(true,false),billboard=preview.measure(false,true);return{distanceMeters:distance,viewIndex:view,azimuthDegrees:view*45,sourceTriangles:source.triangles-baseline.triangles,sourceDrawCalls:source.calls-baseline.calls,billboardTriangles:billboard.triangles-baseline.triangles,billboardDrawCalls:billboard.calls-baseline.calls};},{distance,view});
      assert.equal(sample.sourceTriangles,base.sourceTriangles,`source geometry changed at ${distance}m / view ${view}`);assert.equal(sample.billboardTriangles,2,`billboard geometry changed at ${distance}m / view ${view}`);assert.ok(sample.sourceDrawCalls>sample.billboardDrawCalls,`billboard draw-call count should remain lower at ${distance}m / view ${view}`);
      const filename=`distance-${String(distance).padStart(2,'0')}m-view-${view}.png`;await page.screenshot({path:path.join(output,filename),fullPage:false,animations:'disabled'});captures.push(filename);samples.push(sample);
    }
  }
  const modeButton=page.locator('#mode'),statusRegion=page.locator('#status');
  assert.equal(await modeButton.getAttribute('aria-pressed'),'false');assert.equal(await statusRegion.getAttribute('role'),'status');assert.equal(await statusRegion.getAttribute('aria-live'),'polite');
  await modeButton.focus();await page.keyboard.press('Enter');assert.equal(await modeButton.getAttribute('aria-pressed'),'true');
  const transitionExpectations=[{distance:18,lod:'source'},{distance:26,lod:'impostor'},{distance:24,lod:'impostor'},{distance:22,lod:'source'},{distance:26,lod:'impostor'},{distance:24,lod:'impostor'},{distance:22,lod:'source'}],transitionSamples=[],transitionCaptures=[];
  for(let index=0;index<transitionExpectations.length;index++){
    const expected=transitionExpectations[index],state=await page.evaluate(distance=>window.__TIDELAND_IMPOSTOR_PREVIEW__.setDistance(distance),expected.distance);
    assert.equal(state.mode,'transition');assert.equal(state.lod,expected.lod,`hysteresis state at ${expected.distance}m`);
    assert.equal(state.sourceVisible,expected.lod==='source',`source visibility at ${expected.distance}m`);assert.equal(state.billboardVisible,expected.lod==='impostor',`impostor visibility at ${expected.distance}m`);
    assert.ok(state.statusText.includes(expected.lod==='source'?'Active: source LOD2 mesh':'Active: 8-view impostor'),`accessible live status should report the active ${expected.lod}`);
    const actual=await page.evaluate(()=>{const api=window.__TIDELAND_IMPOSTOR_PREVIEW__;return{...api.getTransitionState(),sourceOnly:api.measure(true,false),billboardOnly:api.measure(false,true)};});
    const expectedDraw=expected.lod==='source'?actual.sourceOnly:actual.billboardOnly;assert.deepEqual({calls:actual.renderCalls,triangles:actual.renderTriangles},expectedDraw,`only active ${expected.lod} should be rendered at ${expected.distance}m`);
    const filename=`transition-${String(index+1).padStart(2,'0')}-${expected.distance}m-${expected.lod}.png`;await page.screenshot({path:path.join(output,filename),fullPage:false,animations:'disabled'});transitionCaptures.push(filename);transitionSamples.push({step:index+1,expectedLod:expected.lod,...actual});
  }
  await modeButton.focus();await page.keyboard.press('Space');assert.equal(await modeButton.getAttribute('aria-pressed'),'false');
  const keyboardReturn=await page.evaluate(()=>window.__TIDELAND_IMPOSTOR_PREVIEW__.getTransitionState());assert.equal(keyboardReturn.mode,'ab');assert.equal(keyboardReturn.sourceVisible,true);assert.equal(keyboardReturn.billboardVisible,true);assert.ok(keyboardReturn.statusText.includes('Active: both A/B samples'));
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(100);
  const mobile=await page.evaluate(()=>({viewportWidth:innerWidth,documentWidth:document.documentElement.scrollWidth,modeButtonVisible:!!document.querySelector('#mode')?.getClientRects().length,distanceInputVisible:!!document.querySelector('#distance')?.getClientRects().length,canvasWidth:document.querySelector('canvas')?.getBoundingClientRect().width,statusVisible:!!document.querySelector('#status')?.getClientRects().length}));
  assert.equal(mobile.viewportWidth,390);assert.ok(mobile.documentWidth<=mobile.viewportWidth,'mobile preview must not overflow horizontally');assert.ok(mobile.modeButtonVisible&&mobile.distanceInputVisible&&mobile.statusVisible,'mobile preview controls and status must remain visible');assert.ok(mobile.canvasWidth<=mobile.viewportWidth,'mobile canvas must fit viewport');
  const mobileScreenshot='mobile-preview-390x844.png';await page.screenshot({path:path.join(output,mobileScreenshot),fullPage:true,animations:'disabled'});
  const thumbs=await Promise.all(captures.map(file=>sharp(path.join(output,file)).resize(360,225,{fit:'contain',background:'#101719'}).png().toBuffer()));
  await sharp({create:{width:1440,height:900,channels:3,background:'#101719'}}).composite(thumbs.map((input,index)=>({input,left:index%4*360,top:Math.floor(index/4)*225}))).png().toFile(path.join(output,'distance-contact-sheet.png'));
  const transitionThumbs=await Promise.all(transitionCaptures.map(file=>sharp(path.join(output,file)).resize(360,225,{fit:'contain',background:'#101719'}).png().toBuffer()));
  await sharp({create:{width:1440,height:450,channels:3,background:'#101719'}}).composite(transitionThumbs.map((input,index)=>({input,left:index%4*360,top:Math.floor(index/4)*225}))).png().toFile(path.join(output,'transition-contact-sheet.png'));
  assert.deepEqual(errors,[],'distance preview must have no browser errors');
  const result={schemaVersion:4,kind:'development-impostor-distance-minification-qa',buildCommit,asset:'tree_small_02',lod:2,previewMode:base.previewMode,sourceTriangles:base.sourceTriangles,billboardTriangles:2,distancesMeters:distances,viewIndices:views,samples,transition:{enterImpostorMeters:26,returnToMeshMeters:22,samples:transitionSamples,screenshots:transitionCaptures,contactSheet:'transition-contact-sheet.png',keyboard:{enterOpens:true,spaceReturnsToMatchedAB:true,ariaPressedVerified:true,statusRole:'status',ariaLive:'polite',activeStateAnnounced:true}},mobile:{viewport:{width:390,height:844},...mobile,screenshot:mobileScreenshot},renderer:base.renderer,canvas:base.canvas,screenshots:captures,contactSheet:'distance-contact-sheet.png',browserErrors:errors,createdAt:new Date().toISOString(),scope:'isolated preview with matched unlit source albedo; confirms keyboard toggle accessibility, mobile fit, stable draw/triangle counts and silhouette/minification plus a preview-only distance-switch hysteresis transition; lighting, shadows, in-world LOD integration, FPS, GPU time, and ordinary-world integration are not tested'};
  await writeFile(path.join(output,'qa.json'),`${JSON.stringify(result,null,2)}\n`);
  console.log(`PASS ${samples.length} matched source/billboard distance-view captures on ${base.renderer}`);console.log(`Evidence: ${output}`);
}finally{await browser.close();}
