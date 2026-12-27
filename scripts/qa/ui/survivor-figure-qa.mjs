/** The living figure of the inventory: it comes with the first opening, wears what is worn at once, turns with the mouse and costs nothing while the inventory is shut.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/ui/survivor-figure-qa.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'survivor-figure',query:'?console=1',width:1600,height:900});await g.world('731942');const api=g.api,fig=()=>api(()=>window.__TIDELAND.figureForTest());
await api(()=>window.__TIDELAND.dev('god'));g.check(await fig()===null,'nothing is made before the inventory opens');
const t0=Date.now();await g.page.keyboard.press('Tab');await g.until(()=>window.__TIDELAND.figureForTest()?.ready);g.pass('the figure comes',`${Date.now()-t0} ms with loading`);await g.wait(500);await g.shot('01-base');
const base=(await fig()).parts.sort().join();g.check(base==='body,hair,hands,head,shorts,tank,wraps','the base layer covers the body',base);
const wear=async(name,equipment)=>{await api(e=>{const p=window.__TIDELAND.sim().state.player;p.equipment=e;p.equipmentCondition=Object.fromEntries(Object.keys(e).map(k=>[k,50]));},equipment);await g.wait(450);await g.shot(name);return(await fig()).parts;};
const sets={'02-field':{head:'leatherCap',body:'warmJacket',legs:'pants',feet:'boots',back:'fieldPack'},'03-armour':{head:'metalFacemask',body:'yardPlate',legs:'roadsignKilt',feet:'boots'},'04-guard':{head:'coffeeCanHelmet',body:'salvageVest',legs:'pants',feet:'boots'},'05-diver':{head:'divingMask',feet:'divingFins',back:'divingTank'},'06-suit':{head:'hazmatSuit',body:'hazmatSuit',legs:'hazmatSuit',feet:'hazmatSuit'},'07-rain':{head:'clothHeadwrap',body:'rainCape',legs:'pants'},'08-hood':{head:'protectiveHood',body:'shirt',legs:'pants',feet:'boots'}},wrong=[];
for(const [name,e] of Object.entries(sets)){const parts=await wear(name,e);for(const id of new Set(Object.values(e)))if(!parts.includes(id))wrong.push(`${name}: ${id}`);}
g.check(!wrong.length,'every worn thing can be seen',wrong.join(', '));
const box=await g.page.locator('.survivor-view').boundingBox(),x=box.x+box.width/2,y=box.y+box.height*.36,before=(await fig()).turn;await wear('09-front',sets['02-field']);await g.page.mouse.move(x,y);await g.page.mouse.down();await g.page.mouse.move(x+240,y,{steps:8});await g.page.mouse.up();await g.wait(700);const after=(await fig()).turn;await g.shot('10-turned');g.check(Math.abs(after-before)>1.5,'it turns with the mouse',`${before.toFixed(2)} → ${after.toFixed(2)}`);
await g.page.keyboard.press('Tab');await g.wait(500);const shut=(await fig()).frames;await g.wait(2500);g.check((await fig()).frames===shut,'no picture is made while the inventory is shut',String(shut));
const t1=Date.now();await g.page.keyboard.press('Tab');await g.until(n=>window.__TIDELAND.figureForTest().frames>n,shut);g.pass('the second opening shows it',`${Date.now()-t1} ms`);
await g.finish();await g.browser.close();
