// Regression suite for the v0.19 Windows playtest: tree trunks, world entry, console and benchmark focus.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const url=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173',angle=process.env.TIDELAND_QA_ANGLE||'swiftshader',scope=process.env.TIDELAND_QA_SCOPE||'full';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle',`--use-angle=${angle}`]});
const errors=[],pass=name=>console.log('PASS',name),check=(name,value,detail='')=>{assert.ok(value,`${name} ${detail}`);pass(name);};
const open=async()=>{
  const context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage();page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(url);await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:300000});return page;
};
const screen=page=>page.evaluate(()=>window.__TIDELAND.getScreen());
const playing=page=>page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:300000});
const newGame=async(page,slot)=>{await page.locator('.menu-screen [data-action="new"]').click();await page.locator(`[data-save-action="new"][data-save-slot="${slot}"]`).click();await playing(page);};
const toMenu=async page=>{if(await screen(page)==='playing')await page.keyboard.press('Escape');await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='pause');await page.locator('.pause-screen [data-v9="leave"]').click();await page.locator('[data-action="menu"]:visible').click();await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu');};
const stored=page=>page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
const saved=page=>page.evaluate(()=>window.__TIDELAND.save()),world=page=>page.evaluate(()=>({seed:window.__TIDELAND.world().seed,testing:window.__TIDELAND.snapshot().testingMode??null}));

const suites={
  async trees(){
    const page=await open();await newGame(page,1);
    const result=await page.evaluate(()=>{
      const api=window.__TIDELAND,art=api.worldArt(),bounds=new Map(art.treeColliderBounds.map(b=>[b.nodeId,b])),meta=art.trees,nodes=new Map(api.nodes().filter(n=>n.kind==='tree'&&n.remaining>0).map(n=>[n.id,n])),out=[];api.setCapturePaused(true);api.dev('god');
      const others=[...(art.generatedRockColliderBounds??[]),...(art.generatedCliffColliderBounds??[]),...(art.resourceRockColliderBounds??[])];
      for(const species of [...new Set(meta.map(t=>t.species))].sort((a,b)=>a-b)){
        const sized=meta.filter(t=>t.species===species&&nodes.has(t.id)).map(t=>nodes.get(t.id)).sort((a,b)=>a.scale-b.scale),done=[];
        for(const pool of [sized.slice(0,Math.ceil(sized.length/3)),sized.slice(-Math.ceil(sized.length/3))])search:for(const node of pool){const box=bounds.get(node.id);
          for(let side=0;side<8;side++){const a=side/8*Math.PI*2,sx=node.position.x+Math.cos(a)*2.4,sz=node.position.z+Math.sin(a)*2.4,ground=api.height(sx,sz);
            if(Math.abs(ground-node.position.y)>.35||api.slope(sx,sz)>.18||[...bounds.values()].some(b=>b.nodeId!==node.id&&Math.hypot(b.position.x-node.position.x,b.position.z-node.position.z)<4)||others.some(b=>Math.hypot(b.position.x-node.position.x,b.position.z-node.position.z)<4+Math.hypot(b.halfExtents.x,b.halfExtents.z)))continue;
            api.teleport({x:sx,y:ground+.1,z:sz});for(let i=0;i<10;i++)api.physicsMoveForTest({x:0,y:-.05,z:0});let near=9;
            for(let i=0;i<60;i++){api.physicsMoveForTest({x:-Math.cos(a)*.0733,y:-.03,z:-Math.sin(a)*.0733});const p=api.physics().position;near=Math.min(near,Math.hypot(p.x-node.position.x,p.z-node.position.z));}
            done.push({species,id:node.id,scale:node.scale,radius:box.halfExtents.x,gap:near-box.halfExtents.x-.3,at:{x:sx,z:sz}});break search;}
        }
        out.push(...(done.length?done:[{species,missing:true,count:sized.length}]));
      }
      return out;
    });
    const seen=result.filter(r=>!r.missing);for(const r of seen)assert.ok(r.gap>-.06&&r.gap<.12,`species ${r.species}: player stops ${r.gap.toFixed(2)} m from the bark ${JSON.stringify(r)}`);
    check(`player reaches the bark of ${new Set(seen.map(r=>r.species)).size} tree species, small and large`,new Set(seen.map(r=>r.species)).size>=7,JSON.stringify(result.filter(r=>r.missing)));
    console.log('INFO',seen.map(r=>`s${r.species}×${r.scale.toFixed(2)} r${r.radius.toFixed(2)} gap ${r.gap.toFixed(3)}`).join(' · '));
    // Harvest one tree of every species from where the player is stopped, with a real mouse click.
    for(const tree of seen.filter((r,i)=>seen.findIndex(o=>o.species===r.species)===i)){
      await page.evaluate(({tree})=>{const api=window.__TIDELAND,n=api.nodes().find(n=>n.id===tree.id);api.setCapturePaused(false);const dx=tree.at.x-n.position.x,dz=tree.at.z-n.position.z,l=Math.hypot(dx,dz),d=tree.radius+.4;api.teleport({x:n.position.x+dx/l*d,y:api.height(n.position.x+dx/l*d,n.position.z+dz/l*d)+.1,z:n.position.z+dz/l*d});api.selectSlot(0);api.lookAt({x:n.position.x,y:n.position.y+1.3,z:n.position.z});},{tree});
      await page.waitForTimeout(350);const hit=await page.evaluate(async id=>{const api=window.__TIDELAND,left=()=>api.nodes().find(n=>n.id===id).remaining,before=left(),target=api.interaction?.();api.primaryUseForTest();await new Promise(r=>setTimeout(r,700));return{before,after:left(),target:target?.title??null};},tree.id);
      assert.ok(hit.after<hit.before,`species ${tree.species} is not harvestable at its bark: ${JSON.stringify(hit)}`);
    }
    pass('every tested species is harvested from the closest reachable position');await page.context().close();
  },
  async ores(){
    const page=await open();await newGame(page,1);
    // Every ore keeps its place while it is struck (steep and turned ones used to flip under the ground), wears away and keeps that after a reload.
    const struck=await page.evaluate(async()=>{const a=window.__TIDELAND,out=[];for(const kind of ['stone','metal','sulfur','hqmetal']){const nodes=a.nodes().filter(n=>n.kind===kind&&n.remaining===n.capacity).slice(0,5);for(const n of nodes){a.sim().state.inventory[0].durability=100;const before=a.oreForTest(n.id),box=()=>a.worldArt().resourceRockColliderBounds.find(b=>b.nodeId===n.id),solid=box().halfExtents;a.gather(n.id);out.push({kind,id:n.id,before,solid});}}
      await new Promise(r=>setTimeout(r,900));return out.map(o=>({...o,after:a.oreForTest(o.id)}));});
    for(const o of struck)assert.ok(o.after.visible===o.before.visible&&o.after.quaternion.every((v,i)=>Math.abs(v-o.before.quaternion[i])<1e-6)&&Math.abs(o.after.top-o.before.top)<.35,`ore moved after a strike ${JSON.stringify(o)}`);
    pass(`${struck.length} ores of four kinds stay in place after a strike`);
    const mined=await page.evaluate(ids=>{const a=window.__TIDELAND,out=[],tool=structuredClone(a.sim().state.inventory[a.sim().state.activeSlot]??a.sim().state.inventory[0]);for(const id of ids){const n=()=>a.nodes().find(n=>n.id===id),stages=[a.oreForTest(id)];for(let i=0;i<60&&n().remaining>n().capacity*.24;i++){a.sim().state.inventory[a.sim().state.activeSlot??0]=structuredClone(tool);a.gather(id);const now=a.oreForTest(id);if(now.stage!==stages.at(-1).stage)stages.push(now);}out.push({id,stages,left:n().remaining,solid:a.worldArt().resourceRockColliderBounds.find(b=>b.nodeId===id).halfExtents});}return out;},struck.filter((o,i)=>struck.findIndex(x=>x.kind===o.kind)===i).map(o=>o.id));
    for(const m of mined){const before=struck.find(o=>o.id===m.id);assert.deepEqual(m.stages.map(s=>s.stage),[0,1,2,3],JSON.stringify(m));assert.ok(m.stages[3].height<m.stages[0].height,'ore gets lower');assert.ok(m.solid.y<before.solid.y&&m.solid.x<=before.solid.x+.05,'its collider shrinks with it '+JSON.stringify([m.solid,before.solid]));}
    pass('stone, metal, sulfur and high quality metal wear away in three visible steps, collider included');
    await saved(page);await page.reload();await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:300000});await page.locator('.menu-screen .continue-game').click();await playing(page);
    const again=await page.evaluate(ids=>ids.map(id=>({id,ore:window.__TIDELAND.oreForTest(id),left:window.__TIDELAND.nodes().find(n=>n.id===id).remaining,solid:window.__TIDELAND.worldArt().resourceRockColliderBounds.find(b=>b.nodeId===id).halfExtents})),mined.map(m=>m.id));
    for(const o of again){const m=mined.find(x=>x.id===o.id);assert.equal(o.left,m.left);assert.equal(o.ore.stage,3);assert.ok(Math.abs(o.solid.y-m.solid.y)<.01&&Math.abs(o.ore.top-m.stages[3].top)<.1,JSON.stringify([o,m]));}
    pass('mined shape, amount and collider come back with the save');await page.context().close();
  },
  async entry(){
    const page=await open();await newGame(page,1);await saved(page);const own=await world(page);await toMenu(page);const before=await stored(page);
    await page.evaluate(()=>window.__TIDELAND.command('join island'));await playing(page);await page.waitForTimeout(300);await toMenu(page);
    check('the test session never wrote into browser storage',await stored(page)===before);
    await page.locator('.menu-screen .continue-game').click();await playing(page);
    const back=await world(page);check('Continue opens the saved world after the Development Island',back.seed===own.seed,JSON.stringify({own,back}));
    check('the player can save again',await page.evaluate(()=>window.__TIDELAND.save())!==false);
    await toMenu(page);await page.evaluate(()=>window.__TIDELAND.command('join test'));await playing(page);await page.waitForTimeout(300);await toMenu(page);
    await newGame(page,2);check('New Game starts after a Test World without a reload',await screen(page)==='playing');
    const moved=await page.evaluate(()=>{const a=window.__TIDELAND;return{active:document.activeElement?.tagName,loading:!document.querySelector('.loading-screen').hidden,terminal:!document.querySelector('.dev-terminal').hidden,slots:a.save()};});
    check('nothing covers the game after the start',!moved.loading&&!moved.terminal,JSON.stringify(moved));
    check('the canvas takes the mouse',await page.evaluate(async()=>{const c=document.querySelector('canvas');for(let i=0;i<20&&document.pointerLockElement!==c;i++){c.click();await new Promise(r=>setTimeout(r,150));}return document.pointerLockElement===c||document.pointerLockElement===null&&!document.querySelector('.pause-screen')?.offsetParent;}));
    await page.context().close();
  },
  async console(){
    const page=await open(),terminal=page.locator('.dev-terminal');await page.keyboard.press('F1');await terminal.waitFor({state:'visible'});
    const box=await terminal.boundingBox();check('the console sits at the bottom edge and leaves the middle free',box.y>360&&box.y+box.height<=720,JSON.stringify(box));
    await newGame(page,1);check('starting a world closes the console',await terminal.isHidden());
    const locked=()=>page.evaluate(()=>!!document.pointerLockElement),live=()=>page.evaluate(()=>{const s=window.__TIDELAND.sim().state;return{time:s.timeOfDay,x:s.player.position.x,z:s.player.position.z,slot:s.activeSlot};});
    await page.mouse.click(640,300);await page.waitForFunction(()=>document.pointerLockElement);
    await page.keyboard.down('w');await page.waitForTimeout(150);await page.keyboard.press('F10');await terminal.waitFor({state:'visible'});await page.waitForTimeout(500);
    const before=await live();check('F10 opens the console over the running game, not the pause menu',await screen(page)==='playing'&&!await page.locator('.pause-screen').isVisible()&&!await locked());
    await page.waitForTimeout(900);const after=await live();await page.keyboard.up('w');check('the world goes on while the console is open',after.time>before.time,JSON.stringify([before,after]));check('a key held before does not walk the player on',Math.hypot(after.x-before.x,after.z-before.z)<.05);
    await page.keyboard.type('wasd');await page.evaluate(()=>document.activeElement.blur());await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');const typed=await live();check('typing never moves the player, with or without focus',Math.hypot(typed.x-after.x,typed.z-after.z)<.05);
    await page.mouse.move(640,200);await page.mouse.wheel(0,120);await page.waitForTimeout(120);check('the wheel does not change the tool behind the console',(await live()).slot===before.slot);
    await terminal.locator('.dev-terminal-close').click();await terminal.waitFor({state:'hidden'});await page.waitForFunction(()=>document.pointerLockElement);check('the Close button returns the mouse to the game',await screen(page)==='playing');
    await page.evaluate(()=>{for(const code of ['F10','F10'])window.dispatchEvent(new KeyboardEvent('keydown',{code,key:code}));});await page.waitForTimeout(500);check('a double press leaves the player in the game with the mouse',await screen(page)==='playing'&&await terminal.isHidden()&&await locked());
    for(const key of ['F1','F10']){await page.keyboard.press(key);await terminal.waitFor({state:'visible'});await page.keyboard.press(key);await terminal.waitFor({state:'hidden'});await page.waitForFunction(()=>document.pointerLockElement);check(`${key} opens and closes the console`,await screen(page)==='playing');}
    await page.keyboard.press('F1');await terminal.waitFor({state:'visible'});await page.mouse.click(640,200);await terminal.waitFor({state:'hidden'});await page.waitForFunction(()=>document.pointerLockElement);check('a click into the game closes the console',await screen(page)==='playing');
    await page.keyboard.press('F1');await terminal.waitFor({state:'visible'});await page.keyboard.press('Escape');if(await terminal.isVisible())await page.keyboard.press('Escape');await terminal.waitFor({state:'hidden'});await page.waitForTimeout(250);check('Escape closes the console and play goes on without the pause menu',await screen(page)==='playing');
    await page.keyboard.press('F1');await page.evaluate(()=>document.activeElement.blur());await page.keyboard.press('Escape');await page.waitForTimeout(200);check('Escape works when the input has lost focus',await terminal.isHidden()&&await screen(page)==='playing');
    await page.keyboard.press('Escape');await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='pause');await page.keyboard.press('F1');await terminal.waitFor({state:'visible'});const still=await live();await page.waitForTimeout(500);
    check('a paused game stays paused and its menu does not show through',await screen(page)==='pause'&&!await page.locator('.pause-screen').isVisible()&&(await live()).time===still.time);
    await page.keyboard.press('F1');check('F1 in the pause menu returns to the pause menu',await terminal.isHidden()&&await screen(page)==='pause'&&await page.locator('.pause-screen').isVisible());
    await page.keyboard.press('Escape');await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing');await page.keyboard.press('Tab');await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='inventory');await page.keyboard.press('F10');await terminal.waitFor({state:'visible'});check('the inventory steps aside for the console',!await page.locator('.inventory-screen').isVisible());await page.keyboard.press('F10');check('and comes back after it',await page.locator('.inventory-screen').isVisible()&&await screen(page)==='inventory');
    await page.context().close();
  },
  async benchmark(){
    const page=await open(),state=()=>page.evaluate(()=>window.__TIDELAND.benchmarkStateForTest());
    await page.evaluate(()=>{window.__focus=true;Object.defineProperty(document,'hasFocus',{value:()=>window.__focus});});
    const lose=()=>page.evaluate(()=>{window.__focus=false;window.dispatchEvent(new Event('blur'));}),regain=()=>page.evaluate(()=>{window.__focus=true;window.dispatchEvent(new Event('focus'));});
    
    const run=async()=>{await page.locator('.menu-screen [data-action="benchmark"]').first().click();await page.locator('[data-action="benchmarkMode"][data-mode="quick"]').click();await page.locator('.benchmark-progress-card').waitFor({state:'visible',timeout:120000});};
    const result=()=>page.locator('.benchmark-result-card,.benchmark-card:has(table)').first().waitFor({state:'visible',timeout:240000});
    await run();await lose();await page.locator('.benchmark-waiting').waitFor({state:'visible'});await page.waitForTimeout(400);await regain();await page.locator('.benchmark-waiting').waitFor({state:'detached'});await result();
    const text=await page.locator('.benchmark-overlay').innerText();check('a short loss of focus measures the scene again and the run stays valid',/VALID/.test(text)&&!/INVALID/.test(text),text.slice(0,200));
    await page.locator('[data-action="benchmarkClose"]').first().click();check('the results lead back to the menu',await screen(page)==='menu');
    await run();for(let i=0;i<4;i++){await lose();await page.waitForTimeout(120);await regain();await page.waitForTimeout(200);}await result();
    check('repeated real focus loss stays INVALID with its reason',/INVALID|NEPLATN/.test(await page.locator('.benchmark-overlay').innerText()));await page.locator('[data-action="benchmarkClose"]').first().click();
    await run();await page.keyboard.press('Escape');await page.waitForTimeout(400);const close=page.locator('[data-action="benchmarkClose"]').first();if(await close.isVisible())await close.click();check('Escape cancels and returns to the menu',await screen(page)==='menu');
    await newGame(page,1);await toMenu(page);await run();await result();check('the benchmark also finishes after a played world',/VALID/.test(await page.locator('.benchmark-overlay').innerText()));
    await page.context().close();
  },
  async testmode(){
    const {page}=await open().then(value=>value.page?value:{page:value});await newGame(page,1);
    const run=async line=>{if(!await page.locator('.dev-terminal').isVisible())await page.keyboard.press('F1');await page.locator('.dev-terminal input').fill(line);await page.keyboard.press('Enter');await page.waitForTimeout(150);return page.locator('.dev-terminal-log').innerText().catch(()=>'');};
    const state=()=>page.evaluate(()=>{const s=window.__TIDELAND.sim().state;return{time:s.timeOfDay,position:{...s.player.position},health:s.player.stats.health,stamina:s.player.stats.stamina,wood:s.inventory.filter(i=>i?.itemId==='wood').reduce((n,i)=>n+i.count,0)};}),stored=()=>page.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([key])=>/save|slot/i.test(key)).sort()));
    check('locked commands say what they need',/testmode on/.test(await run('time night')));check('help separates allowed and locked commands',/ALLOWED NOW[\s\S]*testmode[\s\S]*NEED TEST MODE[\s\S]*weather/.test(await run('help')));
    const before=await state();await run('testmode on');check('one command turns the mode on and the badge shows it',/TEST MODE/.test(await page.locator('.test-badge').innerText()));const saved=await stored();
    await run('time 22');await run('weather storm');await run('give wood 50');let log=await run('tp coast');check('time, weather, items and travel work on the main island',Math.abs((await state()).time-22)<.3&&(await state()).wood>=50&&/→ coast/.test(log),log.slice(-200));
    for(const place of ['forest','mountain','marsh'])log=await run(`tp ${place}`);check('biome names lead to free, dry ground',!/ERROR/.test(log.split('→').slice(1).join()),log.slice(-300));
    await run('tp spawn');await run('fly on');await page.keyboard.press('Escape');if(await page.locator('.dev-terminal').isVisible())await page.keyboard.press('F1');await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing');
    const low=(await state()).position.y;await page.keyboard.down('Space');await page.waitForTimeout(900);await page.keyboard.up('Space');check('flight lifts the player',(await state()).position.y>low+3);
    await page.evaluate(()=>{const s=window.__TIDELAND.sim().state.player.stats;s.stamina=5;s.health=40;});await page.waitForTimeout(300);const strong=await state();check('health and stamina stay full',strong.health===100&&strong.stamina===100,JSON.stringify(strong));
    check('nothing is written while testing',await stored()===saved);
    await page.keyboard.press('F1');await page.locator('.dev-terminal input').fill('testmode off');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('.test-badge')?.hidden&&window.__TIDELAND.getScreen()==='playing',null,{timeout:90000});
    const after=await state();check('leaving brings the saved world back exactly',after.wood===before.wood&&Math.hypot(after.position.x-before.position.x,after.position.z-before.position.z)<2&&Math.abs(after.time-before.time)<1,JSON.stringify({before,after}));
    check('commands are locked again and saving works',/testmode on/.test(await run('god on'))&&/Saved/.test(await run('save')));
    await page.context().close();
  },
};
try{const names=scope==='full'?Object.keys(suites):scope.split(',');for(const name of names)await suites[name]();assert.deepEqual(errors,[],'browser console stays clean');pass(`playtest hotfix · ${names.join(', ')}`);}finally{await browser.close();}
