// Every large rock, cliff slab, landform and ore (with its veins) touches the ground: main island, a revision 6 world and the Development Island, on Low and High.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';import {openRevision6} from '../lib/older-world.mjs';
const out=process.env.TIDELAND_QA_DIR||'test-results/rock-seating',base=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173/',LIMIT=.05;fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'swiftshader'}`]}),report={},errors=[];
try{for(const world of ['main','revision 6','development']){
  const page=await browser.newPage({viewport:{width:900,height:500}});page.setDefaultTimeout(180000);page.on('pageerror',e=>errors.push(e.message));const ready=screen=>page.waitForFunction(s=>window.__TIDELAND?.getScreen()===s&&document.querySelector('.loading-screen')?.hidden,screen);
  if(world==='revision 6')await openRevision6(page,base);else{await page.goto(base);await ready('menu');if(world==='development'){await page.keyboard.press('F1');await page.locator('.dev-terminal input').fill('join island');await page.keyboard.press('Enter');await page.waitForTimeout(1500);}else{await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill('731942');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();}await ready('playing');}
  // Dead trees and logs stand or lie on single points; the rim measure is for rock.
  const rows=(await page.evaluate(()=>window.__TIDELAND.rockSeatingForTest())).filter(row=>!/^landform (log|snag|stump|windthrow)/.test(row.kind)),floating=rows.filter(row=>row.gap>LIMIT);report[world]={checked:rows.length,widest:Math.max(...rows.map(row=>row.gap)),floating};
  assert.ok(rows.length>40,`${world}: rocks found`);assert.equal(floating.length,0,`${world}: ${JSON.stringify(floating.slice(0,4))}`);
  // The solid shape ends close to where the rock ends, so nothing invisible stands above it.
  const tall=rows.filter(row=>row.solid&&row.solid.top-row.solid.bottom>row.height*2.2);assert.equal(tall.length,0,`${world}: colliders far taller than the rock ${JSON.stringify(tall.slice(0,3))}`);
  // Old plants of the vegetation comparison appear only when somebody opens that comparison.
  if(world==='development')assert.deepEqual((await page.evaluate(()=>window.__TIDELAND.sceneInventoryForTest().world)).filter(row=>row.path.includes('procedural Original samples')&&row.visible).map(row=>row.path),[],'untextured comparison plants stay hidden');
  console.log('PASS',world,`${rows.length} rocks and ores, widest gap ${report[world].widest.toFixed(3)} m`);await page.close();
}assert.deepEqual(errors,[]);}finally{fs.writeFileSync(`${out}/report.json`,JSON.stringify({limitMeters:LIMIT,report,errors},null,2));await browser.close();}
