// Pictures of two game versions from the same camera, with everything needed to take them again.
//   node scripts/qa/visual/version-comparison.mjs <old|same|fresh> <group,...> [id,...]
//   TIDELAND_COMPARE_URL=<QA build>  TIDELAND_COMPARE_SHA=<commit of that build>  TIDELAND_COMPARE_SAVE=<v0.18 world as JSON>
// Sets: `old` is v0.18.0. `same` is v0.19 with the very same v0.18 world loaded, so camera and ground match exactly.
//       `fresh` is a new v0.19 world with the same seed; its island is redesigned, so views match in subject only.
// Groups: landscape, weather, resources, sites, held, build, ui. Output: <out>/<set>/<id>.jpg and <set>/<group>.json.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';
import {settle as rest} from './settle.mjs';import {HELD,LANDSCAPE,RESOURCES,SITES,WEATHER} from './version-comparison-shots.mjs';
const [,,set,what='landscape,weather,resources,sites,held,mining,build,ui',only='']=process.argv,out=`${process.env.TIDELAND_QA_DIR||'test-results/compare/originals'}/${set}`,url=process.env.TIDELAND_COMPARE_URL,sha=process.env.TIDELAND_COMPARE_SHA,SEED='731942',wanted=only?only.split(','):null;
assert.ok(['old','same','fresh'].includes(set)&&url&&sha,'set, TIDELAND_COMPARE_URL and TIDELAND_COMPARE_SHA are needed');fs.mkdirSync(out,{recursive:true});
const save=set==='same'?JSON.parse(fs.readFileSync(process.env.TIDELAND_COMPARE_SAVE,'utf8')):null,browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:[`--use-angle=${process.env.TIDELAND_QA_ANGLE||'metal'}`]}),errors=[];
const presets=quality=>({quality,textureQuality:2048,textureFiltering:16,modelQuality:'ultra',renderScale:1,shadows:true,shadowQuality:'high',...(set==='old'?{shadowDistance:92,foliageDensity:.88,foliageDistance:1.2}:{shadowDistance:110,foliageDensity:1,foliageDistance:1.35,vegetationDistance:'ultra'}),waterQuality:'high',weatherEffectsQuality:'high',postProcessing:true,ambientOcclusion:true,bloom:true,motionBlur:false});
const HIDE='.game-screen,.game-screen *,.inventory-screen,.inventory-screen *,.notifications,.notifications *,.test-badge,.station-ui{visibility:hidden!important;opacity:0!important}';

async function open(size,world=true){
  const context=await browser.newContext({viewport:size,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await context.newPage();page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300));});
  await page.addInitScript(({save,preset})=>{if(sessionStorage.compare)return;sessionStorage.compare='1';for(const[k,v]of Object.entries(save??{}))localStorage.setItem(k,v);localStorage.setItem('tideland:settings:v1',JSON.stringify(preset));},{save,preset:presets('ultra')});
  await page.goto(`${url}${set==='old'?'':'?viewmodel=production'}`);await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&(document.querySelector('.loading-screen')?.hidden??true));
  if(world)await enter(page);return page;
}
async function enter(page){
  if(set==='same')await page.evaluate(()=>document.querySelector('[data-action="continue"]').click());
  else{const slot=page.locator('[data-save-action="new"][data-save-slot="1"]'),choose=()=>page.evaluate(()=>document.querySelector('.menu-screen [data-action="new"]').click());
    // v0.18 asks for the seed in the menu, v0.19 beside the slots.
    if(!await page.locator('#world-seed').isVisible()){await choose();await page.locator('#world-seed').waitFor();}await page.locator('#world-seed').fill(SEED);if(!await slot.isVisible())await choose();await slot.click();}
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&(document.querySelector('.loading-screen')?.hidden??true));
  await page.evaluate(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');});
}
const screen=(page,name)=>page.waitForFunction(n=>window.__TIDELAND.getScreen()===n,name);
/** Without hands: with the inventory open (and hidden) the world runs on, but neither version draws the hands. */
async function hideHands(page){await page.addStyleTag({content:HIDE});if(await page.evaluate(()=>window.__TIDELAND.getScreen())==='playing'){await page.keyboard.press('Tab');await screen(page,'inventory');}}
const settle=async(page,least=900)=>assert.ok(await rest(page,{least}),'the picture never came to rest');
const sky=(page,time,kind='clear')=>page.evaluate(({time,kind})=>{const s=window.__TIDELAND.sim().state,wet=kind==='rain'||kind==='storm';s.timeOfDay=time;Object.assign(s.progression.weather,{kind,remaining:9000,blend:kind==='clear'?0:1,rain:wet?1:0,storm:kind==='storm'?1:0,mist:kind==='fog'?1:0});},{time,kind});
async function aim(page,shot){
  return page.evaluate(({eye:[x,z,up],look:[lx,lz,ly,mode]})=>{const a=window.__TIDELAND,EYE=a.cameraState().world.position[1]-a.sim().state.player.position.y;a.setCapturePaused(true);
    a.teleport({x,y:0,z});const lift=a.cameraState().world.position[1],eye=Math.max(a.height(x,z),up>10?0:-1)+up;a.teleport({x,y:eye-lift,z});
    a.lookAt({x:lx,y:ly===null?eye+mode:mode==='absolute'?ly:a.height(lx,lz)+ly,z:lz});return{eye:[x,eye,z],EYE};},shot);
}
function recorder(page,group){
  const list=[];
  return{list,async take(id,title,extra={}){
    const file=`${id}.jpg`;await page.screenshot({path:`${out}/${file}`,type:'jpeg',quality:95});
    const meta=await page.evaluate(()=>{const a=window.__TIDELAND,s=a.sim?.()?.state,c=a.cameraState(),w=s?.progression?.weather,{quality,textureQuality,textureFiltering,modelQuality,renderScale,shadowQuality,shadowDistance,foliageDensity,foliageDistance,waterQuality,weatherEffectsQuality,brightness}=c.settings;return{seed:s?.seed??null,worldGeneration:s?.worldGeneration??null,worldRevision:s?.worldRevision??null,camera:{position:c.world.position.map(v=>+v.toFixed(3)),pitch:+c.world.rotation[0].toFixed(4),yaw:+c.world.rotation[1].toFixed(4),fov:c.world.fov},time:s?+s.timeOfDay.toFixed(2):null,weather:w?.kind??null,graphics:{quality,textureQuality,textureFiltering,modelQuality,renderScale,shadowQuality,shadowDistance,foliageDensity,foliageDistance,waterQuality,weatherEffectsQuality,brightness},language:c.settings.language,screen:a.getScreen()};});
    list.push({id,title,file,set,version:set==='old'?'v0.18.0':'v0.19.0',commit:sha,resolution:page.viewportSize(),...meta,...extra});console.log(set,id);
  },close(){const path=`${out}/${group}.json`,old=wanted&&fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')).filter(r=>!list.some(n=>n.id===r.id)):[];fs.writeFileSync(path,`${JSON.stringify([...old,...list],null,1)}\n`);}};
}
const use=id=>!wanted||wanted.includes(id),WIDE={width:2560,height:1440},UI={width:1920,height:1080};
const give=(page,items)=>page.evaluate(items=>{const a=window.__TIDELAND,inv=a.sim().state.inventory;for(const [i,id] of items.entries()){if(!inv.some(s=>s?.itemId===id))a.command(`give ${id}`);const from=inv.findIndex(s=>s?.itemId===id);if(from>=0&&from!==i){const t=inv[i];inv[i]=inv[from];inv[from]=t;}}return inv.slice(0,8).map(s=>s?.itemId??null);},items);

const groups={
  async views(group,shots){
    const page=await open(WIDE),r=recorder(page,group);await hideHands(page);
    for(const s of shots){if(!use(s.id)||set==='fresh'&&!s.fresh)continue;const v=set==='fresh'?s.fresh:s;await sky(page,s.time,s.weather);const {eye}=await aim(page,v);
      if(s.weather)await page.waitForTimeout(2500);await sky(page,s.time,s.weather);if(s.weather&&s.weather!=='fog')await page.waitForTimeout(700);else await settle(page);
      const now=await page.evaluate(()=>window.__TIDELAND.cameraState().world.position);assert.ok(now.every((n,i)=>Math.abs(n-eye[i])<.02),`${s.id}: the camera left its place ${now} / ${eye}`);
      await r.take(s.id,s.title,{view:v});}
    r.close();await page.context().close();
  },
  landscape:()=>groups.views('landscape',LANDSCAPE),weather:()=>groups.views('weather',WEATHER),
  async resources(){
    const page=await open(WIDE),r=recorder(page,'resources');await hideHands(page);
    for(const [kind,skip,title] of RESOURCES){if(!use(`resource-${kind}`))continue;
      const view=await page.evaluate(({kind,skip})=>{const a=window.__TIDELAND,trees=a.nodes().filter(n=>n.kind==='tree'),list=a.nodes().filter(n=>n.kind===kind);for(const n of [...list.slice(skip),...list]){const p=n.position,small=['wood','fiber'].includes(kind),d=small?1.4:2.1;if(p.y<.6)continue;for(let i=0;i<12;i++){const t=i*Math.PI/6+.4,x=p.x+Math.cos(t)*d,z=p.z+Math.sin(t)*d;if(Math.abs(a.height(x,z)-p.y)<.35&&!trees.some(q=>Math.hypot(q.position.x-x,q.position.z-z)<2.5))return{node:n.id,eye:[x,z,small?1.1:1.5],look:[p.x,p.z,small?.1:.5]};}}return null;},{kind,skip});
      if(!view){console.log('NO VIEW',kind);continue;}await sky(page,10.5);await aim(page,view);await settle(page);await r.take(`resource-${kind}`,title,{view});}
    r.close();await page.context().close();
  },
  async sites(){
    const page=await open(WIDE),r=recorder(page,'sites');await hideHands(page);
    for(const [i,name] of SITES.entries()){if(!use(`site-${i}`))continue;
      const view=await page.evaluate(({i})=>{const a=window.__TIDELAND,p=a.world().pois.find(q=>q.kind===i).position,trees=a.nodes().filter(n=>n.kind==='tree').map(n=>n.position);let best=null;for(let k=0;k<24;k++){const t=k*Math.PI/12,d=i===5?14:i===6?12:9,x=p.x+Math.cos(t)*d,z=p.z+Math.sin(t)*d,h=a.height(x,z);if(h<-1)continue;let cost=Math.abs(h-p.y)*.6+(h<.3?1:0);for(const q of trees)for(let s=0;s<=1;s+=.1)if(Math.hypot(q.x-(x+(p.x-x)*s*.8),q.z-(z+(p.z-z)*s*.8))<2)cost+=1;if(!best||cost<best.cost-.01)best={cost,eye:[x,z,h<0?2.2-h:2.4],look:[p.x,p.z,Math.max(p.y,.5)+2,'absolute']};}return best;},{i});
      await sky(page,10.5);await aim(page,view);await settle(page,1500);await r.take(`site-${i}`,name,{view});}
    r.close();await page.context().close();
  },
  /** A few real swings with the left button, then the moment after the blow lands. */
  async mining(){
    const page=await open(WIDE),r=recorder(page,'mining');await page.addStyleTag({content:HIDE});await give(page,['pickaxe']);await page.evaluate(()=>window.__TIDELAND.selectSlot(0));
    for(const [kind,title] of [['stone','Mining stone'],['metal','Mining metal ore'],['sulfur','Mining sulfur']]){if(!use(`mining-${kind}`))continue;
      const view=await page.evaluate(kind=>{const a=window.__TIDELAND,trees=a.nodes().filter(n=>n.kind==='tree');for(const n of a.nodes().filter(n=>n.kind===kind)){const p=n.position;if(p.y<1)continue;for(let i=0;i<12;i++){const t=i*Math.PI/6+.4,x=p.x+Math.cos(t)*1.9,z=p.z+Math.sin(t)*1.9;if(Math.abs(a.height(x,z)-p.y)<.3&&!trees.some(q=>Math.hypot(q.position.x-x,q.position.z-z)<3))return{node:n.id,eye:[x,z,1.6],look:[p.x,p.z,.55]};}}return null;},kind);
      if(!view){console.log('NO VIEW',kind);continue;}await sky(page,10.5);await aim(page,view);await settle(page);await page.evaluate(()=>window.__TIDELAND.setCapturePaused(false));const {width,height}=page.viewportSize(),left=()=>page.evaluate(id=>window.__TIDELAND.nodes().find(n=>n.id===id)?.remaining??null,view.node),before=await left();
      for(let i=0;i<4;i++){await page.mouse.click(width/2,height/2);await page.waitForTimeout(i<3?900:300);}
      await r.take(`mining-${kind}`,title,{view,resourceBefore:before,resourceAfter:await left()});console.log(kind,before,await left());await page.evaluate(()=>window.__TIDELAND.setCapturePaused(true));}
    r.close();await page.context().close();
  },
  async held(){
    const page=await open(WIDE),r=recorder(page,'held');await page.addStyleTag({content:HIDE});const v=set==='fresh'?at2(-208,208,2.36):at2(-494,260,2.36);await page.evaluate(()=>window.__TIDELAND.sim().state.timeOfDay=10.5);
    for(const [id,title] of HELD){if(!use(`held-${id}`))continue;const got=await give(page,[id]);if(got[0]!==id){console.log('NO ITEM',id,got);continue;}
      await page.evaluate(()=>window.__TIDELAND.selectSlot(0));await aim(page,v);await sky(page,id==='torch'?23.5:10.5);
      if(id==='torch'&&set!=='old'){await page.evaluate(()=>{const a=window.__TIDELAND;a.sim().state.player.torchLit=true;a.selectSlot(5);a.selectSlot(0);});}
      await page.waitForTimeout(1600);await r.take(`held-${id}`,title,{view:v,torchLit:id==='torch'});}
    r.close();await page.context().close();
  },
  async build(){
    const page=await open(WIDE),r=recorder(page,'build');await hideHands(page);
    const spot=await page.evaluate(()=>{const a=window.__TIDELAND,o=a.world().spawn,nodes=a.nodes(),flat=(x,z)=>{const h=[];for(let i=-6;i<=6;i+=3)for(let j=-6;j<=6;j+=3)h.push(a.height(x+i,z+j));return Math.min(...h)>1.2?Math.max(...h)-Math.min(...h):9;};let best=null;for(let r=0;r<260;r+=6)for(let i=0;i<24;i++){const x=o.x+Math.cos(i*Math.PI/12)*r,z=o.z+Math.sin(i*Math.PI/12)*r,f=flat(x,z);if(nodes.some(n=>Math.hypot(n.position.x-x,n.position.z-z)<8))continue;if(!best||f<best.f)best={x,z,f};}return best;});
    const placed=await page.evaluate(({x,z})=>{const S=1.5;const a=window.__TIDELAND,y=a.height(x,z),out=[];a.command('give resources');a.command('give buildkit');a.setCapturePaused(true);a.teleport({x:x+6,y:a.height(x+6,z+5),z:z+5});const put=(piece,p,rot=0)=>out.push(`${piece}:${a.placeAt(piece,p,rot)?.reason??a.placeAt(piece,p,rot)}`),made=()=>a.sim().state.structures;
      put('foundation',{x,y,z});put('foundation',{x:x+3,y,z});const f=made().filter(q=>q.pieceType==='foundation').map(q=>q.position),top=(f[0]?.y??y)+.48;
      for(const q of f)for(const dz of [-S,S])put(dz>0&&q===f[1]?'doorway':'wall',{x:q.x,y:top,z:q.z+dz});put('wall',{x:f[0].x-S,y:top,z:f[0].z});if(f[1])put('wall',{x:f[1].x+S,y:top,z:f[1].z});
      for(const q of f)put('roof',{x:q.x,y:top+2.8,z:q.z});out.push(made().map(q=>q.pieceType).join());
      for(const [i,k] of ['campfire','workbench1','furnace','storage'].entries()){const X=x-2+i*2.2,Z=z+4.6;out.push([k,!!a.stationPlace(k,{x:X,y:a.height(X,Z),z:Z})]);}return out;},spot);console.log(JSON.stringify(placed));
    const view={eye:[spot.x+7.5,spot.z+9,1.9],look:[spot.x+1.6,spot.z+1,1.4]};for(const [id,title,time] of [['build-day','Wooden house and stations',10.5],['build-night','The same camp at night',22]]){await sky(page,time);await aim(page,view);await settle(page,1500);await r.take(id,title,{view,placed});}
    const near={eye:[spot.x+1.6,spot.z+8,1.65],look:[spot.x+1.2,spot.z+4.6,.5]};await sky(page,10.5);await aim(page,near);await settle(page);await r.take('build-stations','Workbench, furnace and campfire',{view:near});r.close();await page.context().close();
  },
  async ui(){
    const page=await open(UI,false),r=recorder(page,'ui'),wait=(ms=900)=>page.waitForTimeout(ms),click=async s=>{await page.evaluate(s=>document.querySelector(s).click(),s);await wait();};
    const menu=async()=>{await page.reload();await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&(document.querySelector('.loading-screen')?.hidden??true));await wait(1500);};
    await wait(1500);await r.take('ui-menu','Main menu');await click('.menu-screen [data-action="settings"]');await r.take('ui-settings','Settings');if(await page.locator('[data-settings-tab="graphics"]').count())await click('[data-settings-tab="graphics"]');await r.take('ui-settings-graphics','Graphics settings');
    await menu();await click('.menu-screen [data-action="benchmark"]');await r.take('ui-benchmark','Benchmark choice');await menu();await click('.menu-screen [data-action="new"]');await r.take('ui-slots','Save slots');await menu();
    await enter(page);await sky(page,10.5);await give(page,['hatchet','pickaxe','torch','bow','hammer','plan']);await page.evaluate(()=>{const a=window.__TIDELAND;for(const c of ['give resources','give berries 12','give arrow 24'])try{a.command(c);}catch{}a.selectSlot(0);});
    await page.addStyleTag({content:'.notifications,.test-badge{visibility:hidden!important}'});const v=set==='fresh'?at2(-208,208,2.36):at2(-494,260,2.36);await aim(page,v);await wait(3500);await r.take('ui-hud','Playing with the full interface',{view:v});
    await page.keyboard.press('Tab');await screen(page,'inventory');await wait();await r.take('ui-inventory','Inventory and crafting');await page.keyboard.press('Tab');await screen(page,'playing');
    await page.keyboard.press('KeyM');await wait(1500);await r.take('ui-map','Island map');await page.keyboard.press('Escape');await wait(400);if(await page.evaluate(()=>window.__TIDELAND.getScreen())!=='pause')await page.keyboard.press('Escape');await wait(900);await r.take('ui-pause','Pause menu');r.close();await page.context().close();
  },
};
const at2=(x,z,yaw)=>({eye:[x,z,1.65],look:[x+Math.cos(yaw)*30,z+Math.sin(yaw)*30,null,.25]});
try{for(const group of what.split(','))await groups[group]();}finally{await browser.close();}
console.log(set,'errors',errors.length,[...new Set(errors)].slice(0,5));
