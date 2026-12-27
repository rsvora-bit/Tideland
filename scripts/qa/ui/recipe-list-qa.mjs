/** The list of what can be made says what is missing: materials, a bench or research. */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'recipe-list',width:1920,height:1080}),{page,api}=g;await g.world('731942');
const rows=()=>page.evaluate(()=>[...document.querySelectorAll('.recipe-grid .recipe-item')].map(e=>({id:e.dataset.recipe,state:e.dataset.recipeState,text:e.querySelector('b')?.textContent??''})));
await api(()=>{const s=window.__TIDELAND.sim();s.addItem('wood',400);s.addItem('stone',300);s.addItem('metal',60);});await page.keyboard.press('Tab');await g.wait(800);
let list=await rows();const last=list.findLastIndex(r=>r.state!=='locked');g.check(list.slice(0,last+1).every(r=>r.state!=='locked')&&last>5,'what needs research comes last',`${last+1} of ${list.length} without research`);
g.check(list.slice(0,8).some(r=>r.id.includes('hatchet')),'the hatchet is among the first recipes',list.slice(0,8).map(r=>r.id).join(' '));g.check(list.filter(r=>r.state==='locked').every(r=>r.text==='RESEARCH'),'a locked recipe says research');
const far=list.filter(r=>r.state==='bench');g.check(far.every(r=>/^BENCH I{1,3}$/.test(r.text)),'a recipe that waits for a bench says which',far.map(r=>`${r.id} ${r.text}`).join(' · '));await g.shot('list');
await page.keyboard.press('Escape');await api(()=>{const a=window.__TIDELAND,p=a.snapshot().player.position;a.sim().state.progression.tech.unlocked.push('efficiencyTooling');});await g.wait(300);await page.keyboard.press('Tab');await g.wait(600);
const pick=async()=>(await rows()).find(r=>r.id==='workshop_pickaxe');let now=await pick();g.check(now.state==='bench'&&now.text==='BENCH I','after the research it waits for the bench',JSON.stringify(now));
await page.keyboard.press('Escape');await api(()=>{const a=window.__TIDELAND,p=a.snapshot().player.position;a.stationPlace('workbench1',{x:p.x+2,y:a.height(p.x+2,p.z),z:p.z});});await g.wait(300);await page.keyboard.press('Tab');await g.wait(600);now=await pick();g.check(now.state==='ready','next to the bench it can be made',JSON.stringify(now));await g.finish();process.exit(0);
