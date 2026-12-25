/**
 * Railway on the island map: both levels, stations, trains, points, own markers, small windows.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/ui/map-rail-qa.mjs
 */
import path from 'node:path';
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',g=await openGame({name:`map-rail-${seed}`,query:'?world=12'}),{page,api}=g;await page.setViewportSize({width:1600,height:900});await g.world(seed);await g.wait(1200);
const picture=name=>page.screenshot({path:path.join(g.out,`${name}.jpg`),type:'jpeg',quality:92}),map=(fn,arg)=>page.evaluate(fn,arg),side=()=>map(()=>window.__TIDELAND_UI.map.side);
const open=async()=>{await page.keyboard.press('KeyM');await page.locator('.map-v19').waitFor({state:'visible'});await g.wait(300);},close=async()=>{await page.keyboard.press('Escape');await g.ready('playing');},rest=()=>g.until(()=>{const m=window.__TIDELAND_UI.map,v=m.painter.close?.view;return v&&!m.painter.working&&Math.abs(v.x-(m.centre.x-document.querySelector('.map-v19 canvas').clientWidth/2/m.scale))<1e-6;},null,9000).catch(()=>{});
await api(()=>window.__TIDELAND.dev('testing'));
await open();g.check(await side()==='surface','the map opens on the surface');await page.locator('[data-map="fit"]').click();await page.mouse.move(800,20);await rest();await picture('surface');
await page.locator('[data-side="under"]').click();g.check(await side()==='under'&&await page.locator('[data-side="under"]').getAttribute('aria-pressed')==='true','the button shows the underground');await g.wait(200);await picture('under');
await page.locator('.map-v19 canvas').focus();await page.keyboard.press('KeyU');g.check(await side()==='surface','the key goes back to the surface');
// Zoom and pan stay when the level changes.
const view=()=>map(()=>{const m=window.__TIDELAND_UI.map;return[m.zoom,m.centre.x,m.centre.z].map(v=>v.toFixed(3)).join();});await page.mouse.move(700,420);for(let i=0;i<5;i++){await page.mouse.wheel(0,-100);await g.wait(20);}await page.mouse.down();await page.mouse.move(760,470,{steps:4});await page.mouse.up();const was=await view();await page.locator('[data-side="under"]').click();g.check(await view()===was,'zoom and place stay when the level changes',was);
// A click on a station opens its card and sets no target.
const stops=await map(()=>window.__TIDELAND_UI.map.source.rail.stops),metro=stops.find(s=>s.under),target=()=>map(()=>window.__TIDELAND.snapshot().progression.waypoint??null);
const click=async p=>{await map(p=>{const m=window.__TIDELAND_UI.map;m.centre={x:p.x,z:p.z};m.zoom=3;},p);await g.wait(150);const c=await map(()=>{const r=document.querySelector('.map-v19 canvas').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};});await page.mouse.click(c.x,c.y);await g.wait(200);};
await click(metro);const card=await page.locator('.stn').innerText();g.check(card.toLowerCase().includes(metro.name.en.toLowerCase())&&/Entrance/.test(card)&&/Metro station/i.test(card)&&!(await target()),'a click on a station shows its name and its way to the surface',card.replace(/\s+/g,' '));await rest();await picture('station');
await page.locator('[data-map="stop-side"]').click();g.check(await side()==='surface','the card leads to the surface');await page.locator('[data-map="stop-aim"]').click();await g.wait(150);const t=await target();g.check(Math.hypot(t.x-metro.entrance.x,t.z-metro.entrance.z)<.1,'the target is the entrance house',JSON.stringify(t));g.check(await page.locator('.tgt h3').textContent()===metro.name.en,'the target carries the name of the station');await rest();await picture('station-surface');
await page.locator('.stn [data-stop]').first().click();await g.wait(150);g.check(!(await page.locator('.stn h3').textContent()===metro.name.en),'the card leads to the next station',await page.locator('.stn h3').innerText());await page.locator('[data-map="stop-close"]').click();await g.wait(120);g.check(await page.locator('.stn').isHidden(),'the card closes');
g.check(await page.locator('.key .stops [data-stop]').count()===stops.length,'the key lists every station');
// Own markers on both levels.
await page.locator('[data-side="under"]').click();await map(()=>{const m=window.__TIDELAND_UI.map;m.centre={x:40,z:40};m.zoom=2;});await g.wait(100);await page.mouse.click(700,300,{button:'right'});await page.keyboard.type('Dole');await page.keyboard.press('Enter');g.check(await map(()=>window.__TIDELAND.snapshot().progression.mapMarkers?.length===1),'own markers work below the ground');
// Trains and points as they are.
const real=await api(()=>{const a=window.__TIDELAND,f=window.__TIDELAND_UI.map.last.rail,t=a.sim().state.progression.train;return{sets:t.rakes.length,shown:f.trains.length,points:JSON.stringify(f.points)===JSON.stringify(t.points),trains:f.trains};});g.check(real.sets===real.shown&&real.points,'every train and the points are on the map',JSON.stringify(real.trains.map(t=>[t.name.en,t.cars,t.under])));
await close();
// In the metro the map opens below, and follows a train that moves.
const cart=await api(()=>window.__TIDELAND.sim().state.progression.train.rakes.flatMap(r=>r.cars.map(c=>({id:c.id,kind:c.kind}))).find(c=>c.kind==='metro')?.id);
if(cart!==undefined){await api(id=>{const a=window.__TIDELAND;a.dev('god');a.teleport(a.trainPlaceForTest(id,0,1.1,2.3));},cart);await g.wait(700);await open();const f=await map(()=>window.__TIDELAND_UI.map.last),at=f.rail.trains.find(t=>t.mine);
  g.check((await side()==='under')===f.rail.below,'the map opens on the level of the player',f.rail.below?'below':'above');g.check(!!at&&Math.hypot(at.x-f.player.x,at.z-f.player.z)<6,'the train with the player is marked',JSON.stringify(at));await page.locator('[data-map="me"]').click();await rest();await picture('aboard');await close();
  await api(id=>{const a=window.__TIDELAND;a.trainDo('drive',id);for(const q of a.sim().state.progression.train.rakes)for(const c of q.cars)if(c.id===id){c.fuel=10;c.notch=2;}a.trainRunForTest(12);a.trainDo('leave');},cart);await g.wait(200);await open();const now=await map(()=>window.__TIDELAND_UI.map.last.rail.trains.find(t=>t.mine)),place=await api(id=>window.__TIDELAND.trainPlaceForTest(id,0,1,0),cart);g.check(!!now&&Math.hypot(now.x-at.x,now.z-at.z)>10&&Math.hypot(now.x-place.x,now.z-place.z)<4,'its sign moved with it',`${Math.hypot(now.x-at.x,now.z-at.z).toFixed(0)} m`);await close();}
// Czech and a small window.
await page.setViewportSize({width:1000,height:640});await api(()=>window.__TIDELAND.settingsForTest({language:'cs'}));await g.wait(300);await open();await click(stops[0]);await picture('small-cs');g.check(await page.locator('[data-side="under"]').innerText().then(s=>/podzemí/i.test(s)),'Czech names');
await g.finish();await g.browser.close();
