/**
 * Hands in the cab of each engine: start, levers, gauges, switches, half doors, emergency brake, save.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/world/cab-qa.mjs [metro|open|covered|heavy ...]
 */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:`cab-qa${process.argv.slice(2).map(k=>`-${k}`).join('')}`}),{api,page}=g,ids={metro:101,open:102,covered:103,heavy:104};
await g.world(process.env.TIDELAND_QA_SEED||'731942');await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setHourForTest(11);a.setWeatherForTest('clear');});await g.wait(1200);
const line=await api(()=>{const r=window.__TIDELAND.transportForTest().rail;return{n:r.points.length,bed:r.bed};});let best=[0,0];for(let i=0;i<line.n;i++){let k=0;while(k<line.n&&line.bed[(i+k)%line.n]==='ground')k++;if(k>best[1])best=[i,k];}
const press=async(key,ms=70)=>{await page.keyboard.down(key);await g.wait(ms);await page.keyboard.up(key);};
const cab=id=>api(id=>{const c=window.__TIDELAND.cabForTest();return{...c.units.find(u=>u.id===id),sway:c.sway,engine:window.__TIDELAND.trainForTest().engine};},id),look=(id,p)=>api(([id,p])=>{const a=window.__TIDELAND;a.lookAt(a.trainPlaceForTest(id,...p));},[id,p]);
for(const [kind,id] of Object.entries(ids)){if(process.argv.length>2&&!process.argv.includes(kind))continue;
  await api(([kind,id,at])=>{const a=window.__TIDELAND,t=a.sim().state.progression.train;if(a.trainForTest().engine!==null)a.trainDo('leave');t.rakes.length=0;t.rakes.push({at,speed:0,cars:[{id,kind,flip:false,aside:-1,fuel:6,notch:0,lights:true,...(kind==='covered'?{cargo:{}}:{})}]});t.next=105;a.trainDo('refit');},[kind,id,((best[0]+best[1]*.35)%line.n)*4]);await g.wait(500);
  const floor=kind==='heavy'?1.6:1.1,z={metro:1.8,open:2.3,covered:2.6,heavy:2.1}[kind];await api(([id,y,z])=>{const a=window.__TIDELAND;a.teleport(a.trainPlaceForTest(id,0,y,z));},[id,floor,z]);await g.wait(500);
  const first=await cab(id);g.check(!!first.parts?.power&&!!first.parts.doorL,`${kind}: the cab has its moving parts`);const at=n=>[first.parts[n]];
  await api(id=>window.__TIDELAND.trainDo('drive',id),id);await g.wait(800);const mid=await cab(id);g.check(mid.parts['needle speed'][0]<first.parts['needle speed'][0]-1,`${kind}: the needles sweep at the start`);await g.wait(1500);
  // Pivots are known from the plan; the game says where they stand.
  const pivots=await api(id=>window.__TIDELAND.cabPivotsForTest(id),id);const use=async(part,key='KeyE')=>{const p=pivots[part];await look(id,[p[0],p[1]+.03,p[2]]);await g.wait(180);const prompt=await api(()=>window.__TIDELAND.interaction());if(key==='click'){await page.mouse.down();await g.wait(50);await page.mouse.up();}else await press(key);await g.wait(350);return prompt;};
  let was=await cab(id);await use('light');let now=await cab(id);g.check(now.lights!==was.lights&&now.engine===id,`${kind}: E on the switch turns the lights and keeps the lever`);
  await use('fan','click');now=await cab(id);g.check(now.fan&&now.engine===id,`${kind}: a click on the switch runs the fan`);const r1=now.parts.rotor[2];await g.wait(700);g.check(Math.abs((await cab(id)).parts.rotor[2]-r1)>1,`${kind}: the fan turns`);
  await look(id,[0,floor+1.75,40]);await press('KeyW',900);await g.wait(5000);now=await cab(id);const speed=await api(()=>window.__TIDELAND.trainForTest().rakes[0].speed);g.check(Math.abs(speed)>1&&now.parts['needle speed'][0]<first.parts['needle speed'][0]-.05,`${kind}: it runs (${speed.toFixed(1)} m/s) and the needle follows`);g.check(now.sway&&Math.abs(now.sway.x)+Math.abs(now.sway.y)>0&&Math.abs(now.sway.x)<.006&&Math.abs(now.sway.y)<.006,`${kind}: the eye sways by millimetres`);await g.shot(`ride-${kind}`);
  const seen=await use('stop');now=await cab(id);g.check(now.emergency&&now.air<.95&&now.engine===id,`${kind}: emergency brake holds, air ${now.air.toFixed(2)} · ${JSON.stringify(seen)}`);await g.wait(4500);const end=await api(()=>window.__TIDELAND.trainForTest().rakes[0].speed);g.check(Math.abs(end)<.05&&!(await cab(id)).emergency,`${kind}: it stops and the brake is free again`);
  const door=pivots.doorL;await look(id,[door[0],floor+.62,door[2]+.7]);await g.wait(200);await press('KeyE');await g.wait(900);now=await cab(id);g.check(now.doors===1&&now.open[0]===0,`${kind}: the left half door shuts`);
  await look(id,[0,floor+1.75,40]);await g.wait(200);await press('KeyE');await g.wait(400);g.check((await cab(id)).engine===null,`${kind}: E elsewhere lets go`);
  // Shut door holds the player, the open one lets him out.
  const walk=async side=>{await api(([id,x,y,z])=>{const a=window.__TIDELAND;a.teleport(a.trainPlaceForTest(id,0,y,z));a.lookAt(a.trainPlaceForTest(id,x,y+1.6,z));},[id,side*9,floor,door[2]]);await g.wait(250);await press('KeyW',900);await g.wait(300);return api(([id])=>{const a=window.__TIDELAND,p=a.sim().state.player.position,o=a.trainPlaceForTest(id,0,0,0);const x=a.trainPlaceForTest(id,1,0,0);return Math.abs((p.x-o.x)*(x.x-o.x)+(p.z-o.z)*(x.z-o.z));},[id]);};
  const held=await walk(1),out=await walk(-1);g.check(held<1.3&&out>1.8,`${kind}: the shut door holds (${held.toFixed(2)} m), the open one lets out (${out.toFixed(2)} m)`);
}
g.check(await api(()=>JSON.stringify(window.__TIDELAND.sim().state.progression.train).includes('"doors":1')),'the shut door is part of the saved state');
await g.finish();await g.browser.close();
