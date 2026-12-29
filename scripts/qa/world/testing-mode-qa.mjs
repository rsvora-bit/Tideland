import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const url=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173';
const executablePath=process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined);
const headed=process.env.TIDELAND_QA_HEADED==='1';
const browser=await chromium.launch({headless:!headed,executablePath,args:headed?['--enable-webgl']:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'swiftshader'}`]});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
const pixelScale=Number(process.env.TIDELAND_QA_PIXEL_SCALE||1);assert.ok(pixelScale>0&&pixelScale<=1,'TIDELAND_QA_PIXEL_SCALE must be above 0 and at most 1');
console.log('QA PIXEL SCALE',pixelScale);if(pixelScale<1)await page.addInitScript(scale=>{window.__TIDELAND_QA_PIXEL_SCALE=scale;},pixelScale);
page.setDefaultTimeout(45000);page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
const check=(name,value)=>{assert.ok(value,name);console.log('PASS',name);};
const clickControl=async selector=>{assert.equal(await page.evaluate(()=>document.pointerLockElement!==null),false,`Pointer lock would intercept the F3 control: ${selector}`);const result=await page.evaluate(selector=>{const element=document.querySelector(selector);if(!(element instanceof HTMLElement))return {hit:false,top:'missing'};element.scrollIntoView({block:'center',inline:'nearest'});const rect=element.getBoundingClientRect(),x=rect.x+rect.width/2,y=rect.y+rect.height/2,top=document.elementFromPoint(x,y);return top===element?{hit:true,x,y}:{hit:false,top:top?.outerHTML.slice(0,140)??'outside viewport'};},selector);assert.ok(result.hit,`${selector} is not the top hit target after scrolling: ${result.top}`);await page.mouse.click(result.x,result.y);};
const screenshotDir=process.env.TIDELAND_QA_SCREENSHOT_DIR;
const scope=process.env.TIDELAND_QA_SCOPE||'full';
assert.ok(['full','world','save'].includes(scope),`Unknown QA scope: ${scope}`);
const capture=async name=>{if(!screenshotDir)return;await mkdir(screenshotDir,{recursive:true});await page.screenshot({path:`${screenshotDir}/${name}.png`,animations:'disabled',timeout:180000});};
try{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  if(screenshotDir){
    await page.locator('.loading-screen').waitFor({state:'visible',timeout:60000});
    const progress=await page.locator('.loading-bar').getAttribute('aria-valuenow');
    check('live loading screen reports determinate accessible progress',progress!==null&&Number(progress)>=0&&Number(progress)<=100);
    await capture('01-loading-live');
  }
  await page.waitForFunction(()=>window.__TIDELAND,undefined,{timeout:360000});await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu'&&window.__TIDELAND.stats().drawCalls>0,undefined,{timeout:60000});
  check('Renaissance menu keeps the canvas and primary actions visible',await page.locator('.menu-screen').isVisible()&&await page.locator('[data-action="new"]').isVisible()&&await page.locator('.menu-screen [data-action="load"]').isVisible());
  await capture('02-menu-1280');
  await page.setViewportSize({width:1920,height:1080});await capture('03-menu-1920');
  await page.setViewportSize({width:760,height:560});
  await page.locator('[data-action="new"]').scrollIntoViewIfNeeded();
  check('main menu remains reachable at small window size',await page.locator('[data-action="new"]').isVisible());
  await capture('04-menu-small');
  await page.setViewportSize({width:1280,height:800});
  await page.locator('[data-action="new"]').click();
  check('new world browser exposes all five slots',await page.locator('.save-browser .save-slot-card').count()===5);
  await capture('05-save-browser-empty');
  await page.locator('[data-action="saveBrowserClose"]').click();
  check('Load stays disabled until a world is saved',await page.locator('.menu-screen [data-action="load"]').isDisabled());
  if(scope!=='save'){
  const savesBefore=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
  await page.keyboard.press('Shift+F3');
  const groups=await page.locator('.testing-control-group').evaluateAll(nodes=>nodes.map(node=>({id:node.getAttribute('data-testing-group'),title:node.querySelector('h4')?.textContent,actions:[...node.querySelectorAll('[data-test-action]')].map(button=>button.getAttribute('data-test-action'))})));
  check('F3 test controls are organized into readable developer groups',groups.map(group=>group.id).join(',')==='items,player,building,world'&&groups[0].title==='INVENTORY / PROGRESSION'&&groups[1].actions.includes('health')&&groups[2].actions.includes('build-toggle')&&groups[3].actions.includes('teleport'));
  await page.locator('[data-action="launchTestWorld"]').click();
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&document.querySelector('[data-dev="testing"]')?.getAttribute('aria-pressed')==='true',undefined,{timeout:360000});
  // Do not open and close inventory here: returning to gameplay requests pointer lock,
  // so subsequent real mouse clicks can hit the canvas instead of the F3 panel.
  if(await page.locator('.diagnostics').isVisible())await page.keyboard.press('Shift+F3');
  await capture('06-isolated-gameplay');
  // The live telemetry intentionally stops replacing panel contents while a
  // Testing Mode control has focus. Blur the launch button before reading it.
  await page.evaluate(()=>document.activeElement instanceof HTMLElement&&document.activeElement.blur());
  if(await page.locator('.diagnostics').isHidden())await page.keyboard.press('Shift+F3');
  await page.mouse.move(1,1);
  await page.waitForFunction(()=>document.querySelector('[data-telemetry-body="world"]')?.textContent?.includes('WORLD ASSET LOD'),undefined,{timeout:15000});
  const assetLod=await page.locator('[data-telemetry-body="world"]').innerText(),lodData=await page.evaluate(()=>window.__TIDELAND.worldArt()),treeLod=assetLod.match(/TREES LOD(\d+)\/(\d+)\/(\d+)/),rockLod=assetLod.match(/ROCKS LOD([012])/),shoreLod=assetLod.match(/SHORE LOD([012])/),nearbyAsset=assetLod.match(/NEARBY ASSET ([\w_-]+) \(([\d]+)m\)/),treeLods=lodData.generatedTreeModels?.lodDistribution??[],rockData=lodData.generatedRockModels,shoreData=lodData.generatedShoreModels,validAssetIds=new Set([...(lodData.generatedTreeModels?.assets??[]),...(rockData?.assets??[]),...(lodData.generatedCliffModels?.assets??[])]);
  if(!treeLod||!rockLod||!shoreLod||!nearbyAsset)console.error('WORLD ASSET LOD TELEMETRY DIAGNOSTIC',JSON.stringify({assetLod,treeLods,treeCount:lodData.generatedTreeModels?.trees,rockData,shoreData,nearbyAsset:nearbyAsset?.[0],validAssetIds:[...validAssetIds]}));
  // The text is emitted during a render frame; the QA bridge reads live data on a later task.
  // Assert each representation's semantics without requiring moving per-frame counts to match.
  check('F3 tree LOD telemetry reports a nonzero three-level instance distribution',Boolean(treeLod)&&treeLod.slice(1).map(Number).every(count=>Number.isSafeInteger(count)&&count>=0)&&treeLod.slice(1).some(count=>Number(count)>0)&&treeLods.length===3&&treeLods.every(count=>Number.isSafeInteger(count)&&count>=0)&&treeLods.reduce((sum,count)=>sum+count,0)===(lodData.generatedTreeModels?.trees??-1)&&treeLods.some(count=>count>0));
  check('F3 rock telemetry identifies the active generated rock LOD',Boolean(rockLod)&&rockData?.lod===Number(rockLod[1])&&rockData.instances>0&&rockData.batches>0);
  check('F3 shoreline telemetry identifies the active shoreline LOD',Boolean(shoreLod)&&shoreData?.lod===Number(shoreLod[1])&&shoreData.instances>0&&typeof shoreData.asset==='string'&&shoreData.asset.length>0);
  check('F3 nearest-asset telemetry reports a known asset ID and integer distance',Boolean(nearbyAsset)&&validAssetIds.has(nearbyAsset[1])&&Number.isSafeInteger(Number(nearbyAsset[2])));
  await clickControl('[data-dev="collisions"]');
  try{await page.waitForFunction(()=>window.__TIDELAND.debugForTest().collisions,undefined,{timeout:90000});}catch(error){
    console.error('COLLIDER DIAGNOSTICS',JSON.stringify(await page.evaluate(()=>({screen:window.__TIDELAND.getScreen(),locked:!!document.pointerLockElement,testing:window.__TIDELAND.sim().testingMode,debug:window.__TIDELAND.debugForTest(),stats:window.__TIDELAND.stats()}))));
    await capture('collider-failure');throw error;
  }check('F3 renders the live Rapier collider wireframe',await page.evaluate(()=>window.__TIDELAND.debugForTest().collisions));await clickControl('[data-dev="collisions"]');
  await clickControl('[data-dev="worldBounds"]');await page.waitForFunction(()=>window.__TIDELAND.debugForTest().worldBounds);const proxyDebug=await page.evaluate(()=>window.__TIDELAND.debugForTest());check('F3 renders tree, rock, landmark, station and building proxy bounds',proxyDebug.worldBounds&&proxyDebug.worldBoundsBoxCount>proxyDebug.environmentColliderCount);await clickControl('[data-dev="worldBounds"]');
  await clickControl('[data-dev="grounding"]');await page.waitForFunction(()=>window.__TIDELAND.debugForTest().grounding);check('F3 exposes a working terrain grounding overlay',await page.evaluate(()=>window.__TIDELAND.debugForTest().grounding));await clickControl('[data-dev="grounding"]');check('terrain grounding overlay can be disabled after inspection',await page.locator('[data-dev="grounding"]').getAttribute('aria-pressed')==='false');
  await clickControl('[data-dev="lod"]');await page.waitForFunction(()=>window.__TIDELAND.debugForTest().lod);const activeLodDebug=await page.evaluate(()=>window.__TIDELAND.debugForTest());check('F3 shows nearby active LOD bounds and can disable the overlay',activeLodDebug.lod&&activeLodDebug.lodAssetCount>0);await clickControl('[data-dev="lod"]');check('active LOD overlay returns to off state',await page.locator('[data-dev="lod"]').getAttribute('aria-pressed')==='false');
  check('isolated test world starts with save lock',await page.locator('[data-testing-status]').innerText()==='SAVES LOCKED');
  check('real item catalog and current POI list populate',await page.locator('[data-test-item] option').count()>40&&await page.locator('[data-test-poi] option').count()>=5);
  check('Testing Mode exposes representative tree, rock and shipwreck targets',await page.locator('[data-test-poi] option[value="asset:tree"]').count()===1&&await page.locator('[data-test-poi] option[value="asset:rock"]').count()===1&&await page.locator('[data-test-poi] option[value="asset:shipwreck"]').count()===1);
  for(const [asset,target] of [['tree',()=>page.evaluate(()=>window.__TIDELAND.nodes().find(node=>node.kind==='tree')?.position)],['rock',()=>page.evaluate(()=>window.__TIDELAND.worldArt().outcropInstances[0]?.position)],['shipwreck',()=>page.evaluate(()=>window.__TIDELAND.landmarks().find(poi=>poi.kind===5)?.position)]]){
    const position=await target();assert.ok(position,`${asset} sample exists`);await page.locator('[data-test-poi]').selectOption(`asset:${asset}`);await clickControl('[data-test-action="teleport"]');
    const player=await page.evaluate(()=>window.__TIDELAND.sim().state.player.position),distance=Math.hypot(player.x-position.x,player.z-position.z);
    const maxDistance=asset==='shipwreck'?9.5:7.5;
    check(`asset teleport places the player beside the representative ${asset}`,distance>2.5&&distance<maxDistance&&Math.abs(player.y)<100);
  }
  const cycleButtons=['rock','tree','shipwreck','station','prop'].map(kind=>`[data-dev=\"cycleAsset:${kind}\"]`);check('F3 exposes next-object QA navigation for rocks, trees, shipwrecks and stations',await Promise.all(cycleButtons.map(selector=>page.locator(selector).count())).then(counts=>counts.every(count=>count===1)));
  const firstRock=await page.evaluate(()=>window.__TIDELAND.sim().state.player.position);await clickControl('[data-dev=\"cycleAsset:rock\"]');const rockOne=await page.evaluate(()=>window.__TIDELAND.sim().state.player.position);await clickControl('[data-dev=\"cycleAsset:rock\"]');const rockTwo=await page.evaluate(()=>window.__TIDELAND.sim().state.player.position);check('NEXT ROCK advances through distinct deterministic outcrop instances',Math.hypot(rockOne.x-rockTwo.x,rockOne.z-rockTwo.z)>2&&Math.hypot(firstRock.x-rockOne.x,firstRock.z-rockOne.z)>1);
  const firstTree=await page.evaluate(()=>window.__TIDELAND.sim().state.player.position);await clickControl('[data-dev=\"cycleAsset:tree\"]');const treeOne=await page.evaluate(()=>window.__TIDELAND.sim().state.player.position);await clickControl('[data-dev=\"cycleAsset:tree\"]');const treeTwo=await page.evaluate(()=>window.__TIDELAND.sim().state.player.position);check('NEXT TREE advances through distinct harvestable tree instances',Math.hypot(treeOne.x-treeTwo.x,treeOne.z-treeTwo.z)>2&&Math.hypot(firstTree.x-treeOne.x,firstTree.z-treeOne.z)>1);
  for(const kind of ['shipwreck','station','prop'])await clickControl(`[data-dev=\"cycleAsset:${kind}\"]`);check('NEXT SHIPWRECK, NEXT STATION and NEXT MAJOR PROP safely cycle available targets',true);
  await page.locator('[data-test-item]').selectOption('fieldShotgun');await clickControl('[data-test-action="weapon-kit"]');
  const weaponState=await page.evaluate(()=>({slot:window.__TIDELAND.sim().state.inventory[0],ammo:window.__TIDELAND.sim().count('shotgunShells')}));check('weapon kit equips real shotgun and supplies ammunition',weaponState.slot?.itemId==='fieldShotgun'&&weaponState.ammo>=32);
  await page.keyboard.press('F4');await page.locator('.development-material-dock').waitFor({state:'visible'});
  for(const viewport of [{width:1280,height:720},{width:1920,height:1080}]){
    await page.setViewportSize(viewport);await page.waitForTimeout(100);
    const layout=await page.evaluate(()=>{const dock=document.querySelector('.development-material-dock'),geometryStatus=dock?.querySelector('[data-development-geometry-status]'),vegetationStatus=dock?.querySelector('[data-development-vegetation-status]'),diversity=dock?.querySelector('.development-diversity-tools'),diversityStatus=dock?.querySelector('[data-development-diversity-status]'),materialTools=dock?.querySelector('.development-material-tools');if(!dock||!geometryStatus||!vegetationStatus||!diversity||!diversityStatus||!materialTools)return null;const rect=(element)=>element.getBoundingClientRect(),d=rect(dock),g=rect(geometryStatus),vs=rect(vegetationStatus),dv=rect(diversity),ds=rect(diversityStatus),mt=rect(materialTools);return{dock:{left:d.left,top:d.top,right:d.right,bottom:d.bottom},viewport:{width:innerWidth,height:innerHeight},geometryStatusBottom:g.bottom,vegetation:{statusTop:vs.top,statusBottom:vs.bottom,statusWidth:vs.width,statusScrollWidth:vegetationStatus.scrollWidth},diversity:{labelTop:dv.top,labelBottom:dv.bottom,statusTop:ds.top,statusBottom:ds.bottom,statusWidth:ds.width,statusScrollWidth:diversityStatus.scrollWidth},materialToolsTop:mt.top};});
    const suffix=`${viewport.width}x${viewport.height}`;console.log(`F4 ${suffix} LAYOUT`,JSON.stringify(layout));await capture(`f4-layout-${suffix}`);check(`F4 ${suffix}: vegetation and diversity statuses have separate readable rows`,!!layout&&layout.dock.left>=0&&layout.dock.top>=0&&layout.dock.right<=viewport.width&&layout.dock.bottom<=viewport.height&&layout.vegetation.statusTop>=layout.geometryStatusBottom&&layout.vegetation.statusBottom<=layout.diversity.labelTop&&layout.diversity.statusTop>=layout.diversity.labelBottom&&layout.diversity.statusBottom<=layout.materialToolsTop+1&&layout.vegetation.statusScrollWidth<=layout.vegetation.statusWidth+1&&layout.diversity.statusScrollWidth<=layout.diversity.statusWidth+1);
  }
  await page.setViewportSize({width:800,height:800});const f3Layout=await page.evaluate(()=>{const dock=document.querySelector('.development-material-dock'),panel=document.querySelector('.diagnostics.telemetry-panel');if(!dock||!panel)return null;const d=dock.getBoundingClientRect(),p=panel.getBoundingClientRect(),style=getComputedStyle(dock);return{viewport:{width:innerWidth,height:innerHeight,scrollY},media:matchMedia('(max-width: 960px)').matches,dockVisible:!dock.hidden,dock:{top:d.top,bottom:d.bottom,left:d.left,right:d.right,position:style.position,inset:style.inset,maxHeight:style.maxHeight},panel:{top:p.top,bottom:p.bottom,left:p.left,right:p.right,zoom:getComputedStyle(panel).zoom},height:innerHeight};});console.log('NARROW F3 DOCK LAYOUT',JSON.stringify(f3Layout));check('narrow F3 material dock sits below the scrollable diagnostics panel without covering its controls',!!f3Layout?.dockVisible&&f3Layout.dock.top>=f3Layout.panel.bottom&&f3Layout.dock.bottom<=f3Layout.height);
  await clickControl('[data-test-action="unlock"]');check('all current research unlocks in test state',await page.evaluate(()=>window.__TIDELAND.sim().state.progression.tech.unlocked.length===16 && new Set(window.__TIDELAND.sim().state.progression.tech.unlocked).size===16));
  await page.keyboard.press('F4');await page.locator('.development-material-dock').waitFor({state:'hidden'});
  await page.setViewportSize({width:1280,height:800});
  const stationsBefore=await page.evaluate(()=>window.__TIDELAND.sim().state.progression.stations.length);await page.locator('[data-test-station]').selectOption('storage');await clickControl('[data-test-action="station"]');
  check('real storage station spawns through gameplay station renderer',await page.evaluate(n=>window.__TIDELAND.sim().state.progression.stations.length===n+1,stationsBefore));
  await page.locator('[data-test-weather]').selectOption('storm');await clickControl('[data-test-action="weather"]');check('storm preset changes real weather state',await page.evaluate(()=>window.__TIDELAND.sim().state.progression.weather.kind==='storm'));check('storm exposure test is in active gameplay',await page.evaluate(()=>window.__TIDELAND.getScreen()==='playing'));
  // The actual gameplay weather preset deliberately ramps in over several game seconds.
  // SwiftShader can render fewer than one frame per wall second, so leave gameplay active
  // but settle the QA weather state before checking the unchanged live HUD threshold.
  await page.evaluate(()=>window.__TIDELAND.setWeatherForTest('storm',true));check('storm exposure fixture starts from settled rainfall',await page.evaluate(()=>{const weather=window.__TIDELAND.sim().state.progression.weather;return weather.rain===1&&weather.storm===1;}));
  const wetStart=await page.evaluate(()=>({elapsed:window.__TIDELAND.sim().state.elapsed,weather:{...window.__TIDELAND.sim().state.progression.weather}}));try{await page.waitForFunction(()=>{const pill=document.querySelector('.status-pill.wet');return pill&&!pill.hidden&&Number(pill.querySelector('.status-value')?.textContent?.replace('%',''))>20;},undefined,{timeout:120000,polling:250});}catch(error){console.error('WETNESS DIAGNOSTICS',JSON.stringify({start:wetStart,end:await page.evaluate(()=>({screen:window.__TIDELAND.getScreen(),elapsed:window.__TIDELAND.sim().state.elapsed,weather:{...window.__TIDELAND.sim().state.progression.weather},hud:document.querySelector('.status-pill.wet')?.outerHTML,stats:window.__TIDELAND.stats()}))}));await capture('08-wetness-failure');throw error;}check('rain exposure intensity appears in the live survival HUD',true);await capture('08-storm');
  const toxicPoi=await page.evaluate(()=>window.__TIDELAND.landmarks().find(poi=>poi.kind===1)?.id??null);check('existing contaminated POI is available for hazard QA',Boolean(toxicPoi));if(toxicPoi){await page.locator('[data-test-poi]').selectOption(toxicPoi);await clickControl('[data-test-action="teleport"]');await page.waitForFunction(()=>{const pill=document.querySelector('.status-pill.toxic');return pill&&!pill.hidden;},undefined,{timeout:60000});check('toxic relay exposure appears in the live survival HUD',true);}
  const saveResult=await page.evaluate(()=>window.__TIDELAND.save()),savesAfter=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
  check('save attempt is rejected and existing browser saves stay byte-for-byte unchanged',saveResult===false&&savesAfter===savesBefore);
  await clickControl('[data-dev="testing"]');check('disabling mode keeps session save lock',await page.locator('[data-testing-status]').innerText()==='SAVES LOCKED'&&await page.evaluate(()=>window.__TIDELAND.save())===false);
  // Inventory is captured independently in Save QA as well. Perform this transition
  // only after the final mouse-based F3 assertion.
  await page.evaluate(()=>document.activeElement instanceof HTMLElement&&document.activeElement.blur());
  if(await page.locator('.diagnostics').isVisible())await page.keyboard.press('Shift+F3');
  await page.keyboard.press('Tab');
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='inventory',undefined,{timeout:60000});
  check('isolated inventory retains all backpack, belt and equipment slots',await page.locator('.inventory-backpack .item-slot').count()===24&&await page.locator('.inventory-belt .item-slot').count()===6&&await page.locator('.equipment-slots .equipment-slot').count()===5);
  await capture('07-isolated-inventory');
  }
  if(scope!=='world'){
  // Exercise an actual normal save slot, not only the isolated test world
  // (whose null active slot previously hid the beforeunload bypass).
  if(scope==='full'){
    await page.reload();await page.waitForFunction(()=>window.__TIDELAND,undefined,{timeout:360000});
    await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  }
  await page.locator('.menu-screen [data-action="new"]').click();
  await page.locator('#world-seed').fill('731942');
  await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout:360000});
  const readSlots=()=>page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.includes(':slot:')).sort())));
  const initialSlots=await readSlots();
  await capture('06-gameplay');
  check('HUD has six quick slots and four survival stats',await page.locator('.hud-renaissance .hotbar .item-slot').count()===6&&await page.locator('.hud-renaissance .vitals .vital:not([hidden])').count()===4);
  await page.keyboard.press('Tab');
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='inventory',undefined,{timeout:30000});
  check('Inventory keeps 24 backpack slots, six belt slots and five equipment slots (the back carries the diving tank)',await page.locator('.inventory-backpack .item-slot').count()===24&&await page.locator('.inventory-belt .item-slot').count()===6&&await page.locator('.equipment-slots .equipment-slot').count()===5);
  check('crafting panel retains recipe and queue controls',await page.locator('.recipe-grid [data-recipe]').count()>0&&await page.locator('.inventory-screen .recipe-detail').isVisible()&&await page.locator('.inventory-screen .craft-queue').count()===1);
  await capture('07-inventory-1280');
  await page.keyboard.press('Tab');
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout:30000});
  check('new world is saved immediately after successful creation',Object.keys(JSON.parse(initialSlots)).length===1);
  await page.keyboard.press('Escape');await page.locator('.pause-nav [data-action="manageSaves"]').click();
  check('direct save management opens all five slots without creation controls',await page.locator('.save-browser .save-slot-card').count()===5&&await page.locator('.save-browser [data-save-action="new"]').count()===0);
  await page.locator('[data-action="saveBrowserClose"]').click();await page.locator('.pause-screen [data-action="resume"]').click();await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout:30000});
  await page.evaluate(()=>{window.__TIDELAND.setCapturePaused(true);window.__TIDELAND.sim().state.player.stats.health=87;window.dispatchEvent(new Event('beforeunload'));});
  const normalSave=await readSlots();
  check('normal session unload writes updated player state',normalSave!==initialSlots&&JSON.parse(Object.values(JSON.parse(normalSave))[0]).state.player.stats.health===87);
  await page.evaluate(()=>{window.__TIDELAND.dev('testing');window.__TIDELAND.sim().state.player.stats.health=42;window.dispatchEvent(new Event('beforeunload'));});
  check('unload cannot overwrite a normal save after enabling Testing Mode',await readSlots()===normalSave);
  await page.evaluate(()=>{window.__TIDELAND.dev('testing');window.__TIDELAND.sim().state.player.stats.health=37;window.dispatchEvent(new Event('beforeunload'));});
  check('unload remains blocked after disabling Testing Mode',await readSlots()===normalSave);
  await page.reload();await page.waitForFunction(()=>window.__TIDELAND,undefined,{timeout:360000});
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  check('original normal save survives real page reload',await readSlots()===normalSave);
  // A confirmed overwrite must keep the original snapshot until the new
  // world has actually finished loading and can be saved successfully.
  const oldSeed=JSON.parse(Object.values(JSON.parse(normalSave))[0]).state.seed;
  const newSeed=oldSeed===731942?731943:731942;
  await page.locator('.menu-screen [data-action="new"]').click();
  await page.locator('#world-seed').fill(String(newSeed));
  await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await page.locator('.new-game-confirm:not([hidden])').waitFor();
  const duringLoad=await page.evaluate(()=>{
    document.querySelector('.new-game-confirm [data-action="confirmNew"]').click();
    return JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.includes(':slot:')).sort()));
  });
  check('confirming overwrite does not delete the previous save during loading',duringLoad===normalSave);
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout:360000});
  const replacement=JSON.parse(Object.values(JSON.parse(await readSlots()))[0]);
  check('successful new world atomically replaces the selected slot',replacement.state.seed===newSeed);

  }
  assert.equal(errors.length,0,`browser console/page errors:\n${errors.join('\n')}`);console.log('PASS no browser console or page errors');
} catch(error){console.error('BROWSER QA ERRORS',errors);throw error;} finally {await browser.close();}
