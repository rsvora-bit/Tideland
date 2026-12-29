/** A train in an underground station: its light goes with the switch of the station and comes back. Pictures before and after.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/world/dark-station-qa.mjs */
import {openGame} from '../lib/play.mjs';import sharp from 'sharp';
const g=await openGame({name:'dark-station',query:'?console=1'});await g.world('731942');const api=g.api;
const stops=await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setHourForTest(12);return a.transportForTest().rail.stops.filter(s=>s.under).map(s=>({id:s.id,at:s.at,side:s.side}));});
for(const [k,stop] of stops.entries()){
  await api(at=>{const a=window.__TIDELAND,t=a.sim().state.progression.train;t.rakes.length=0;t.rakes.push({at,speed:0,cars:[{id:101,kind:'heavy',flip:false,aside:-1,fuel:0,notch:0,lights:false}]},{at:at+9,speed:0,cars:[{id:102,kind:'fuelTank',flip:false,aside:-1,cargo:{fuel:30}}]});t.next=103;a.trainDo('refit');},stop.at);
  await api(side=>{const a=window.__TIDELAND,p=a.trainPlaceForTest(101,side*4.4,1.35,7);a.teleport(p);a.lookAt(a.trainPlaceForTest(101,0,2,0));},stop.side);await g.wait(2500);
  const look=async name=>{await api(()=>window.__TIDELAND.lookAt(window.__TIDELAND.trainPlaceForTest(101,0,2,0)));await g.wait(300);await g.shot(`${k+1}-${name}`);const {data,info}=await sharp(await g.page.screenshot()).extract({left:440,top:200,width:400,height:240}).removeAlpha().raw().toBuffer({resolveWithObject:true});let sum=0;for(const v of data)sum+=v;return sum/data.length/(info.channels/3);};
  const on=await look('on'),id=await api(at=>window.__TIDELAND.switchesForTest().filter(s=>s.id.startsWith('metro-')).map(s=>s.id)[at],k);await api(i=>window.__TIDELAND.switchForTest(i),id);await g.wait(1800);const off=await look('off');
  await api(i=>window.__TIDELAND.switchForTest(i),id);await g.wait(1800);const again=await look('again');
  g.check(off<on*.45&&again>on*.8,`${stop.id}: the train goes dark with the station`,`mean ${on.toFixed(1)}, off ${off.toFixed(1)}, on again ${again.toFixed(1)}`);}
await g.finish();await g.browser.close();
