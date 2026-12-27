/**
 * How a save grows over a long game: a real new island is played for 200 island days with the rules of the game (tests/fixtures/longPlay.ts),
 * then the same text is written to all five slots of the browser, opened and timed. TIDELAND_QA_DAYS changes the list of days.
 */
import {build} from 'esbuild';import {openGame} from '../lib/play.mjs';
const bundle=await build({entryPoints:['tests/fixtures/longPlay.ts'],bundle:true,format:'esm',write:false,platform:'node'}),{playLong,fullStores,saveParts,validateGameState}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const days=(process.env.TIDELAND_QA_DAYS||'1,10,25,50,100,200').split(',').map(Number),g=await openGame({name:'save-growth'}),{page,api}=g;await g.world('731942');
const fresh=await api(()=>{const a=window.__TIDELAND,s=a.snapshot();return{state:s,nodes:a.nodes(),spots:a.containersForTest().spots,animals:a.wildlifeForTest?.()??[]};});
const kb=n=>`${(n/1024).toFixed(0)} KB`,start=saveParts(fresh.state);console.log(`start ${kb(start.all)} · ${fresh.nodes.length} nodes, ${fresh.spots.length} containers, ${fresh.animals.length} animals, ${fresh.state.progression.stations.length} stations`);
const t0=Date.now(),{rows,state}=playLong(fresh.state,fresh.nodes,fresh.spots,fresh.animals.map(a=>({id:a.id,species:a.species,home:a.home??a.position})),days);
for(const r of rows)console.log(`day ${r.day}: ${kb(r.parts.all)} · ${Object.entries(r.parts).filter(([k])=>k!=='all').map(([k,v])=>`${k} ${kb(v)}`).join(', ')} · ${Object.entries(r.counts).map(([k,v])=>`${k} ${v}`).join(', ')} · ${r.valid?'valid':'REFUSED'}`);
g.check(rows.every(r=>r.valid),'the save stays valid on every day',`${days.at(-1)} days in ${((Date.now()-t0)/1000).toFixed(0)} s`);g.check(rows.every(r=>r.counts.drops<=500&&r.counts.worldStations<=64),'things on the ground and world crates stay within their limits');
const largest=fullStores(state),huge=saveParts(largest).all;g.check(validateGameState(largest),'500 full big chests are still a valid save',kb(huge));
const write=async(state,slots)=>page.evaluate(([state,slots])=>{const key=Object.keys(localStorage).find(k=>k.endsWith(':slot:1')).slice(0,-1),text=JSON.stringify({savedAt:Date.now(),state});for(let i=1;i<=5;i++)localStorage.removeItem(key+i);let done=0;try{for(let i=1;i<=slots;i++){localStorage.setItem(key+i,text);done++;}}catch(e){return{done,error:e.name,chars:text.length};}return{done,chars:text.length};},[state,slots]);
await api(()=>window.__TIDELAND.save());await g.menu();const five=await write(state,5);g.check(five.done===5,`all five slots hold a game of ${days.at(-1)} days`,`${kb(five.chars)} each`);
await g.menu();const opened=Date.now();await page.locator('[data-action="continue"]').click();await g.ready('playing');const loadMs=Date.now()-opened;
const times=await api(()=>{const a=window.__TIDELAND,t=[];for(let i=0;i<7;i++){const s=performance.now(),ok=a.save();t.push([ok,performance.now()-s]);}return t;}),ms=times.map(t=>t[1]).sort((a,b)=>a-b)[3];g.check(times.every(t=>t[0]!==false),'the long game can be saved again',`median ${ms.toFixed(1)} ms, opened in ${(loadMs/1000).toFixed(1)} s`);
await g.menu();const worst=await write(largest,5);console.log(`500 full big chests: ${worst.done} of 5 slots fit (${kb(worst.chars)} each${worst.error?`, ${worst.error}`:''})`);
await g.finish({start,rows,loadMs,saveMs:times.map(t=>t[1]),largest:{chars:huge,slots:worst.done}});await g.browser.close();process.exit(0);
