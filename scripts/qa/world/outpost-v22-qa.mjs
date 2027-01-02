// The trading post in a new normal world: looks, shops, public machines, peace and guards.   TIDELAND_QA_URL=… node scripts/qa/world/outpost-v22-qa.mjs
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'outpost-v22'}),{page}=game;
try{
  await game.world();await game.api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.dev('time',10.5);});
  const post=await game.api(()=>{const {builds,...r}=window.__TIDELAND.postForTest()??{};return r.site?r:null;});game.check(!!post,'a new world has the Outpost');const {site}=post,at=(u,w,up=0)=>{const s=Math.sin(site.yaw),c=Math.cos(site.yaw);return{x:site.x+u*c+w*s,y:site.y+up,z:site.z-u*s+w*c};};
  console.log('SITE',JSON.stringify(site));/* the Harbor has a recycler of its own */const here=post.stations.filter(s=>Math.hypot(s.x-site.x,s.z-site.z)<60);game.check(['recycler','workbench1','repairBench','campfire'].every(k=>here.filter(s=>s.kind===k).length===1)&&here.length===4,'recycler, workbench, repair bench and fire stand there',here.map(s=>s.kind).join());
  const clean=on=>page.evaluate(v=>document.body.classList.toggle('qa-clean',v),on);await page.addStyleTag({content:'.qa-clean .game-screen,.qa-clean .game-screen *,.qa-clean .notifications,.qa-clean .notifications *{visibility:hidden!important}'});
  // Come in through the gate with real collisions.
  const way=[at(0,44),at(0,34),at(0,18),at(0,8)];await game.api(p=>window.__TIDELAND.teleport(p),{...way[0],y:site.y+1.5});await game.wait(2500);
  console.log('GROUND',JSON.stringify(await game.api(p=>p.map(q=>+window.__TIDELAND.height(q.x,q.z).toFixed(2)),[44,40,36,32,30,28,26,24,22,18].map(w=>at(0,w)))));
  const walk=await game.api(p=>window.__TIDELAND.walkPathForTest(p.map(q=>({...q,y:window.__TIDELAND.height(q.x,q.z)}))),way);game.check(walk.ok,'the gate lets a walking player in',JSON.stringify(walk));
  await page.waitForTimeout(2500);const people=(await game.api(()=>{const {builds,...r}=window.__TIDELAND.postForTest()??{};return r.site?r:null;})).people;game.check(people===5,'three traders and two guards',String(people));
  const view=async(name,from,to)=>{await game.api(({from,to})=>{const a=window.__TIDELAND;a.teleport({x:from.x,y:Math.max(from.y,a.height(from.x,from.z)+.1),z:from.z});a.lookAt(to);},{from,to});await game.wait(900);await clean(true);await game.wait(150);await game.shot(name);await clean(false);const r=await game.api(()=>{const g=window.__TIDELAND.gpuDiagnosticsForTest();return{calls:g.render.drawCalls,tris:g.render.triangles,p95:+g.raf.p95?.toFixed?.(1)};});console.log('VIEW',name,JSON.stringify(r));return r;};
  await view('01-gate',at(9,46),at(0,18,2));await view('02-square',at(0,16),at(0,-6,2));await view('03-from-back',at(-14,-8),at(6,10,1.5));await view('04-other-side',at(16,-2),at(-10,2,1.5));
  for(const k of [0,1,2]){const s=post.anchors[`stall${k}`];await view(`05-trader${k}`,{x:s.x+Math.sin(s.yaw)*1.1,y:site.y+.1,z:s.z+Math.cos(s.yaw)*1.1},{x:post.anchors[`trader${k}`].x,y:site.y+1.35,z:post.anchors[`trader${k}`].z});}
  // Every shop answers to the crosshair of somebody standing before it.
  for(const id of post.shops){const n={materials:'vend0',medicine:'vend1',food:'vend2',ammunition:'vend3',supplies:'vend4',purchase:'vend5',farmer:'stall0',fisher:'stall1',quartermaster:'stall2'}[id.slice(5)],s=post.anchors[n];
    const got=await game.api(({s,y})=>{const a=window.__TIDELAND,p={x:s.x+Math.sin(s.yaw)*.35,y:y+.05,z:s.z+Math.cos(s.yaw)*.35};const ok=a.standAtForTest(p,{x:s.x-Math.sin(s.yaw)*.6,y:y+1.1,z:s.z-Math.cos(s.yaw)*.6});return ok;},{s,y:site.y});await game.wait(260);
    const target=await game.api(()=>window.__TIDELAND.targetForTest());game.check(got&&JSON.stringify(target).includes(id),`${id} can be used`,JSON.stringify(target).slice(0,90));if(id==='shop-medicine')await game.shot('06-prompt');}
  // Buy at the last one through the real window.
  await game.api(()=>window.__TIDELAND.postForTest({scrap:400}));await page.keyboard.press('KeyE');await page.locator('.trade-panel').waitFor({state:'visible',timeout:4000});await game.shot('07-panel');
  const before=await game.api(()=>window.__TIDELAND.snapshot().inventory.filter(Boolean).filter(s=>s.itemId==='scrap').reduce((n,s)=>n+s.count,0));await page.locator('.trade-panel button[data-offer="sell-binoculars"]').click();await game.wait(200);
  const after=await game.api(()=>window.__TIDELAND.snapshot().inventory.filter(Boolean));game.check(after.some(s=>s.itemId==='binoculars')&&before-after.filter(s=>s.itemId==='scrap').reduce((n,s)=>n+s.count,0)===45,'a purchase takes scrap and gives the goods');
  game.check(await page.locator('.trade-panel button[data-offer="sell-binoculars"]').isDisabled(),'the last piece is sold');await game.shot('08-sold');await page.keyboard.press('Escape');await game.wait(300);await game.lock();
  // Building is refused.
  const may=await game.api(p=>window.__TIDELAND.postForTest().builds(p),[at(4,6),at(60,0),at(110,0)]);game.check(!may[0]&&!may[1],'nobody builds inside or near',may.join());
  // The peace: warning, then hostility and shots of the guards.
  await game.api(p=>{const a=window.__TIDELAND;a.postForTest({huntingBow:0,bow:1,arrow:20});a.teleport(p);},at(0,6));await game.wait(300);
  const slot=await game.api(()=>window.__TIDELAND.snapshot().inventory.findIndex(s=>s?.itemId==='bow'));console.log('BOW SLOT',slot);
  await game.api(()=>window.__TIDELAND.selectSlot(window.__TIDELAND.snapshot().inventory.findIndex(s=>s?.itemId==='bow')));await game.wait(500);
  await page.mouse.down();await game.wait(200);await page.mouse.up();await game.wait(400);let memory=(await game.api(()=>{const {builds,...r}=window.__TIDELAND.postForTest()??{};return r.site?r:null;})).memory;console.log('MEMORY',JSON.stringify(memory));game.check(memory.warned>0&&!memory.hostile,'the first drawn bow brings a warning');await game.shot('09-warning');
  await game.wait(1500);await page.mouse.down();await game.wait(200);await page.mouse.up();await game.wait(400);memory=(await game.api(()=>{const {builds,...r}=window.__TIDELAND.postForTest()??{};return r.site?r:null;})).memory;game.check(memory.hostile>0,'the second one ends the peace');
  await game.api(()=>window.__TIDELAND.lookAt(Object.assign({},{x:window.__TIDELAND.postForTest().anchors.tower0.x,y:window.__TIDELAND.postForTest().site.y+5,z:window.__TIDELAND.postForTest().anchors.tower0.z})));
  await game.wait(900);await game.shot('10-hostile');await game.wait(4500);const tally=await game.api(()=>window.__TIDELAND.tallyForTest());game.check(tally.shots>1,'guards fire from the towers',JSON.stringify(tally));const guard=await game.api(()=>{const o=window.__TIDELAND.postForTest();return{...o.anchors.tower0,y:o.site.y};});await view('12-guard',{x:guard.x+(site.x-guard.x)*.35,y:0,z:guard.z+(site.z-guard.z)*.35},{x:guard.x,y:guard.y+6,z:guard.z});
  await game.api(()=>window.__TIDELAND.setHourForTest(21.5));await game.wait(900);await view('11-night',at(0,16),at(0,-6,2));
  await game.finish({site});
}catch(error){console.error('FAIL',error.message);await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
