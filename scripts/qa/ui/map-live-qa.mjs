/**
 * Living map in the running game: hour, lamps, power lines, clouds, surf, snow, real outlines, trees and rocks, one card for all places.
 * PART=land (outlines, trees, cost) or PART=sky (hours, lamps, snow, motion, cards); both parts without it.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/ui/map-live-qa.mjs
 */
import path from 'node:path';
import {openGame} from '../lib/play.mjs';
const part=process.env.PART??'all',g=await openGame({name:`map-live-${part}`}),{page,api}=g;await page.setViewportSize({width:1600,height:900});await g.world(process.env.TIDELAND_QA_SEED??'731942');
await api(()=>{const a=window.__TIDELAND;a.dev('god');a.dev('testing');a.setWeatherForTest('clear');a.setHourForTest(12);});await g.wait(1500);
const picture=name=>page.screenshot({path:path.join(g.out,`${name}.jpg`),type:'jpeg',quality:92}),map=(fn,arg)=>page.evaluate(fn,arg);
const open=async()=>{await page.keyboard.press('KeyM');await page.locator('.map-v19').waitFor({state:'visible'});await g.wait(400);},close=async()=>{await page.keyboard.press('Escape');await g.ready('playing');};
const rest=()=>g.until(()=>{const m=window.__TIDELAND_UI.map,v=m.painter.close?.view;return v&&!m.painter.working&&Math.abs(v.x-(m.centre.x-document.querySelector('.map-v19 canvas').clientWidth/2/m.scale))<1e-6;});
const go=async(p,zoom)=>{await map(([p,zoom])=>{const m=window.__TIDELAND_UI.map;m.centre={x:p.x,z:p.z};m.zoom=zoom;},[p,zoom]);await g.wait(150);await rest();await g.wait(200);};
/** Mean red, green and blue of the middle of the map. */
const tone=()=>map(()=>{const c=document.querySelector('.map-v19 canvas'),s=document.createElement('canvas');s.width=s.height=32;const x=s.getContext('2d',{willReadFrequently:true});x.drawImage(c,c.width*.3,c.height*.25,c.width*.4,c.height*.5,0,0,32,32);const d=x.getImageData(0,0,32,32).data,o=[0,0,0];for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)o[k]+=d[i+k]/1024;return o.map(v=>+v.toFixed(1));});
const hour=async h=>{await close();await api(h=>window.__TIDELAND.setHourForTest(h),h);await g.wait(700);await open();await rest();await g.wait(300);};

// A small powered base with a fire, near the player.
const base=await api(()=>{const a=window.__TIDELAND,s=a.sim().state,p=s.player.position,at=(x,z)=>({x:p.x+x,y:a.groundHeightForTest?.(p.x+x,p.z+z)??p.y,z:p.z+z}),st=(id,kind,x,z,more={})=>({id,kind,position:at(x,z),rotation:0,inventory:Array(more.slots??0).fill(null),active:true,job:null,...more,slots:undefined});
  s.progression.stations.push(st('qa-gen','generator',0,4,{slots:1,job:{recipe:'fuel',remaining:9000}}),st('qa-switch','powerSwitch',3,4),st('qa-lamp','lamp',7,4),st('qa-lamp2','lamp',3,9),st('qa-fire','campfire',-5,2,{slots:3,job:{recipe:'fuel',remaining:9000}}));
  const piece=(id,pieceType,x,z,grade,rotation=0)=>({id,pieceType,position:at(x,z),rotation,health:{wood:250,stone:600,metal:1000}[grade],currentHealth:{wood:250,stone:600,metal:1000}[grade],maxHealth:{wood:250,stone:600,metal:1000}[grade],grade,createdAt:s.elapsed});
  s.structures.push(...[['wood',12],['stone',15],['metal',18]].flatMap(([grade,x])=>[piece(`qa-${grade}`,'foundation',x,-4,grade),piece(`qa-${grade}-w`,'wall',x,-5.5,grade)]));return{x:p.x,z:p.z};});
await g.wait(800);await open();
const live=()=>map(()=>{const l=window.__TIDELAND_UI.map.last.live;return{sky:l.sky,lights:l.lights,lines:l.lines.length,structures:l.structures.length,still:l.still};});
let l=await live();g.check(l.lights.filter(x=>x.kind==='lamp').length===2&&l.lights.some(x=>x.kind==='fire')&&l.lines>=3&&l.structures>=6,'lamps with power, the fire, the wires and the buildings reach the map',JSON.stringify({lights:l.lights.length,lines:l.lines,structures:l.structures}));
await page.locator('[data-map="fit"]').click();await page.mouse.move(800,20);await rest();await g.wait(300);const day=await tone();await picture('island-day');
if(part!=='sky'){
const wood=await map(()=>{const m=window.__TIDELAND_UI.map,p=m.source.pois.find(p=>p.kind===21)??m.source.pois[0];return p.position;});
for(const [zoom,name] of [[4,'middle'],[12,'close']]){await go({x:base.x+4,z:base.z},zoom);await picture(`base-day-${name}`);}
const cost=await map(()=>({...window.__TIDELAND_UI.map.cost}));g.check(cost.shown>0,'standing trees are drawn close up',`${cost.shown}`);g.check(cost.plants<2,'trees and rocks cost less than 2 ms',`${cost.plants.toFixed(2)} ms, whole drawing ${cost.draw.toFixed(2)} ms`);
g.check(await map(()=>window.__TIDELAND_UI.map.zoom)===12,'the map goes up to twelve times');await go(wood,12);await picture('place-day');
// The densest wood at the zoom where most trees are on screen.
const worst=await map(()=>{const m=window.__TIDELAND_UI.map,p=m.plants,n=new Map();for(let i=0;i<p.length;i+=4){const k=`${Math.round(p[i]/80)},${Math.round(p[i+1]/80)}`;n.set(k,(n.get(k)??0)+1);}const[k]=[...n].sort((a,b)=>b[1]-a[1])[0],[x,z]=k.split(',').map(v=>v*80);return{x,z,all:p.length/4};});
let slow=0,shown=0,whole=0;for(const zoom of [3.5,5,8]){await go(worst,zoom);const c=await map(async()=>{const m=window.__TIDELAND_UI.map,all=[],draw=[];for(let i=0;i<20;i++){m.drawn='';await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));all.push(m.cost.plants);draw.push(m.cost.draw);}all.sort((a,b)=>a-b);draw.sort((a,b)=>a-b);return{p:all[10],d:draw[10],shown:m.cost.shown};});slow=Math.max(slow,c.p);whole=Math.max(whole,c.d);shown=Math.max(shown,c.shown);}
g.check(slow<2,'the densest wood stays under 2 ms',`${slow.toFixed(2)} ms for ${shown} of ${worst.all}, whole drawing ${whole.toFixed(2)} ms`);await picture('wood');
// Felled trees vanish at the next opening.
await go({x:base.x,z:base.z},8);const near=await map(()=>window.__TIDELAND_UI.map.plants.length/4);await close();await api(()=>{const a=window.__TIDELAND,s=a.sim().state;let n=0;for(const t of a.nodes())if(t.kind==='tree'&&n<5){s.nodeChanges[t.id]=0;n++;}window.__felled=n;});await open();await go({x:base.x,z:base.z},8);
const felled=await api(()=>window.__felled);g.check(await map(()=>window.__TIDELAND_UI.map.plants.length/4)===near-felled,'felled trees are gone from the map',`${felled}`);
}
if(part!=='land'){
// Night and dusk.
await hour(0);await page.locator('[data-map="fit"]').click();await rest();await g.wait(300);const night=await tone();await picture('island-night');g.check(night[0]+night[1]+night[2]<(day[0]+day[1]+day[2])*.72&&night[2]>night[0],'the night darkens the map and turns it blue',`${day} > ${night}`);
await go({x:base.x+4,z:base.z},12);await picture('base-night');const lit=await tone();await api(()=>{window.__TIDELAND.sim().state.progression.stations.find(s=>s.id==='qa-switch').active=false;});await g.wait(300);l=await live();g.check(!l.lights.some(x=>x.kind==='lamp')&&l.lines===0,'without power no lamp and no wire');await g.wait(300);const dark=await tone();g.check(lit[0]>dark[0]+1,'lamps light up the map',`${lit} / ${dark}`);
await api(()=>{const p=window.__TIDELAND.sim().state.progression;p.placePower={on:true,lit:true,tanks:{}};});await g.wait(300);l=await live();const house=l.lights.find(x=>x.kind==='lighthouse');g.check(!!house&&l.lights.filter(x=>x.kind==='place').length>=2,'the lighthouse, the petrol station and the substation shine once they have power');if(house){await go(house,4);await picture('lighthouse-night');}
const train=await map(()=>window.__TIDELAND_UI.map.last.rail?.trains.find(t=>t.beam&&!t.under));if(train){await go(train,6);await picture('train-night');}
await hour(17.7);await page.locator('[data-map="fit"]').click();await rest();await g.wait(300);const dusk=await tone();await picture('island-dusk');g.check(dusk[0]/dusk[2]>day[0]/day[2],'the evening is warmer than the day',`${dusk}`);
// Snow, clouds, motion.
await hour(12);await close();await api(()=>{window.__TIDELAND.sim().state.progression.weather.cover=Array(16).fill(1);});await g.wait(300);await open();await page.locator('[data-map="fit"]').click();await g.wait(1200);await rest();const white=await tone();await picture('island-snow');g.check(white[0]+white[1]+white[2]>day[0]+day[1]+day[2]+25,'lying snow is on the map',`${day} > ${white}`);
const motion=()=>map(async()=>{const m=window.__TIDELAND_UI.map,a=m.drawn;await new Promise(r=>setTimeout(r,400));return a!==m.drawn;});g.check(await motion(),'clouds and waves move');
await page.locator('[data-layer="sky"]').click();await g.wait(300);g.check(!(await motion()),'without the layer the map rests');await page.locator('[data-layer="sky"]').click();
await page.emulateMedia({reducedMotion:'reduce'});await g.wait(200);g.check((await live()).still&&!(await motion()),'reduced motion stops clouds and waves');await page.emulateMedia({reducedMotion:'no-preference'});
await close();await api(()=>window.__TIDELAND.setWeatherForTest('storm'));await g.wait(6000);await open();await page.locator('[data-map="fit"]').click();await rest();await picture('island-storm');
// One card for every kind of place; the same without a railway.
const places=await map(()=>{const s=window.__TIDELAND_UI.map.source;return{stop:s.rail?.stops.find(x=>!x.under)?.id,lab:s.labs?.[0]?.id,rig:s.rigs?.[0]?.id};});
for(const [kind,id] of Object.entries(places)){if(!id)continue;await page.locator(`.key .stops [data-stop="${id}"]`).click();await g.wait(250);g.check(await page.locator('.stn').isVisible()&&(await page.locator('.stn h3').innerText()).length>2,`the card of a ${kind}`,(await page.locator('.stn h3').innerText()));await rest();await picture(`card-${kind}`);}
await map(()=>window.__TIDELAND_UI.map.setLanguage(true));g.check((await page.locator('.map-v19 .lay').textContent()).includes('Mraky a vlny'),'the layer has a Czech name');
}
await g.finish();await g.browser.close();
