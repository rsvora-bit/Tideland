/** The garden in the real game: place, sow, water, grow, harvest, save. Pictures of every stage.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/world/garden-qa.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'garden'}),{api,page}=g;await g.world('731942');
const hold=async id=>{const slot=await api(id=>{const s=window.__TIDELAND.sim(),i=s.state.inventory.findIndex(x=>x?.itemId===id);if(i>5){s.moveItem(i,2,false);return 2;}return i;},id);await page.keyboard.press(`Digit${slot+1}`);await g.wait(700);};
const bed=kind=>api(kind=>window.__TIDELAND.sim().state.progression.stations.find(s=>s.kind===kind),kind);
const use=async()=>{await page.keyboard.press('KeyE');await g.wait(350);};
try{
  const at=await api(()=>{const a=window.__TIDELAND;a.settingsForTest({language:'cs'});a.setHourForTest(11);a.command?.('weather clear');const s=a.sim();for(const [id,n] of Object.entries({berrySeeds:12,herbSeeds:12,flaxSeeds:12,wateringCan:1}))s.addItem(id,n);
    const p=s.state.player.position;for(let r=4;r<90;r+=2)for(let k=0;k<24;k++){const x=p.x+Math.cos(k*.2618)*r,z=p.z+Math.sin(k*.2618)*r,y=a.height(x,z);if(y<2.5)continue;let flat=true;for(const [u,v] of [[2,0],[-3,0],[0,2],[0,-2],[0,4]])if(Math.abs(a.height(x+u,z+v)-y)>.22)flat=false;if(flat&&a.nodes().every(n=>Math.hypot(n.position.x-x,n.position.z-z)>4.5))return{x,y,z};}return null;});
  g.check(!!at,'flat ground for a garden');
  await api(p=>{const a=window.__TIDELAND;a.stationPlace('planterBox',p);const q={x:p.x-2.4,z:p.z};a.stationPlace('smallPlanter',{...q,y:a.height(q.x,q.z)});},at);
  const view=(dx=.3,dz=2.1,up=0)=>api(([p,dx,dz,up])=>{const a=window.__TIDELAND,x=p.x+dx,z=p.z+dz;a.teleport({x,y:a.height(x,z)+.08+up,z});a.lookAt({x:p.x,y:p.y+.4,z:p.z});},[at,dx,dz,up]);
  await view();await g.wait(1500);await g.lock();await g.shot('1-empty');
  for(const id of ['berrySeeds','herbSeeds','flaxSeeds']){await hold(id);for(let i=0;i<3;i++)await use();}
  let s=await bed('planterBox');g.check(s.garden.plots.map(p=>p?.crop).join()==='berries,berries,berries,herbs,herbs,herbs,flax,flax,flax','seeds in the hand are sown one by one');
  await hold('wateringCan');await use();s=await bed('planterBox');g.check(s.garden.water>.9,'the can waters the soil',`${s.garden.water.toFixed(2)}`);
  const can=await api(()=>window.__TIDELAND.sim().state.inventory.find(x=>x?.itemId==='wateringCan').condition);g.check(can===7,'three of nine pours used',`condition ${can}`);
  await api(()=>{const s=window.__TIDELAND.sim().state.progression.stations.find(x=>x.kind==='smallPlanter');['berries','herbs','flax'].forEach((crop,i)=>s.garden.plots[i]={crop,growth:.4,health:.35});});
  for(const [i,growth] of [.05,.5,.9,1].entries()){await api(v=>{for(const p of window.__TIDELAND.sim().state.progression.stations.find(x=>x.kind==='planterBox').garden.plots)if(p)p.growth=v;},growth);await g.wait(700);await g.shot(`${i+2}-stage`);}
  const before=await api(()=>({b:window.__TIDELAND.sim().count('berries'),h:window.__TIDELAND.sim().count('herbs'),f:window.__TIDELAND.sim().count('fiber')}));
  await api(()=>{const s=window.__TIDELAND.sim().state;s.activeSlot=5;});await g.wait(400);
  await api(()=>window.__TIDELAND.stationOpen(window.__TIDELAND.sim().state.progression.stations.find(x=>x.kind==='planterBox').id));await g.wait(900);await g.shot('6-window');
  await page.locator('.garden-plot.ripe').first().click();await g.wait(400);g.check((await bed('planterBox')).garden.plots[0]===null,'one plant is harvested from the window');await page.locator('[data-order="harvest"]').click();await g.wait(500);
  const after=await api(()=>({b:window.__TIDELAND.sim().count('berries'),h:window.__TIDELAND.sim().count('herbs'),f:window.__TIDELAND.sim().count('fiber')}));g.check(after.b-before.b===24&&after.h-before.h===18&&after.f-before.f===150,'the whole harvest is in the pack',JSON.stringify(after));
  await page.locator('[data-order="fill"]').click();await g.wait(400);g.check((await bed('planterBox')).garden.plots.every(Boolean),'all empty plots are sown at once');await page.keyboard.press('Escape');await g.wait(400);
  await api(()=>{const a=window.__TIDELAND;a.sim().state.progression.stations.find(x=>x.kind==='planterBox').garden.plots.forEach((p,i)=>{p.growth=[.1,.5,.8,1][i%4];});a.save();});const saved=await bed('planterBox');
  await page.reload();await g.ready('menu');await page.locator('[data-action="continue"]').click();await g.ready('playing');await g.wait(1500);const back=await bed('planterBox');
  g.check(back.garden.plots.map(p=>p.crop).join()===saved.garden.plots.map(p=>p.crop).join()&&back.garden.plots.every((p,i)=>Math.abs(p.growth-saved.garden.plots[i].growth)<.02),'the garden is the same after loading');
  await view(-1.3,3.4);await g.wait(1500);await g.shot('7-loaded');await g.finish();
}finally{await g.browser.close();}
