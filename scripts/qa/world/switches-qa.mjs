/** Light switches: every one can be seen and reached by somebody who stands before it, puts out the light of its place and is remembered by the save.
 *   TIDELAND_QA_URL=<QA build> [PART=reach|look] node scripts/qa/world/switches-qa.mjs */
import {openGame} from '../lib/play.mjs';
const part=process.env.PART??'reach',only=process.env.ONLY?.split(','),g=await openGame({name:'switches',query:'?console=1'});await g.world(process.env.TIDELAND_QA_SEED??'731942');const api=g.api;
await api(()=>{const a=window.__TIDELAND;a.dev('god');a.setHourForTest(23);});await g.wait(2500);
let list=await api(()=>window.__TIDELAND.switchesForTest());console.log(list.length,'switches:',list.map(s=>s.id).join(' '));g.check(list.length>=15,'switches at stations, rigs and buildings',String(list.length));
if(only)list=list.filter(s=>only.some(o=>s.id.includes(o)));const bad=[];
for(const s of list){const stand={x:s.at[0]+s.out[0]*1.05,y:s.at[1]-1.3+.08,z:s.at[2]+s.out[2]*1.05};
  await api(([p,at])=>{const a=window.__TIDELAND;a.teleport(p);a.lookAt({x:at[0],y:at[1],z:at[2]});},[stand,s.at]);await g.wait(part==='look'?900:320);await api(([p,at])=>{const a=window.__TIDELAND;a.lookAt({x:at[0],y:at[1],z:at[2]});},[stand,s.at]);await g.wait(160);
  const now=()=>api(()=>{const a=window.__TIDELAND,p=a.sim().state.player.position;return{p:[p.x,p.y,p.z],dark:a.sim().state.progression.darkStations??[],prompt:document.body.innerText.match(/(TURN O(FF|N)|ZHASNOUT|ROZSVÍTIT)/)?.[0]??null};});
  const a=await now();if(part==='look')await g.shot(`${s.id}-on`);await g.page.keyboard.press('KeyE');await g.wait(part==='look'?900:260);const b=await now();if(part==='look')await g.shot(`${s.id}-off`);
  const moved=Math.hypot(a.p[0]-stand.x,a.p[2]-stand.z),ok=!!a.prompt&&!a.dark.includes(s.name)&&b.dark.includes(s.name)&&Math.abs(a.p[1]-stand.y)<.7&&moved<.5;if(!ok)bad.push({id:s.id,prompt:a.prompt,dark:b.dark.includes(s.name),fell:+(a.p[1]-stand.y).toFixed(2),moved:+moved.toFixed(2)});
  await g.page.keyboard.press('KeyE');await g.wait(200);if((await now()).dark.includes(s.name)){await api(id=>window.__TIDELAND.switchForTest(id),s.id);if(ok)bad.push({id:s.id,back:false});}}
g.check(!bad.length,'every switch is seen, reached and works both ways',bad.map(b=>JSON.stringify(b)).join('\n'));
await g.finish();await g.browser.close();
