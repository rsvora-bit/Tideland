/** Saves as files: export, import, the copy of an older save before the first write over it, and what the player is told. */
import fs from 'node:fs';
import {openGame} from '../lib/play.mjs';
const KEY='tideland:save:v1:slot:1',read=(page,key)=>page.evaluate(k=>localStorage.getItem(k),key);
const first=await openGame({name:'save-files-old'});await first.world('731942');await first.page.evaluate(()=>window.dispatchEvent(new Event('beforeunload')));
await first.until(k=>!!localStorage.getItem(k),KEY);const old=await read(first.page,KEY);await first.browser.close();

const g=await openGame({name:'save-files'}),{page}=g,notes=()=>page.locator('.notifications .notification').allInnerTexts();
await g.menu();await page.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,old]);await g.menu();
await page.locator('.menu-screen [data-action="load"]').click();await page.waitForTimeout(400);
g.check(await page.locator('[data-save-action="backup"]').count()===0,'no copy is offered before anything was written');
const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-save-action="export"][data-save-slot="1"]').click()]),name=file.suggestedFilename(),at=`${g.out}/${name}`;await file.saveAs(at);
g.check(/^tideland-slot1-seed731942-.*\.json$/.test(name)&&fs.readFileSync(at,'utf8')===old,'the exported file holds the save exactly',name);
const choose=async path=>{const [box]=await Promise.all([page.waitForEvent('filechooser'),page.locator('[data-action="importSave"]').click()]);await box.setFiles(path);await page.waitForTimeout(500);};
await choose(at);g.check(await read(page,KEY.replace(/1$/,'2'))===old&&await read(page,KEY)===old,'import fills the first empty slot and leaves the others',(await notes()).join(' | '));
fs.writeFileSync(`${g.out}/bad.json`,'{"hello":1}');await choose(`${g.out}/bad.json`);g.check(await read(page,KEY.replace(/1$/,'3'))===null,'a foreign file is refused',(await notes()).at(-1));
await g.shot('slots');
await page.locator('[data-save-action="load"][data-save-slot="1"]').click();await g.ready('playing');await page.waitForTimeout(2500);await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload')));await page.waitForTimeout(400);
g.check(await read(page,KEY)!==old,'the game saved over the slot');g.check(await read(page,'tideland:backup:v0.21:slot:1')===old,'the older save was copied exactly before that');
await g.menu();await page.locator('.menu-screen [data-action="load"]').click();await page.waitForTimeout(400);
const [copy]=await Promise.all([page.waitForEvent('download'),page.locator('[data-save-action="backup"][data-save-slot="1"]').click()]);await copy.saveAs(`${g.out}/copy.json`);
g.check(fs.readFileSync(`${g.out}/copy.json`,'utf8')===old,'the copy can be saved as a file',copy.suggestedFilename());await g.shot('slots-copy');
const wide=await page.evaluate(()=>[...document.querySelectorAll('.save-slot-card')].every(c=>[...c.querySelectorAll('button')].every(b=>{const a=b.getBoundingClientRect(),q=c.getBoundingClientRect();return a.left>=q.left-1&&a.right<=q.right+1&&a.bottom<=q.bottom+1;})));g.check(wide,'all buttons lie inside their cards');
await g.finish();await g.browser.close();
