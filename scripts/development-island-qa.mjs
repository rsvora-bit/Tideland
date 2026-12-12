import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import sharp from 'sharp';

const url=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173';
const scope=process.argv.slice(2).find(arg=>arg.startsWith('--scope='))?.slice(8)||process.env.TIDELAND_ISLAND_QA_SCOPE||'all';
assert.ok(['all','world','material','gallery','rendering','vegetation'].includes(scope),`Unknown Development Island QA scope: ${scope}`);
const worldScope=scope==='all'||scope==='world',materialScope=scope==='all'||scope==='material',renderingScope=scope==='all'||scope==='rendering',vegetationScope=scope==='vegetation';
const galleryScope=scope==='gallery';
const screenshotDir=process.env.TIDELAND_QA_SCREENSHOT_DIR||(scope==='all'?'test-results/development-island':`test-results/development-island-${scope}`);
console.log('DEVELOPMENT ISLAND QA SCOPE',scope);
const executablePath=process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined);
const headed=process.env.TIDELAND_QA_HEADED==='1';
const requirePointerLock=process.env.TIDELAND_REQUIRE_POINTER_LOCK==='1';
const browser=await chromium.launch({headless:!headed,executablePath,args:headed?['--enable-webgl']:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'swiftshader'}`]});
const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[],materialRequests=[],captureNames=[];let expectTextureFailure=false,observedTextureFailure=false,expectKtxFailure=false,observedKtxFailure=false,deviceInfo=null;const performanceRecords=[],captureStates=[];page.on('request',request=>{if(request.url().includes('/assets/development-island/materials/'))materialRequests.push(new URL(request.url()).pathname);});page.on('requestfailed',request=>{if(expectKtxFailure&&request.url().endsWith('/normal-512-uastc.ktx2'))observedKtxFailure=true;if(expectTextureFailure&&request.url().endsWith('/rock-01/albedo-512.webp'))observedTextureFailure=true;});page.on('response',response=>{if(expectKtxFailure&&response.status()===404&&response.url().endsWith('/normal-512-uastc.ktx2'))observedKtxFailure=true;});
page.setDefaultTimeout(45000);page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='warning'&&message.text().includes('fern_02'))console.warn('FERN BROWSER WARNING',message.text());if(message.type()==='error'){if(expectKtxFailure&&(message.text().includes('ERR_FAILED')||message.text().includes('404')))observedKtxFailure=true;else if(expectTextureFailure&&message.text().includes('ERR_FAILED'))observedTextureFailure=true;else errors.push(message.text());}});
const pass=(name,value)=>{assert.ok(value,name);console.log('PASS',name);};
const hasStableAlphaCoverage=state=>state.alphaCutoutMapCount===state.alphaCoverageMapCount;
const click=async selector=>{const target=page.locator(selector).first();await target.waitFor({state:'visible'});await target.scrollIntoViewIfNeeded();await target.click();};
const continueIfPending=async route=>{try{await route.continue();}catch(error){if(!String(error).includes('Route is already handled'))throw error;}};
const capture=async name=>{await mkdir(screenshotDir,{recursive:true});const state=await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest());await page.screenshot({path:`${screenshotDir}/${name}.png`,animations:'disabled',timeout:60000});captureNames.push(name);captureStates.push({name,state});await writeFile(`${screenshotDir}/capture-progress.json`,JSON.stringify({complete:false,scope,build:captureStates[0]?.state.build??null,captures:captureNames,captureStates},null,2));};
// Observe real browser input without intercepting it or calling game handlers.
await page.addInitScript(()=>{
  window.__qaF3Events=[];
  window.addEventListener('keydown',event=>{
    if(event.code==='F3')window.__qaF3Events.push({time:performance.now(),trusted:event.isTrusted,repeat:event.repeat,target:event.target instanceof HTMLElement?{tag:event.target.tagName,id:event.target.id,editable:event.target.matches('input,select,textarea')}:null});
  },true);
});
const f3State=()=>page.evaluate(()=>({input:window.__TIDELAND.inputStateForTest(),pointerLockElement:document.pointerLockElement?.id??null,diagnosticsHidden:document.querySelector('.diagnostics')?.hidden,focus:{tag:document.activeElement?.tagName,id:document.activeElement?.id},visibilityState:document.visibilityState,hasFocus:document.hasFocus(),events:window.__qaF3Events.slice()}));
const pressF3=async(expected,label)=>{
  const before=await f3State(),started=Date.now();
  assert.equal(before.input.diagnosticsVisible,!expected,'F3 precondition: '+label);
  try{
    await page.keyboard.press('F3');
    await page.waitForFunction(({expected,count})=>{
      const state=window.__TIDELAND.inputStateForTest(),events=window.__qaF3Events;
      return events.length===count+1&&events.at(-1).trusted&&!events.at(-1).repeat&&state.diagnosticsVisible===expected&&!state.locked&&!state.pointerLocked&&document.pointerLockElement===null&&state.screen==='playing'&&document.querySelector('.diagnostics')?.hidden===!expected;
    },{expected,count:before.events.length},{timeout:60000,polling:100});
  }catch(error){
    const after=await f3State();
    console.error('F3 TRANSITION FAILURE',JSON.stringify({label,expected,elapsedMs:Date.now()-started,before,after}));
    await mkdir(screenshotDir,{recursive:true});
    await writeFile(screenshotDir+'/f3-transition-failure.json',JSON.stringify({label,before,after},null,2));
    throw error;
  }
  console.log('F3 TRANSITION PASS',JSON.stringify({label,elapsedMs:Date.now()-started,before,after:await f3State()}));
};
try{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__TIDELAND,undefined,{timeout:360000});
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu',undefined,{timeout:60000});
  pass('main menu exposes permanent Development Island entry',await page.locator('[data-action="developmentIsland"]').isVisible());await capture('00-main-menu');
  deviceInfo=await page.evaluate(()=>window.__TIDELAND.graphicsDeviceInfo());console.log('WEBGL DEVICE',JSON.stringify(deviceInfo));

  // Create one ordinary save first so the fixture proves it preserves real slot data.
  await page.locator('#world-seed').fill('731942');
  await click('[data-action="new"]');
  await click('[data-save-action="new"][data-save-slot="1"]');
  if(await page.locator('.new-game-confirm:not([hidden])').count())await click('.new-game-confirm [data-action="confirmNew"]');
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout:360000});
  pass('ordinary world refuses experimental lighting and shadows',await page.evaluate(()=>window.__TIDELAND.developmentLightingForTest('candidate')===false&&window.__TIDELAND.developmentShadowForTest('candidate')===false&&window.__TIDELAND.renderingSnapshotForTest().light.profile==='original'&&window.__TIDELAND.renderingSnapshotForTest().shadow.profile==='original'));pass('ordinary world refuses the test-only AgX profile',await page.evaluate(()=>window.__TIDELAND.developmentToneMappingForTest('agx')===false&&window.__TIDELAND.renderingSnapshotForTest().color.tonemapper==='aces'));pass('ordinary saved world refuses the temporary water/foam preview',await page.evaluate(()=>window.__TIDELAND.developmentAtmosphereProfileForTest('water','candidate')===false&&!window.__TIDELAND.renderingSnapshotForTest().water.shaderEnabled));pass('ordinary world never loads Development Island vegetation candidates',await page.evaluate(()=>!window.__TIDELAND.developmentVegetationStatsForTest().available&&!window.__TIDELAND.developmentShrub01StatsForTest().available&&!window.__TIDELAND.developmentShrubStatsForTest().available&&!window.__TIDELAND.developmentCelandineStatsForTest().available&&!window.__TIDELAND.developmentSearsiaStatsForTest().available&&!window.__TIDELAND.developmentGrassMediumStatsForTest().available&&!window.__TIDELAND.developmentTreeSmallStatsForTest().available&&!window.__TIDELAND.developmentIslandTreeStatsForTest().available&&!window.__TIDELAND.developmentStaticPropsForTest().assets));
  pass('ordinary saved world does not expose the temporary world material dock',await page.locator('.development-material-dock').isHidden());
  const baseline=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
  const settingKey=await page.evaluate(()=>Object.keys(localStorage).find(key=>key.endsWith(':settings:v1'))??null);

  const lockBeforeF3=await page.evaluate(()=>({pointerLockElement:document.pointerLockElement?.id??null,...window.__TIDELAND.inputStateForTest()}));
  console.log('INPUT STATE BEFORE F3',JSON.stringify(lockBeforeF3));
  if(requirePointerLock)pass('browser QA host acquired Pointer Lock in the normal world',lockBeforeF3.locked&&lockBeforeF3.pointerLocked&&lockBeforeF3.pointerLockElement==='game-canvas');
  else if(!lockBeforeF3.locked)console.log('SKIP POINTER LOCK RELEASE CHECK',lockBeforeF3.lockError||'Pointer Lock was not active in this browser session');
  await pressF3(true,'initial ordinary-world pointer-lock release');
  await page.locator('[data-action="launchDevelopmentIsland"]').scrollIntoViewIfNeeded();
  const launchHitAfter=await page.locator('[data-action="launchDevelopmentIsland"]').evaluate(button=>{const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return{x,y,pointerLockElement:document.pointerLockElement?.id??null,elementsFromPoint:document.elementsFromPoint(x,y).slice(0,6).map(element=>({tag:element.tagName,id:element.id,className:typeof element.className==='string'?element.className:'',action:element.getAttribute('data-action')})),hitButton:document.elementsFromPoint(x,y).some(element=>element===button||button.contains(element)),screen:window.__TIDELAND.getScreen(),diagnosticsVisible:!document.querySelector('.diagnostics').hidden,inputLocked:window.__TIDELAND.inputStateForTest().locked,gameplayMouseActions:window.__TIDELAND.inputStateForTest().gameplayMouseActions};});
  console.log('POINTER LOCK BEFORE TESTING PANEL CLICK',JSON.stringify(launchHitAfter));
  pass('F3 keeps gameplay active, releases any active Pointer Lock and exposes the real button hit target',launchHitAfter.pointerLockElement===null&&!launchHitAfter.inputLocked&&launchHitAfter.screen==='playing'&&launchHitAfter.diagnosticsVisible&&launchHitAfter.hitButton&&launchHitAfter.elementsFromPoint[0]?.action==='launchDevelopmentIsland'&&(!lockBeforeF3.locked||!launchHitAfter.inputLocked));
  if(worldScope){
    const storedBeforeTestWorld=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
    await click('[data-action="launchTestWorld"]');
    await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
    await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&!window.__TIDELAND.developmentIsland().active,undefined,{timeout:360000});
    await page.locator('.development-material-dock').waitFor({state:'visible'});
    pass('ordinary Test World exposes the reversible whole-world material dock while keeping island-only tools hidden',await page.locator('.development-material-dock').isVisible()&&await page.locator('.development-island-controls').evaluate(element=>element.hidden));
    const wholeWorldCopy=await page.evaluate(()=>{const dock=document.querySelector('.development-material-dock');return{title:dock?.querySelector('h4')?.textContent??null,context:dock?.querySelector('[data-world-preview-context]')?.textContent??null};});console.log('WHOLE WORLD MATERIAL DOCK LABELS',JSON.stringify(wholeWorldCopy));
    pass('whole-world dock identifies the temporary Test World and explicitly shows that no save slot is active',/TEST WORLD/i.test(wholeWorldCopy.title??'')&&/no save slot/i.test(wholeWorldCopy.context??''));
    pass('whole-world material preview only enables supported rock, bark, terrain, structure and equipment profiles',await page.locator('[data-development-material="id"] option:enabled').evaluateAll(options=>options.length>0&&options.every(option=>['rock','bark','terrain','structure','equipment'].includes(option.dataset.materialSurface))));
    await page.locator('[data-development-material="id"]').selectOption('rock-01');
    await page.locator('[data-development-material="mode"]').selectOption('candidate');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material==='rock-01'&&s.targets.rockMeshes>0;},undefined,{timeout:60000});
    const rockPreview=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());
    pass('candidate rock material is applied to real generated-world rock meshes',rockPreview.targets.rockMeshes>0&&rockPreview.candidateLoaded);
    await page.locator('[data-development-material="mode"]').selectOption('original');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return !s.candidateLoaded&&s.targets.rockMeshes===0;},undefined,{timeout:30000});
    await page.locator('[data-development-material="id"]').selectOption('bark-014');
    await page.locator('[data-development-material="mode"]').selectOption('candidate');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material==='bark-014'&&s.targets.barkInstances>0;},undefined,{timeout:60000});
    const barkPreview=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());
    pass('candidate bark material is applied to instanced trunks in the real generated world',barkPreview.targets.barkInstances>0&&barkPreview.candidateLoaded);
    await page.locator('[data-development-material="mode"]').selectOption('original');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return !s.candidateLoaded&&s.targets.barkInstances===0;},undefined,{timeout:30000});
    const placedStructure=await page.evaluate(()=>{const a=window.__TIDELAND,sim=a.sim(),p=sim.state.player.position,x=p.x+5,z=p.z+5;sim.addItem('wood',200);sim.addItem('stone',200);sim.testingFreeBuild=true;const result=a.placeAt('foundation',{x,y:a.height(x,z)+.16,z},0);sim.testingFreeBuild=false;return result.structure?.id??null;});
    pass('temporary Test World can create a real disposable structure for material review',typeof placedStructure==='string'&&placedStructure.startsWith('structure-'));
    await page.locator('[data-development-material="id"]').selectOption('wood-planks');
    await page.locator('[data-development-material="mode"]').selectOption('candidate');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material==='wood-planks'&&s.targets.structureMeshes>0;},undefined,{timeout:60000});
    const structurePreview=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());
    pass('candidate wood material is applied to an actual generated Test World structure',structurePreview.targets.structureMeshes>0&&structurePreview.candidateLoaded);
    await page.locator('[data-development-material="mode"]').selectOption('original');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return !s.candidateLoaded&&s.targets.structureMeshes===0;},undefined,{timeout:30000});
    await page.locator('[data-development-material="id"]').selectOption('soil-dirt');
    await page.locator('[data-development-material="mode"]').selectOption('candidate');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material==='soil-dirt'&&s.targets.worldTerrain;},undefined,{timeout:60000});
    const terrainPreview=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());
    pass('candidate soil PBR maps blend into the existing biome-aware Test World terrain shader with physical triplanar scale',terrainPreview.targets.worldTerrain&&terrainPreview.targets.terrainCandidateLayers.some(layer=>layer.id==='soil-dirt'&&layer.blend==='grass')&&terrainPreview.candidateLoaded&&terrainPreview.material==='soil-dirt');
    await capture('test-world-terrain-biome-pbr-candidate-soil-dirt');
    await page.locator('[data-development-material="mode"]').selectOption('original');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return !s.candidateLoaded&&!s.targets.worldTerrain&&s.targets.terrainCandidateLayers.length===0;},undefined,{timeout:30000});
    await page.locator('[data-test-station]').selectOption('bedroll');
    await page.locator('[data-test-action="station"]').click();
    await page.waitForFunction(()=>window.__TIDELAND.developmentMaterialStats().targets.equipmentMeshes===0,undefined,{timeout:10000});
    await page.locator('[data-development-material="id"]').selectOption('rough-linen');
    await page.locator('[data-development-material="mode"]').selectOption('candidate');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material==='rough-linen'&&s.targets.equipmentMeshes>0;},undefined,{timeout:60000});
    const equipmentPreview=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());
    pass('candidate linen material is applied to an actual disposable Test World bedroll',equipmentPreview.targets.equipmentMeshes>0&&equipmentPreview.candidateLoaded);
    await page.locator('[data-development-material="mode"]').selectOption('original');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return !s.candidateLoaded&&s.targets.equipmentMeshes===0;},undefined,{timeout:30000});
    const worldPreviewButton=page.locator('[data-action="developmentWorldMaterialPreview"]');pass('temporary Test World offers one reversible control for the prepared material families',await worldPreviewButton.isVisible()&&await worldPreviewButton.isEnabled());
    await worldPreviewButton.click();await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentWorldMaterialPreviewStats(),water=window.__TIDELAND.renderingSnapshotForTest().water;return s.active&&s.materials.length===21&&s.waterFoam.enabled&&water.shaderEnabled&&water.foamMasksEnabled;},undefined,{timeout:90000,polling:150});
    const combinedPreview=await page.evaluate(()=>window.__TIDELAND.developmentWorldMaterialPreviewStats());console.log('WHOLE WORLD COMBINED MATERIAL PREVIEW',JSON.stringify(combinedPreview));
    pass('combined preview applies 21 verified candidates to rocks, bark, selectable biome terrain pairs, construction, equipment and coastal foam in the null-slot Test World',combinedPreview.materials.length===21&&combinedPreview.targets?.rockMeshes>0&&['outcrop','shore','resource'].every(target=>combinedPreview.targets?.rockTargets?.[target]>0)&&[0,1,2].every(variant=>combinedPreview.targets?.rockTargets?.resourceVariants?.[variant]>0)&&combinedPreview.targets?.trunkInstances>0&&combinedPreview.targets?.terrainMeshes===1&&combinedPreview.targets?.terrainCandidateLayers?.some(layer=>layer.id==='forest-floor'&&layer.blend==='forest')&&combinedPreview.targets?.terrainCandidateLayers?.some(layer=>layer.id==='coast-sand-01'&&layer.blend==='coast')&&combinedPreview.targets?.structures>0&&combinedPreview.targets?.equipment>0&&combinedPreview.waterFoam.enabled&&combinedPreview.waterFoam.ids.join(',')==='foam-001,foam-003'&&combinedPreview.waterFoam.uploads.length===4&&combinedPreview.waterFoam.uploads.every(texture=>texture.uploaded)&&combinedPreview.memoryEstimateBytes>0);
    await capture('test-world-combined-material-preview');
    const terrainPairControl=page.locator('[data-development-world-terrain-pair]'),terrainRequestsBefore=materialRequests.length;let ownerScaleAoPairVerified=false;
    for(const [pair,ids,requiresAo] of [['grass-mud',['grass-001','mud-forest'],false],['snow-rock',['snow-02','rock-path'],false],['ground-025-ground-061',['ground-025','ground-061'],true],['ice-002-snow',['ice-002','snow-02'],false],['ground-056-coast',['ground-056','coast-sand-01'],false],['forest-coast',['forest-floor','coast-sand-01'],false]]){
      await terrainPairControl.selectOption(pair);
      await page.waitForFunction(expected=>{const s=window.__TIDELAND.developmentWorldMaterialPreviewStats();return s.terrainPair===expected.pair&&s.targets?.terrainCandidateLayers.length===2&&expected.ids.every(id=>s.targets.terrainCandidateLayers.some(layer=>layer.id===id))&&(!expected.requiresAo||s.targets.terrainCandidateLayers.every(layer=>layer.hasAo));},{pair,ids,requiresAo},{timeout:20000,polling:100});if(requiresAo){const aoPair=await page.evaluate(()=>window.__TIDELAND.developmentWorldMaterialPreviewStats().targets?.terrainCandidateLayers);ownerScaleAoPairVerified=aoPair?.length===2&&aoPair.every(layer=>layer.hasAo===true&&layer.hasNormal===false);await capture('test-world-ground025-ground061-ao');}if(pair==='ice-002-snow')await capture('test-world-ice002-snow-terrain');if(pair==='ground-056-coast')await capture('test-world-ground056-wet-coast');
    }
    const switchedTerrainStats=await page.evaluate(()=>window.__TIDELAND.developmentWorldMaterialPreviewStats());pass('temporary Test World can switch six actual terrain biome pairs, including Ice002, wet Ground056 and the AO pair with candidate normal samplers disabled to stay within WebGL texture-unit limits, without fetching maps or changing other candidate families',switchedTerrainStats.terrainPair==='forest-coast'&&switchedTerrainStats.targets?.terrainCandidateLayers.map(layer=>layer.id).join(',')==='forest-floor,coast-sand-01'&&switchedTerrainStats.materials.length===21&&ownerScaleAoPairVerified&&materialRequests.length===terrainRequestsBefore);
    await worldPreviewButton.click();await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentWorldMaterialPreviewStats(),water=window.__TIDELAND.renderingSnapshotForTest().water;return !s.active&&!water.shaderEnabled&&!water.foamMasksEnabled;},undefined,{timeout:30000});
    const restoredPreview=await page.evaluate(()=>window.__TIDELAND.developmentWorldMaterialPreviewStats());pass('hiding combined preview restores original world materials and water and releases all candidate cache references',restoredPreview.materials.length===0&&restoredPreview.targets===null&&!restoredPreview.waterFoam.enabled&&restoredPreview.memoryEstimateBytes===0&&await page.evaluate(()=>window.__TIDELAND.developmentWaterFoamStatsForTest().cache.entries===0));
    pass('temporary whole-world preview leaves every save and settings key unchanged',await page.evaluate(before=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===before,storedBeforeTestWorld));
  }
  await click('[data-action="launchDevelopmentIsland"]');
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&window.__TIDELAND.developmentIsland().active&&window.__TIDELAND.developmentIsland().environmentFlag,undefined,{timeout:360000});
  pass('Development Island launches from a normal mouse click without relocking or triggering gameplay input',await page.evaluate(expected=>{const state=window.__TIDELAND.inputStateForTest();return state.screen==='playing'&&state.diagnosticsVisible&&!state.locked&&!state.pointerLocked&&!state.leftDown&&state.gameplayMouseActions===expected;},launchHitAfter.gameplayMouseActions));
  await pressF3(false,'close after fixture launch');
  pass('closing F3 leaves gameplay active and mouse unlocked',await page.evaluate(()=>{const state=window.__TIDELAND.inputStateForTest();return state.screen==='playing'&&!state.diagnosticsVisible&&!state.locked;}));
  const canvasHit=await page.evaluate(()=>{for(let y=80;y<innerHeight-60;y+=80){for(let x=460;x<innerWidth-40;x+=80){const elements=document.elementsFromPoint(x,y);if(elements[0]?.id==='game-canvas')return{x,y,elements:elements.slice(0,5).map(element=>({tag:element.tagName,id:element.id,className:typeof element.className==='string'?element.className:''}))};}}return null;});
  console.log('UNLOCKED CANVAS HIT TARGET',JSON.stringify(canvasHit));
  assert.ok(canvasHit,'Find a normal pointer hit-test location on the game canvas');
  await page.mouse.click(canvasHit.x,canvasHit.y);
  await page.waitForFunction(()=>{const state=window.__TIDELAND.inputStateForTest();return state.locked||state.lockError!==null;},undefined,{timeout:10000});
  const relockState=await page.evaluate(()=>window.__TIDELAND.inputStateForTest());
  if(relockState.locked)pass('a deliberate canvas click safely restores Pointer Lock',relockState.screen==='playing'&&!relockState.leftDown&&relockState.gameplayMouseActions===launchHitAfter.gameplayMouseActions);
  else if(requirePointerLock){console.error('POINTER LOCK RETURN DIAGNOSTICS',JSON.stringify({state:relockState,hit:canvasHit}));assert.fail(`CI requires Pointer Lock re-acquisition; browser returned ${relockState.lockError||'no lock state'}`);}
  else console.log('SKIP POINTER LOCK RE-ACQUISITION',relockState.lockError);
  pass('an unlocked canvas click does not trigger an attack or leave gameplay',relockState.screen==='playing'&&!relockState.leftDown&&relockState.gameplayMouseActions===launchHitAfter.gameplayMouseActions);
  await pressF3(true,'reopen after deliberate pointer-lock acquisition');
  pass('Testing Mode retains all six visible island map controls',await page.locator('[data-development-action=\"zone\"]').count()===6&&await page.locator('.testing-controls').isVisible());
  const island=await page.evaluate(()=>window.__TIDELAND.developmentIsland()),worldSize=await page.evaluate(()=>window.__TIDELAND.stats().worldSize);
  pass('dedicated Development Island launches with fixed identity, seed and 320 m terrain',island.id==='tideland-development-island'&&island.seed===731942&&island.sizeMeters===320&&worldSize===320);
  pass('six unique spatial zone markers use the authored fixture layout',new Set(island.zones).size===6&&['hub','terrain','forest','rock','construction','coast'].every(id=>island.zones.includes(id)));await page.waitForFunction(()=>{const props=window.__TIDELAND.developmentStaticPropsForTest();return props.assets===6&&['barrel_03','wooden_crate_01','old_military_crate','plastic_crate_01','metal_jerrycan','sand_rocks_small_01'].every(id=>props.ids.includes(id))&&new Set(props.ids).size===6&&props.triangles>100000;},undefined,{timeout:60000,polling:150});pass('six owner-selected static object candidates load with bounded provider geometry while remaining hidden and isolated',await page.evaluate(()=>{const props=window.__TIDELAND.developmentStaticPropsForTest();return !props.visible&&props.assets===6&&props.triangles>100000;}));await page.locator('[data-development-action="zone"][data-zone="construction"]').click();const propButton=page.locator('[data-action="developmentStaticProps"]');pass('static prop review control is visible only on the Development Island',await propButton.isVisible()&&await propButton.isEnabled()&&await page.locator('[data-development-static-props-status]').isVisible());const propReturnPose=await page.evaluate(()=>window.__TIDELAND.developmentIsland().playerView);await propButton.click();const propPreviewPose=await page.evaluate(()=>window.__TIDELAND.developmentIsland().playerView);pass('selected barrel, crates, jerrycan and bounded rock model appear as reversible candidates and focus the real Construction display row',await page.evaluate(()=>{const props=window.__TIDELAND.developmentStaticPropsForTest();return props.visible&&props.assets===6&&props.triangles>100000&&props.lod?.levels.length===4&&props.lod.currentLevel===0;})&&Math.hypot(propPreviewPose.position.x-64,propPreviewPose.position.z-92)<.01);pass('sand rock pilot selects full-detail LOD0 for the focused construction review',await page.evaluate(()=>window.__TIDELAND.developmentStaticPropsForTest().lod?.levels.map(level=>level.distance).join(',')==='0,12,30,56'));await capture('construction-static-prop-candidates');await page.locator('[data-development-action="zone"][data-zone="forest"]').click();await page.waitForFunction(()=>window.__TIDELAND.developmentStaticPropsForTest().lod?.currentLevel===3,undefined,{timeout:15000,polling:100});pass('sand rock pilot switches to the simplified LOD3 from a distant island zone',await page.evaluate(()=>{const lod=window.__TIDELAND.developmentStaticPropsForTest().lod;return lod?.currentLevel===3&&lod.levels.filter(level=>level.visible).length===1;}));await capture('construction-sand-rock-lod3-distance');await propButton.click();const propRestoredPose=await page.evaluate(()=>window.__TIDELAND.developmentIsland().playerView),propRestoreDelta=Math.hypot(propRestoredPose.position.x-propReturnPose.position.x,propRestoredPose.position.y-propReturnPose.position.y,propRestoredPose.position.z-propReturnPose.position.z),propsHidden=await page.evaluate(()=>!window.__TIDELAND.developmentStaticPropsForTest().visible);console.log('STATIC PROP CAMERA RESTORE',JSON.stringify({before:propReturnPose,restored:propRestoredPose,delta:propRestoreDelta,propsHidden}));pass('hiding static prop candidates restores the previous camera position and the original construction zone',propsHidden&&propRestoreDelta<.1&&Math.abs(propRestoredPose.yaw-propReturnPose.yaw)<1e-6&&Math.abs(propRestoredPose.pitch-propReturnPose.pitch)<1e-6);
  pass('zone marker stone uses its dedicated lit PBR material without incompatible instanced maps',await page.evaluate(()=>{const target=window.__TIDELAND.developmentMaterialStats().targets;return !target.markersUseVertexColors&&!target.markerUsesInstancedShader&&!target.markerHasWorldDetailMaps;}));
  const fixtureStructures=await page.evaluate(()=>window.__TIDELAND.sim().state.structures.filter(item=>item.id.startsWith('development-island-fixture-')));pass('construction zone contains four original wooden pieces plus stone and metal material targets',fixtureStructures.length===6&&fixtureStructures.some(item=>item.grade==='stone')&&fixtureStructures.some(item=>item.grade==='metal'));
  if(vegetationScope){
    await page.locator('[data-development-action="zone"][data-zone="forest"]').click();
    const forestProbe=await page.evaluate(()=>{const a=window.__TIDELAND,p=a.developmentIsland().playerView.position;return{...a.renderProbeForTest(),biome:a.biome(p.x,p.z)};});
    pass('forest test zone and fern samples stand on dry temperate-forest terrain',forestProbe.terrainHeight>forestProbe.waterHeight+3&&forestProbe.camera[1]>forestProbe.waterHeight+3&&forestProbe.biome==='TEMPERATE FOREST');
    const leafAtlases=await page.evaluate(()=>window.__TIDELAND.developmentLeafAtlasStatsForTest());
    pass('approved LeafSet atlases appear only as dimensionless atlas-inspection cards with source aspect, PBR maps and coverage-stable alpha mip chains',leafAtlases.length===2&&leafAtlases.every(atlas=>atlas.available&&atlas.displayOnly&&atlas.physicalScaleMeters===null&&atlas.width>0&&atlas.height>0&&atlas.alphaTest===.5&&atlas.alphaMipCount>=10&&atlas.alphaCoverage?.levels.length===atlas.alphaMipCount&&atlas.alphaCoverage.levels.every(level=>level.error<=1/(level.width*level.height)+1e-6)&&atlas.normalMap&&atlas.roughnessMap));
    for(const atlas of leafAtlases){
      await page.evaluate(({id})=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest'),offset=id==='LeafSet005'?-2.25:2.25,x=z.focus.x+offset,zz=z.focus.z+30,y=a.height(x,zz)+1.4;a.teleport({x:x-3,y:y+1,z:zz-9});a.lookAt({x,y,z:zz});},{id:atlas.id});
      await capture(`leaf-atlas-${atlas.id.toLowerCase()}-alpha-inspection`);
    }
    const atlasPriorPreset=await page.evaluate(()=>window.__TIDELAND.developmentIsland().settings.quality);
    let previousAtlasTextureIds=new Set(leafAtlases.flatMap(atlas=>Object.values(atlas.mapTextureIds)));
    for(const [preset,resolution]of [['low',512],['high',1024]]){
      assert.equal(await page.evaluate(p=>window.__TIDELAND.developmentPresetForTest(p),preset),true);
      await page.waitForFunction(expected=>window.__TIDELAND.developmentLeafAtlasStatsForTest().length===2&&window.__TIDELAND.developmentLeafAtlasStatsForTest().every(atlas=>atlas.width===expected),resolution,{timeout:15000,polling:50});
      const currentAtlases=await page.evaluate(()=>window.__TIDELAND.developmentLeafAtlasStatsForTest()),currentIds=new Set(currentAtlases.flatMap(atlas=>Object.values(atlas.mapTextureIds)));
      pass(`leaf atlas inspection reloads the ${resolution}px lossless source variant for the ${preset} preset and replaces prior map references`,currentAtlases.every(atlas=>atlas.mapTextureIds.albedo!==null&&atlas.mapTextureIds.normal!==null&&atlas.mapTextureIds.roughness!==null)&&![...currentIds].some(id=>previousAtlasTextureIds.has(id)));previousAtlasTextureIds=currentIds;await capture(`leaf-atlas-quality-${preset}`);
    }
    assert.equal(await page.evaluate(p=>window.__TIDELAND.developmentPresetForTest(p),atlasPriorPreset),true);
    const restoredAtlasResolution=atlasPriorPreset==='low'?512:1024;await page.waitForFunction(expected=>window.__TIDELAND.developmentLeafAtlasStatsForTest().every(atlas=>atlas.width===expected),restoredAtlasResolution,{timeout:15000,polling:50});
    const fernFraming=await page.evaluate(()=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest');return{distance:Math.hypot(z.focus.x-z.view.x,z.focus.z-z.view.z),targetHeightAboveGround:z.focus.y-a.height(z.focus.x,z.focus.z)};});
    pass('forest teleport frames the fern clearing from a close, above-ground camera',fernFraming.distance<=8&&fernFraming.targetHeightAboveGround>=.8&&fernFraming.targetHeightAboveGround<=2);
    const initial=await page.evaluate(()=>window.__TIDELAND.developmentVegetationStatsForTest());console.log('FERN INITIAL STATE',JSON.stringify(initial));
    pass('fern_02 candidate exposes source-derived LODs and alpha-coverage-preserving cutout mips with normal map and wind',initial.available&&initial.triangleCounts.join(',')==='18696,9348,6822,3726'&&initial.alphaTest>=.5&&initial.alphaMipCount===11&&initial.alphaCoverage?.levels.length===11&&initial.alphaCoverage.levels.every(level=>level.error<=1/(level.width*level.height)+1e-6)&&initial.normalMap&&initial.wind&&initial.albedoWidth===1024);
    pass('fern Original/Candidate samples have a clear deterministic showcase area',initial.showcaseClearanceMeters===19&&initial.showcaseClearance?.total===0);
    await page.locator('.development-material-dock').waitFor({state:'visible'});
    await page.locator('[data-development-vegetation]').selectOption('original');
    await page.waitForFunction(()=>window.__TIDELAND.developmentVegetationStatsForTest().mode==='original');
    await capture('fern-02-forest-original');
    await page.locator('[data-development-vegetation]').selectOption('candidate');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentVegetationStatsForTest();return s.mode==='candidate'&&s.visibleCandidateMeshes>0;});
    pass('vegetation selector enables candidate fern instances',await page.evaluate(()=>{const s=window.__TIDELAND.developmentVegetationStatsForTest();return s.instances===3&&s.visibleCandidateMeshes>0;}));
    await capture('fern-02-forest-candidate');
    await capture('fern-02-candidate-close');
    const zone=await page.evaluate(()=>window.__TIDELAND.developmentIsland().cameraTargets.find(z=>z.id==='forest'));
    for(const [distance,lod] of [[6,0],[18,1],[30,2],[48,3]]){await page.evaluate(({zone,distance})=>{const a=window.__TIDELAND,cx=zone.focus.x,cz=zone.focus.z,x=cx+distance,z=cz,y=a.height(x,z)+3;a.teleport({x,y,z});a.lookAt({x:cx,y:a.height(cx,cz)+1,z:cz});},{zone,distance});await page.waitForFunction(lod=>window.__TIDELAND.developmentVegetationStatsForTest().lod===lod,lod);const state=await page.evaluate(()=>window.__TIDELAND.developmentVegetationStatsForTest());pass(`camera distance selects fern_02 LOD${lod} and its triangle budget`,state.lod===lod&&state.visibleCandidateMeshes>0&&state.triangleCounts[lod]>0);await capture(`fern-02-lod${lod}`);}
    await page.locator('[data-development-vegetation]').selectOption('original');
    pass('Original restores procedural vegetation and hides candidate models',await page.evaluate(()=>{const s=window.__TIDELAND.developmentVegetationStatsForTest();return s.mode==='original'&&s.visibleCandidateMeshes===0;}));
    await page.evaluate(()=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest'),x=z.focus.x,zz=z.focus.z+15,y=a.height(x,zz)+3;a.teleport({x,y,z:zz});a.lookAt({x,y:a.height(x,z.focus.z+11)+.6,z:z.focus.z+11});});
    await capture('shrub-01-forest-original');
    await page.locator('[data-development-vegetation]').selectOption('candidate-shrub-01');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentShrub01StatsForTest();return s.mode==='candidate'&&s.visibleCandidateMeshes>0;});
    const shrub01State=await page.evaluate(()=>window.__TIDELAND.developmentShrub01StatsForTest());
    pass('selected shrub_01 glTF candidate loads real normal/ARM maps, stable alpha mip coverage and four decreasing LOD budgets',shrub01State.available&&shrub01State.instances===3&&shrub01State.normalMap&&shrub01State.wind&&hasStableAlphaCoverage(shrub01State)&&shrub01State.triangleCounts.length===4&&shrub01State.triangleCounts[0]>shrub01State.triangleCounts[1]&&shrub01State.triangleCounts[1]>shrub01State.triangleCounts[2]&&shrub01State.triangleCounts[2]>shrub01State.triangleCounts[3]);
    await capture('shrub-01-forest-candidate');
    await page.locator('[data-development-vegetation]').selectOption('original');
    pass('Original selection hides shrub_01 candidates and restores procedural shrub instances',await page.evaluate(()=>{const s=window.__TIDELAND.developmentShrub01StatsForTest();return s.mode==='original'&&s.visibleCandidateMeshes===0&&s.instances===0;}));
    await page.evaluate(()=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest'),x=z.focus.x,zz=z.focus.z+12,y=a.height(x,zz)+3;a.teleport({x,y,z:zz});a.lookAt({x,y:a.height(x,z.focus.z+8)+.6,z:z.focus.z+8});});
    await capture('shrub-02-forest-original');
    await page.locator('[data-development-vegetation]').selectOption('candidate-shrub-02');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentShrubStatsForTest();return s.mode==='candidate'&&s.visibleCandidateMeshes>0;});
    const shrubState=await page.evaluate(()=>window.__TIDELAND.developmentShrubStatsForTest());
    pass('selected shrub_02 glTF candidate loads real normal/ARM maps, stable alpha mip coverage and four decreasing LOD budgets',shrubState.available&&shrubState.instances===3&&shrubState.normalMap&&shrubState.wind&&hasStableAlphaCoverage(shrubState)&&shrubState.triangleCounts.length===4&&shrubState.triangleCounts[0]>shrubState.triangleCounts[1]&&shrubState.triangleCounts[1]>shrubState.triangleCounts[2]&&shrubState.triangleCounts[2]>shrubState.triangleCounts[3]);
    await capture('shrub-02-forest-candidate');
    await page.locator('[data-development-vegetation]').selectOption('original');
    pass('Original selection hides shrub_02 candidates and restores procedural shrub instances',await page.evaluate(()=>{const s=window.__TIDELAND.developmentShrubStatsForTest();return s.mode==='original'&&s.visibleCandidateMeshes===0&&s.instances===0;}));
    await page.evaluate(()=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest'),x=z.focus.x,zz=z.focus.z+19,y=a.height(x,zz)+3;a.teleport({x,y,z:zz});a.lookAt({x,y:a.height(x,z.focus.z+15)+.5,z:z.focus.z+15});});
    await capture('celandine-01-forest-original');
    await page.locator('[data-development-vegetation]').selectOption('candidate-celandine-01');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentCelandineStatsForTest();return s.mode==='candidate'&&s.visibleCandidateMeshes>0;});
    const celandineState=await page.evaluate(()=>window.__TIDELAND.developmentCelandineStatsForTest());
    pass('selected celandine_01 glTF candidate loads real normal/ARM maps, stable alpha mip coverage, wind and four decreasing LOD budgets',celandineState.available&&celandineState.instances===3&&celandineState.normalMap&&celandineState.wind&&hasStableAlphaCoverage(celandineState)&&celandineState.triangleCounts.length===4&&celandineState.triangleCounts[0]>celandineState.triangleCounts[1]&&celandineState.triangleCounts[1]>celandineState.triangleCounts[2]&&celandineState.triangleCounts[2]>celandineState.triangleCounts[3]);
    await capture('celandine-01-forest-candidate');
    await page.locator('[data-development-vegetation]').selectOption('original');
    pass('Original selection hides celandine_01 candidates and restores procedural tufts',await page.evaluate(()=>{const s=window.__TIDELAND.developmentCelandineStatsForTest();return s.mode==='original'&&s.visibleCandidateMeshes===0&&s.instances===0;}));
    await page.evaluate(()=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest'),x=z.focus.x,zz=z.focus.z+27,y=a.height(x,zz)+4;a.teleport({x,y,z:zz});a.lookAt({x,y:a.height(x,z.focus.z+23)+.7,z:z.focus.z+23});});
    await capture('searsia-lucida-forest-original');
    await page.locator('[data-development-vegetation]').selectOption('candidate-searsia-lucida');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentSearsiaStatsForTest();return s.mode==='candidate'&&s.visibleCandidateMeshes>0;});
    const searsiaState=await page.evaluate(()=>window.__TIDELAND.developmentSearsiaStatsForTest());
    pass('selected searsia_lucida GLTF candidate loads real normal/ARM maps, stable alpha mip coverage, wind and four decreasing LOD budgets',searsiaState.available&&searsiaState.instances===3&&searsiaState.normalMap&&searsiaState.wind&&hasStableAlphaCoverage(searsiaState)&&searsiaState.triangleCounts.length===4&&searsiaState.triangleCounts[0]>searsiaState.triangleCounts[1]&&searsiaState.triangleCounts[1]>searsiaState.triangleCounts[2]&&searsiaState.triangleCounts[2]>searsiaState.triangleCounts[3]);
    await capture('searsia-lucida-forest-candidate');
    await page.locator('[data-development-vegetation]').selectOption('original');
    pass('Original selection hides searsia_lucida candidates and restores procedural shrubs',await page.evaluate(()=>{const s=window.__TIDELAND.developmentSearsiaStatsForTest();return s.mode==='original'&&s.visibleCandidateMeshes===0&&s.instances===0;}));
    await page.evaluate(()=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest'),x=z.focus.x,zz=z.focus.z+35,y=a.height(x,zz)+2.4;a.teleport({x,y,z:zz});a.lookAt({x,y:a.height(x,z.focus.z+31)+.75,z:z.focus.z+31});});
    await capture('grass-medium-01-forest-original');
    await page.locator('[data-development-vegetation]').selectOption('candidate-grass-medium-01');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentGrassMediumStatsForTest();return s.mode==='candidate'&&s.visibleCandidateMeshes>0;});
    const grassMediumState=await page.evaluate(()=>window.__TIDELAND.developmentGrassMediumStatsForTest());
    pass('selected grass_medium_01 glTF candidate loads RGBA cutout with a stable full mip chain, normal/ARM maps, wind and four bounded decreasing LOD budgets',grassMediumState.available&&grassMediumState.instances===3&&grassMediumState.normalMap&&grassMediumState.alphaTest>=.5&&!grassMediumState.transparent&&grassMediumState.albedoWidth===1024&&grassMediumState.wind&&hasStableAlphaCoverage(grassMediumState)&&grassMediumState.triangleCounts.length===4&&grassMediumState.triangleCounts[0]<=45000*3&&grassMediumState.triangleCounts[0]>grassMediumState.triangleCounts[1]&&grassMediumState.triangleCounts[1]>grassMediumState.triangleCounts[2]&&grassMediumState.triangleCounts[2]>grassMediumState.triangleCounts[3]);
    const alphaMipLevels=grassMediumState.alphaCoverage?.levels??[];
    console.log('GRASS ALPHA COVERAGE MIP SUMMARY',JSON.stringify({alphaMipCount:grassMediumState.alphaMipCount,baseCoverage:grassMediumState.alphaCoverage?.base,levels:alphaMipLevels.map(level=>({size:`${level.width}x${level.height}`,coverage:level.coverage,error:level.error}))}));
    pass('grass_medium_01 uses a complete 11-level manual mip chain and retains cutout coverage within one texel per mip',grassMediumState.alphaMipCount===11&&grassMediumState.alphaCoverage?.base>0&&grassMediumState.alphaCoverage?.base<1&&alphaMipLevels.length===11&&alphaMipLevels.every(level=>level.error<=1/(level.width*level.height)+1e-6)&&alphaMipLevels.at(-1)?.width===1);
    await capture('grass-medium-01-forest-candidate');
    await page.locator('[data-development-vegetation]').selectOption('original');
    pass('Original selection hides grass_medium_01 candidates and restores procedural tufts',await page.evaluate(()=>{const s=window.__TIDELAND.developmentGrassMediumStatsForTest();return s.mode==='original'&&s.visibleCandidateMeshes===0&&s.instances===0;}));
    await page.evaluate(()=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest'),x=z.focus.x,zz=z.focus.z+52,y=a.height(x,zz)+6;a.teleport({x,y,z:zz});a.lookAt({x,y:a.height(x,z.focus.z+42)+2.5,z:z.focus.z+42});});
    await capture('tree-small-02-forest-original');
    await page.locator('[data-development-vegetation]').selectOption('candidate-tree-small-02');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentTreeSmallStatsForTest();return s.mode==='candidate'&&s.visibleCandidateMeshes>0;});
    const treeSmallState=await page.evaluate(()=>window.__TIDELAND.developmentTreeSmallStatsForTest());
    pass('selected tree_small_02 preserves its three PBR slots and coverage-stable leaf RGBA cutout across wind-enabled four-level LODs',treeSmallState.available&&treeSmallState.instances===3&&treeSmallState.materialSlots===3&&treeSmallState.normalMap&&treeSmallState.alphaTest>=.5&&!treeSmallState.transparent&&treeSmallState.albedoWidth===1024&&treeSmallState.alphaCutoutMapCount>0&&hasStableAlphaCoverage(treeSmallState)&&treeSmallState.wind&&treeSmallState.triangleCounts.length===4&&treeSmallState.triangleCounts[0]<=300000*3&&treeSmallState.triangleCounts[0]>treeSmallState.triangleCounts[1]&&treeSmallState.triangleCounts[1]>treeSmallState.triangleCounts[2]&&treeSmallState.triangleCounts[2]>treeSmallState.triangleCounts[3]);
    await capture('tree-small-02-forest-candidate');
    await page.locator('[data-development-vegetation]').selectOption('original');
    pass('Original restores the shared procedural tree trunk and canopy samples',await page.evaluate(()=>{const s=window.__TIDELAND.developmentTreeSmallStatsForTest();return s.mode==='original'&&s.visibleCandidateMeshes===0&&s.instances===0;}));
    await page.evaluate(()=>{const a=window.__TIDELAND,z=a.developmentIsland().cameraTargets.find(item=>item.id==='forest'),x=z.focus.x,zz=z.focus.z+67,y=a.height(x,zz)+7;a.teleport({x,y,z:zz});a.lookAt({x,y:a.height(x,z.focus.z+57)+2.5,z:z.focus.z+57});});
    await capture('island-tree-01-forest-original');
    await page.locator('[data-development-vegetation]').selectOption('candidate-island-tree-01');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentIslandTreeStatsForTest();return s.mode==='candidate'&&s.visibleCandidateMeshes>0;});
    const islandTreeState=await page.evaluate(()=>window.__TIDELAND.developmentIslandTreeStatsForTest());
    pass('selected island_tree_01 keeps three PBR slots and coverage-stable leaf alpha cutout across wind-enabled decreasing LODs in one high-detail sample',islandTreeState.available&&islandTreeState.instances===1&&islandTreeState.materialSlots===3&&islandTreeState.normalMap&&islandTreeState.alphaTest>=.5&&!islandTreeState.transparent&&islandTreeState.albedoWidth===1024&&islandTreeState.alphaCutoutMapCount>0&&hasStableAlphaCoverage(islandTreeState)&&islandTreeState.wind&&islandTreeState.triangleCounts.length===4&&islandTreeState.triangleCounts[0]<=720000&&islandTreeState.triangleCounts[0]>islandTreeState.triangleCounts[1]&&islandTreeState.triangleCounts[1]>islandTreeState.triangleCounts[2]&&islandTreeState.triangleCounts[2]>islandTreeState.triangleCounts[3]);
    await capture('island-tree-01-forest-candidate');
    await page.locator('[data-development-vegetation]').selectOption('original');
    pass('Original restores procedural tree samples after island_tree_01 candidate',await page.evaluate(()=>{const s=window.__TIDELAND.developmentIslandTreeStatsForTest();return s.mode==='original'&&s.visibleCandidateMeshes===0&&s.instances===0;}));
  }
  const applyFullPreset=async quality=>pass(`apply full ${quality} preset in isolated fixture`,await page.evaluate(quality=>window.__TIDELAND.developmentPresetForTest(quality),quality));
  if(worldScope){
  await applyFullPreset('ultra');
  await page.evaluate(()=>{window.__TIDELAND.teleport({x:0,y:190,z:0});window.__TIDELAND.lookAt({x:0,y:0,z:0});});
  await page.waitForTimeout(300);
  await page.keyboard.press('F3');
  await capture('00-island-overview');
  await page.keyboard.press('F3');

  const names={hub:'01-hub',terrain:'02-terrain',forest:'03-forest',rock:'04-rock',construction:'05-construction',coast:'06-coast'};
  for(const [id,file] of Object.entries(names)){
    await click(`[data-development-action="zone"][data-zone="${id}"]`);
    if(await page.locator('.diagnostics').isHidden())await page.keyboard.press('F3');
    pass(`teleport and camera heading work for ${id}`,await page.evaluate(id=>{const a=window.__TIDELAND,island=a.developmentIsland(),zone=island.cameraTargets.find(item=>item.id===id),view=zone.view,p=island.playerView.position,dx=zone.focus.x-view.x,dz=zone.focus.z-view.z,expectedYaw=Math.atan2(-dx,-dz),delta=Math.atan2(Math.sin(island.playerView.yaw-expectedYaw),Math.cos(island.playerView.yaw-expectedYaw));return island.active&&p&&Math.abs(delta)<1e-5&&Number.isFinite(island.playerView.pitch);},id));
    if(id==='coast'){
      const probe=await page.evaluate(()=>window.__TIDELAND.renderProbeForTest());console.log('COAST RENDER PROBE',JSON.stringify(probe));
      pass('coast camera remains above fixture terrain and water',probe.camera[1]>probe.terrainHeight+1.5&&probe.camera[1]>probe.waterHeight);
    }
    await page.keyboard.press('F3');
    await capture(file);
    await page.keyboard.press('F3');
  }
  if(await page.locator('.diagnostics').isHidden())await page.keyboard.press('F3');
  pass('material controls are moved outside the nested Testing Mode scroll and pinned for the island session',await page.locator('.development-material-dock').isVisible()&&await page.locator('.development-material-dock [data-development-material="id"]').isVisible());await capture('11-material-controls');
  await page.keyboard.press('F3');await page.evaluate(()=>{const a=window.__TIDELAND,y=a.height(-3.1,-3.1);a.teleport({x:5,y:a.height(5,5)+5,z:5});a.lookAt({x:-3.1,y:y+.8,z:-3.1});});await page.waitForTimeout(300);await capture('10-zone-marker-hub-closeup');await page.keyboard.press('F3');
  if(await page.locator('.diagnostics').isHidden())await page.keyboard.press('F3');
  await click('[data-development-action="time"][data-time="night"]');
  pass('fixture day and night controls modify only isolated runtime state',await page.evaluate(()=>window.__TIDELAND.sim().state.timeOfDay===0));
  await page.keyboard.press('F3');
  await capture('08-night-coast-water');
  await page.keyboard.press('F3');
  await click('[data-development-action="time"][data-time="day"]');
  pass('day control restores daylight after the nighttime water comparison',await page.evaluate(()=>window.__TIDELAND.sim().state.timeOfDay===10));
  await page.locator('[data-test-weather]').selectOption('storm');
  await click('[data-test-action="weather"]');
  pass('existing weather system remains controllable in fixture mode',await page.evaluate(()=>window.__TIDELAND.sim().state.progression.weather.kind==='storm'));
  await page.locator('[data-test-weather]').selectOption('clear');
  await click('[data-test-action="weather"]');
  for(let i=0;i<4;i++){if(await page.evaluate(()=>window.__TIDELAND.developmentIsland().settings.quality==='low'))break;await click('[data-development-action="preset"]');}
  pass('graphics preset reaches the real Low configuration without persisting',await page.evaluate(()=>{const s=window.__TIDELAND.developmentIsland().settings;return s.quality==='low'&&s.renderScale===.7&&s.textureQuality===512&&s.textureFiltering===2&&s.modelQuality==='low';}));

  const presetRows=[['low',512,2,.7,false,1024,45,'direct',.35],['medium',1024,4,.85,true,1024,58,'direct',.68],['high',2048,8,1,true,2048,72,'composer',1],['ultra',2048,16,1,true,3072,92,'composer',1]];
  for(const [quality,textureQuality,textureFiltering,renderScale,shadows,shadowSize,shadowDistance,renderPath,waterDetail] of presetRows){
    await applyFullPreset(quality);
    const state=await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest()),settings=state.settings;
    pass(`${quality} preset keeps texture quality separate from render scale`,settings.quality===quality&&settings.textureQuality===textureQuality&&settings.textureFiltering===textureFiltering&&settings.modelQuality===quality&&settings.renderScale===renderScale);
    pass(`${quality} preset applies actual shadows, post FX and water detail`,state.shadow.enabled===shadows&&state.shadow.configuredSize.every(size=>size===shadowSize)&&state.shadow.extent[0]===-shadowDistance&&state.shadow.extent[1]===shadowDistance&&state.postFX.renderPath===renderPath&&state.postFX.ssao===(renderPath==='composer')&&state.postFX.bloom===(renderPath==='composer')&&state.waterDetail===waterDetail);
  }
  }
  const getActualViews=async()=>({rock:await page.evaluate(()=>{const a=window.__TIDELAND,points=a.developmentMaterialStats().surfaces,center={x:-72,z:66};if(!points.length)throw new Error('Fixture exposes no actual rock mesh positions');const target=points.reduce((best,p)=>Math.hypot(p.x-center.x,p.z-center.z)<Math.hypot(best.x-center.x,best.z-center.z)?p:best,points[0]);a.sim().state.timeOfDay=10;return{camera:{x:target.x+5,y:target.y+4,z:target.z+8},target:{x:target.x,y:target.y+.2,z:target.z}};}),forest:await page.evaluate(()=>{const a=window.__TIDELAND,points=a.developmentMaterialStats().treePositions;if(!points.length)throw new Error('Development Island exposes no tree trunk targets');const target=points[Math.floor(points.length/2)];a.sim().state.timeOfDay=10;return{camera:{x:target.x+3,y:target.y+4,z:target.z+5},target:{x:target.x,y:target.y+5,z:target.z}};}),construction:await page.evaluate(()=>{const a=window.__TIDELAND,zone=a.developmentIsland().cameraTargets.find(target=>target.id==='construction');if(!zone)throw new Error('Development Island construction camera is unavailable');a.sim().state.timeOfDay=10;return{camera:{x:zone.view.x,y:a.height(zone.view.x,zone.view.z)+2,z:zone.view.z},target:zone.focus};}),ground:await page.evaluate(()=>{const a=window.__TIDELAND,{x,z,sizeMeters}=a.developmentIsland().materialSurfaces.ground085;a.sim().state.timeOfDay=10;return{camera:{x:x+sizeMeters*1.1,y:a.height(x+sizeMeters*1.1,z+sizeMeters*1.3)+7,z:z+sizeMeters*1.3},target:{x,y:a.height(x,z)+.28,z}};})});
  let actualViews;
  const lightingSelect=page.locator('[data-development-lighting]');
  const shadowSelect=page.locator('[data-development-shadow]');
  const aoSelect=page.locator('[data-development-ao]'),colorSelect=page.locator('[data-development-color]');
  const atmosphereSelect=page.locator('[data-development-atmosphere]'),waterSelect=page.locator('[data-development-water]');
  const selectLighting=async profile=>{
    await lightingSelect.selectOption(profile);
    await page.waitForFunction(profile=>{const s=window.__TIDELAND.renderingSnapshotForTest();return s.light.profile===profile&&s.light.appliedProfile===profile;},profile,{timeout:30000,polling:100});
  };
  const selectShadow=async profile=>{await shadowSelect.selectOption(profile);await page.waitForFunction(profile=>window.__TIDELAND.renderingSnapshotForTest().shadow.profile===profile,profile,{timeout:30000,polling:200});};
  if(materialScope){
  await applyFullPreset('low');
  // Compare actual original/candidate samples with the same camera, world time and weather.
  const allMaterialProfiles=[['rock-01',2048,'rock'],['ground-085',2048,'terrain'],['grass-001',1024,'terrain'],['ground-056',1024,'terrain'],['bark-014',1024,'bark'],['rock-boulder-dry',1024,'rock'],['rock-face',1024,'rock'],['mossy-rock',1024,'rock'],['seaside-rock',1024,'rock'],['rock-boulder-cracked',1024,'rock'],['rock-ground',1024,'rock'],['aerial-rocks-02',1024,'terrain'],['soil-dirt',1024,'terrain'],['mud-forest',1024,'terrain'],['forest-floor',1024,'terrain'],['rock-path',1024,'terrain'],['gravel-ground-01',1024,'terrain'],['dirt-aerial-03',1024,'terrain'],['sand-01',1024,'terrain'],['coast-sand-01',1024,'terrain'],['aerial-beach-01',1024,'terrain'],['sparse-grass',1024,'terrain'],['withered-grass',1024,'terrain'],['grass-path-2',1024,'terrain'],['aerial-grass-rock',1024,'terrain'],['forrest-ground-01',1024,'terrain'],['snow-02',1024,'terrain'],['snow-03',1024,'terrain'],['snow-field-aerial',1024,'terrain'],['pine-bark',1024,'bark'],['knotted-pine-bark',1024,'bark'],['jolcham-oak-bark-01',1024,'bark',.5],['tree-bark-03',1024,'bark'],['wood-planks',1024,'structure'],['raw-wooden-floor-01',1024,'structure'],['wooden-rough-planks',1024,'structure'],['rough-wood',1024,'structure'],['medieval-wood',1024,'structure'],['worn-planks',1024,'structure'],['concrete',1024,'structure'],['concrete-floor',1024,'structure'],['damaged-concrete-floor',1024,'structure'],['brick-wall-09',1024,'structure'],['stone-brick-wall-001',1024,'structure'],['corrugated-iron',1024,'structure'],['rusty-metal-sheet',1024,'structure'],['rusty-corrugated-iron',1024,'structure'],['blue-metal-plate',1024,'structure'],['rust-coarse-01',1024,'structure'],['green-metal-rust',1024,'structure'],['metal-plate-03',1024,'structure'],['ground-025',1024,'terrain'],['ground-061',1024,'terrain',2],['ice-002',1024,'terrain'],['bark-004',1024,'bark'],['fabric-001',1024,'equipment',.70703125],['rope-003',1024,'equipment',2],['plastic-018b',1024,'equipment'],['metal-037',1024,'structure']],requestedMaterials=process.env.TIDELAND_QA_MATERIALS?.split(',').map(id=>id.trim()).filter(Boolean),materialProfiles=requestedMaterials?allMaterialProfiles.filter(([id])=>requestedMaterials.includes(id)):allMaterialProfiles,qualities=[['low',512],['medium',1024],['high',2048],['ultra',2048]];
  if(requestedMaterials)assert.equal(materialProfiles.length,requestedMaterials.length,'Every requested focused material profile must exist exactly once');
  await page.evaluate(()=>window.__TIDELAND.setCapturePaused(true));
  for(const [id,maxResolution,surface,aspectRatio=1] of materialProfiles){const expectedMapCount=3+(['ground-025','ground-061','bark-004','metal-037'].includes(id)?1:0);
    const sampleView=await page.evaluate(id=>{const a=window.__TIDELAND,fixture=a.developmentMaterialStats().fixtures.find(item=>item.id===id&&item.mode==='original');if(!fixture)throw new Error(`Missing preview fixture ${id}`);const[x,y,z]=fixture.world;return{camera:{x:x+2.8,y:y+2.5,z:z+4.5},target:{x,y:y+.2,z}};},id),applySampleView=()=>page.evaluate(({camera,target})=>{const a=window.__TIDELAND;a.sim().state.timeOfDay=10;a.sim().state.progression.weather.kind='clear';a.teleport(camera);a.lookAt(target);},{camera:sampleView.camera,target:sampleView.target});await applySampleView();
    const selector=page.locator('[data-development-material="id"]');await selector.selectOption(id);
    for(const [preset,requestedResolution] of qualities){
      const resolution=Math.min(requestedResolution,maxResolution);
      await page.locator('[data-development-material="mode"]').selectOption('original');await page.locator('[data-development-material="quality"]').selectOption(String(requestedResolution));
      const originalLabel=`${id}-${preset}-original`;await click('[data-development-action="time"][data-time="day"]');await applySampleView();await page.waitForTimeout(350);const originalState=await page.evaluate(()=>({time:window.__TIDELAND.sim().state.timeOfDay,camera:window.__TIDELAND.cameraState().world}));pass(`${id} ${preset} original screenshot uses daylight`,originalState.time>=9.9&&originalState.time<=10.5);await capture(`material-${originalLabel}`);await page.waitForTimeout(150);const textureBaseline=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats().rendererTextureCount);
      await page.locator('[data-development-material="mode"]').selectOption('candidate');
      await page.waitForFunction(()=>window.__TIDELAND.developmentMaterialStats().candidateLoaded&&document.querySelector('[data-development-material-status]')?.textContent?.includes('Candidate'),undefined,{timeout:30000});
      await page.waitForTimeout(250);const stats=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());
      const expectedWidth=Math.round(resolution*Math.min(1,aspectRatio)),expectedHeight=Math.round(resolution*Math.min(1,1/aspectRatio));pass(`${id} ${preset} directly loads ${expectedMapCount} ${resolution}px-long-edge candidate maps`,stats.resolution===resolution&&stats.candidateTextureCount===expectedMapCount&&stats.dimensions.length===expectedMapCount&&stats.dimensions.every(map=>map.width===expectedWidth&&map.height===expectedHeight)&&stats.anisotropy<=stats.maxAnisotropy);pass(`${id} ${preset} candidate is applied to its real island surface`,stats.targets.material===id&&(surface==='rock'?stats.targets.rockMeshes>0&&!stats.targets.terrainPatch:surface==='terrain'?stats.targets.terrainPatch&&stats.targets.rockMeshes===0:surface==='bark'?stats.targets.barkInstances>0&&stats.targets.rockMeshes===0&&!stats.targets.terrainPatch:surface==='equipment'?stats.targets.equipmentMeshes>=0&&stats.targets.rockMeshes===0&&!stats.targets.terrainPatch:stats.targets.structureMeshes>0&&stats.targets.rockMeshes===0&&!stats.targets.terrainPatch));const preview=stats.fixtures.find(item=>item.id===id&&item.mode==='candidate');pass(`${id} ${preset} candidate preview is visible within the matched camera view`,!!preview?.visible&&preview.ndc[0]>-1&&preview.ndc[0]<1&&preview.ndc[1]>-1&&preview.ndc[1]<1&&(['structure','equipment'].includes(surface)||preview.hasColorAttribute));try{await page.waitForFunction(({id,resolution,expectedMapCount})=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material===id&&s.resolution===resolution&&s.candidateUploads.length===expectedMapCount&&s.candidateUploads.every(map=>map.uploaded);},{id,resolution,expectedMapCount},{timeout:30000,polling:200});}catch(error){console.error('CANDIDATE UPLOAD TIMEOUT',JSON.stringify(await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats())));throw error;}const uploadStats=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());pass(`${id} ${preset} each candidate maps have renderer upload callbacks for its current version (renderer textures ${textureBaseline}→${uploadStats.rendererTextureCount})`,uploadStats.candidateUploads.length===expectedMapCount&&uploadStats.candidateUploads.every(map=>map.uploaded));
      const urls=materialRequests.slice(-expectedMapCount);pass(`${id} ${preset} requests only its selected resolution`,urls.length===expectedMapCount&&urls.every(url=>url.includes(`/${id}/`)&&url.endsWith(`-${resolution}.webp`)));
      await applySampleView();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const candidateState=await page.evaluate(()=>({time:window.__TIDELAND.sim().state.timeOfDay,camera:window.__TIDELAND.cameraState().world}));const cameraDelta=Math.max(...originalState.camera.position.map((value,index)=>Math.abs(value-candidateState.camera.position[index])),...originalState.camera.rotation.map((value,index)=>Math.abs(value-candidateState.camera.rotation[index])));pass(`${id} ${preset} candidate camera pose, time and weather match original`,candidateState.time>=9.9&&candidateState.time<=10.5&&cameraDelta<1e-5&&candidateState.camera.fov===originalState.camera.fov&&await page.evaluate(()=>window.__TIDELAND.sim().state.progression.weather.kind==='clear'));await capture(`material-${id}-${preset}-candidate`);const telemetry=await page.locator('[data-development-material-status]').innerText();performanceRecords.push({material:id,preset,resolution,telemetry,device:deviceInfo,lightingTimeOfDay:candidateState.time,weather:'clear',cameraDelta,viewport:'1920x1080',renderer:'WebGL animation-frame interval; not GPU time'});console.log('MATERIAL PERFORMANCE',id,preset,telemetry);
      await page.locator('[data-development-material="mode"]').selectOption('original');
      await page.waitForFunction(()=>!window.__TIDELAND.developmentMaterialStats().candidateLoaded,undefined,{timeout:10000});await page.waitForTimeout(250);const releasedTextures=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());
      pass(`${id} candidate maps release and real surfaces restore after returning to Original`,releasedTextures.candidateTextureCount===0&&releasedTextures.rendererTextureCount<=textureBaseline&&releasedTextures.targets.material===null&&releasedTextures.targets.rockMeshes===0&&!releasedTextures.targets.terrainPatch&&releasedTextures.targets.barkInstances===0&&releasedTextures.targets.structureMeshes===0);
    }
  }
  const overlayMaterialSelector=page.locator('[data-development-material="id"]'),overlayModeSelector=page.locator('[data-development-material="mode"]'),overlayToggle=page.locator('[data-development-detail-overlay]');await overlayMaterialSelector.selectOption('ground-085');await page.locator('[data-development-material="quality"]').selectOption('1024');await overlayModeSelector.selectOption('candidate');await page.waitForFunction(()=>window.__TIDELAND.developmentMaterialStats().candidateLoaded&&window.__TIDELAND.developmentMaterialStats().material==='ground-085',undefined,{timeout:30000});await overlayToggle.selectOption('candidate');await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentSurfaceOverlayStatsForTest();return s.active&&s.material==='ground-085'&&s.materialFlag==='surface-imperfections-001'&&s.overlay?.albedo.uploaded&&s.overlay?.normal.uploaded&&s.overlay?.mask.uploaded;},undefined,{timeout:30000,polling:100});const detailOverlayStats=await page.evaluate(()=>window.__TIDELAND.developmentSurfaceOverlayStatsForTest());pass('SurfaceImperfections001 loads its source-derived detail maps and overlays the selected terrain PBR material',detailOverlayStats.overlay?.quality===1024&&detailOverlayStats.overlay?.tileMeters===.5&&detailOverlayStats.overlay.albedo.uploaded&&detailOverlayStats.overlay.normal.uploaded&&detailOverlayStats.overlay.mask.uploaded);await capture('surface-imperfections-ground085-candidate-overlay');await overlayToggle.selectOption('original');await page.waitForFunction(()=>!window.__TIDELAND.developmentSurfaceOverlayStatsForTest().active&&window.__TIDELAND.developmentSurfaceOverlayStatsForTest().materialFlag===null,undefined,{timeout:15000});pass('SurfaceImperfections Original removes the shader overlay and releases overlay maps',true);await overlayModeSelector.selectOption('original');await page.waitForFunction(()=>window.__TIDELAND.developmentMaterialStats().candidateTextureCount===0,undefined,{timeout:15000});
  const encodingControl=page.locator('[data-development-material="encoding"]');
  if(await encodingControl.count()){
    actualViews??=await getActualViews();
    await page.evaluate(({camera,target})=>{const a=window.__TIDELAND;a.teleport(camera);a.lookAt(target);a.sim().state.timeOfDay=10;Object.assign(a.sim().state.progression.weather,{kind:'clear',blend:0,rain:0,storm:0,mist:0,remaining:600});},{camera:actualViews.rock.camera,target:actualViews.rock.target});
    const materialSelector=page.locator('[data-development-material="id"]'),modeSelector=page.locator('[data-development-material="mode"]'),qualitySelector=page.locator('[data-development-material="quality"]');
    await materialSelector.selectOption('rock-01');await qualitySelector.selectOption('512');await encodingControl.selectOption('webp');await modeSelector.selectOption('candidate');
    await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.encoding==='webp'&&s.material==='rock-01'&&s.resolution===512&&s.candidateUploads.every(map=>map.uploaded);},undefined,{timeout:30000,polling:200});
    const diagWasVisible=!(await page.locator('.diagnostics').isHidden());if(diagWasVisible)await page.keyboard.press('F3');await capture('21-rock-01-real-512-webp');if(diagWasVisible)await page.keyboard.press('F3');
    await modeSelector.selectOption('original');await page.waitForFunction(()=>!window.__TIDELAND.developmentMaterialStats().candidateLoaded,undefined,{timeout:15000});
    await encodingControl.selectOption('prefer-ktx2');
    const ktxEntries=[['rock-01',512],['rock-01',1024],['rock-01',2048],['ground-085',512],['ground-085',1024],['ground-085',2048]];let realKtxAvailable=false;
    for(let index=0;index<ktxEntries.length;index++){
      const [id,resolution]=ktxEntries[index];await materialSelector.selectOption(id);await qualitySelector.selectOption(String(resolution));await modeSelector.selectOption('candidate');
      await page.waitForFunction(({id,resolution})=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material===id&&s.resolution===resolution&&s.candidateUploads.length===3&&s.candidateUploads.every(map=>map.uploaded);},{id,resolution},{timeout:60000,polling:200});
      const ktxStats=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());
      if(ktxStats.encoding==='ktx2'){realKtxAvailable=true;pass(`${id} ${resolution} KTX2 transcodes to GPU-compressed maps with complete mip chains`,ktxStats.requestedEncoding==='prefer-ktx2'&&ktxStats.candidateUploads.every(map=>map.gpuCompressed&&map.gpuFormat>0&&map.mipCount===Math.log2(resolution)+1));}
      else pass(`${id} ${resolution} unsupported KTX2 format uses complete uploaded WebP fallback`,ktxStats.requestedEncoding==='prefer-ktx2'&&!!ktxStats.fallbackReason&&ktxStats.candidateUploads.every(map=>!map.gpuCompressed&&map.uploaded));
      pass(`${id} ${resolution} loads exactly three maps at the requested dimensions`,ktxStats.dimensions.length===3&&ktxStats.dimensions.every(map=>map.width===resolution&&map.height===resolution));
      console.log('KTX2 MATERIAL QA',JSON.stringify({id,resolution,encoding:ktxStats.encoding,requestedEncoding:ktxStats.requestedEncoding,fallbackReason:ktxStats.fallbackReason,uploads:ktxStats.candidateUploads,compressedPayloadBytes:ktxStats.compressedPayloadBytes,device:deviceInfo}));
      if(index===0&&ktxStats.encoding==='ktx2'){const wasVisible=!(await page.locator('.diagnostics').isHidden());if(wasVisible)await page.keyboard.press('F3');await capture('22-rock-01-real-512-ktx2');if(wasVisible)await page.keyboard.press('F3');}
      await modeSelector.selectOption('original');await page.waitForFunction(()=>!window.__TIDELAND.developmentMaterialStats().candidateLoaded,undefined,{timeout:15000});
    }
    if(realKtxAvailable){
      const routePattern='**/assets/development-island/materials/rock-01/ktx2/normal-512-uastc.ktx2';await page.route(routePattern,route=>route.fulfill({status:404,contentType:'text/plain',body:'Intentional KTX2 missing-map QA'}));expectKtxFailure=true;
      await materialSelector.selectOption('rock-01');await qualitySelector.selectOption('512');await modeSelector.selectOption('candidate');
      await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.encoding==='webp'&&s.requestedEncoding==='prefer-ktx2'&&!!s.fallbackReason&&s.candidateUploads.length===3&&s.candidateUploads.every(map=>map.uploaded);},undefined,{timeout:60000,polling:200});
      const missingKtxStats=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats());pass('missing KTX2 channel releases partial compressed maps and atomically restores the complete WebP set',observedKtxFailure&&missingKtxStats.candidateTextureCount===3&&missingKtxStats.candidateUploads.every(map=>!map.gpuCompressed&&map.uploaded));
      console.log('KTX2 MISSING-MAP FALLBACK',JSON.stringify({observedKtxFailure,fallbackReason:missingKtxStats.fallbackReason,uploads:missingKtxStats.candidateUploads}));
      await page.unroute(routePattern);expectKtxFailure=false;await modeSelector.selectOption('original');await page.waitForFunction(()=>!window.__TIDELAND.developmentMaterialStats().candidateLoaded,undefined,{timeout:15000});
    }
    await encodingControl.selectOption('webp');
  }
  // Capture matched material changes on real Development Island surfaces, not only the Hub sample meshes.
  await applyFullPreset('ultra');
  actualViews=await getActualViews();
  const matchedCapture=async(id,viewName,filePrefix)=>{const pose=actualViews[viewName];await page.evaluate(({camera,target})=>{const a=window.__TIDELAND;a.teleport(camera);a.lookAt(target);},pose);await page.locator('[data-development-material="id"]').selectOption(id);await page.locator('[data-development-material="quality"]').selectOption('2048');await page.locator('[data-development-material="mode"]').selectOption('original');await page.waitForTimeout(300);const original=await page.evaluate(()=>({camera:window.__TIDELAND.cameraState().world,time:window.__TIDELAND.sim().state.timeOfDay,weather:window.__TIDELAND.sim().state.progression.weather.kind,quality:window.__TIDELAND.developmentIsland().settings.quality}));await page.keyboard.press('F3');await capture(`${filePrefix}-original`);await page.keyboard.press('F3');await page.locator('[data-development-material="mode"]').selectOption('candidate');await page.waitForFunction(()=>window.__TIDELAND.developmentMaterialStats().candidateLoaded,undefined,{timeout:30000});await page.waitForTimeout(300);const candidate=await page.evaluate(()=>({camera:window.__TIDELAND.cameraState().world,time:window.__TIDELAND.sim().state.timeOfDay,weather:window.__TIDELAND.sim().state.progression.weather.kind,quality:window.__TIDELAND.developmentIsland().settings.quality,targets:window.__TIDELAND.developmentMaterialStats().targets}));const delta=Math.max(...original.camera.position.map((v,i)=>Math.abs(v-candidate.camera.position[i])),...original.camera.rotation.map((v,i)=>Math.abs(v-candidate.camera.rotation[i])));pass(`${id} actual surface A/B shares camera, FOV, time, weather and preset`,delta<1e-5&&original.camera.fov===candidate.camera.fov&&original.time===candidate.time&&original.weather===candidate.weather&&original.quality===candidate.quality);pass(`${id} candidate affects real ${viewName==='rock'?'rock meshes':viewName==='forest'?'tree trunks':viewName==='construction'?'construction grade meshes':'terrain patch'}`,viewName==='rock'?candidate.targets.rockMeshes>0&&!candidate.targets.terrainPatch:viewName==='forest'?candidate.targets.barkInstances>0&&candidate.targets.rockMeshes===0&&!candidate.targets.terrainPatch:viewName==='construction'?candidate.targets.structureMeshes>0&&candidate.targets.rockMeshes===0&&!candidate.targets.terrainPatch:candidate.targets.terrainPatch);await page.keyboard.press('F3');await capture(`${filePrefix}-candidate-ultra`);await page.keyboard.press('F3');};
  await page.evaluate(()=>window.__TIDELAND.setCapturePaused(true));await page.locator('[data-test-weather]').selectOption('clear');await click('[data-test-action="weather"]');await page.locator('[data-development-material="quality"]').selectOption('2048');
  const shouldCapture=id=>!requestedMaterials||requestedMaterials.includes(id);for(const id of ['rock-01','rock-boulder-dry','rock-face','mossy-rock','seaside-rock','rock-boulder-cracked','rock-ground'].filter(shouldCapture))await matchedCapture(id,'rock',`23-${id}`);for(const id of ['ground-085','grass-001','ground-056','aerial-rocks-02','soil-dirt','mud-forest','forest-floor','rock-path','gravel-ground-01','dirt-aerial-03','sand-01','coast-sand-01','aerial-beach-01','sparse-grass','withered-grass','grass-path-2','aerial-grass-rock','forrest-ground-01','snow-02','snow-03','snow-field-aerial'].filter(shouldCapture))await matchedCapture(id,'ground',`31-${id}`);for(const id of ['bark-014','pine-bark','knotted-pine-bark','jolcham-oak-bark-01','tree-bark-03'].filter(shouldCapture))await matchedCapture(id,'forest',`41-${id}`);for(const id of ['wood-planks','raw-wooden-floor-01','wooden-rough-planks','rough-wood','medieval-wood','worn-planks','concrete','concrete-floor','damaged-concrete-floor','brick-wall-09','stone-brick-wall-001','corrugated-iron','rusty-metal-sheet','rusty-corrugated-iron','blue-metal-plate','rust-coarse-01','green-metal-rust','metal-plate-03'].filter(shouldCapture))await matchedCapture(id,'construction',`51-${id}`);
  const captureWet=async(id,viewName,kind,label)=>{await page.evaluate(({camera,target})=>{const a=window.__TIDELAND;a.teleport(camera);a.lookAt(target);a.sim().state.timeOfDay=10;},actualViews[viewName]);await page.locator('[data-development-material="mode"]').selectOption('original');await page.locator('[data-development-material="id"]').selectOption(id);await page.locator('[data-development-material="quality"]').selectOption('2048');await page.locator('[data-development-material="mode"]').selectOption('candidate');await page.waitForFunction(({id})=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material===id&&s.resolution>0;},{id},{timeout:30000});await page.locator('[data-test-weather]').selectOption(kind);await click('[data-test-action="weather"]');await page.waitForTimeout(500);await page.keyboard.press('F3');await capture(label);await page.keyboard.press('F3');};
  if(shouldCapture('rock-01')){await captureWet('rock-01','rock','clear','14-rock-01-dry');await captureWet('rock-01','rock','storm','15-rock-01-rain');}if(shouldCapture('ground-085')){await captureWet('ground-085','ground','clear','16-ground-085-dry');await captureWet('ground-085','ground','storm','17-ground-085-rain');}if(shouldCapture('ground-056')){await captureWet('ground-056','ground','clear','18-ground-056-dry');await captureWet('ground-056','ground','storm','19-ground-056-rain');}
  await page.locator('[data-test-weather]').selectOption('clear');await click('[data-test-action="weather"]');await page.evaluate(({camera,target})=>{const a=window.__TIDELAND;a.teleport(camera);a.lookAt(target);},actualViews.rock);await page.locator('[data-development-material="id"]').selectOption('rock-01');
  for(const [quality,resolution,label] of [['low',512,'18-real-rock-low'],['ultra',2048,'19-real-rock-ultra']]){
    await page.locator('[data-development-material="mode"]').selectOption('original');await applyFullPreset(quality);
    await page.locator('[data-development-material="quality"]').selectOption(String(resolution));await page.locator('[data-development-material="mode"]').selectOption('candidate');
    await page.waitForFunction(({resolution})=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material==='rock-01'&&s.resolution===resolution;},{resolution},{timeout:30000});
    const state=await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest());pass(`${label} is a real full preset, not a texture-only label`,state.settings.quality===quality&&state.settings.renderScale===(quality==='low'?.7:1)&&state.shadow.enabled===(quality==='ultra')&&state.postFX.renderPath===(quality==='low'?'direct':'composer')&&state.material.resolution===resolution);
    await page.keyboard.press('F3');await capture(label);await page.keyboard.press('F3');
  }
  await page.locator('[data-development-material="id"]').selectOption('ground-085');await page.locator('[data-development-material="mode"]').selectOption('candidate');await page.waitForFunction(()=>window.__TIDELAND.developmentMaterialStats().material==='ground-085',undefined,{timeout:30000});await page.keyboard.press('F3');await capture('20-material-controls-candidate-resolution');await page.keyboard.press('F3');await page.evaluate(()=>window.__TIDELAND.setCapturePaused(false));
  await page.evaluate(()=>window.__TIDELAND.setCapturePaused(false));
  }
  if(renderingScope){
  actualViews??=await getActualViews();
  // Lighting-only A/B. No asset, preset, camera or world-generation change between each pair.
  await page.locator('[data-development-material="mode"]').selectOption('original');
  await page.waitForFunction(()=>!window.__TIDELAND.developmentMaterialStats().candidateLoaded,undefined,{timeout:30000});
  await applyFullPreset('high');
  const toneMappingSelect=page.locator('[data-development-tone-mapping]');pass('reversible tone-mapping test control starts at ACES baseline',await toneMappingSelect.isVisible()&&await toneMappingSelect.inputValue()==='aces'&&(await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().color.tonemapper))==='aces');await page.evaluate(pose=>{const a=window.__TIDELAND;a.teleport(pose.camera);a.lookAt(pose.target);a.sim().state.timeOfDay=10;Object.assign(a.sim().state.progression.weather,{kind:'clear',blend:0,rain:0,storm:0,mist:0,remaining:600});},actualViews.rock);await page.keyboard.press('F3');await capture('tone-mapping-aces-original');await page.keyboard.press('F3');await toneMappingSelect.selectOption('agx');await page.waitForFunction(()=>window.__TIDELAND.renderingSnapshotForTest().color.tonemapper==='agx',undefined,{timeout:15000});await page.keyboard.press('F3');await capture('tone-mapping-agx-candidate');await page.keyboard.press('F3');pass('AgX applies only as a reversible Development Island candidate',await page.evaluate(()=>window.__TIDELAND.developmentIsland().active&&window.__TIDELAND.renderingSnapshotForTest().color.tonemapper==='agx'));await toneMappingSelect.selectOption('aces');await page.waitForFunction(()=>window.__TIDELAND.renderingSnapshotForTest().color.tonemapper==='aces',undefined,{timeout:15000});pass('returning to ACES restores the original output transform',await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().color.tonemapper==='aces'));
  pass('lighting A/B selector is visible and defaults to Original',await lightingSelect.isVisible()&&await lightingSelect.inputValue()==='original');
  await page.evaluate(()=>window.__TIDELAND.setCapturePaused(true));
  for(const [label,hour,kind,view] of [['noon',12,'clear','rock'],['dusk',17.5,'clear','rock'],['night',0,'clear','rock'],['storm',12,'storm','ground']]){
    await page.evaluate(({pose,hour,kind})=>{const a=window.__TIDELAND;a.teleport(pose.camera);a.lookAt(pose.target);a.sim().state.timeOfDay=hour;const storm=kind==='storm'?1:0;Object.assign(a.sim().state.progression.weather,{kind,blend:storm,rain:storm,storm,mist:0,remaining:600});},{pose:actualViews[view],hour,kind});
    await selectLighting('original');
    // Wait for the light/sky to observe the new hour and weather, including the previous-frame weather uniforms.
    await page.waitForFunction(({hour,kind})=>{const s=window.__TIDELAND.renderingSnapshotForTest();return s.timeOfDay===hour&&s.weather.kind===kind&&s.weather.blend===(kind==='storm'?1:0)&&s.light.inputs.weather===(kind==='storm'?1:0)&&s.light.inputs.storm===(kind==='storm'?1:0)&&((hour===0)?s.light.daylight===0:(hour===12?s.light.daylight===1:s.light.sunDirection[1]>0&&s.light.sunDirection[1]<.3));},{hour,kind},{timeout:30000,polling:100});
    await page.keyboard.press('F3');await capture(`lighting-${label}-original`);await page.keyboard.press('F3');
    const before=captureStates.at(-1).state;
    await selectLighting('candidate');
    await page.keyboard.press('F3');await capture(`lighting-${label}-candidate`);await page.keyboard.press('F3');
    const after=captureStates.at(-1).state;
    const delta=Math.max(...before.camera.position.map((v,i)=>Math.abs(v-after.camera.position[i])),...before.camera.quaternion.map((v,i)=>Math.abs(v-after.camera.quaternion[i])));
    pass(`R1 ${label} light profile changes real sun/fill with matching camera, time, weather and preset`,before.light.appliedProfile==='original'&&after.light.appliedProfile==='candidate'&&Math.abs(before.light.sunIntensity-after.light.sunIntensity)>.01&&Math.abs(before.light.fillIntensity-after.light.fillIntensity)>.01&&delta<1e-5&&before.camera.fov===after.camera.fov&&before.timeOfDay===after.timeOfDay&&before.weather.kind===after.weather.kind&&before.weather.blend===after.weather.blend&&before.weather.rain===after.weather.rain&&before.weather.storm===after.weather.storm&&JSON.stringify(before.light.inputs)===JSON.stringify(after.light.inputs)&&JSON.stringify(before.settings)===JSON.stringify(after.settings)&&before.material.id===null&&after.material.id===null&&JSON.stringify(before.shadow.configuredSize)===JSON.stringify(after.shadow.configuredSize));
    await selectLighting('original');
    const restored=await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest());
    pass(`R1 ${label} Original restores the prior light colors`,JSON.stringify(restored.light.sunColor)===JSON.stringify(before.light.sunColor)&&JSON.stringify(restored.light.fillColor)===JSON.stringify(before.light.fillColor)&&JSON.stringify(restored.light.groundColor)===JSON.stringify(before.light.groundColor));
  }
  // Independent R2 contact-bias A/B; preserve R1 Original, maps and preset.
  pass('R2 selector defaults to Original',await shadowSelect.isVisible()&&await shadowSelect.inputValue()==='original');
  await page.evaluate(pose=>{const a=window.__TIDELAND;a.teleport(pose.camera);a.lookAt(pose.target);a.sim().state.timeOfDay=12;Object.assign(a.sim().state.progression.weather,{kind:'clear',blend:0,rain:0,storm:0,mist:0,remaining:600});},actualViews.rock);
  await page.waitForFunction(()=>{const s=window.__TIDELAND.renderingSnapshotForTest();return s.timeOfDay===12&&s.light.daylight===1&&s.light.inputs.weather===0&&s.light.inputs.storm===0&&s.light.appliedProfile==='original'&&s.shadow.enabled&&s.shadow.allocatedSize?.every(size=>size===2048);},undefined,{timeout:30000,polling:200});
  await page.keyboard.press('F3');await capture('shadow-contact-original');await page.keyboard.press('F3');
  const shadowBefore=captureStates.at(-1).state;
  await selectShadow('candidate');
  await page.keyboard.press('F3');await capture('shadow-contact-candidate');await page.keyboard.press('F3');
  const shadowAfter=captureStates.at(-1).state;
  const shadowDelta=Math.max(...shadowBefore.camera.position.map((v,i)=>Math.abs(v-shadowAfter.camera.position[i])),...shadowBefore.camera.quaternion.map((v,i)=>Math.abs(v-shadowAfter.camera.quaternion[i])));
  pass('R2 changes contact bias only, preserves map size, projection, lighting, camera and settings',shadowAfter.shadow.profile==='candidate'&&shadowAfter.shadow.normalBias<shadowBefore.shadow.normalBias&&Math.abs(shadowAfter.shadow.bias)<Math.abs(shadowBefore.shadow.bias)&&shadowAfter.shadow.enabled&&JSON.stringify(shadowBefore.shadow.configuredSize)===JSON.stringify(shadowAfter.shadow.configuredSize)&&JSON.stringify(shadowBefore.shadow.allocatedSize)===JSON.stringify(shadowAfter.shadow.allocatedSize)&&JSON.stringify(shadowBefore.shadow.extent)===JSON.stringify(shadowAfter.shadow.extent)&&shadowBefore.shadow.near===shadowAfter.shadow.near&&shadowBefore.shadow.far===shadowAfter.shadow.far&&shadowBefore.light.appliedProfile===shadowAfter.light.appliedProfile&&shadowBefore.light.sunIntensity===shadowAfter.light.sunIntensity&&shadowBefore.light.fillIntensity===shadowAfter.light.fillIntensity&&shadowBefore.timeOfDay===shadowAfter.timeOfDay&&shadowBefore.weather.kind===shadowAfter.weather.kind&&shadowDelta<1e-5&&shadowBefore.camera.fov===shadowAfter.camera.fov&&JSON.stringify(shadowBefore.settings)===JSON.stringify(shadowAfter.settings)&&shadowBefore.material.id===null&&shadowAfter.material.id===null);
  await selectShadow('original');
  pass('R2 Original restores exact shadow offsets',await page.evaluate(before=>{const s=window.__TIDELAND.renderingSnapshotForTest().shadow;return s.bias===before.bias&&s.normalBias===before.normalBias;},shadowBefore.shadow));
  // Independent R3 AO and color/bloom candidates, using existing render passes.
  pass('R3 selectors default to Original',await aoSelect.isVisible()&&await colorSelect.isVisible()&&await aoSelect.inputValue()==='original'&&await colorSelect.inputValue()==='original');
  const selectPost=async(kind,profile)=>{
    const selector=kind==='ao'?aoSelect:colorSelect;
    const frame=await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().postFX.renderedFrames);
    await selector.selectOption(profile);
    await page.waitForFunction(({kind,profile,frame})=>{const p=window.__TIDELAND.renderingSnapshotForTest().postFX;return p.renderedFrames>frame&&p[kind+'Profile']===profile&&p.renderedProfiles[kind]===profile;},{kind,profile,frame},{timeout:30000,polling:200});
  };
  // Same real-rock pose and frozen noon as R2. Only the selected R3 effect changes.
  await page.keyboard.press('F3');await capture('r3-post-original');await page.keyboard.press('F3');
  const postBefore=captureStates.at(-1).state;
  await selectPost('ao','candidate');
  await page.keyboard.press('F3');await capture('r3-ao-candidate');await page.keyboard.press('F3');
  const aoAfter=captureStates.at(-1).state;
  await selectPost('ao','original');await selectPost('color','candidate');
  await page.keyboard.press('F3');await capture('r3-color-candidate');await page.keyboard.press('F3');
  const colorAfter=captureStates.at(-1).state;
  const matchedPost=s=>JSON.stringify(s.settings)===JSON.stringify(postBefore.settings)&&s.timeOfDay===postBefore.timeOfDay&&s.weather.kind===postBefore.weather.kind&&JSON.stringify(s.light.inputs)===JSON.stringify(postBefore.light.inputs)&&s.light.appliedProfile===postBefore.light.appliedProfile&&s.shadow.profile===postBefore.shadow.profile&&s.material.id===null&&s.camera.fov===postBefore.camera.fov&&Math.max(...s.camera.position.map((v,i)=>Math.abs(v-postBefore.camera.position[i])),...s.camera.quaternion.map((v,i)=>Math.abs(v-postBefore.camera.quaternion[i])))<1e-5;
  pass('R3 AO renders the candidate with matched scene and eight samples',matchedPost(aoAfter)&&aoAfter.postFX.ssao&&aoAfter.postFX.renderedProfiles.ao==='candidate'&&aoAfter.postFX.aoParameters.samples===8&&aoAfter.postFX.aoParameters.strength>postBefore.postFX.aoParameters.strength&&aoAfter.postFX.colorProfile==='original');
  pass('R3 color renders independently with bounded bloom and matched scene',matchedPost(colorAfter)&&colorAfter.postFX.renderedProfiles.color==='candidate'&&colorAfter.postFX.renderedProfiles.ao==='original'&&colorAfter.postFX.bloomStrength<postBefore.postFX.bloomStrength&&colorAfter.postFX.colorParameters.bloomThreshold>postBefore.postFX.colorParameters.bloomThreshold);
  await selectPost('ao','candidate');
  await applyFullPreset('low');
  await page.waitForFunction(()=>{const p=window.__TIDELAND.renderingSnapshotForTest().postFX;return p.renderPath==='direct'&&p.renderedProfiles.ao===null&&p.renderedProfiles.color===null;},undefined,{timeout:30000,polling:200});
  pass('R3 candidates respect Low direct rendering and disabled effects',await page.evaluate(()=>{const p=window.__TIDELAND.renderingSnapshotForTest().postFX;return !p.ssao&&!p.bloom&&p.aoProfile==='candidate'&&p.colorProfile==='candidate';}));
  await applyFullPreset('high');
  await selectPost('ao','original');await selectPost('color','original');
  pass('R3 Original restores existing AO and bloom settings',await page.evaluate(before=>{const p=window.__TIDELAND.renderingSnapshotForTest().postFX;return JSON.stringify(p.aoParameters)===JSON.stringify(before.aoParameters)&&JSON.stringify(p.colorParameters)===JSON.stringify(before.colorParameters);},postBefore.postFX));
  // R4 / R5 independent and combined coastal review.
  pass('R4/R5 selectors default to Original',await atmosphereSelect.isVisible()&&await waterSelect.isVisible()&&await atmosphereSelect.inputValue()==='original'&&await waterSelect.inputValue()==='original');
  const selectCoastal=async(kind,profile)=>{
    const selector=kind==='atmosphere'?atmosphereSelect:waterSelect;
    await selector.selectOption(profile);
    await page.waitForFunction(({kind,profile})=>{const s=window.__TIDELAND.renderingSnapshotForTest()[kind];return s.profile===profile&&s.appliedProfile===profile&&s.shaderEnabled===(profile==='candidate')&&(kind!=='water'||s.foamMasksEnabled===(profile==='candidate'));},{kind,profile},{timeout:30000,polling:200});
  };
  await click('[data-development-action="zone"][data-zone="coast"]');
  // Zone navigation sets the player's pose, but a paused simulation can leave the rendered camera stale.
  const coastPose=await page.evaluate(()=>{const a=window.__TIDELAND,island=a.developmentIsland(),zone=island.cameraTargets.find(z=>z.id==='coast');return {position:island.playerView.position,focus:zone.focus};});
  const applyCoastPose=()=>page.evaluate(({position,focus})=>{const a=window.__TIDELAND;a.teleport(position);a.lookAt(focus);},coastPose);
  await applyCoastPose();
  const coast=await page.evaluate(()=>window.__TIDELAND.renderProbeForTest());
  pass('R4/R5 coastal review uses a camera above water and terrain',coast.camera[1]>coast.waterHeight&&coast.camera[1]>coast.terrainHeight+1.5);
  const coastalWeather=async(kind,hour)=>{
    await page.evaluate(({kind,hour})=>{const a=window.__TIDELAND;a.sim().state.timeOfDay=hour;const storm=kind==='storm'?1:0;Object.assign(a.sim().state.progression.weather,{kind,blend:storm,rain:storm,storm,mist:0,remaining:600});},{kind,hour});
    await page.waitForFunction(({kind,hour})=>{const s=window.__TIDELAND.renderingSnapshotForTest();return s.timeOfDay===hour&&s.weather.kind===kind&&s.light.inputs.weather===(kind==='storm'?1:0)&&s.light.inputs.storm===(kind==='storm'?1:0)&&s.light.daylight===1;},{kind,hour},{timeout:30000,polling:200});
  };
  const captureCoastal=async name=>{await page.keyboard.press('F3');await applyCoastPose();await capture(name);await page.keyboard.press('F3');return captureStates.at(-1).state;};
  const matchCoastal=(a,b)=>a.timeOfDay===b.timeOfDay&&a.weather.kind===b.weather.kind&&JSON.stringify(a.light.inputs)===JSON.stringify(b.light.inputs)&&a.light.sunIntensity===b.light.sunIntensity&&a.light.fillIntensity===b.light.fillIntensity&&a.light.appliedProfile===b.light.appliedProfile&&a.shadow.profile===b.shadow.profile&&a.postFX.aoProfile===b.postFX.aoProfile&&a.postFX.colorProfile===b.postFX.colorProfile&&JSON.stringify(a.settings)===JSON.stringify(b.settings)&&a.water.level===b.water.level&&a.water.detail===b.water.detail&&a.camera.fov===b.camera.fov&&Math.max(...a.camera.position.map((v,i)=>Math.abs(v-b.camera.position[i])),...a.camera.quaternion.map((v,i)=>Math.abs(v-b.camera.quaternion[i])))<1e-5;
  await coastalWeather('clear',12);
  const coastalOriginal=await captureCoastal('r4-r5-coast-original');
  await selectCoastal('atmosphere','candidate');
  const coastalAtmosphere=await captureCoastal('r4-coast-candidate');
  pass('R4 changes fog/sky with matched camera, weather, light and original water',matchCoastal(coastalOriginal,coastalAtmosphere)&&coastalAtmosphere.atmosphere.shaderEnabled&&!coastalAtmosphere.water.shaderEnabled&&coastalAtmosphere.light.fogDensity<coastalOriginal.light.fogDensity&&JSON.stringify(coastalAtmosphere.light.fogColor)!==JSON.stringify(coastalOriginal.light.fogColor));
  await selectCoastal('atmosphere','original');await selectCoastal('water','candidate');
  const foamStats=await page.evaluate(()=>window.__TIDELAND.developmentWaterFoamStatsForTest());pass('R5 loads both approved official foam masks at source-derived 1024 px and uploads every color/mask texture',foamStats.active&&foamStats.sets.length===2&&foamStats.sets.map(set=>set.id).join(',')==='foam-001,foam-003'&&foamStats.sets.every(set=>set.quality===1024&&set.width===1024&&set.height===1024&&set.albedo.uploaded&&set.mask.uploaded));pass('R5 foam source maps are requested from their exact approved runtime paths',['foam-001/albedo-1024.webp','foam-001/opacity-1024.webp','foam-003/albedo-1024.webp','foam-003/opacity-1024.webp'].every(suffix=>materialRequests.some(url=>url.endsWith(suffix))));
  const coastalWater=await captureCoastal('r5-coast-candidate');
  pass('R5 water candidate uses Development Island foam masks and preserves water height and quality',matchCoastal(coastalOriginal,coastalWater)&&!coastalWater.atmosphere.shaderEnabled&&coastalWater.water.shaderEnabled&&coastalWater.water.foamMasksEnabled&&coastalWater.water.reflectionModel==='schlick-sky-approximation'&&JSON.stringify(coastalWater.light.fogColor)===JSON.stringify(coastalOriginal.light.fogColor)&&coastalWater.light.fogDensity===coastalOriginal.light.fogDensity);
  await selectCoastal('water','original');pass('R5 Original clears the foam shader and releases every cached color/mask texture',!(await page.evaluate(()=>window.__TIDELAND.developmentWaterFoamStatsForTest().active))&&await page.evaluate(()=>window.__TIDELAND.developmentWaterFoamStatsForTest().cache.entries===0));await coastalWeather('storm',12);
  const stormOriginal=await captureCoastal('r4-r5-storm-original');
  await selectCoastal('atmosphere','candidate');await selectCoastal('water','candidate');
  const stormCandidate=await captureCoastal('r4-r5-storm-candidate');
  pass('R4/R5 combined storm uses coherent sky palette with reduced sun visibility',matchCoastal(stormOriginal,stormCandidate)&&stormCandidate.atmosphere.shaderEnabled&&stormCandidate.water.shaderEnabled&&stormCandidate.atmosphere.sunVisibility<.2&&stormCandidate.light.fogDensity>stormOriginal.light.fogDensity);
  await selectCoastal('atmosphere','original');await selectCoastal('water','original');
  pass('R4/R5 Original restores storm fog, water profile and level',await page.evaluate(before=>{const s=window.__TIDELAND.renderingSnapshotForTest();return s.atmosphere.appliedProfile==='original'&&s.water.appliedProfile==='original'&&s.light.fogDensity===before.light.fogDensity&&JSON.stringify(s.light.fogColor)===JSON.stringify(before.light.fogColor)&&s.water.level===before.water.level;},stormOriginal));
  await page.evaluate(()=>{const a=window.__TIDELAND;a.sim().state.timeOfDay=10;Object.assign(a.sim().state.progression.weather,{kind:'clear',blend:0,rain:0,storm:0,mist:0,remaining:600});a.setCapturePaused(false);});
  await applyFullPreset('ultra');
  pass('R1 lighting changes do not write normal saves or settings',await page.evaluate(baseline=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===baseline,baseline));
  }
  if(materialScope||galleryScope){
  // The material-only shard must reach the same idle Original state as the full suite.
  await page.locator('[data-development-material="mode"]').selectOption('original');
  await applyFullPreset('ultra');
  // A slow stale request must not replace the most recent A/B selection or leak its maps.
  const lifecycleIdle=()=>{const s=window.__TIDELAND.developmentTextureLifecycleForTest();return !s.active&&s.requests===0&&s.cache.entries===0&&s.cache.references===0&&s.cache.pendingLoads===0&&s.cache.liveTextures===0&&s.cache.createdTextures===s.cache.disposedTextures&&s.sceneMaterialReferences===0;};
  // Serialize the predicate because Playwright evaluates it in the browser, not Node.
  const waitForLifecycleIdle=async label=>{try{await page.waitForFunction(lifecycleIdle,undefined,{timeout:30000,polling:200});}catch(error){console.error('CANDIDATE LIFECYCLE TIMEOUT',label,JSON.stringify(await page.evaluate(()=>window.__TIDELAND.developmentTextureLifecycleForTest())));throw error;}const snapshot=await page.evaluate(()=>window.__TIDELAND.developmentTextureLifecycleForTest());console.log('CANDIDATE LIFECYCLE',label,JSON.stringify(snapshot));return snapshot;};
  const beforeRapidSwitch=await waitForLifecycleIdle('before rapid switch');
  await page.route('**/rock-01/*.webp',async route=>{await new Promise(resolve=>setTimeout(resolve,900));await continueIfPending(route);});
  await page.locator('[data-development-material="id"]').selectOption('rock-01');await page.locator('[data-development-material="quality"]').selectOption('512');await page.locator('[data-development-material="mode"]').selectOption('candidate');
  await page.locator('[data-development-material="id"]').selectOption('ground-085');await page.locator('[data-development-material="quality"]').selectOption('1024');
  await page.waitForFunction(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.candidateLoaded&&s.material==='ground-085'&&s.resolution===1024;},undefined,{timeout:30000});await page.waitForTimeout(1300);
  pass('rapid variant switching keeps only the last async candidate selected',await page.evaluate(()=>{const s=window.__TIDELAND.developmentMaterialStats();return s.material==='ground-085'&&s.resolution===1024&&s.candidateTextureCount===3;}));
  await page.locator('[data-development-material="mode"]').selectOption('original');await page.waitForFunction(()=>!window.__TIDELAND.developmentMaterialStats().candidateLoaded,undefined,{timeout:10000});await page.waitForTimeout(250);
  const afterRapidSwitch=await waitForLifecycleIdle('after rapid switch');
  pass('superseded async maps and current candidate maps release after returning to Original',afterRapidSwitch.cache.createdTextures>beforeRapidSwitch.cache.createdTextures&&afterRapidSwitch.cache.createdTextures-beforeRapidSwitch.cache.createdTextures===afterRapidSwitch.cache.disposedTextures-beforeRapidSwitch.cache.disposedTextures&&afterRapidSwitch.sceneMaterialReferences===0);
  console.log('RENDERER TEXTURE COUNT (includes non-candidate render targets)',beforeRapidSwitch.rendererTextures,afterRapidSwitch.rendererTextures);
  await page.unroute('**/rock-01/*.webp');
  // Reset during an outstanding request invalidates its token; a late completion must be disposed.
  await selectLighting('candidate');await selectShadow('candidate');
  await page.route('**/rock-01/*.webp',async route=>{await new Promise(resolve=>setTimeout(resolve,1200));await continueIfPending(route);});
  await page.locator('[data-development-material="id"]').selectOption('rock-01');await page.locator('[data-development-material="quality"]').selectOption('512');await page.locator('[data-development-material="mode"]').selectOption('candidate');
  await click('[data-development-action="reset"]');await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});await page.waitForFunction(()=>window.__TIDELAND.developmentIsland().active,undefined,{timeout:360000});await page.waitForTimeout(1600);
  pass('reset during an asynchronous texture load invalidates and releases the late candidate',await page.evaluate(()=>window.__TIDELAND.developmentIsland().active&&!window.__TIDELAND.developmentMaterialStats().candidateLoaded&&window.__TIDELAND.developmentMaterialStats().candidateTextureCount===0));await page.unroute('**/rock-01/*.webp');
  await waitForLifecycleIdle('after reset with stale request');
  pass('reset restores the Original lighting profile and selector',await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().light.profile==='original'&&window.__TIDELAND.renderingSnapshotForTest().light.appliedProfile==='original')&&await lightingSelect.inputValue()==='original');
  pass('reset restores Original shadow profile and offsets',await page.evaluate(()=>{const s=window.__TIDELAND.renderingSnapshotForTest().shadow;return s.profile==='original'&&s.bias===-.00016&&s.normalBias===.055;})&&await shadowSelect.inputValue()==='original');
  // Failed map loads leave the original preview visible and release partial acquisitions.
  expectTextureFailure=true;await page.route('**/assets/development-island/materials/rock-01/albedo-512.webp',route=>route.abort());
  await page.locator('[data-development-material="id"]').selectOption('rock-01');await page.locator('[data-development-material="quality"]').selectOption('512');await page.locator('[data-development-material="mode"]').selectOption('candidate');
  await page.waitForFunction(()=>!window.__TIDELAND.developmentMaterialStats().candidateLoaded&&document.querySelector('[data-development-material-status]')?.textContent?.includes('failed'),undefined,{timeout:15000});
  pass('failed texture request falls back to original without retaining candidate maps',await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats().candidateTextureCount===0));pass('fallback test observed only its intentional failed albedo request',observedTextureFailure);await page.waitForTimeout(150);expectTextureFailure=false;await page.unrouteAll();
  await waitForLifecycleIdle('after failed request');
  const paletteReturn=await page.evaluate(()=>({position:{...window.__TIDELAND.sim().state.player.position},camera:window.__TIDELAND.cameraState().world}));const configuredMaterialCount=await page.locator('[data-development-material="id"] option').count();await click('[data-action="developmentMaterialPalette"]');
  await page.waitForFunction(expectedCount=>{const s=window.__TIDELAND.developmentMaterialPaletteForTest(),count=s.approvedIds.length;return count===expectedCount&&s.active&&s.ids.length===count&&s.sampleStats.visibleCandidates.length===count&&s.vegetation.assets>0&&s.uploads.length===count&&s.uploads.every(set=>set.albedo.uploaded&&set.normal.uploaded&&set.roughness.uploaded);},configuredMaterialCount,{timeout:90000,polling:200});
  const palette=await page.evaluate(()=>window.__TIDELAND.developmentMaterialPaletteForTest()),paletteIds=palette.approvedIds,paletteCount=paletteIds.length,galleryCameraDelta=palette.sampleStats.gallery?await page.evaluate(view=>{const camera=window.__TIDELAND.cameraState().world.position;return Math.hypot(camera[0]-view.camera.x,camera[1]-view.camera.y,camera[2]-view.camera.z);},palette.sampleStats.gallery):Infinity,materialFixtures=await page.evaluate(()=>window.__TIDELAND.developmentMaterialStats().fixtures.filter(fixture=>fixture.visible&&fixture.mode==='candidate'));console.log('MATERIAL FAMILY REVIEW SUMMARY',JSON.stringify({candidateCount:paletteCount,ids:palette.ids,visible:palette.sampleStats.visibleCandidates,vegetation:palette.vegetation,memoryEstimateBytes:palette.memoryEstimateBytes,gallery:palette.sampleStats.gallery,galleryCameraDelta,fixtureNdc:materialFixtures.map(({id,ndc})=>({id,ndc})),uploadCount:palette.uploads.length,allUploaded:palette.uploads.every(set=>set.albedo.uploaded&&set.normal.uploaded&&set.roughness.uploaded)}));pass(`reversible material gallery renders every one of ${paletteCount} approved surface candidates and enables vegetation candidates together`,palette.ids.join(',')===paletteIds.join(',')&&palette.sampleStats.visibleCandidates.join(',')===paletteIds.slice().sort().join(',')&&palette.vegetation.assets>=1&&palette.vegetation.instances>0&&palette.vegetation.triangles>0&&palette.uploads.length===paletteCount&&palette.uploads.every(set=>set.albedo.uploaded&&set.normal.uploaded&&set.roughness.uploaded));pass('all approved material samples remain inside the focused camera view',materialFixtures.length===paletteCount&&materialFixtures.every(fixture=>Math.abs(fixture.ndc[0])<1&&Math.abs(fixture.ndc[1])<1&&fixture.ndc[2]>=-1&&fixture.ndc[2]<=1));pass('complete material gallery stays within 350 MiB estimated decoded-map memory and camera focus remains within 20 cm',palette.memoryEstimateBytes>0&&palette.memoryEstimateBytes<350*1024*1024&&galleryCameraDelta<.2);await capture('material-family-review-all-candidates');
  await click('[data-action="developmentMaterialPalette"]');await page.waitForFunction(()=>!window.__TIDELAND.developmentMaterialPaletteForTest().active,undefined,{timeout:15000});await waitForLifecycleIdle('after material-family review');pass('hiding the family review restores original sample locations, player camera and procedural materials',await page.evaluate(before=>{const s=window.__TIDELAND.developmentMaterialPaletteForTest(),position=window.__TIDELAND.sim().state.player.position,camera=window.__TIDELAND.cameraState().world;return s.sampleStats.visibleCandidates.length===0&&s.vegetation.assets===0&&s.cache.entries===0&&s.cache.references===0&&s.cache.liveTextures===0&&Math.hypot(position.x-before.position.x,position.y-before.position.y,position.z-before.position.z)<1e-5&&Math.max(...before.camera.position.map((value,index)=>Math.abs(value-camera.position[index])))<1e-5;},paletteReturn));
  }
  pass('manual save remains blocked with an ordinary slot active',await page.evaluate(()=>window.__TIDELAND.save()===false));
  pass('saves and settings are byte-for-byte unchanged during testing',await page.evaluate(baseline=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===baseline,baseline));
  if(materialScope||worldScope)await capture('07-low-preset-and-controls');
  // Rendering-only also verifies active candidates are cleared by a real fixture reset.
  if(renderingScope&&!materialScope){await selectLighting('candidate');await selectShadow('candidate');await aoSelect.selectOption('candidate');await colorSelect.selectOption('candidate');await atmosphereSelect.selectOption('candidate');await waterSelect.selectOption('candidate');}

  await click('[data-development-action="reset"]');
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  await page.waitForFunction(()=>window.__TIDELAND.developmentIsland().active&&window.__TIDELAND.sim().state.structures.filter(item=>item.id.startsWith('development-island-fixture-')).length===6,undefined,{timeout:360000});
  pass('reset rebuilds the isolated fixture and its construction pieces',true);
  pass('reset restores both Original rendering profiles',await page.evaluate(()=>{const s=window.__TIDELAND.renderingSnapshotForTest();return s.light.profile==='original'&&s.light.appliedProfile==='original'&&s.shadow.profile==='original'&&s.shadow.bias===-.00016&&s.shadow.normalBias===.055;})&&await lightingSelect.inputValue()==='original'&&await shadowSelect.inputValue()==='original');
  pass('reset restores Original atmosphere and water profiles',await page.evaluate(()=>{const s=window.__TIDELAND.renderingSnapshotForTest();return s.atmosphere.profile==='original'&&s.atmosphere.appliedProfile==='original'&&s.water.profile==='original'&&s.water.appliedProfile==='original';})&&await atmosphereSelect.inputValue()==='original'&&await waterSelect.inputValue()==='original');
  pass('reset restores both Original post profiles',await page.evaluate(()=>{const p=window.__TIDELAND.renderingSnapshotForTest().postFX;return p.aoProfile==='original'&&p.colorProfile==='original';})&&await aoSelect.inputValue()==='original'&&await colorSelect.inputValue()==='original');
  pass('Development Island reset restores ACES and the AgX selector',await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().color.tonemapper==='aces')&&await page.locator('[data-development-tone-mapping]').inputValue()==='aces');
  pass('existing save slot and settings remain unchanged after reset',await page.evaluate(baseline=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===baseline,baseline));
  await page.reload();await page.waitForFunction(()=>window.__TIDELAND,undefined,{timeout:360000});await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  pass('safe exit reload returns to menu without writes to the original slot',await page.evaluate(()=>window.__TIDELAND.getScreen()==='menu')&&await page.evaluate(baseline=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===baseline,baseline));
  pass('ordinary menu refuses experimental atmosphere and water',await page.evaluate(()=>window.__TIDELAND.developmentAtmosphereProfileForTest('atmosphere','candidate')===false&&window.__TIDELAND.developmentAtmosphereProfileForTest('water','candidate')===false&&window.__TIDELAND.renderingSnapshotForTest().atmosphere.profile==='original'&&window.__TIDELAND.renderingSnapshotForTest().water.profile==='original'));
  pass('ordinary menu refuses candidate post profiles',await page.evaluate(()=>window.__TIDELAND.developmentPostProfileForTest('ao','candidate')===false&&window.__TIDELAND.developmentPostProfileForTest('color','candidate')===false&&window.__TIDELAND.renderingSnapshotForTest().postFX.aoProfile==='original'&&window.__TIDELAND.renderingSnapshotForTest().postFX.colorProfile==='original'));
  pass('ordinary menu after exit cannot enable candidate lighting or shadows',await page.evaluate(()=>window.__TIDELAND.developmentLightingForTest('candidate')===false&&window.__TIDELAND.developmentShadowForTest('candidate')===false&&window.__TIDELAND.renderingSnapshotForTest().light.profile==='original'&&window.__TIDELAND.renderingSnapshotForTest().shadow.profile==='original'));
  pass('settings storage remains byte-for-byte identical',await page.evaluate(({baseline,settingKey})=>{const now=Object.fromEntries(Object.entries(localStorage).sort());return JSON.stringify(now)===baseline&&(settingKey===null||Object.hasOwn(now,settingKey));},{baseline,settingKey}));
  assert.equal(errors.length,0,`browser console/page errors:\n${errors.join('\n')}`);console.log('PASS no browser console/page errors');
  assert.ok(captureNames.length>0,`No captures generated for ${scope}`);
  const columns=4,tileWidth=480,tileHeight=270,labelHeight=34,rows=Math.ceil(captureNames.length/columns),layers=[];
  for(const [index,name] of captureNames.entries()){const left=(index%columns)*tileWidth,top=Math.floor(index/columns)*(tileHeight+labelHeight),image=await sharp(`${screenshotDir}/${name}.png`).resize(tileWidth,tileHeight,{fit:'cover'}).png().toBuffer(),label=Buffer.from(`<svg width="${tileWidth}" height="${labelHeight}"><rect width="100%" height="100%" fill="#101913"/><text x="12" y="23" fill="#e2e8d8" font-family="Arial,sans-serif" font-size="15">${name}</text></svg>`);layers.push({input:image,left,top},{input:label,left,top:top+tileHeight});}
  await sharp({create:{width:columns*tileWidth,height:rows*(tileHeight+labelHeight),channels:3,background:'#080d0a'}}).composite(layers).png().toFile(`${screenshotDir}/contact-sheet.png`);
  await writeFile(`${screenshotDir}/capture-manifest.json`,JSON.stringify({complete:true,scope,capturedAt:new Date().toISOString(),build:captureStates[0]?.state.build??null,device:deviceInfo,viewport:'1920x1080',conditions:'Observed pre-capture renderer state; matched material A/B uses fixed render settings; 18/19 use actual full presets. Renderer counters are instantaneous snapshots, not whole-frame aggregate or GPU timing.',captures:captureNames,captureStates},null,2));
  await writeFile(`${screenshotDir}/material-performance.json`,JSON.stringify({device:deviceInfo,records:performanceRecords},null,2));
  console.log(`Screenshots and material performance snapshots: ${screenshotDir}`);
}catch(error){console.error('BROWSER QA ERRORS',errors);await mkdir(screenshotDir,{recursive:true});await writeFile(`${screenshotDir}/partial-capture-manifest.json`,JSON.stringify({complete:false,scope,error:String(error),captures:captureNames,captureStates},null,2));throw error;}finally{await browser.close();}
