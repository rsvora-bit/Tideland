/**
 * Flying through the ground to look at the metro (X12, X13): views over and under the ground, the whole line, and the way back.
 * TIDELAND_QA_SEED picks the island, TIDELAND_QA_ISLAND=1 the Development Island. Pictures go to TIDELAND_QA_DIR.
 */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',island=!!process.env.TIDELAND_QA_ISLAND,g=await openGame({name:`underground-flight-${island?'island':seed}`}),{api}=g;
if(island)await g.island();else{await g.world(seed);await api(()=>window.__TIDELAND.dev('testing'));}
const state=()=>api(()=>window.__TIDELAND.undergroundViewForTest()),press=async code=>{await g.page.keyboard.press(code);await g.wait(250);};
const look=async(p,at)=>{await api(([p,at])=>window.__TIDELAND.standAtForTest(p,at),[p,at]);await g.wait(700);};
const line=await api(()=>{const a=window.__TIDELAND,r=a.transportForTest().rail;return{points:r.points,bed:r.bed,stops:r.stops.map(s=>({id:s.id,at:s.at,under:s.under,entrance:s.entrance})),step:r.length/r.points.length};});
const n=line.points.length,stop=line.stops.find(s=>s.entrance)??line.stops.find(s=>s.under),hall=line.points[Math.round(stop.at/line.step)%n],tunnels=line.points.filter((_,i)=>line.bed[i]==='tunnel'),mid=line.points.reduce((s,p)=>({x:s.x+p.x/n,y:0,z:s.z+p.z/n}),{x:0,y:0,z:0});
const height=(x,z)=>api(([x,z])=>window.__TIDELAND.height(x,z),[x,z]),e=stop.entrance??hall,top=await height(e.x,e.z);
await api(()=>{const a=window.__TIDELAND;a.dev('time',11);a.dev('god');});
const usual=await state();g.check(!usual.open&&usual.covered===0&&usual.shells===0,'normal play knows nothing of it',JSON.stringify(usual.ground));
await api(()=>window.__TIDELAND.dev('fly'));await look({x:e.x+60,y:top+45,z:e.z+60},{x:e.x,y:top,z:e.z});let s=await state();g.check(s.fly&&!s.open&&s.ground.drawn,'a flight over the ground looks as in the game');await g.shot('1-over');
const low=Math.min(...tunnels.map(p=>p.y))-45,far={x:hall.x+(mid.x-hall.x)*.25,y:low,z:hall.z+(mid.z-hall.z)*.25};
await look(far,{x:hall.x,y:hall.y,z:hall.z});s=await state();g.check(s.open&&s.buried&&s.metro&&s.shells>0,'below the ground the metro is there',JSON.stringify(s));await g.shot('2-below-solid');
await press('KeyN');s=await state();const names=s.signs.filter(x=>x.startsWith('Name'));g.check(s.marks&&names.length>=line.stops.length&&s.signs.includes('Line of the railway'),'line and names of the stations',names.join(' | '));await g.shot('3-below-names');
await press('KeyK');s=await state();g.check(s.look==='glass'&&s.ground.transparent&&s.covered>0,'see-through ground',JSON.stringify({covered:s.covered}));await look({x:mid.x,y:low-120,z:mid.z+330},{x:mid.x,y:0,z:mid.z});await g.shot('4-network-from-below');
await look({x:e.x+70,y:top+55,z:e.z+70},{x:hall.x,y:hall.y,z:hall.z});await g.shot('5-over-glass');
await press('KeyK');s=await state();g.check(s.look==='hidden'&&!s.ground.drawn,'hidden ground');await look({x:hall.x+38,y:hall.y+4,z:hall.z+34},{x:hall.x,y:hall.y+1,z:hall.z});await g.shot('6-side-hidden');
await press('KeyN');const train=await api(h=>window.__TIDELAND.trainForTest().units?.map?.(u=>u.now??u)?.sort?.((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z))[0]??h,hall);await look({x:train.x+13,y:hall.y+7,z:train.z+13},{x:train.x,y:hall.y+1,z:train.z});await g.shot('9-station-outside');await look({x:train.x+9,y:hall.y-9,z:train.z+12},{x:train.x,y:hall.y+1,z:train.z});await g.shot('9-station-from-below');await press('KeyN');
await look({x:mid.x,y:300,z:mid.z+420},{x:mid.x,y:0,z:mid.z});await g.shot('7-network-from-above');
await press('KeyK');await press('KeyN');s=await state();g.check(s.look==='solid'&&!s.marks&&s.covered===0&&s.ground.side===0&&!s.ground.transparent&&s.ground.depthWrite,'the ground is back',JSON.stringify(s.ground));
// The whole line at the height of a passenger: inside a tunnel the metro is drawn, never lost, and the view is the one of the game.
const ride=await api(async()=>{const a=window.__TIDELAND,r=a.transportForTest().rail,n=r.points.length,bad=[];let below=0;for(let i=0;i<n;i+=2){const p=r.points[i],q=r.points[(i+1)%n];a.standAtForTest({x:p.x,y:p.y+.4,z:p.z},{x:q.x+(q.x-p.x)*4,y:q.y+2,z:q.z+(q.z-p.z)*4});await new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)));const s=a.undergroundViewForTest(),deep=r.bed[i]==='tunnel'&&r.bed[(i+n-2)%n]==='tunnel'&&r.bed[(i+2)%n]==='tunnel';if(deep){below++;if(!s.metro||s.depth<0||s.open)bad.push([i,s.metro,s.depth,s.open]);}else if(s.buried)bad.push([i,'buried']);const off=Math.hypot(s.eye[0]-p.x,s.eye[2]-p.z);if(off>1)bad.push([i,'off',off]);}return{below,all:Math.ceil(n/2),bad};});
g.check(ride.below>20&&ride.bad.length===0,'the whole line can be flown through',JSON.stringify({...ride,bad:ride.bad.slice(0,6)}));
// Straight up through the ground, and switched off in the middle of the soil.
await look({x:e.x+25,y:top-20,z:e.z+25},{x:e.x,y:top,z:e.z});g.check((await state()).buried,'in the soil again');await look({x:e.x+25,y:top+25,z:e.z+25},{x:e.x,y:top,z:e.z});s=await state();g.check(!s.open&&s.far===usual.far&&s.haze===1&&s.shells===0,'back over the ground everything is as before',JSON.stringify({far:s.far,haze:s.haze}));await g.shot('8-back');
await look({x:e.x+25,y:top-20,z:e.z+25},{x:e.x,y:top,z:e.z});await api(()=>window.__TIDELAND.dev('fly'));await g.wait(3500);const end=await state(),feet=await api(()=>{const a=window.__TIDELAND,p=a.snapshot().player.position;return{p,ground:a.height(p.x,p.z)};});g.check(!end.open&&!end.fly&&feet.p.y>feet.ground-1,'landing below the ground ends on the surface',JSON.stringify(feet));
await g.finish();
