/**
 * Which files the game really asks for: a new world, a world from v0.16 to v0.18 and the Development Island, each in a fresh browser. Also lists surfaces outside the
 * current art set that are drawn there. Writes `asset-requests.json`. TIDELAND_QA_WORLD=new|older|island runs one of them.
 */
import fs from 'node:fs';
import {openGame} from '../lib/play.mjs';
import {openRevision6} from '../lib/older-world.mjs';
const CURRENT=/^(world-art|V4 understory|nature |overhaul|landscape |landmark |Ore |marsh pool water|Berries|Rain collector|Driftwood|driftwood|loose bark|Bird feathers|v4)/,REVIEWED=[/canopy( LOD[12])?$/,/ground decals$/,/Rain puddles$/,/^Ambient birds$/,/^Falling leaves$/,/particles$/,/^Rain streaks$/,/^Distant rain$/,/^Pooled rain splashes$/,/^Batched station smoke$/,/(^|\/ )flame/,/glow__\w+$/,/beacon-light$/,/-light$/,/bulb$/];
for(const world of process.env.TIDELAND_QA_WORLD?[process.env.TIDELAND_QA_WORLD]:['new','older','island']){
  const g=await openGame({name:`asset-requests-${world}`}),{page}=g,asked=new Map();const fell=[];page.on('console',m=>{if(/unavailable|could not be loaded/.test(m.text()))fell.push(m.text().slice(0,200));});page.on('response',r=>{const at=new URL(r.url()).pathname,i=at.indexOf('/assets/');if(i>=0&&!/\/assets\/[^/]+\.(js|css|wasm|woff2?)$/.test(at))asked.set(at.slice(i+8),r.status());});
  try{
    if(world==='older')await openRevision6(page,g.base);else if(world==='new')await g.world();else{await g.menu();await page.locator('[data-action="developmentIsland"]').first().click();await g.ready('playing');}
    // Item models load with the first item that lies on the ground.
    await g.api(()=>{const a=window.__TIDELAND,p=a.snapshot().player.position;a.dropForTest('salvageRevolver',{x:p.x+1,y:a.height(p.x+1,p.z),z:p.z});});
    for(let i=0;i<60&&!asked.has('world-art/models-v5/revolver.glb');i++)await g.wait(500);await g.wait(4000);const files=[...asked.keys()].sort(),groups={};for(const f of files){const key=f.split('/').slice(0,f.startsWith('world-art')?2:f.startsWith('development-island')?2:f.includes('legacy')||f.includes('proxies')?2:1).join('/');(groups[key]??=[]).push(f);}
    const rows=(await g.api(()=>window.__TIDELAND.sceneInventoryForTest().world)).filter(r=>r.visible),old=rows.filter(r=>!CURRENT.test(r.material)&&!REVIEWED.some(rule=>rule.test(r.path))&&!(r.type==='ShaderMaterial'&&!r.path)).map(r=>[r.path,r.material,r.type].join(' | '));
    g.check([...asked.values()].every(s=>s<400),`${world}: every requested file exists`,`${files.length} files`);
    g.check(!fell.length,`${world}: no model or surface fell back to its older form`,fell.join(' · '));
    const first=files.filter(f=>/^world\//.test(f));
    // The first generation: the wreck set of older worlds, four comparison pieces of the island, and the light v0.16 rocks that give every save its rock colliders.
    const wreck=['shipwreck_hull_a','shipwreck_hull_b','wreck_section_a','driftwood_a','salvage_crate_a','coastal_drum_a'],allowed={new:[],older:wreck,island:['coastal_boulder_a','driftwood_a','alpine_rock','cliff_slab_a']}[world],extra=first.filter(f=>!f.startsWith('world/legacy-v0.16/')&&!allowed.includes(f.slice(6,-4)));
    g.check(!extra.length,`${world}: no other first-generation model is downloaded`,extra.join(' '));g.check(files.includes('world-art/models-v5/revolver.glb'),`${world}: ground items use the current revolver`);
    if(world==='new'){g.check(!files.some(f=>f.startsWith('development-island/')),'new: nothing of the test island is downloaded');g.check(!old.length,'new: only surfaces of the current art set are drawn',old.slice(0,6).join(' · '));}
    fs.writeFileSync(`${g.out}/asset-requests-${world}.files.json`,JSON.stringify({world,groups,old,firstGeneration:first},null,1));
    console.log(world,JSON.stringify(Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length]))),'\n  first generation files:',first.join(' ')||'none',`\n  other surfaces drawn (${old.length}):`,[...new Set(old)].slice(0,60).join('\n    '));await g.finish({groups,old});
  }catch(error){console.error(String(error).slice(0,900));process.exitCode=1;}finally{await g.browser.close();}
}
