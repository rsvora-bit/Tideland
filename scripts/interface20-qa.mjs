import fs from 'node:fs';
import {chromium} from 'playwright-core';

const base=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4173/';
const out=process.env.TIDELAND_QA_DIR||'test-results/interface20';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-webgl','--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'swiftshader'}`]});
const results=[];
const pass=(label,ok)=>{if(!ok)throw Error(label);results.push(label);console.log('PASS',label);};
const wait=async(page,fn,ms=120000)=>page.waitForFunction(fn,undefined,{timeout:ms});

try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.setDefaultTimeout(360000);
  await page.goto(base);
  await wait(page,()=>!!window.__TIDELAND,360000);
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  for(const [viewIndex,viewport] of [{width:1280,height:720},{width:1920,height:1080}].entries()){
    await page.setViewportSize(viewport);
    const suffix=`${viewport.width}x${viewport.height}`;
    if(viewIndex===0){
      pass(`${suffix}: menu is actionable`,await page.locator('[data-action="new"]').isVisible());
      await page.locator('.menu-link[data-action="settings"]').dispatchEvent('click');
    }else{
      await page.keyboard.press('Escape');
      await page.locator('.pause-nav [data-action="settings"]').dispatchEvent('click');
    }
    await page.locator('.settings-screen').waitFor({state:'visible'});
    for(const category of ['gameplay','controls','graphics','audio']){
      await page.locator(`[data-settings-tab="${category}"]`).click();
      pass(`${suffix}: ${category} settings category is navigable`,await page.locator(`[data-settings-page="${category}"].active`).isVisible());
    }
    await page.screenshot({path:`${out}/settings-${suffix}.png`,fullPage:false});
    if(viewIndex===0){
      await page.locator('[data-action="settingsBack"]').dispatchEvent('click');
      await page.locator('[data-action="new"]').dispatchEvent('click');
      await page.locator('#world-seed').fill('731942');
      await page.locator('#world-seed').evaluate(el=>el.blur());
      await page.locator('[data-save-action="new"][data-save-slot="1"]').dispatchEvent('click');
      await wait(page,()=>window.__TIDELAND.getScreen()==='playing',360000);
    }else{
      await page.locator('[data-action="settingsBack"]').dispatchEvent('click');
      await page.keyboard.press('Escape');
      await wait(page,()=>window.__TIDELAND.getScreen()==='playing');
    }

    await page.screenshot({path:`${out}/hud-${suffix}.png`,fullPage:false});

    await page.keyboard.press('KeyM');
    await page.locator('.world-map').waitFor({state:'visible'});
    pass(`${suffix}: map legend and live player readouts render`,await page.locator('.map-legend li').count()>=8&&await page.locator('[data-map-readout="position"]').innerText().then(v=>v.includes('X')&&v.includes('Z')));
    const mapBox=await page.locator('.map-canvas-frame canvas').boundingBox();
    if(!mapBox)throw Error(`${suffix}: map canvas has no rendered bounds`);
    await page.mouse.click(mapBox.x+mapBox.width*.62,mapBox.y+mapBox.height*.43);
    await wait(page,()=>Boolean(window.__TIDELAND.snapshot().progression.waypoint),10000);
    pass(`${suffix}: map click updates saved waypoint state`,await page.evaluate(()=>Boolean(window.__TIDELAND.snapshot().progression.waypoint)));
    await page.screenshot({path:`${out}/map-${suffix}.png`,fullPage:false});
    await page.keyboard.press('Escape');

    await page.keyboard.press('Tab');
    await page.locator('.inventory-screen').waitFor({state:'visible'});
    pass(`${suffix}: 24 backpack slots and crafting panel remain active`,await page.locator('.inventory-backpack .item-slot').count()===24&&await page.locator('.crafting-panel').isVisible());
    await page.screenshot({path:`${out}/inventory-${suffix}.png`,fullPage:false});
    await page.keyboard.press('Tab');

    await page.evaluate(()=>{const a=window.__TIDELAND; a.sim().addItem('scrap',500); a.command('spawn workbench1');});
    const station=await page.evaluate(()=>window.__TIDELAND.snapshot().progression.stations.find(s=>s.kind==='workbench1'));
    pass(`${suffix}: workbench fixture created`,Boolean(station));
    await page.evaluate(s=>window.__TIDELAND.stationOpen(s.id),station);
    await page.locator('.station-ui').waitFor({state:'visible'});
    await page.screenshot({path:`${out}/station-${suffix}.png`,fullPage:false});
    await page.locator('[data-action="techTree"]').click();
    await page.locator('.tech-tree-overlay:not([hidden])').waitFor({state:'visible'});
    pass(`${suffix}: tech tree exposes all three research states`,await page.locator('.tech-legend-item').count()===3&&await page.locator('[data-tech-state="available"]').count()>0&&await page.locator('[data-tech-state="locked"]').count()>0);
    await page.screenshot({path:`${out}/tech-tree-${suffix}.png`,fullPage:false});
    if(viewIndex===0){
      await page.locator('[data-tech-id="efficiencyTooling"]').dispatchEvent('click');
      pass(`${suffix}: available research remains actionable`,await page.evaluate(()=>window.__TIDELAND.snapshot().progression.tech.unlocked.includes('efficiencyTooling')));
    }else{
      pass(`${suffix}: researched technology remains unlocked after viewport resize`,await page.evaluate(()=>window.__TIDELAND.snapshot().progression.tech.unlocked.includes('efficiencyTooling')));
    }
    await page.locator('[data-tech-action="close"]').dispatchEvent('click');
    await page.locator('[data-action="close"]').dispatchEvent('click');
    pass(`${suffix}: station and research transitions close cleanly`,await page.locator('.station-ui').isHidden());

    const layout=await page.evaluate(()=>{
      const visible=e=>e&&!e.hidden&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;
      const rect=e=>e.getBoundingClientRect();
      const nodes=[...document.querySelectorAll('.hud-renaissance .vitals,.hud-renaissance .hotbar-wrap,.hud-renaissance .hud-craft-queue')].filter(visible);
      const overlaps=[];
      for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=rect(nodes[i]),b=rect(nodes[j]);if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)overlaps.push([nodes[i].className,nodes[j].className]);}
      return {hud:nodes.length,overlaps};
    });
    pass(`${suffix}: visible HUD clusters do not overlap`,layout.hud>=2&&layout.overlaps.length===0);
    await page.keyboard.press('Escape');
    await page.locator('.pause-nav [data-action="settings"]').dispatchEvent('click');
    await page.locator('.settings-screen').waitFor({state:'visible'});
    for(const scale of ['0.8','1.45']){
      await page.locator('[data-settings-tab="gameplay"]').dispatchEvent('click');
      await page.locator('[data-setting="hudScale"]').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},scale);
      await page.locator('[data-action="settingsBack"]').dispatchEvent('click');
      await page.keyboard.press('Escape');
      await wait(page,()=>window.__TIDELAND.getScreen()==='playing');
      const state=await page.evaluate(()=>({scale:window.__TIDELAND.cameraState().settings.hudScale,rects:[...document.querySelectorAll('.hud-renaissance .vitals,.hud-renaissance .hotbar-wrap,.hud-renaissance .hud-craft-queue')].filter(e=>!e.hidden&&e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom}})}));
      const overlaps=state.rects.some((a,i)=>state.rects.slice(i+1).some(b=>a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y));
      pass(`${suffix}: HUD scale ${scale} applies and preserves cluster spacing`,state.scale===Number(scale)&&!overlaps);
      if(scale==='0.8'){
        await page.keyboard.press('Escape');
        await page.locator('.pause-nav [data-action="settings"]').dispatchEvent('click');
        await page.locator('.settings-screen').waitFor({state:'visible'});
      }
    }
    pass(`${suffix}: no browser console errors`,errors.length===0);
  }
  console.log(`PASS ${results.length} interface QA assertions`);
}finally{await browser.close();}
