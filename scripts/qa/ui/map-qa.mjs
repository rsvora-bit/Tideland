import fs from 'node:fs';
import path from 'node:path';
import {openGame} from '../lib/play.mjs';

/**
 * Island map: coordinates at every zoom, layers, own markers through save and reload, sizes, older worlds and stalls.
 * TIDELAND_MAP_PICTURES=before only takes the comparison pictures of an older build.
 */
const before=process.env.TIDELAND_MAP_PICTURES==='before',g=await openGame({name:'map'}),{page}=g,stalls={};
const file=name=>path.join(g.out,`${before?'before':'after'}-${name}.jpg`),picture=name=>page.screenshot({path:file(name),type:'jpeg',quality:93});
const canvas='.map-v19 canvas',size=async(width,height)=>{await page.setViewportSize({width,height});await g.wait(250);};
const view=()=>page.evaluate(()=>{const m=window.__TIDELAND_UI.map,p=m.painter;return {centre:{...m.centre},zoom:m.zoom,scale:m.scale,layers:{...m.layers},stats:{...p?.stats},working:p?.working,sharp:p?.close?.view.scale===m.scale*devicePixelRatio||!!p?.close&&p.close.view.width*p.close.view.height>5e6};});
/** The terrain is finished for the view on screen. */
const settled=()=>before?g.wait(500):g.until(()=>{const m=window.__TIDELAND_UI.map,p=m.painter,v=p.close?.view,c=document.querySelector('.map-v19 canvas');if(!v||p.working||!p.labels.length)return false;const x=m.centre.x-c.clientWidth/2/m.scale;return Math.abs(v.x-x)<1e-6&&v.relief===m.layers.relief&&v.contours===m.layers.contours&&v.biomes===m.layers.biomes&&Math.abs(v.width/v.scale-c.clientWidth/m.scale)<4;},null,30000).then(()=>g.wait(60));
/** Longest stop of the page while something happens: long tasks and the largest gap between two frames. */
const watch=async(name,run)=>{
  await page.evaluate(()=>{const s=window.__stall={tasks:[],gap:0,last:performance.now(),on:true};s.observer=new PerformanceObserver(l=>{for(const e of l.getEntries())s.tasks.push(Math.round(e.duration));});s.observer.observe({entryTypes:['longtask']});const step=t=>{if(!s.on)return;s.gap=Math.max(s.gap,t-s.last);s.last=t;requestAnimationFrame(step);};requestAnimationFrame(t=>{s.last=t;requestAnimationFrame(step);});});
  await run();stalls[name]=await page.evaluate(()=>{const s=window.__stall;s.on=false;for(const e of s.observer.takeRecords())s.tasks.push(Math.round(e.duration));s.observer.disconnect();return {longestTaskMs:Math.max(0,...s.tasks),longestFrameGapMs:Math.round(s.gap)};});console.log('STALL',name,JSON.stringify(stalls[name]));
};
const openMap=async()=>{await page.keyboard.press('KeyM');await page.locator('.map-v19').waitFor({state:'visible'});},closeMap=async()=>{await page.keyboard.press('Escape');await g.ready('playing');};
const zoomTo=async(x,y,steps)=>{await page.mouse.move(x,y);for(let i=0;i<Math.abs(steps);i++){await page.mouse.wheel(0,steps>0?-100:100);await g.wait(25);}};
const pictures=async world=>{
  await page.locator('[data-map="fit"]').click();await page.mouse.move(640,20);await settled();await picture(`${world}-island`);
  const spot=await page.evaluate(()=>{const m=window.__TIDELAND_UI.map,p=m.source.pois.find(p=>p.kind===2)??m.source.pois[0];return p?{x:p.position.x*.55,z:p.position.z*.55}:{x:20,z:20};});
  for(const [zoom,name] of [[2.4,'middle'],[6,'close']]){await page.evaluate(([spot,zoom])=>{const m=window.__TIDELAND_UI.map;m.centre={...spot};m.zoom=zoom;},[spot,zoom]);await settled();await picture(`${world}-${name}`);}
};

const wide={width:1920,height:1080};await page.setViewportSize(wide);await g.world('731942');await g.wait(3000);
await watch('playing, map closed',()=>g.wait(2500));
await watch('first opening',async()=>{await openMap();await g.wait(1500);});
await settled();await watch('map open, resting',()=>g.wait(1500));
await watch('zooming and moving',async()=>{await zoomTo(960,540,9);await page.mouse.down();for(let i=0;i<24;i++){await page.mouse.move(960-i*12,540+i*6);await g.wait(16);}await page.mouse.up();await g.wait(700);});
await closeMap();await watch('later opening',async()=>{await openMap();await g.wait(1500);});
await pictures('new');
if(before){fs.writeFileSync(path.join(g.out,'before.json'),JSON.stringify(stalls,null,2));await g.browser.close();process.exit(0);}

const stats=(await view()).stats;g.check(stats.engine==='worker','The terrain is painted by a worker',JSON.stringify(stats));
g.check(stalls['first opening'].longestTaskMs<=Math.max(50,stalls['playing, map closed'].longestTaskMs*1.5),'The first opening does not stall the game',JSON.stringify(stalls['first opening']));

// Coordinates: click a known place at several zooms, read the target back.
const waypoint=()=>page.evaluate(()=>window.__TIDELAND.snapshot().progression.waypoint??null),clear=async()=>{await page.locator('.map-v19 [data-map="clear"]').click();await g.until(()=>!window.__TIDELAND.snapshot().progression.waypoint);};
for(const zoom of [.85,1.7,6,12]){
  const aim={x:-93.5,z:141.25};await page.evaluate(([aim,zoom])=>{const m=window.__TIDELAND_UI.map;m.centre={x:aim.x+30,z:aim.z-20};m.zoom=zoom;},[aim,zoom]);
  const at=await page.evaluate(aim=>{const m=window.__TIDELAND_UI.map,r=document.querySelector('.map-v19 canvas').getBoundingClientRect();return {x:r.left+r.width/2+(aim.x-m.centre.x)*m.scale,y:r.top+r.height/2+(aim.z-m.centre.z)*m.scale,scale:m.scale};},aim);
  await page.mouse.click(at.x,at.y);await g.until(()=>!!window.__TIDELAND.snapshot().progression.waypoint);const p=await waypoint(),off=Math.hypot(p.x-aim.x,p.z-aim.z);g.check(off<=1/at.scale,`A click at zoom ${zoom} sets the target at the clicked place`,`${off.toFixed(2)} m off, one pixel is ${(1/at.scale).toFixed(2)} m`);await clear();
}
await page.locator('[data-map="fit"]').click();await page.mouse.move(700,400);const spotAt=()=>page.evaluate(()=>window.__TIDELAND_UI.map.world(700,400)),a=await spotAt();await zoomTo(700,400,6);const b=await spotAt();g.check(Math.hypot(a.x-b.x,a.z-b.z)<.01,'The wheel zooms at the pointer');
const from=await view();await page.mouse.down();await page.mouse.move(800,460,{steps:4});await page.mouse.up();const to=await view();g.check(Math.abs((from.centre.x-to.centre.x)*to.scale-100)<1&&Math.abs((from.centre.z-to.centre.z)*to.scale-60)<1&&!(await waypoint()),'Dragging moves the map with the pointer and sets no target');

// Layers. Two pictures can only be compared when clouds and waves stand still and the hour keeps its light.
if(!before){await page.emulateMedia({reducedMotion:'reduce'});await g.api(()=>{const a=window.__TIDELAND;a.setWeatherForTest('clear');a.setHourForTest(12);const w=a.sim().state.progression.weather;w.blend=0;w.rain=0;w.storm=0;});await g.wait(500);}
await page.locator('[data-map="fit"]').click();await settled();
const pixels=()=>page.evaluate(()=>{const c=document.querySelector('.map-v19 canvas'),d=c.getContext('2d').getImageData(c.width*.3|0,c.height*.2|0,c.width*.4|0,c.height*.6|0).data;let h=0;for(let i=0;i<d.length;i+=4)h=(h*31+d[i]*3+d[i+1]*5+d[i+2]*7)|0;return h;});
// The browser moves a canvas that is read back to another rasteriser after a few reads; let that happen before comparing.
for(let i=0;i<4;i++){await pixels();await page.evaluate(()=>{window.__TIDELAND_UI.map.drawn='';});await g.wait(80);}
// The two rasterisers differ by up to 17 of 255 at the edges of the signs, so a change is a value that is off by more than 24.
const hold=()=>page.evaluate(()=>{const c=document.querySelector('.map-v19 canvas');window.__held=c.getContext('2d').getImageData(c.width*.3|0,c.height*.2|0,c.width*.4|0,c.height*.6|0).data;}),changed=()=>page.evaluate(()=>{const c=document.querySelector('.map-v19 canvas'),d=c.getContext('2d').getImageData(c.width*.3|0,c.height*.2|0,c.width*.4|0,c.height*.6|0).data;let n=0;for(let i=0;i<d.length;i++)if(Math.abs(d[i]-window.__held[i])>24)n++;return n;});
for(const layer of ['relief','contours','biomes','trails','places','grid']){await hold();const button=page.locator(`[data-layer="${layer}"]`);await button.click();await settled();const off=await changed(),pressed=await button.getAttribute('aria-pressed');if(['relief','biomes'].includes(layer)){await page.mouse.move(640,20);await picture(`layer-without-${layer}`);}await button.click();await settled();const back=await changed();g.check(off>200&&pressed==='false'&&back===0,`Layer ${layer} can be hidden and shown again`,`${off} values change, ${back} stay changed`);}
await page.locator('[data-layer="biomes"]').click();await page.locator(canvas).focus();await page.keyboard.press('Digit7');g.check(!(await view()).layers.grid,'Number keys switch layers');

// Own markers
const markers=()=>page.evaluate(()=>window.__TIDELAND.snapshot().progression.mapMarkers??[]),form=page.locator('.map-v19 .edit');
await page.mouse.click(900,430,{button:'right'});await form.waitFor({state:'visible'});await page.keyboard.type('Mm důl <b>');await page.locator('[data-icon="ore"]').click();await page.locator('.edit input').focus();await picture('marker-editor');await page.keyboard.press('Enter');
let list=await markers();g.check(list.length===1&&list[0].name==='Mm důl <b>'&&list[0].icon==='ore'&&await form.isHidden()&&await g.api(()=>window.__TIDELAND.getScreen())==='station','Right click adds a marker; its name may contain the map key',JSON.stringify(list));
await page.locator('[data-map="add"]').click();await page.keyboard.type('Tábor');await page.keyboard.press('Escape');list=await markers();const me=await page.evaluate(()=>window.__TIDELAND.snapshot().player.position);
g.check(list.length===2&&Math.hypot(list[1].x-me.x,list[1].z-me.z)<.2&&await g.api(()=>!document.querySelector('.map-v19').hidden),'The button marks the position of the player; Escape closes only the editor');
await page.locator('.own [data-own="1"]').click();await page.locator('.edit input').fill('Železo');await page.locator('[data-map="aim"]').click();await g.until(()=>!!window.__TIDELAND.snapshot().progression.waypoint);/* The card is drawn with the next frame. */await g.until(()=>document.querySelector('.map-v19 .tgt h3')?.textContent==='Železo',null,3000).catch(()=>{});const goal=await waypoint();g.check(goal.x===list[0].x&&goal.z===list[0].z&&(await page.locator('.tgt h3').textContent())==='Železo','A marker can be renamed and set as the target');await clear();
await page.locator('[data-own="2"]').click();await page.locator('[data-map="remove"]').click();g.check((await markers()).length===1,'A marker can be deleted');
await page.locator(canvas).focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('KeyN');await page.keyboard.type('Klávesnice');await page.keyboard.press('Enter');list=await markers();g.check(list.length===2&&list[1].name==='Klávesnice','The keyboard alone adds a marker at the cross');
await page.evaluate(()=>{const m=window.__TIDELAND_UI.map,s=m.store;let n=s.read().length;while(n<24){m.add({x:n*14-160,z:n*9-90});n++;}m.closeEditor();m.add({x:0,z:0});});g.check((await markers()).length===24&&await page.locator('[data-map="add"]').isDisabled(),'The list ends at 24 markers');
await page.evaluate(()=>{const s=window.__TIDELAND_UI.map.store;s.write(s.read().filter(m=>m.id<=3));});await g.wait(100);

// Save, reload, older data
const kept=await markers(),layers=(await view()).layers;await closeMap();g.check(await g.api(()=>window.__TIDELAND.save())!==false,'The world is saved');const reload=async()=>{await g.menu();await page.locator('.menu-screen [data-action="continue"]').click();await g.ready('playing');await g.wait(800);};
await reload();g.check(JSON.stringify(await markers())===JSON.stringify(kept),'Markers survive saving and loading',`${kept.length} markers`);await openMap();g.check(JSON.stringify((await view()).layers)===JSON.stringify(layers),'The chosen layers are remembered');
await page.evaluate(()=>{const m=window.__TIDELAND_UI.map;for(const l of Object.keys(m.layers))if(!m.layers[l])m.toggle(l);});

// Sizes
for(const [w,h] of [[1280,720],[1920,1080],[2560,1440],[900,700]]){
  await size(w,h);if(w===900)await page.evaluate(()=>{document.querySelector('.map-v19 .key').open=false;});await page.locator('[data-map="fit"]').click();await page.mouse.move(w/2,10);await settled();await picture(`size-${w}x${h}`);
  const fault=await page.evaluate(()=>{const list=[...document.querySelectorAll('.map-v19 :is(.key,.tgt,.zm,.scale,.hd)')].map(e=>({n:e.className,r:e.getBoundingClientRect()})),out=[];for(const a of list){if(a.r.left<-1||a.r.top<-1||a.r.right>innerWidth+1||a.r.bottom>innerHeight+1)out.push(`${a.n} leaves the screen`);for(const b of list)if(a.n<b.n&&a.r.left<b.r.right-1&&a.r.right>b.r.left+1&&a.r.top<b.r.bottom-1&&a.r.bottom>b.r.top+1)out.push(`${a.n} covers ${b.n}`);}const c=document.querySelector('.map-v19 canvas');if(c.width!==innerWidth||c.height!==innerHeight)out.push('canvas is not sharp');return out;});g.check(!fault.length,`The map fits ${w} × ${h}`,fault.join('; '));
}
await size(2560,1440);await page.evaluate(()=>{window.__TIDELAND_UI.map.zoom=12;});await settled();g.check((await view()).sharp,'The terrain is painted in screen pixels at the highest zoom',`${(await view()).stats.closeMs.toFixed(0)} ms`);await size(1920,1080);

// Czech
await page.evaluate(()=>window.__TIDELAND_UI.map.setLanguage(true));g.check((await page.locator('.map-v19 .lay').textContent()).includes('Vrstevnice')&&(await page.locator('[data-map="add"]').textContent()).toLowerCase()==='označit moji polohu','The map speaks Czech');await page.locator('[data-map="fit"]').click();await page.mouse.move(640,20);await settled();await picture('czech');await closeMap();

// Older worlds: the same save as another generation, once with damaged markers.
for(const [name,generation,revision] of [['revision-5',5,5],['generation-4',4,1]]){
  await g.api(()=>window.__TIDELAND.save());await g.menu();
  await page.evaluate(([generation,revision])=>{const key=Object.keys(localStorage).find(k=>k.endsWith(':slot:1')),s=JSON.parse(localStorage.getItem(key)),p=s.state.progression;s.state.worldGeneration=generation;s.state.worldRevision=revision;s.state.nodeChanges={};s.state.player.position={x:20,y:70,z:20};s.state.progression={version:1,stations:[],lootGenerated:false,weather:p.weather,mapMarkers:[{id:1,x:30,z:30,name:'Old',icon:'star'},{id:2,x:1e7,z:0},'bad']};localStorage.setItem(key,JSON.stringify(s));},[generation,revision]);
  await reload();const own=await markers();g.check(own.length===1&&own[0].name==='Old',`${name} loads; damaged markers are left out`);await openMap();await pictures(name);await closeMap();
}
await g.menu();await page.locator('[data-action="developmentIsland"]').click();await g.ready('playing');await g.wait(800);await page.keyboard.press('KeyM');await page.locator('.map-v19').waitFor({state:'visible'});await pictures('development-island');g.pass('The Development Island has its own map');
await g.finish({stalls,stats});await g.browser.close();
