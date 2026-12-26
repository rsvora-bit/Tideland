/** Prototype of a lake and a stream on the Development Island: looks from several sides, drinking, filling, swimming, sound, map. */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'fresh-water'}),{page,api}=g;
await page.goto(g.home,{waitUntil:'domcontentloaded'});await g.ready('menu');await page.locator('[data-action="developmentIsland"]').first().click();await g.ready('playing');await g.wait(1200);await g.lock();
const stand=async(x,z,to)=>{await api(([x,z,to])=>{const a=window.__TIDELAND;a.teleport({x,y:a.height(x,z)+.05,z});a.lookAt(to);},[x,z,to]);await g.wait(900);};
await api(()=>{window.__TIDELAND.sim().state.timeOfDay=10;});
for(const [name,x,z,to] of [['lake',14,-60,{x:36,y:3.2,z:-62}],['lake-east',54,-54,{x:34,y:3.2,z:-64}],['spring',14,-14,{x:23,y:4.6,z:-31}],['stream',28,-34,{x:25,y:3.9,z:-46}],['fall',50,-64,{x:62,y:1.6,z:-70}],['mouth',66,-64,{x:80,y:-.2,z:-76}]]){await stand(x,z,to);await g.shot(name);}
await api(()=>{window.__TIDELAND.sim().state.timeOfDay=18.6;});await stand(14,-60,{x:36,y:3.2,z:-62});await g.shot('lake-evening');await api(()=>{window.__TIDELAND.sim().state.timeOfDay=10;});
// Find dry ground at the edge and look down at the water.
const edge=await api(()=>{const a=window.__TIDELAND;for(let x=8;x<34;x+=.25)if(3.4-a.height(x,-62)>.12)return x-1.2;return null;});g.check(edge!==null,'the lake has a shore',`x ${edge}`);
await stand(edge,-62,{x:edge+2.3,y:3.38,z:-62});
await api(()=>{const s=window.__TIDELAND.sim().state;s.player.stats.thirst=40;s.inventory[s.activeSlot]=null;});await g.wait(300);await page.keyboard.press('KeyE');await g.wait(300);
const drunk=await api(()=>window.__TIDELAND.snapshot().player.stats.thirst);g.check(drunk>45,'E at the shore quenches the thirst',`40 → ${drunk.toFixed(1)}`);await g.shot('drinking');
await api(()=>{const s=window.__TIDELAND.sim().state;s.inventory[s.activeSlot]={itemId:'emptyCanteen',count:1};});await g.wait(400);await page.keyboard.press('KeyE');await g.wait(300);
const held=await api(()=>{const s=window.__TIDELAND.snapshot();return s.inventory.some(i=>i?.itemId==='canteen');});g.check(held,'an empty pouch is filled at the lake');
// The middle is over the head: the player floats at the surface of the lake, not at the sea.
await api(()=>{const a=window.__TIDELAND;a.teleport({x:35,y:3,z:-62});});await g.wait(3500);const swim=await api(()=>window.__TIDELAND.snapshot().player.position);g.check(swim.y>1.4&&swim.y<3.4,'the player swims at the surface of the lake',`y ${swim.y.toFixed(2)}, bed ${(await api(()=>window.__TIDELAND.height(35,-62))).toFixed(2)}`);await g.shot('swimming');
await stand(50,-64,{x:60,y:1.8,z:-70});await g.wait(1500);const loops=await api(()=>window.__TIDELAND.audioDiagnosticsForTest());g.check(loops.loops.some(l=>l.kind==='stream'&&l.gain>.02),'the stream is heard',JSON.stringify(loops.loops.filter(l=>l.kind==='stream')));
await page.keyboard.press('KeyM');await g.wait(1200);await g.shot('map');await page.keyboard.press('KeyM');
await g.finish();await g.browser.close();
