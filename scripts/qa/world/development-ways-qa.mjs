/** Walks every walkway of the Development Island both ways: nothing may stand in it, and no step may be too high.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/world/development-ways-qa.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'development-ways'});await g.island();await g.api(()=>window.__TIDELAND.dev('god'));
const bad=[];let metres=0,count=0;const n=await g.api(()=>window.__TIDELAND.walkwaysForTest().length);
for(let i=0;i<n;i++)for(const back of [false,true]){const r=await g.api(([i,back])=>{const t=window.__TIDELAND,p=t.walkwaysForTest()[i];if(back)p.reverse();return{...t.walkPathForTest(p),end:p.at(-1)};},[i,back]);count++;metres+=r.metres;if(!r.ok)bad.push({way:i,back,at:r.at,left:r.left,touching:r.touching});}
bad.forEach(b=>console.log(JSON.stringify(b)));g.check(!bad.length,'every walkway can be walked there and back',`${count} walks, ${Math.round(metres)} m`);
await g.finish();await g.browser.close();
