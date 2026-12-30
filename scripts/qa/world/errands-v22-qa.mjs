// The people of the Outpost, their errands and the plates on crates.   TIDELAND_QA_URL=… node scripts/qa/world/errands-v22-qa.mjs
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'errands-v22'}),{page}=game,job=(shop,what)=>game.api(([s,w])=>window.__TIDELAND.missionForTest(s,w),[shop,what]);
const before=async(p,d,look=1.3,side=0)=>{await game.api(([p,d,look,side])=>{const a=window.__TIDELAND,fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);a.teleport({x:p.x+fx*d+fz*side,y:p.y+.1,z:p.z+fz*d-fx*side});a.lookAt({x:p.x,y:p.y+look,z:p.z});},[p,d,look,side]);};
try{
  await game.world();await game.api(()=>{const a=window.__TIDELAND;a.dev('god');a.setHourForTest(11);const w=a.sim().state.progression.weather;w.kind='clear';w.remaining=900;});
  let post=await game.api(()=>window.__TIDELAND.postForTest());const site=post.site;await game.api(s=>{const a=window.__TIDELAND;a.teleport({x:s.x,y:s.y+.4,z:s.z});},site);await game.wait(3500);post=await game.api(()=>window.__TIDELAND.postForTest());
  const crew=post.crew,by=shop=>crew.find(c=>c.shop===shop);game.check(crew.length===5&&crew[0].bones>15,'five people with bones',JSON.stringify(crew.map(c=>[c.shop,c.bones])));
  await before(by('farmer'),9,1.2,3);await game.until(()=>window.__TIDELAND.postForTest().crew.some(c=>c.work>.8),null,15000);const busy=(await game.api(()=>window.__TIDELAND.postForTest())).crew;game.check(busy.some(c=>c.work>.5),'they work while nobody asks',JSON.stringify(busy.map(c=>+c.work.toFixed(2))));await game.shot('work');
  await before(by('farmer'),2.6);await game.wait(650);let e=await job('farmer');game.check(e.says.length>10,'the farmer greets',e.says);await game.shot('greeting');await game.wait(2500);
  const first=e;game.check(first.state==='offer','there is an errand',JSON.stringify(first).slice(0,200));
  await game.lock();await page.keyboard.press('KeyE');await game.wait(700);await game.shot('panel-offer');await page.locator('[data-errand="take"]').click();await game.wait(300);e=await job('farmer');game.check(e.state==='open'&&!!e.task,'accepted in the window');await game.api(t=>window.__TIDELAND.sim().addItem(t.item,t.need),e.task);await game.wait(1300);await game.shot('panel-ready');
  const scrap=()=>game.api(()=>window.__TIDELAND.sim().count('scrap')),had=await scrap();await page.locator('[data-errand="finish"]').click();await game.wait(300);e=await job('farmer');game.check(await scrap()===had+first.reward&&e.state==='none','handed in and paid once',JSON.stringify([had,await scrap(),e.detail]));await page.keyboard.press('Escape');await game.wait(500);
  // Errands of the quartermaster until the marked crate turns up.
  let crate=null;for(let i=0;i<5&&!crate;i++){e=await job('quartermaster','take');if(e.task?.kind==='crate'){crate=e.task;break;}await job('quartermaster','drop');await game.api(()=>{window.__TIDELAND.sim().state.elapsed+=2401;});}
  game.check(!!crate,'an errand leads to a crate',JSON.stringify([crate,e.title]));const spot=(await game.api(()=>window.__TIDELAND.cargoForTest())).find(c=>c.id===crate.place.id);
  await game.menu();await page.locator('.menu-screen [data-action="continue"]').first().click();await game.ready('playing');await game.wait(600);e=await job('quartermaster');game.check(e.task?.place?.id===crate.place.id,'a save keeps the errand');
  await before({...spot},1.9,.3);await game.wait(1500);await game.shot('crate');game.check((await job('farmer')).plates>0,'the crate carries plates');await game.lock();await page.keyboard.press('KeyE');await game.wait(900);e=await job('quartermaster');game.check(e.state==='ready','opening it completes the errand',e.detail);await game.shot('crate-open');
  const nailed=(await game.api(()=>window.__TIDELAND.cargoForTest())).filter(c=>c.nailed&&c.present&&!c.float&&!c.floor)[0];if(nailed){await before(nailed,1.9,.3,.6);await game.wait(1200);await game.shot('crate-sealed');}
  await game.finish();
}catch(error){console.error('FAIL',error.message,game.errors.slice(0,3));await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
