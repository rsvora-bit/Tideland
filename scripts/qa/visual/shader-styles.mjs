// The three shader styles from the same camera, hour and weather, with everything needed to take the pictures again.
//   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SHA=<commit> node scripts/qa/visual/shader-styles.mjs [id,...]
//   TIDELAND_STYLE_SIZE=1280x720 for quick looks. Output: <out>/<id>-<style>.jpg and <out>/styles.json.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';import {productionLook,settle} from './settle.mjs';
const out=process.env.TIDELAND_QA_DIR||'test-results/styles',url=productionLook(process.env.TIDELAND_QA_URL||'http://127.0.0.1:5071/'),only=process.argv[2]?.split(','),[width,height]=(process.env.TIDELAND_STYLE_SIZE||'2560x1440').split('x').map(Number),STYLES=['original','cinematic','vibrant'];
const RISE=2.63,SET=.514,at=(x,z,yaw,up=1.65,rise=1.5)=>({eye:[x,z,up],yaw,rise});
export const VIEWS=[
  {id:'forest-sunrise',title:'Forest at sunrise',time:6.75,...at(-208,208,2.5)},{id:'forest-day',title:'Forest by day',time:10.5,...at(-208,208,2.36)},{id:'forest-mist',title:'Forest in the morning',time:7.6,...at(-624,312,3.6)},
  {id:'coast-sunrise',title:'Sunrise over the sea',time:6.45,shore:RISE},{id:'coast-day',title:'Coast by day',time:11,...at(-598,364,0)},{id:'coast-sunset',title:'Sunset over the sea',time:17.6,shore:SET},{id:'coast-evening',title:'Evening sun on the water',time:16.7,shore:SET},
  {id:'forest-sunset',title:'Forest at sunset',time:17.3,...at(-208,208,.4)},{id:'meadow-day',title:'Meadow by day',time:14,...at(494,104,3.93)},{id:'marsh-morning',title:'Wetland in the morning',time:7,...at(-572,-26,2.36)},{id:'air',title:'The island from above',time:9,...at(-600,-200,.3,90,-22)},
  {id:'rain',title:'Rain over the meadow',time:13,weather:'rain',...at(494,104,3.93)},{id:'storm',title:'Storm on the coast',time:15,weather:'storm',...at(-598,364,0)},{id:'night-coast',title:'Night on the coast',time:22.5,...at(-598,364,0)},{id:'night-forest',title:'Night in the forest',time:23.5,...at(-208,208,2.36)},
];
if(import.meta.url===`file://${process.argv[1]}`||process.argv[1]?.endsWith('shader-styles.mjs')){
fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:[`--use-angle=${process.env.TIDELAND_QA_ANGLE||'metal'}`]}),errors=[],list=[];
const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'}),page=await context.newPage();page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400));});
const quality=process.env.TIDELAND_STYLE_PRESET||'ultra';await page.addInitScript(()=>localStorage.setItem('tideland:settings:v1',JSON.stringify({quality:'high'})));
await page.goto(url);await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&(document.querySelector('.loading-screen')?.hidden??true));
await page.evaluate(()=>document.querySelector('.menu-screen [data-action="new"]').click());await page.locator('#world-seed').fill('731942');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&(document.querySelector('.loading-screen')?.hidden??true));
await page.evaluate(q=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.graphicsPresetForTest(q);},quality);
await page.addStyleTag({content:'.game-screen,.game-screen *,.inventory-screen,.inventory-screen *,.notifications,.notifications *,.test-badge,.station-ui{visibility:hidden!important;opacity:0!important}'});await page.keyboard.press('Tab');await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='inventory');
const sky=(time,kind='clear')=>page.evaluate(({time,kind})=>{const s=window.__TIDELAND.sim().state,wet=kind==='rain'||kind==='storm';s.timeOfDay=time;Object.assign(s.progression.weather,{kind,remaining:9000,blend:kind==='clear'?0:1,rain:wet?1:0,storm:kind==='storm'?1:0,mist:kind==='fog'?1:0});},{time,kind});
for(const v of VIEWS){if(only&&!only.includes(v.id))continue;
  const eye=await page.evaluate(v=>{const a=window.__TIDELAND;let e=v.eye,yaw=v.yaw;
    if(v.shore!==undefined){yaw=v.shore;const cx=Math.cos(yaw),cz=Math.sin(yaw);let best=null;for(let x=-800;x<=800;x+=20)for(let z=-800;z<=800;z+=20){const h=a.height(x,z);if(h<.7||h>2.4||[[8,0],[-8,0],[0,8],[0,-8]].some(([i,j])=>Math.abs(a.height(x+i,z+j)-h)>1.6))continue;let sea=0,i=0;for(const turn of[-.3,-.12,0,.12,.3]){const tx=Math.cos(yaw+turn),tz=Math.sin(yaw+turn);for(let d=10;d<=420;d+=20,i++)if(a.height(x+tx*d,z+tz*d)<-.5)sea+=1;}const trees=a.nodes().filter(n=>n.kind==='tree'&&Math.hypot(n.position.x-x,n.position.z-z)<9).length,s=sea/i-trees*.1-Math.abs(h-1.4)*.05;if(!best||s>best.s)best={s,x,z};}e=[best.x,best.z,1.65];}
    a.setCapturePaused(true);a.teleport({x:e[0],y:0,z:e[1]});const lift=a.cameraState().world.position[1],y=Math.max(a.height(e[0],e[1]),e[2]>10?0:-1)+e[2];a.teleport({x:e[0],y:y-lift,z:e[1]});a.lookAt({x:e[0]+Math.cos(yaw)*30,y:y+(v.rise??1.5),z:e[1]+Math.sin(yaw)*30});return[e[0],y,e[1]];},v);
  await sky(v.time,v.weather);await page.waitForTimeout(v.weather?2500:600);
  for(const style of STYLES){const applied=await page.evaluate(s=>window.__TIDELAND.shaderStyleForTest(s),style);assert.equal(applied.style,style);await sky(v.time,v.weather);if(v.weather)await page.waitForTimeout(700);else assert.ok(await settle(page,{least:250,interval:80}),`${v.id}: never at rest`);
    const now=await page.evaluate(()=>window.__TIDELAND.cameraState().world);assert.ok(now.position.every((n,i)=>Math.abs(n-eye[i])<.02),`${v.id}: the camera moved`);
    const file=`${v.id}-${style}.jpg`;await page.screenshot({path:`${out}/${file}`,type:'jpeg',quality:94});list.push({id:v.id,title:v.title,style,file,commit:process.env.TIDELAND_QA_SHA??null,seed:731942,worldRevision:7,camera:{position:now.position.map(n=>+n.toFixed(3)),pitch:+now.rotation[0].toFixed(4),yaw:+now.rotation[1].toFixed(4),fov:now.fov},time:v.time,weather:v.weather??'clear',preset:quality,resolution:{width,height}});}
  console.log(v.id);}
if(!only)fs.writeFileSync(`${out}/styles.json`,`${JSON.stringify(list,null,1)}\n`);console.log('errors',errors.length,errors.slice(0,3));await browser.close();process.exitCode=errors.length?1:0;}
