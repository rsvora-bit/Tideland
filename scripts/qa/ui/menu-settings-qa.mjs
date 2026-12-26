import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const url=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173';
const executablePath=process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const headed=process.env.TIDELAND_QA_HEADED==='1';
const browser=await chromium.launch({headless:!headed,executablePath,args:headed?['--enable-webgl']:['--enable-webgl','--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'swiftshader'}`]});
const context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage(),errors=[];
page.setDefaultTimeout(180000);
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
const pass=(label,condition)=>{assert.ok(condition,label);console.log('PASS',label);};
const waitForMenu=async()=>{await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.tide-ui')?.dataset.screen==='menu');};
const menuRenderState=()=>page.evaluate(()=>{const canvas=document.querySelector('#game-canvas'),rect=canvas.getBoundingClientRect(),style=getComputedStyle(canvas);return{screen:window.__TIDELAND.getScreen(),uiScreen:document.querySelector('.tide-ui').dataset.screen,width:canvas.width,height:canvas.height,rect:[rect.width,rect.height],display:style.display,visibility:style.visibility,opacity:Number(style.opacity),drawCalls:window.__TIDELAND.stats().drawCalls,triangles:window.__TIDELAND.stats().triangles};});
try{
  await page.goto(url);await page.waitForFunction(()=>window.__TIDELAND);await page.locator('.loading-screen').waitFor({state:'hidden'});await waitForMenu();
  await page.waitForFunction(()=>window.__TIDELAND.stats().drawCalls>0&&window.__TIDELAND.stats().triangles>0);
  const coastCamera=await page.evaluate(()=>window.__TIDELAND.cameraState().world.position);
  const startup=await menuRenderState();
  pass('Startup main menu has a visible, live rendered world',startup.screen==='menu'&&startup.uiScreen==='menu'&&startup.width>0&&startup.height>0&&startup.rect[0]>0&&startup.rect[1]>0&&startup.display!=='none'&&startup.visibility==='visible'&&startup.opacity>0&&startup.drawCalls>0&&startup.triangles>0);

  await page.locator('[data-action="settings"]').filter({visible:true}).click();await page.locator('[data-settings-tab="gameplay"]').waitFor();
  const readToggleLabels=()=>page.locator('.settings-page.active .toggle-options button').evaluateAll(buttons=>buttons.map(button=>({name:button.dataset.toggle,value:button.dataset.value,text:button.innerText.trim(),visible:!!(button.offsetWidth||button.offsetHeight||button.getClientRects().length)})));
  const english=await readToggleLabels();
  pass('English Settings visibly label both ON and OFF for every gameplay toggle',english.length>0&&english.every(button=>button.visible&&['ON','OFF'].includes(button.text)));
  await page.locator('[data-language="cs"]').click();
  const czech=await readToggleLabels();
  pass('Czech Settings visibly label both states for every gameplay toggle',czech.length===english.length&&czech.every(button=>button.visible&&['ZAPNUTO','VYPNUTO'].includes(button.text)));

  const compassOff=page.locator('[data-toggle="showCompass"][data-value="false"]');
  await compassOff.click();
  pass('Toggle state and settings persistence update immediately',await compassOff.getAttribute('aria-pressed')==='true'&&await page.evaluate(()=>JSON.parse(localStorage.getItem('tideland:settings:v1'))?.showCompass===false));
  const backdrop=page.locator('[data-setting-select="menuBackdrop"]');await backdrop.selectOption('forest');
  pass('Menu background selection is saved immediately',await page.evaluate(()=>JSON.parse(localStorage.getItem('tideland:settings:v1'))?.menuBackdrop==='forest'));
  const motionOff=page.locator('[data-toggle="menuMotion"][data-value="false"]');await motionOff.click();
  pass('Menu background motion toggle is saved immediately',await motionOff.getAttribute('aria-pressed')==='true'&&await page.evaluate(()=>JSON.parse(localStorage.getItem('tideland:settings:v1'))?.menuMotion===false));
  await page.locator('[data-settings-tab="graphics"]').click();
  const materialControls=await page.locator('[data-graphics-setting]').evaluateAll(selects=>Object.fromEntries(selects.map(select=>[select.dataset.graphicsSetting,select.value])));
  pass('Graphics Settings expose independent texture resolution, filtering, model quality and vegetation distance',Object.keys(materialControls).sort().join(',')==='modelQuality,textureFiltering,textureQuality,vegetationDistance'&&materialControls.vegetationDistance==='high'&&materialControls.textureQuality==='2048'&&materialControls.textureFiltering==='8'&&materialControls.modelQuality==='high');
  await page.locator('[data-preset="low"]').click();
  const lowPreset=await page.evaluate(()=>{const value=JSON.parse(localStorage.getItem('tideland:settings:v1'));return{water:value.waterQuality,weather:value.weatherEffectsQuality,texture:value.textureQuality,filter:value.textureFiltering,model:value.modelQuality,scale:value.renderScale};});
  pass('LOW preset selects genuinely reduced water and weather effects',lowPreset.water==='low'&&lowPreset.weather==='low');
  pass('LOW preset selects 512 px textures, 2× filtering and low model quality independently of render scale',lowPreset.texture===512&&lowPreset.filter===2&&lowPreset.model==='low'&&lowPreset.scale===.7);
  for(const [preset,texture,filter,model] of [['medium',1024,4,'medium'],['high',2048,8,'high'],['ultra',2048,16,'ultra']]){
    await page.locator(`[data-preset="${preset}"]`).click();
    const mapped=await page.evaluate(()=>{const value=JSON.parse(localStorage.getItem('tideland:settings:v1'));return{texture:value.textureQuality,filter:value.textureFiltering,model:value.modelQuality};});
    pass(`${preset.toUpperCase()} preset maps to its independent material and model settings`,mapped.texture===texture&&mapped.filter===filter&&mapped.model===model);
  }
  await page.locator('[data-graphics-setting="textureQuality"]').selectOption('512');
  await page.locator('[data-graphics-setting="textureFiltering"]').selectOption('4');
  await page.locator('[data-graphics-setting="modelQuality"]').selectOption('high');
  const customMaterials=await page.evaluate(()=>{const value=JSON.parse(localStorage.getItem('tideland:settings:v1'));return{texture:value.textureQuality,filter:value.textureFiltering,model:value.modelQuality,preset:document.querySelector('[data-preset-state]').textContent.trim()};});
  pass('Material and model controls persist independent custom values',customMaterials.texture===512&&customMaterials.filter===4&&customMaterials.model==='high'&&customMaterials.preset==='VLASTNÍ');
  const foliageDistance=page.locator('input[data-setting="foliageDistance"]');
  await foliageDistance.evaluate(input=>{input.value='1.35';input.dispatchEvent(new Event('input',{bubbles:true}));});
  const foliage=await page.evaluate(()=>({value:JSON.parse(localStorage.getItem('tideland:settings:v1'))?.foliageDistance,live:window.__TIDELAND.cameraState().settings.foliageDistance,label:document.querySelector('[data-setting-value="foliageDistance"]')?.textContent,preset:document.querySelector('[data-preset-state]')?.textContent.trim()}));
  pass('Foliage draw distance visibly updates, applies immediately and persists as a custom preset',foliage.value===1.35&&foliage.live===1.35&&foliage.label==='135%'&&foliage.preset==='VLASTNÍ');
  const levels=[];for(const level of ['low','medium','high','ultra']){await page.locator('[data-graphics-setting="vegetationDistance"]').selectOption(level);levels.push(await page.evaluate(()=>({saved:JSON.parse(localStorage.getItem('tideland:settings:v1'))?.vegetationDistance,live:window.__TIDELAND.vegetationForTest()})));}
  pass('Vegetation Distance is saved and every level draws grass, herbs and bushes further',levels.map(l=>l.saved).join()==='low,medium,high,ultra'&&levels.every((l,i)=>l.live.distance===l.saved&&(!i||['cover','meadow','shrubs'].every(k=>l.live.reach[k]>levels[i-1].live.reach[k]))));
  await page.locator('[data-effect-quality="waterQuality"][data-value="high"]').click();
  await page.locator('[data-effect-quality="weatherEffectsQuality"][data-value="medium"]').click();
  const independent=await page.evaluate(()=>{const value=JSON.parse(localStorage.getItem('tideland:settings:v1'));return{water:value.waterQuality,weather:value.weatherEffectsQuality,waterSelected:document.querySelector('[data-effect-quality="waterQuality"][data-value="high"]').classList.contains('active'),weatherSelected:document.querySelector('[data-effect-quality="weatherEffectsQuality"][data-value="medium"]').classList.contains('active'),custom:document.querySelector('[data-preset-state]').textContent.trim(),activePresets:document.querySelectorAll('[data-preset].active').length};});
  pass('Water and weather effect quality can be customized independently and persist',independent.water==='high'&&independent.weather==='medium'&&independent.waterSelected&&independent.weatherSelected);
  pass('Preset row reports CUSTOM when individual values differ',independent.custom==='VLASTNÍ'&&independent.activePresets===0);
  await page.locator('[data-action="settingsBack"]').click();await waitForMenu();
  // Coast and Forest are pictures over the resting world; Highlands and Shipwreck show the live island.
  const picture=()=>page.evaluate(()=>{const veil=document.querySelector('.v19-veil');return{shown:!!veil&&!veil.hidden&&getComputedStyle(veil).visibility==='visible',image:veil?.style.backgroundImage??''};});
  await page.waitForTimeout(900);const forest=await picture();pass('Returning from Settings shows the selected forest picture',forest.shown&&forest.image.includes('forest'));
  await page.locator('[data-action="settings"]:visible').click();await page.locator('[data-settings-tab="gameplay"]').click();await page.locator('[data-setting-select="menuBackdrop"]').selectOption('highlands');await page.locator('[data-action="settingsBack"]').click();await waitForMenu();
  await page.waitForTimeout(1500);pass('A live backdrop uncovers the world',!(await picture()).shown);const forestCamera=await page.evaluate(()=>window.__TIDELAND.cameraState().world.position);
  pass('A live backdrop shows another place of the island',(await menuRenderState()).drawCalls>0&&Math.hypot(...forestCamera.map((value,index)=>value-coastCamera[index]))>8);
  await page.locator('[data-action="settings"]:visible').click();await page.locator('[data-settings-tab="gameplay"]').click();await page.locator('[data-setting-select="menuBackdrop"]').selectOption('forest');await page.locator('[data-action="settingsBack"]').click();await waitForMenu();

  await page.setViewportSize({width:1600,height:900});
  await page.waitForFunction(()=>{const canvas=document.querySelector('#game-canvas'),rect=canvas.getBoundingClientRect(),scale=window.devicePixelRatio*window.__TIDELAND.cameraState().settings.renderScale;return Math.abs(rect.width-window.innerWidth)<1&&Math.abs(rect.height-window.innerHeight)<1&&Math.abs(canvas.width-window.innerWidth*scale)<2&&Math.abs(canvas.height-window.innerHeight*scale)<2;});
  pass('Menu world remains rendered after resize',(await menuRenderState()).drawCalls>0);

  await page.locator('[data-action="new"]').click();await page.locator('.save-browser:not([hidden])').waitFor({state:'visible'});
  await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing');
  await page.keyboard.press('Escape');await page.locator('.pause-nav [data-v9="leave"]').click();await page.locator('.v9-leave [data-action="menu"]').click();await waitForMenu();
  pass('Returning to Main Menu from gameplay retains a rendered world',(await menuRenderState()).drawCalls>0);

  await page.reload();await page.waitForFunction(()=>window.__TIDELAND);await page.locator('.loading-screen').waitFor({state:'hidden'});await waitForMenu();
  const persisted=await page.evaluate(()=>({language:document.documentElement.lang,compass:window.__TIDELAND.cameraState().settings.showCompass,water:window.__TIDELAND.cameraState().settings.waterQuality,weather:window.__TIDELAND.cameraState().settings.weatherEffectsQuality,foliageDistance:window.__TIDELAND.cameraState().settings.foliageDistance,vegetationDistance:window.__TIDELAND.cameraState().settings.vegetationDistance,menuBackdrop:window.__TIDELAND.cameraState().settings.menuBackdrop,menuMotion:window.__TIDELAND.cameraState().settings.menuMotion}));
  pass('Language, graphics and menu scene Settings survive reload',persisted.language==='cs'&&persisted.compass===false&&persisted.water==='high'&&persisted.weather==='medium'&&persisted.foliageDistance===1.35&&persisted.vegetationDistance==='ultra'&&persisted.menuBackdrop==='forest'&&persisted.menuMotion===false);
  const islandEntry=page.locator('[data-action="developmentIsland"]');
  pass('Main Menu exposes a localized, enabled Development Island entry',await islandEntry.isVisible()&&!(await islandEntry.isDisabled())&&(await islandEntry.innerText()).includes('VÝVOJOVÝ OSTROV'));
  const beforeDirectEntry=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
  await islandEntry.click();
  await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='playing'&&window.__TIDELAND.developmentIsland().active,undefined,{timeout:360000});
  const directEntryState=await page.evaluate(()=>({island:window.__TIDELAND.developmentIsland(),testing:window.__TIDELAND.sim().testingMode,saveResult:window.__TIDELAND.save(),storage:JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))}));
  pass('Direct menu launch starts the fixed Development Island as an isolated Testing Mode session',directEntryState.island.id==='tideland-development-island'&&directEntryState.island.seed===731942&&directEntryState.island.environmentFlag&&directEntryState.testing&&directEntryState.saveResult===false);
  pass('Direct menu launch leaves all existing save slots and saved settings unchanged',directEntryState.storage===beforeDirectEntry);
  await page.keyboard.press('Shift+F3');
  await page.waitForFunction(()=>window.__TIDELAND.inputStateForTest().diagnosticsVisible,undefined,{timeout:10000});
  await page.locator('[data-development-action="exit"]').click();
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});await waitForMenu();
  pass('Directly launched island exits through the retained F3 control without writing saves or settings',await page.evaluate(baseline=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===baseline,beforeDirectEntry));
  assert.deepEqual(errors,[],`Browser console/page errors:\n${errors.join('\n')}`);console.log('PASS no browser console or page errors');
}finally{await context.close();await browser.close();}
