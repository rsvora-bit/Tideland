/** Walks the real character into rocks, ores, logs and landforms from eight sides, and checks spacing and seating. TIDELAND_QA_ISLAND=development tests the test island. */
import {openGame} from '../lib/play.mjs';
const island=process.env.TIDELAND_QA_ISLAND==='development',revision=process.env.TIDELAND_QA_REVISION==='6'?6:0,g=await openGame({name:'solid-world'});
try{
  if(island){await g.menu();await g.page.keyboard.press('Shift+F3');await g.page.locator('[data-action="launchDevelopmentIsland"]').first().click();await g.ready('playing');}
  else if(revision){const {openRevision6}=await import('../lib/older-world.mjs');await openRevision6(g.page,g.base);}
  else await g.world();
  const world=await g.api(()=>window.__TIDELAND.solidsForTest()),kinds={};for(const s of world.solids)(kinds[s.kind]??=[]).push(s);
  const missing=world.solids.filter(s=>!s.solid&&s.top-s.ground>.6);g.check(!missing.length,'every rock higher than a step is solid',`${world.solids.length} checked, ${missing.length} without a shape`);
  const report={};let passed=0;
  for(const [kind,list] of Object.entries(kinds)){
    const all=list.filter(s=>s.ground>.3),step=Math.max(1,Math.floor(all.length/(kind.startsWith('landform')?4:7))),picked=all.filter((_,i)=>i%step===0).slice(0,kind.startsWith('landform')?4:7);
    const result=await g.api(items=>items.map(s=>{const a=window.__TIDELAND,through=[],r=Math.max(s.hx,s.hz)+1.1;let climbed=0,blocked=0,over=0;
      for(let k=0;k<8;k++){const t=k/8*Math.PI*2,c=Math.cos(t),d=Math.sin(t),trace=a.walkThroughForTest({x:s.x+c*r,y:0,z:s.z+d*r},{x:s.x-c*r,y:0,z:s.z-d*r});if(a.insideSolidForTest({x:s.x+c*r,y:s.ground+.3,z:s.z+d*r})){continue;}
        const end=trace.at(-1),along=(end[0]-s.x)*-c+(end[2]-s.z)*-d;let nearest=Infinity,foot=0;for(const p of trace){const q=Math.hypot(p[0]-s.x,p[2]-s.z);if(q<nearest){nearest=q;foot=p[1];}}
        // Straight through the middle with the feet far below the top means that the thing is not there for the character.
        if(nearest<Math.min(s.hx,s.hz)*.35&&foot<s.ground+(s.top-s.ground)*.45-.06&&s.top-s.ground>.3)through.push({k,foot:foot-s.ground,top:s.top-s.ground});else if(along<0)blocked++;else over++;climbed=Math.max(climbed,foot-s.ground);}
      return{x:s.x,z:s.z,height:s.top-s.ground,through,blocked,over};}),picked);
    const bad=result.filter(item=>item.through.length);report[kind]={objects:list.length,tested:result.length,blocked:result.reduce((n,x)=>n+x.blocked,0),steppedOver:result.reduce((n,x)=>n+x.over,0),bad};passed+=result.length;
    console.log(`${kind}: ${list.length} objects, ${result.length} walked, blocked ${report[kind].blocked}, stepped over or round ${report[kind].steppedOver}${bad.length?` THROUGH ${JSON.stringify(bad.slice(0,3))}`:''}`);
  }
  // Undercut and grouped forms (arches, ledges, boulder groups) have open space under their middle by design. A windthrown spruce lies knee-low; its height here is that of the root plate at one end (solid-audit-qa compares its trunk with the drawn one).
  const bad=Object.entries(report).filter(([kind,r])=>r.bad.length&&!/arch|ledge|shelf|reef|cliff_face|tide_boulders|crag|ridge|hoodoo|windthrow/.test(kind));g.check(!bad.length,'nobody walks through a solid thing',`${passed} objects from 8 sides; ${bad.map(([k,r])=>`${k} ${r.bad.length}`).join(', ')}`);
  const groups={};for(const o of world.overlaps)groups[`${o.a} × ${o.b}`]=(groups[`${o.a} × ${o.b}`]??0)+1;console.log('overlaps',JSON.stringify(groups));
  g.check(!world.overlaps.some(o=>['berries','fiber','herbs','mushroom'].includes(o.a)),'no berry bush, flax, herb or mushroom grows through a rock or a log',JSON.stringify(groups));
  const seating=await g.api(()=>window.__TIDELAND.rockSeatingForTest().filter(r=>r.y>.2&&!/landform|loose/.test(r.kind)).map(r=>({...r,solid:null}))),floating=seating.filter(r=>r.gap>.08);g.check(!floating.length,'no rock floats over the slope',`${seating.length} rocks, steepest ${Math.max(...seating.map(r=>r.slope)).toFixed(2)}; ${JSON.stringify(floating.slice(0,3))}`);
  await g.finish({report,overlaps:world.overlaps,groups});
}catch(error){await g.shot('failure').catch(()=>{});console.error(String(error).slice(0,900));process.exitCode=1;}finally{await g.browser.close();}
