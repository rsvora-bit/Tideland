/**
 * Pictures of the same places in two builds. The first run (SIDE=after) finds the places and stores them, the second (SIDE=before) reuses them,
 * so seed, position, direction, hour and weather are the same. Every picture is listed with them in metadata.
 *   SIDE=after|before TIDELAND_GALLERY_SHA=<commit of the build> TIDELAND_QA_URL=<build> node scripts/qa/visual/package-gallery-qa.mjs
 */
import {openGame} from '../lib/play.mjs';
import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
const side=process.env.SIDE==='before'?'before':'after',g=await openGame({name:'package-gallery',width:1920,height:1080}),{page,api}=g,file=path.join(g.out,'places.json'),only=process.env.ONLY?.split(','),shots={};
const settings={quality:process.env.TIDELAND_GALLERY_QUALITY??'high',vsync:true,fpsLimit:0};
await g.world();await api(s=>{const a=window.__TIDELAND;a.settingsForTest(s);a.setWeatherForTest('clear');a.setHourForTest(11);},settings);await g.lock();
const find=()=>api(()=>{const a=window.__TIDELAND,trees=a.nodes().filter(n=>n.kind==='tree'),round=(x,z,r)=>trees.filter(t=>Math.hypot(t.position.x-x,t.position.z-z)<r).length,out={},eye=1.66,put=(name,x,z,yaw,pitch=-.03)=>{out[name]={x,z,yaw,pitch};};
  const free=(x,z)=>!a.insideSolidForTest({x,y:a.height(x,z)+.06,z})&&round(x,z,2.6)===0;
  // The best standing place for each kind of land: many trees ahead, none in the face, level ground.
  const look=(name,biome,wanted)=>{let best=null,score=-1e9;for(let i=0;i<5000;i++){const t=i*2.39996,r=50+i*.13,x=Math.cos(t)*r,z=Math.sin(t)*r,y=a.height(x,z);if(y<1.2||y>50||!biome.test(a.biomeAt(x,z))||a.slope(x,z)>.3||!free(x,z))continue;for(let k=0;k<4;k++){const yaw=k*Math.PI/2+.3,ax=x-Math.sin(yaw)*22,az=z-Math.cos(yaw)*22,n=round(ax,az,17),v=-Math.abs(n-wanted)-round(x-Math.sin(yaw)*5,z-Math.cos(yaw)*5,4)*3-Math.abs(a.height(ax,az)-y)*.25;if(v>score){score=v;best=[x,z,yaw];}}}if(best)put(name,...best);};
  look('forest',/FOREST/,26);look('meadow',/GRASS/,7);look('wetland',/MARSH|WET/,12);look('coast-trees',/COAST/,9);
  for(let r=280;r<815;r+=3)if(a.height(r,0)<-7){put('swimming',r,0,-Math.PI/2,-.1);break;}
  const spots=a.containersForTest?.().spots??[],at=(name,ok,d=4.2)=>{for(const s of spots.filter(ok))for(let k=0;k<12;k++){const t=k/12*Math.PI*2,x=s.x+Math.cos(t)*d,z=s.z+Math.sin(t)*d;if(Math.abs(a.height(x,z)-s.y)<.7&&free(x,z)&&free((x+s.x)/2,(z+s.z)/2)){put(name,x,z,Math.atan2(x-s.x,z-s.z),-.26);return;}}};
  at('barrels-road',s=>/^road/.test(s.id)&&s.kind==='barrelYellow');at('junk-heap',s=>s.kind==='scrapPile');at('food-crate',s=>s.kind==='foodCrate',3.2);at('barrels-pier',s=>/poi-6|poi-5/.test(s.id)&&/barrel/.test(s.kind));
  let yard=null;for(let i=0;i<4000&&!yard;i++){const t=i*2.39996,r=40+i*.14,x=Math.cos(t)*r,z=Math.sin(t)*r;if(a.height(x,z)>3&&/GRASS/.test(a.biomeAt(x,z))&&a.slope(x,z)<.09&&round(x,z,13)===0&&[...Array(9)].every((_,k)=>free(x-6+k*1.5,z-4)))yard=[x,z];}if(yard)put('stations',yard[0],yard[1],0,-.16);return out;});
const places=side==='after'?await find():JSON.parse(fs.readFileSync(file,'utf8'));if(side==='after'&&!only)fs.writeFileSync(file,JSON.stringify(places,null,1));
const stand=async(p,ms=2600)=>{await api(p=>window.__TIDELAND.standForTest(p.x,p.z,p.yaw,p.pitch),p);await g.wait(ms);};
const save=async(name,note={})=>{const file=`${name}-${side}.webp`;await sharp(await page.screenshot()).webp({quality:88}).toFile(path.join(g.out,file));shots[file]={...await api(()=>{const a=window.__TIDELAND,p=a.renderProbeForTest(),c=a.renderingSnapshotForTest?.();return{position:p.player,camera:p.camera,direction:c?.camera?.quaternion,seed:a.snapshot().seed,worldRevision:a.snapshot().worldRevision,hour:a.snapshot().timeOfDay};}),...note};console.log(file);};
const want=name=>!only||only.includes(name);
for(const name of ['forest','meadow','wetland','coast-trees','barrels-road','junk-heap','food-crate','barrels-pier'])if(places[name]&&want(name)){await stand(places[name]);await save(name);}
if(want('swimming')&&places.swimming){await stand(places.swimming,1200);await page.keyboard.down('w');await g.wait(1900);await save('swimming',{keys:'W held'});await page.keyboard.up('w');}
if(want('stations')&&places.stations){const p=places.stations;await api(({p,kinds})=>{const a=window.__TIDELAND;kinds.forEach((kind,i)=>{const x=p.x-5+i*2.6,z=p.z-4.2;a.stationPlace(kind,{x,y:a.height(x,z)+.02,z});});},{p,kinds:side==='after'?['workbench1','workbench2','workbench3','cookingBench','largeStorage']:['workbench1','workbench2','workbench3','campfire','storage']});await stand(p);await save('stations');}
if(want('birds')){let seen=null;for(let i=0;i<40&&!seen;i++){await stand(places[i%2?'forest':'meadow'],900);seen=await api(()=>{const a=window.__TIDELAND,b=a.birdLifeForTest().birds.filter(b=>b.mode==='perch'||b.seated),near=b.map(p=>({p,n:b.filter(q=>q!==p&&Math.hypot(q.x-p.x,q.z-p.z)<5).length})).sort((x,y)=>y.n-x.n)[0];return near&&(near.n>0||b.length)?{id:near.p.id,n:near.n}:null;});if(seen&&seen.n<1&&i<34)seen=null;}
  // A bird that flies off before the picture is taken is followed by the next one that sits.
  const sits=id=>api(id=>window.__TIDELAND.birdLifeForTest().birds.some(b=>b.id===id&&b.mode==='perch'&&b.fold>.9),id),next=()=>api(()=>{const a=window.__TIDELAND;return a.birdLifeForTest().birds.find(b=>b.mode==='perch'&&!b.flock&&b.fold>.9&&b.y>a.height(b.x,b.z)+1.5)?.id??null;});
  await api(()=>window.__TIDELAND.birdWishForTest('robin'));await g.wait(2600);
  for(let i=0;seen&&i<40;i++){const id=await next();if(id===null){await g.wait(900);continue;}seen.id=id;await api(id=>window.__TIDELAND.birdPhotoForTest(id,7.6),seen.id);await g.wait(260);if(await sits(seen.id))break;}
  if(seen){await save('birds',{birdsWithin5m:seen.n+1});await api(()=>window.__TIDELAND.birdPhotoForTest(null));}else console.log('no perched birds');}
if(want('animals')&&side==='after')for(const [kind,place] of [['squirrel','forest'],['frog','wetland'],['crab','coast-trees'],['butterfly','meadow'],['dragonfly','wetland']]){await stand(places[place],400);let id=null;for(let i=0;i<30&&id===null;i++){await api(k=>window.__TIDELAND.critterWishForTest(k),kind);await g.wait(300);id=await api(k=>window.__TIDELAND.crittersForTest().critters.find(c=>c.kind===k)?.id??null,kind);}if(id===null){console.log(`no ${kind}`);continue;}await api(id=>window.__TIDELAND.critterPhotoForTest(id,1.1),id);await g.wait(700);await save(`animal-${kind}`);await api(()=>window.__TIDELAND.critterPhotoForTest(null));await api(()=>window.__TIDELAND.critterWishForTest(null));}
if(want('map')){await page.keyboard.press('m');await g.wait(2500);await save('map');await page.keyboard.press('Escape');}
const meta=path.join(g.out,`metadata-${side}.json`),old=only&&fs.existsSync(meta)?JSON.parse(fs.readFileSync(meta,'utf8')).shots:{};
fs.writeFileSync(meta,JSON.stringify({side,commit:process.env.TIDELAND_GALLERY_SHA??null,size:'1920x1080',settings,weather:'clear',device:await api(()=>window.__TIDELAND.graphicsDeviceInfo()),shots:{...old,...shots}},null,1));
console.log(g.errors);await g.browser.close();
