// Squirrels, crabs, frogs, butterflies and dragonflies in the running game: each in its own place, on the ground, close up, and what they cost.
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'critters'}),{api,wait,shot}=g,only=process.env.TIDELAND_QA_ONLY?.split(','),check=(label,value,detail='')=>{g.check(value,label,detail);return true;};
await g.world();await g.page.addStyleTag({content:'.game-screen,.game-screen *,.notifications,.notifications *{visibility:hidden!important}'});
// Portraits are taken where plants are thin, or grass would hide half of them.
const plants=thin=>api(t=>window.__TIDELAND.settingsForTest({foliageDensity:t?.25:1,foliageDistance:t?.5:1,vegetationDistance:t?'low':'high'}),thin);
const state=()=>api(()=>window.__TIDELAND.crittersForTest()),at=(x,z,yaw=0,pitch=-.05)=>api(a=>window.__TIDELAND.standForTest(...a),[x,z,yaw,pitch]);
const setup=(weather,hour)=>api(([w,h])=>{window.__TIDELAND.setWeatherForTest(w);window.__TIDELAND.setHourForTest(h);},[weather,hour]);
const wish=kind=>api(k=>window.__TIDELAND.critterWishForTest(k),kind),photo=(id,distance,side)=>api(a=>window.__TIDELAND.critterPhotoForTest(...a),[id,distance,side]);
const places=await api(()=>{const a=window.__TIDELAND,trees=a.nodes().filter(n=>n.kind==='tree').map(n=>n.position),wood=trees.filter(p=>a.biomeAt(p.x,p.z)==='TEMPERATE FOREST');let forest=wood[0],most=0;for(let i=0;i<wood.length;i+=7){const n=trees.filter(o=>Math.hypot(o.x-wood[i].x,o.z-wood[i].z)<40).length;if(n>most){most=n;forest=wood[i];}}
  const pools=a.scenePositionsForTest('Marsh pools',200),marsh=pools.map(p=>({...p,n:pools.filter(o=>Math.hypot(o.x-p.x,o.z-p.z)<30).length})).sort((p,q)=>q.n-p.n)[0];
  let beach=null,meadow=null;for(let r=10;r<700&&(!beach||!meadow);r+=9)for(let i=0;i<40;i++){const t=i/40*Math.PI*2,x=Math.sin(t)*r,z=Math.cos(t)*r,h=a.height(x,z);if(!beach&&h>.5&&h<.9&&a.biomeAt(x,z)==='COAST'&&!trees.some(o=>Math.hypot(o.x-x,o.z-z)<9))beach={x,z};if(!meadow&&h>4&&/GRASSLAND/.test(a.biomeAt(x,z))&&/GRASSLAND/.test(a.biomeAt(x+18,z))&&/GRASSLAND/.test(a.biomeAt(x-18,z))&&/GRASSLAND/.test(a.biomeAt(x,z+18)))meadow={x,z};}
  return{forest:{x:forest.x+2.6,z:forest.z+2.6},marsh,beach,meadow};});
console.log(JSON.stringify(places));
const VIEWS={squirrel:{place:'forest',d:1.9,calm:c=>c.mode==='sit'&&c.pose>.9,busy:c=>c.mode==='run'&&c.gait>.7},crab:{place:'beach',d:1.3,calm:c=>c.mode==='sit',busy:c=>c.mode==='run'&&c.gait>.7},frog:{place:'marsh',d:.8,calm:c=>c.mode==='sit',busy:c=>c.mode==='hop'&&c.pose>.6},butterfly:{place:'meadow',d:.85,calm:c=>c.mode==='sit',busy:c=>c.mode==='fly'},dragonfly:{place:'marsh',d:1,calm:c=>c.mode==='fly',busy:c=>c.mode==='fly'}};
// Reeds and ferns have no body; the one with the most room around it is photographed.
const tall=await api(()=>['Marsh reeds','Ground cover reed_a lod0','Ground cover reed_b lod0','Ground cover fern_a lod0','Ground cover fern_b lod0'].flatMap(n=>window.__TIDELAND.scenePositionsForTest(n,4000).map(p=>[p.x,p.z])));
const room=c=>Math.min(9,...tall.map(([x,z])=>Math.hypot(x-c.x,z-c.z)));
const waitFor=async(kind,test,tries=160,space=0)=>{for(let i=0;i<tries;i++){const c=(await state()).critters.filter(c=>c.kind===kind&&c.size>.98&&test(c)).sort((a,b)=>room(b)-room(a))[0];if(c&&(room(c)>=space||i>tries*.8))return c;await wait(60);}return null;};
const costs=[];await plants(true);
for(const [kind,v] of Object.entries(VIEWS)){
  if(only&&!only.includes(kind))continue;const p=places[v.place];check(`there is a place for the ${kind}`,!!p);await setup('clear',11);await at(p.x+(v.place==='marsh'?3:0),p.z);await wait(4500);await wish(kind);await wait(3000);
  const all=(await state()).critters.filter(c=>c.kind===kind);check(`${kind} lives in the ${v.place}`,all.length>0,`${all.length}`);
  check(`no ${kind} stands in something solid or below the ground`,all.every(c=>(c.free||['climb','hide'].includes(c.mode))&&(c.y>=c.ground-.001||c.mode==='dig'||c.mode==='swim')),JSON.stringify(all.map(c=>[c.mode,+(c.y-c.ground).toFixed(3),c.free])));
  const calm=await waitFor(kind,v.calm,260,v.place==='marsh'?1.5:0);check(`a ${kind} rests`,!!calm);
  for(const [side,name] of [[.9,'front'],[1.57,'side'],[2.5,'back']]){await photo(calm.id,v.d,side);await wait(140);await shot(`${kind}-${name}`);}
  await photo(calm.id,4,.8);await wait(140);await shot(`${kind}-4m`);await photo(null);
  const busy=await waitFor(kind,v.busy,200,v.place==='marsh'?1.5:0);if(busy){await photo(busy.id,v.d*1.15,1.2);await wait(50);await shot(`${kind}-moving`);await photo(null);}
  if(kind==='squirrel'){const c=(await state()).critters.find(c=>c.kind===kind);await at(c.x+1.5,c.z+1.5);const up=await waitFor(kind,c=>c.mode==='climb'&&c.y>c.ground+.5,120);check('a scared squirrel climbs a trunk',!!up);for(const [i,side] of [.8,-.8,2].entries()){await photo(up.id,1.9,side);await wait(60);await shot(`squirrel-climbing${i||''}`);}await photo(null);}
  const s=await state();costs.push([kind,s.shown]);await wish(null);
}
await plants(false);
if(!only){
  // The natural mix: appearance distance, night, rain and cost.
  for(const name of ['forest','beach','marsh','meadow']){await setup('clear',11);await at(places[name].x,places[name].z);await wait(9000);const s=await state();console.log(name,JSON.stringify(s.shown),JSON.stringify(s.stats));check(`${name}: at most 6 draw calls`,s.shown.draws<=6,`${s.shown.count} animals, ${s.shown.draws} draws, ${Math.round(s.shown.triangles)} triangles, ${s.shown.milliseconds.toFixed(3)} ms`);check(`${name}: cheap for the processor`,s.shown.milliseconds<.15,`${s.shown.milliseconds.toFixed(3)} ms`);await shot(`place-${name}`);}
  const s=await state();check('none appears close to the player',s.stats.nearestAppearance>=13,`${s.stats.nearestAppearance.toFixed(1)} m`);
  await setup('clear',23.5);await at(places.marsh.x+3,places.marsh.z);await wait(16000);const night=(await state()).shown.kinds,heard=await api(()=>window.__TIDELAND.heardForTest());check('butterflies and dragonflies sleep at night',!night.butterfly&&!night.dragonfly&&!night.squirrel,JSON.stringify(night));check('frogs call at night',heard.some(h=>h.cue==='critter.frog.croak'),[...new Set(heard.map(h=>h.cue))].join(', '));
}
await g.finish({places,costs});await g.browser.close();
