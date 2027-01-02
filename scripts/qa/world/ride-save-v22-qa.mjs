// A tamed horse and the trades of the Outpost survive a real save and a new start of the page.   TIDELAND_QA_URL=… node scripts/qa/world/ride-save-v22-qa.mjs
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'ride-save-v22'}),{page}=game,mine=()=>game.api(()=>window.__TIDELAND.horseForTest().report().find(h=>h.mine)??null);
const hold=async id=>{await game.api(id=>{const a=window.__TIDELAND;a.selectSlot(a.snapshot().inventory.findIndex(s=>s?.itemId===id));},id);await game.wait(250);};
const beside=h=>game.api(h=>{const a=window.__TIDELAND;a.teleport({x:h.x-Math.cos(h.yaw)*1.35,y:h.y+.05,z:h.z+Math.sin(h.yaw)*1.35});a.lookAt({x:h.x,y:h.y+1.1,z:h.z});},h);
try{
  await game.world();await game.wait(600);await game.api(()=>window.__TIDELAND.giveForTest({berries:20,saddle:1}));await hold('berries');const wild=await game.api(()=>window.__TIDELAND.horseForTest().report()[0]);
  await beside(wild);await game.wait(700);for(let i=0;i<3;i++){await beside(await game.api(id=>window.__TIDELAND.horseForTest().report().find(h=>h.id===id),wild.id));await game.wait(300);await page.keyboard.press('KeyE');await game.wait(300);}
  await hold('saddle');await beside(await mine());await game.wait(350);await page.keyboard.press('KeyE');await game.wait(300);await game.api(()=>window.__TIDELAND.selectSlot(0));await beside(await mine());await game.wait(300);await page.keyboard.press('KeyE');await game.wait(400);
  const before=await mine();game.check(before?.ridden&&before.saddle,'the player rides his own horse');await game.wait(600);
  await game.menu();await page.locator('.menu-screen [data-action="continue"]').first().click();await game.ready('playing');await game.wait(1200);const after=await mine();console.log('AFTER',JSON.stringify(after));
  game.check(after&&after.saddle&&after.ridden,'after a new start he sits on it again');game.check(Math.hypot(after.x-before.x,after.z-before.z)<3&&Math.abs(after.y-before.y)<.6,'where it was');
  game.check(await game.api(id=>!window.__TIDELAND.horseForTest().report().some(h=>h.id===id),wild.id),'and it is not in the herd a second time');await game.finish();
}catch(error){console.error('FAIL',error.message);await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
