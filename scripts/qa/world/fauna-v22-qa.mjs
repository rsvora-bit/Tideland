// Every animal of v0.22 in the normal world: portrait, movement and what makes it special.   TIDELAND_QA_URL=… node scripts/qa/world/fauna-v22-qa.mjs [species,…]
import {openGame} from '../lib/play.mjs';
const only=process.argv[2]?.split(',')??process.env.TIDELAND_QA_SPECIES?.split(','),game=await openGame({name:`fauna-v22${only?`-${only[0]}`:''}`}),{page}=game;
const VIEW={islandWolf:[4,.6],coastalBoar:[3.6,.5],islandDeer:[4.6,1],islandFox:[2.6,.35],islandHare:[1.8,.22],mountainGoat:[4,.7],brownBear:[5.6,.8],polarBear:[6,.85],snake:[2.1,.12],crocodile:[5.2,.3],chicken:[1.7,.24],shark:[6.5,0]};
try{
  await game.world();await game.api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.dev('time',10.5);});await page.addStyleTag({content:'.qa-clean .game-screen,.qa-clean .game-screen *,.qa-clean .notifications,.qa-clean .notifications *{visibility:hidden!important}'});await game.api(()=>document.body.classList.add('qa-clean'));
  const herd=await game.api(()=>window.__TIDELAND.wildlife().map(w=>({id:w.id,species:w.species,state:w.state,...w.position}))),count=herd.reduce((m,w)=>({...m,[w.species]:(m[w.species]??0)+1}),{});console.log('POPULATION',JSON.stringify(count));
  for(const [species,[d,up]] of Object.entries(VIEW)){if(only&&!only.includes(species))continue;const w=herd.find(h=>h.species===species&&h.state!=='dead');game.check(!!w,`${species} lives on the island`);const sea=species==='shark';
    // Stand beside it on level ground, hold the world still and take the portrait from the side.
    const stand=()=>game.api(({id,d,up,sea})=>{const a=window.__TIDELAND,q=a.wildlife().find(x=>x.id===id),w=q.position,yaw=q.yaw,p=[.9,-.9,1.5,-1.5,.4,-.4,2.2,-2.2,3].map(t=>{const x=w.x+Math.sin(yaw+t)*d,z=w.z+Math.cos(yaw+t)*d;return{x,z,h:a.height(x,z)};}).sort((m,n)=>Math.abs(m.h-w.y)-Math.abs(n.h-w.y))[0];a.teleport({x:p.x,y:sea?w.y-1.4:Math.max(p.h,-.4)+.05,z:p.z});a.lookAt({x:w.x,y:w.y+up,z:w.z});return{state:q.state,y:w.y,ground:a.height(w.x,w.z)};},{id:w.id,d,up,sea});
    await stand();await game.wait(500);const s=await stand();await game.wait(140);await game.api(()=>window.__TIDELAND.setCapturePaused(true));await stand();await game.wait(250);await game.shot(`${species}-portrait`);await game.api(()=>window.__TIDELAND.setCapturePaused(false));
    if(!sea&&species!=='crocodile')game.check(Math.abs(s.y-s.ground)<.12,`${species} stands on the ground`,(s.y-s.ground).toFixed(3));
    const seen=new Set();for(let i=0;i<(sea||species==='snake'?18:8);i++){await game.wait(350);seen.add(await game.api(({id,up})=>{const a=window.__TIDELAND,q=a.wildlife().find(x=>x.id===id);a.lookAt({x:q.position.x,y:q.position.y+up,z:q.position.z});return q.state;},{id:w.id,up}));if(i===3)await game.shot(`${species}-moving`);}
    console.log('STATES',species,[...seen].join());
    const wants={islandDeer:['flee'],islandFox:['flee'],islandHare:['flee'],mountainGoat:['flee'],chicken:['flee'],islandWolf:['chase','attack'],brownBear:['chase','attack'],polarBear:['chase','attack'],crocodile:['chase','attack'],snake:['warn'],shark:['warn','chase','attack','wander']}[species];if(wants)game.check(wants.some(x=>seen.has(x)),`${species} behaves like one`,[...seen].join());
    // Its death is seen before the body goes.
    const dead=await game.api(id=>{const a=window.__TIDELAND,q=a.wildlife().find(x=>x.id===id);a.configureWildlifeForTest(id,{health:0,state:'dead'});return{x:q.position.x,y:q.position.y,z:q.position.z};},w.id);await game.wait(1700);await game.api(p=>window.__TIDELAND.lookAt(p),dead);await game.wait(80);await game.shot(`${species}-dead`);
  }
  await game.finish({count});
}catch(error){console.error('FAIL',error.message);await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
