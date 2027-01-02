// An island made before v0.22: it keeps its places, gets no Outpost, and the new animals still come.   TIDELAND_QA_URL=… node scripts/qa/world/older-world-v22-qa.mjs
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'older-world-v22',query:'?world=14'});
try{
  await game.world();await game.wait(1500);const r=await game.api(()=>{const a=window.__TIDELAND;return{revision:a.renderingSnapshotForTest().worldRevision,post:a.postForTest(),places:a.landmarks().map(p=>p.kind),animals:[...new Set(a.wildlife().map(w=>w.species))],shared:a.snapshot().progression.stations.filter(s=>s.public).length};});
  game.check(r.revision===14,'the world stays at its revision',String(r.revision));game.check(r.post===null&&!r.places.includes(22)&&r.shared===0,'no Outpost and no public machine appears in it');game.check(r.places.length>8,'its places are there',String(r.places.length));game.check(['chicken','snake','crocodile'].every(s=>r.animals.includes(s)),'new animals live there too',r.animals.join());await game.finish(r);
}catch(error){console.error('FAIL',error.message);await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
