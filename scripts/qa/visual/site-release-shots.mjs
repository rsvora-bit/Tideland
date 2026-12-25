/**
 * Pictures of a published release for the project website, taken from its public archive.
 *   node scripts/qa/visual/site-release-shots.mjs v0.19.0
 * Writes website/assets/screenshots/releases/<tag>_<commit>_<scene>.jpg and its entries in index.json. Only the
 * badge of the test mode and the hint to click are hidden: the browser here has no locked mouse.
 */
import fs from 'node:fs';import {execFileSync} from 'node:child_process';import {chromium} from 'playwright-core';
const tag=process.argv[2];if(!/^v\d+\.\d+\.\d+$/.test(tag??''))throw new Error('Give a release tag, for example v0.19.0');
const commit=execFileSync('git',['rev-parse',`${tag}^{commit}`],{encoding:'utf8'}).trim(),url=`https://rsvora-bit.github.io/Tideland/versions/${tag}/`,dir='website/assets/screenshots/releases',index=JSON.parse(fs.readFileSync(`${dir}/index.json`,'utf8')),made=[];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--enable-webgl','--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'metal'}`]}),viewport={width:1920,height:1080},page=await (await browser.newContext({viewport,deviceScaleFactor:1})).newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const loaded=(inMenu)=>page.waitForFunction(m=>{const l=document.querySelector('.loading-screen'),s=document.querySelector('.menu-screen');return l&&(l.hidden||getComputedStyle(l).display==='none')&&!!s?.getClientRects().length===m;},inMenu,{timeout:180000});
const shot=async scene=>{const screenshot=`${tag}_${commit.slice(0,12)}_${scene}.jpg`;await page.screenshot({path:`${dir}/${screenshot}`,type:'jpeg',quality:84});made.push({tag,sourceCommit:commit,scene,url,screenshot,capturedAt:new Date().toISOString(),viewport:{...viewport,deviceScaleFactor:1},bytes:fs.statSync(`${dir}/${screenshot}`).size,browser:browser.version()});};
const run=async(...commands)=>{await page.keyboard.press('F1');await page.waitForTimeout(400);for(const text of commands){await page.keyboard.type(text);await page.keyboard.press('Enter');await page.waitForTimeout(400);}await page.keyboard.press('F1');await page.waitForTimeout(300);};
const go=async(scene,...commands)=>{await run(...commands);await page.waitForTimeout(9000);await shot(scene);};
await page.goto(url);await loaded(true);await page.waitForTimeout(3000);await shot('menu');
await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill('731942');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();await loaded(false);await page.waitForTimeout(3000);
for(let i=0;i<4;i++){await page.mouse.click(960,540);await page.keyboard.press('KeyW');await page.waitForTimeout(1500);}
await page.evaluate(()=>{const quiet=()=>{for(const e of document.querySelectorAll('body *'))if(e.children.length<4&&/^(TEST MODE|Click to look around)/i.test(e.textContent?.trim()??'')&&e.style.visibility!=='hidden')e.style.visibility='hidden';};setInterval(quiet,150);});
await run('testmode on','timespeed 0');await go('gameplay','time 10','weather clear');await go('forest','teleport forest');await go('coast','teleport coast');await go('sunset','time 17.6');await go('weather','time 13','weather storm');
await page.keyboard.press('Tab');await page.waitForTimeout(1200);await shot('inventory-crafting');await browser.close();if(errors.length)throw new Error(errors.join('\n'));
index.screenshots=[...index.screenshots.filter(s=>s.tag!==tag),...made];fs.writeFileSync(`${dir}/index.json`,JSON.stringify(index,null,2)+'\n');console.log(made.map(m=>`${m.screenshot} ${m.bytes}`).join('\n'));
