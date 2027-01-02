import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base=new URL(process.env.TIDELAND_ARCHIVE_URL||'http://127.0.0.1:4174/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(base.hostname),'QA must use a local archive, never production');
const site=process.argv[2]||'site';
const manifest=JSON.parse(await fs.readFile(path.join(site,'versions','manifest.json'),'utf8'));
const tags=manifest.releases.map(r=>r.tag);
assert.ok(tags.length>0&&new Set(tags).size===tags.length&&tags.every(t=>/^v\d+\.\d+\.\d+$/.test(t)));
const source='v0.14.1';
assert.ok(tags.includes(source),'Missing public baseline');
const out=process.env.TIDELAND_ARCHIVE_QA_DIR||'test-results/archive-browser';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const report={candidate:process.env.GITHUB_SHA||null,source,versions:[],migration:{status:'NOT_RUN'},failures:[]};
const ctx=await browser.newContext({viewport:{width:1280,height:800}});
const ledger=await ctx.newPage();
const timeout=360000;
const prefix=tag=>'tideland-archive:'+tag+':';
const slot=number=>'tideland:save:v1:slot:'+number;
// Object.entries reads the actual physical keys/values, not the archive shim's getItem mapping.
const saves=()=>ledger.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.includes('tideland:save:')).sort()));
const except=(data,p)=>Object.fromEntries(Object.entries(data).filter(([k])=>!k.startsWith(p)));
const flush=()=>fs.writeFile(path.join(out,'results.json'),JSON.stringify(report,null,2)+'\n');
const observe=async(url,fn)=>{
  const page=await ctx.newPage(),errors=[];
  page.setDefaultTimeout(60000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>window.__TIDELAND?.getScreen?.()==='menu',undefined,{timeout});
    await page.locator('.loading-screen').waitFor({state:'hidden',timeout});
    const result=await fn(page);
    assert.deepEqual(errors,[],'Browser errors');
    return result;
  }catch(e){console.error('BROWSER FAILURE',url,JSON.stringify(errors),String(e));await page.screenshot({path:path.join(out,'failure-'+Date.now()+'.png'),timeout:10000}).catch(()=>{});throw e;}
  finally{await page.close();}
};
const enter=async(page,number,seed)=>{
  if(seed!==undefined){await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill(String(seed));}
  else await page.locator('[data-action="load"]').click();
  await page.locator('[data-save-action="'+(seed===undefined?'load':'new')+'"][data-save-slot="'+number+'"]').click();
  await page.waitForFunction(()=>window.__TIDELAND?.getScreen?.()==='playing'&&window.__TIDELAND.stats().drawCalls>0,undefined,{timeout});
  // Verify simulation time advances, not just a menu or an initialized canvas.
  const elapsed=await page.evaluate(()=>window.__TIDELAND.snapshot().elapsed);
  await page.waitForFunction(e=>window.__TIDELAND.snapshot().elapsed>e,elapsed,{timeout:60000,polling:250});
  await page.evaluate(()=>window.__TIDELAND.setCapturePaused(true));
};
const state=page=>page.evaluate(()=>window.__TIDELAND.snapshot());
const save=page=>page.evaluate(()=>window.__TIDELAND.save());
const projection=s=>({seed:s.seed,worldGeneration:s.worldGeneration,worldRevision:s.worldRevision,inventory:s.inventory.map(x=>x?{itemId:x.itemId,count:x.count,condition:x.condition,loadedAmmo:x.loadedAmmo}:null),structures:s.structures.map(x=>x.id),stations:(s.progression?.stations||[]).map(x=>x.id)});
const read=(data,key)=>{assert.ok(data[key],'Missing physical save: '+key);return JSON.parse(data[key]).state;};
const recordFailure=(label,e)=>{report.failures.push({label,error:String(e)});console.error('FAIL',label,String(e));};
const archiveUrl=tag=>new URL('versions/'+tag+'/',base).href;
try{
  await ledger.goto(new URL('versions/',base).href);
  assert.deepEqual(await saves(),{},'Expected clean browser context');
  // Generate two real saves in the archived public baseline; no synthetic save schema.
  const sourceRow={tag:source,status:'FAIL',slots:[]};report.versions.push(sourceRow);
  try{
    for(const [number,seed,health] of [[1,731942,83],[2,731943,76]]){
      const before=await saves();
      await observe(archiveUrl(source),async page=>{
        await enter(page,number,seed);
        // Use the archived game's real gathering path, not developer inventory grants.
        // The QA hook bypasses mouse targeting/cooldown only; the normal simulation
        // still checks the node, inventory capacity and harvest yield.
        const harvested=await page.evaluate(h=>{
          const a=window.__TIDELAND,g=a.sim(),p=g.state.player.position;
          if(g.testingMode)throw new Error('Fixture must be a normal saveable world');
          const nodes=a.nodes().filter(n=>['wood','fiber','berries'].includes(n.kind)&&n.remaining>=2)
            .sort((x,y)=>Math.hypot(x.position.x-p.x,x.position.z-p.z)-Math.hypot(y.position.x-p.x,y.position.z-p.z));
          const node=nodes[0];
          if(!node)throw new Error('No harvestable pickup resource in baseline world');
          const before=g.count(node.kind);
          a.gather(node.id);
          const after=g.count(node.kind);
          const remaining=g.state.nodeChanges[node.id];
          g.state.player.stats.health=h;
          return {id:node.id,itemId:node.kind,before,after,remaining,initial:node.remaining,testing:g.testingMode};
        },health);
        assert.equal(harvested.testing,false,'Fixture must remain outside Testing Mode');
        assert.ok(harvested.after>harvested.before,'Normal gathering must increase inventory');
        assert.ok(harvested.remaining<harvested.initial,'Normal gathering must consume the resource');
        assert.equal(harvested.after-harvested.before,harvested.initial-harvested.remaining,'Harvest quantity must match node depletion');
        assert.equal(await save(page),true,'Historical save returned failure');
        const snap=await state(page);
        assert.equal(snap.seed,seed);assert.equal(snap.player.stats.health,health);
        assert.ok(snap.inventory.some(x=>x?.itemId===harvested.itemId&&x.count>0),'Expected populated fixture inventory');
        const physical=await saves(),stored=read(physical,prefix(source)+slot(number));
        assert.equal(stored.player.stats.health,health);
        assert.deepEqual(stored.inventory,snap.inventory,'Historical persisted inventory must match live inventory');
        assert.equal(stored.nodeChanges[harvested.id],harvested.remaining,'Persist harvested node state');
        console.log('PASS baseline harvest',number,JSON.stringify(harvested));
        assert.deepEqual(except(physical,prefix(source)+slot(number)),except(before,prefix(source)+slot(number)),'Historical save affected another slot');
      });
      sourceRow.slots.push(number);
    }
    sourceRow.status='PASS';console.log('PASS',source,'worlds and two actual saves');
  }catch(e){recordFailure(source,e);}
  await flush();
  if(sourceRow.status==='PASS'){
    try{
      const fixture=await saves(),originals=Object.fromEntries([1,2].map(n=>[slot(n),fixture[prefix(source)+slot(n)]]));
      assert.ok(Object.values(originals).every(Boolean));
      // Copy the exact historical bytes into live keys from the neutral archive index.
      await ledger.evaluate(entries=>{for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v);},originals);
      report.migration={status:'FAIL',slots:[]};
      for(const number of [1,2]){
        const before=await saves(),original=read(before,slot(number)),health=number===1?61:62;
        await observe(base.href,async page=>{
          await enter(page,number);
          const loaded=await state(page);
          assert.deepEqual(projection(loaded),projection(original),'Historical world identity or inventory changed on load');
          assert.equal(Math.round(loaded.player.stats.health),Math.round(original.player.stats.health),'Historical health changed on load');
          for(const [id,remaining] of Object.entries(original.nodeChanges))assert.equal(loaded.nodeChanges[id],remaining,'Historical harvested resource changed on load: '+id);
          await page.evaluate(h=>{window.__TIDELAND.sim().state.player.stats.health=h;},health);
          assert.equal(await save(page),true,'Candidate save returned failure');
          // Storage events between Chromium tabs may arrive after save() returns.
          await ledger.waitForFunction(({key,health})=>{try{return JSON.parse(localStorage.getItem(key)||'null')?.state?.player?.stats?.health===health;}catch{return false;}},{key:slot(number),health},{timeout:30000,polling:100});
          const physical=await saves();
          const persisted=read(physical,slot(number));
          assert.equal(persisted.player.stats.health,health);
          assert.deepEqual(projection(persisted),projection(original),'Candidate changed historical inventory or identity when saving');
          for(const [id,remaining] of Object.entries(original.nodeChanges))assert.equal(persisted.nodeChanges[id],remaining,'Harvest state lost on save: '+id);
          assert.deepEqual(except(physical,slot(number)),except(before,slot(number)),'Candidate save modified another physical slot or archive');
        });
        const saved=await saves();
        await observe(base.href,async page=>{
          await enter(page,number);
          const reloaded=await state(page);
          assert.deepEqual(projection(reloaded),projection(read(saved,slot(number))),'Reload changed saved world or inventory');
          assert.equal(Math.round(reloaded.player.stats.health),health);
          for(const [id,remaining] of Object.entries(original.nodeChanges))assert.equal(reloaded.nodeChanges[id],remaining,'Harvest state lost on reload: '+id);
        });
        report.migration.slots.push({slot:number,status:'PASS',seed:original.seed});
        await flush();
      }
      report.migration.status='PASS';console.log('PASS candidate load/save/reload of both copied v0.14.1 slots');
    }catch(e){recordFailure('candidate migration',e);}
  }
  await flush();
  // Share one isolated browser origin so all versions must preserve other versions'
  // physical saves, including the now-populated candidate slots.
  for(const [index,tag] of tags.entries()){
    if(tag===source)continue;
    const row={tag,status:'FAIL'};report.versions.push(row);
    try{
      const before=await saves(),seed=731950+index;
      await observe(archiveUrl(tag),async page=>{
        await enter(page,1,seed);
        const snap=await state(page);assert.equal(snap.seed,seed);
        assert.ok(Number.isFinite(snap.player.position.x)&&Number.isFinite(snap.player.position.y)&&Number.isFinite(snap.player.position.z));
        await save(page);
        const physical=await saves(),key=prefix(tag)+slot(1);
        assert.equal(read(physical,key).seed,seed);
        assert.deepEqual(except(physical,prefix(tag)),except(before,prefix(tag)),'Archive changed another version or live save');
        row.seed=seed;
      });
      row.status='PASS';console.log('PASS',tag,'entered active world, persisted isolated save');
    }catch(e){recordFailure(tag,e);}
    await flush();
  }
  assert.equal(report.versions.length,tags.length);
  assert.equal(report.migration.status,'PASS','Migration was not fully verified');
  assert.deepEqual(report.failures,[],'One or more compatibility checks failed');
  console.log('PASS',tags.length,'historical worlds and two copied baseline saves');
}finally{await flush();await browser.close();}
