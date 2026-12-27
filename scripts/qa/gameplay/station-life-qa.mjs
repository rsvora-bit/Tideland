/**
 * What stations show while they work: the needle of a battery, the grindstone of the repair bench, the rotor of the turbine and the watts in the window of a switch;
 * and optional upkeep: off by default, one switch in the settings, a line in the window of the beacon, material taken once a day.
 *   TIDELAND_QA_ANGLE=metal TIDELAND_QA_URL=http://127.0.0.1:5124/ node scripts/qa/gameplay/station-life-qa.mjs
 */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'station-life'}),{page,api}=g;await g.world();
await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setWeatherForTest('storm');a.setHourForTest(12);});
const at=await api(()=>{const a=window.__TIDELAND,s=a.world().spawn,p=(x,z)=>({x:s.x+x,y:a.height(s.x+x,s.z+z)+.03,z:s.z+z}),put=(kind,x,z)=>{const id=a.stationPlace(kind,p(x,z));if(!id)throw new Error(`no ${kind}`);return id.id??id;};
  return{spot:p(0,3.2),control:put('powerSwitch',0,0),battery:put('batteryBank',2,0),turbine:put('windGenerator',6,-3),lamp:put('lamp',-2,0),bench:put('repairBench',-4.5,0),core:put('homesteadCore',3,5),chest:put('storage',6,5)};});
const station=(id,change)=>api(([id,change])=>Object.assign(window.__TIDELAND.sim().state.progression.stations.find(s=>s.id===id),change),[id,change]);
const look=(id,d=1.5,up=.6)=>api(([id,d,up])=>{const a=window.__TIDELAND,s=a.sim().state.progression.stations.find(s=>s.id===id);a.teleport({x:s.position.x,y:a.height(s.position.x,s.position.z+d)+.05,z:s.position.z+d});a.lookAt({x:s.position.x,y:s.position.y+up,z:s.position.z});},[id,d,up]);
const turned=(name,axis)=>api(([name,axis])=>window.__TIDELAND.scenePositionsForTest(`V4 pivot ${name}`,1)[0]?.turn['xyz'.indexOf(axis)]??null,[name,axis]);
await station(at.control,{active:true});await station(at.battery,{level:0});await look(at.battery,1.2,.5);await g.wait(1500);
const empty=await turned('needle','z');await g.shot('battery-empty');await station(at.battery,{level:.98});await g.wait(300);const moving=await turned('needle','z');await g.wait(1700);const full=await turned('needle','z');await g.shot('battery-full');
g.check(empty>.8&&full<-.8&&moving<empty&&moving>full,'the needle of the battery swings from empty to full',[empty,moving,full].map(v=>v?.toFixed(2)).join(' → '));
const r0=await turned('rotor','z');await g.wait(400);g.check(r0!==await turned('rotor','z'),'the rotor of the turbine turns in a storm');
await api(id=>window.__TIDELAND.stationOpen(id),at.control);await g.wait(500);const words=await page.locator('.survival-panel:not(.world-map) .station-base').innerText();await g.shot('switch-window');
g.check(/\d+ W/.test(words)&&/5 W/.test(words)&&/Batteries/i.test(words),'the switch shows supply, demand and batteries',words.replace(/\s+/g,' '));await page.keyboard.press('Escape');await g.wait(300);
await look(at.bench,1.3,.95);await api(()=>{const s=window.__TIDELAND.sim().state;s.inventory[1]={itemId:'hatchet',count:1,condition:20};s.inventory[2]={itemId:'wood',count:500};s.inventory[3]={itemId:'stone',count:500};s.inventory[4]={itemId:'metal',count:500};s.inventory[5]={itemId:'fiber',count:500};});await g.wait(500);
const w0=await turned('wheel','x');await g.wait(400);const still=await turned('wheel','x');await page.keyboard.press('Tab');await g.wait(400);await page.locator('.inventory-belt [data-slot="1"]').click();await g.wait(200);await page.locator('[data-action="repairTool"]').first().click();await g.wait(250);const w1=await turned('wheel','x');await g.wait(300);const w2=await turned('wheel','x');await page.keyboard.press('Escape');await g.wait(300);await g.shot('grindstone');
g.check(w0===still&&w1!==w2,'the grindstone rests, and turns after a repair',[w0,still,w1,w2].map(v=>v?.toFixed(2)).join(' '));
// Upkeep.
g.check(await api(()=>window.__TIDELAND.sim().upkeep===false),'upkeep is off by default');
await api(id=>{const a=window.__TIDELAND,s=a.sim().state,core=s.progression.stations.find(x=>x.id===id).position;s.structures.push({id:'up-1',pieceType:'foundation',position:{x:core.x+5,y:core.y,z:core.z+5},rotation:0,health:250,maxHealth:250,currentHealth:250,grade:'wood'});},at.core);
await page.keyboard.press('Escape');await g.wait(400);await page.locator('.pause-nav [data-action="settings"]').dispatchEvent('click');await g.wait(400);
const box=page.locator('[data-toggle="upkeep"][data-value="true"]').first();await box.dispatchEvent('click');await g.wait(300);await g.shot('settings-upkeep');g.check(await api(()=>window.__TIDELAND.sim().upkeep===true),'the switch in the settings turns it on');
await api(()=>window.__TIDELAND.resume?.());await page.keyboard.press('Escape');await g.wait(400);
await station(at.chest,{inventory:[{itemId:'wood',count:100},...Array(17).fill(null)]});await api(id=>window.__TIDELAND.stationOpen(id),at.core);await g.wait(600);const core=await page.locator('.survival-panel:not(.world-map) .station-base').first().innerText();await g.shot('beacon-window');g.check(/Upkeep for a day/i.test(core)&&/wood 6/i.test(core),'the beacon tells what a day costs',core.replace(/\s+/g,' '));
const left=await api(id=>{const s=window.__TIDELAND.sim();for(let i=0;i<370;i++){s.state.player.stats.hunger=s.state.player.stats.thirst=100;s.tick(5,false);}return s.state.progression.stations.find(x=>x.id===id).inventory[0]?.count;},at.chest);g.check(left===94,'one day takes six wood from the chest',String(left));
await g.finish({at});process.exit(0);
