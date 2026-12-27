/** The research tree without a mouse: from opening the bench to a finished research. */
import assert from 'node:assert/strict';
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'tech-tree-keyboard'}),{page,api}=g,pass=t=>console.log(`PASS ${t}`),key=async k=>{await page.keyboard.press(k);await g.wait(120);},on=()=>page.evaluate(()=>{const e=document.activeElement;return{node:e?.dataset?.techNode??null,recipe:e?.dataset?.techRecipe??null,action:e?.dataset?.techAction??null};}),chosen=()=>page.evaluate(()=>{const e=document.querySelector('.tt-world .chosen');return e?.dataset.techNode??e?.dataset.techRecipe;});
await g.world('731942');
await api(()=>{const a=window.__TIDELAND,p=a.snapshot().player.position,at={x:p.x+2,y:a.height(p.x+2,p.z),z:p.z};a.sim().addItem('scrap',200);a.stationPlace('workbench1',at);a.lookAt({...at,y:at.y+.7});});await g.wait(700);
await key('KeyE');await g.wait(500);assert.ok(await page.locator('.tech-tree-overlay').isVisible());pass('E opens the bench');
await key('Enter');const first=await on();assert.ok(first.node,JSON.stringify(first));assert.equal(first.node,await chosen());pass(`Enter takes the suggested research · ${first.node}`);
await key('ArrowDown');const down=await on();assert.ok(down.node||down.recipe);assert.notDeepEqual(down,first);assert.equal(await chosen(),first.node);pass(`an arrow moves on without choosing · ${down.node??down.recipe}`);
await key('Enter');assert.equal(await chosen(),down.node??down.recipe);assert.deepEqual(await on(),down);pass('Enter chooses it and stays there');await page.screenshot({path:`${g.out}/tree.png`});
await key('ArrowUp');await key('Enter');await key('Enter');assert.equal((await on()).action,'research');pass('a second Enter goes to the button');
await key('ArrowLeft');assert.equal((await on()).node,first.node);pass('an arrow leads back to the tree');
await key('Enter');await key('Enter');await g.wait(300);assert.ok((await api(()=>window.__TIDELAND.snapshot().progression.tech.unlocked)).includes(first.node));pass('Enter on the button researches it');
await key('Escape');await g.wait(400);assert.equal(await api(()=>window.__TIDELAND.getScreen()),'playing');pass('Escape leads back to the game');console.log('QA PASS');process.exit(0);
