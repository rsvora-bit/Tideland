/** The workbench: levels one below another, tabs with progress, and an overview of what is still locked. SMALL=1 runs it at 1280 × 720. */
import {openGame} from '../lib/play.mjs';
const small=process.env.SMALL==='1',g=await openGame({name:'tech-tree-overview',width:small?1280:1920,height:small?720:1080}),{page,api}=g;page.setDefaultTimeout(8000);await g.world('731942');
await api(()=>{const a=window.__TIDELAND,p=a.snapshot().player.position,at={x:p.x+2,y:a.height(p.x+2,p.z),z:p.z};a.sim().addItem('scrap',400);a.sim().addItem('wood',500);a.stationPlace('workbench1',at);a.lookAt({...at,y:at.y+.7});});await g.wait(700);await page.keyboard.press('KeyE');await g.wait(600);
const box=s=>page.locator(s).evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,r:r.right,b:r.bottom};}),pane=await box('.tt-pane'),one=await box('#tech-tier-1'),two=await box('#tech-tier-2');
g.check(two.y>=one.b,'level II lies below level I');g.check(one.x>=pane.x-1&&one.r<=pane.r+1,'the whole width of the tree fits',`${Math.round(one.r-one.x)} of ${Math.round(pane.r-pane.x)} px`);
g.check(await page.locator('[data-tech-tier-jump="1"]').getAttribute('aria-current')==='location','opens at the level of the table');await g.shot('bench1');
const before=await page.locator('[data-tier-progress="1"]').innerText();await page.locator('.tt-detail [data-tech-action="research"]').click();await g.wait(300);const after=await page.locator('[data-tier-progress="1"]').innerText();g.check(before[0]==='0'&&after[0]==='1','the tab counts the research done',`${before} → ${after}`);
await page.locator('[data-tech-tier-jump="3"]').click();await g.wait(300);const three=await box('#tech-tier-3');g.check(three.y>=pane.y-2&&three.y<pane.b-200,'a tab leads to its level');await g.shot('bench3');
await page.locator('[data-tech-action="reset"]').click();await g.wait(300);const all=await box('.tt-world');g.check(all.b<=pane.b+2,'show all shows all of it');await g.shot('all');
await page.locator('[data-tech-view="craft"]').click();const made=await page.locator('.tt-made').count();await page.locator('[data-tech-shown="locked"]').click();await g.wait(200);const locked=await page.locator('.tt-made').count(),counted=Number(await page.locator('[data-tech-shown="locked"] b').innerText());
g.check(made>0&&locked===counted&&locked>20,'the overview lists what is locked',`${made} here, ${locked} locked`);await g.shot('locked');
await page.locator('.tt-craft h3 [data-tech-node]').first().click();await g.wait(300);g.check(await page.locator('.tt-node.tech-node.chosen').isVisible(),'and leads to the research that opens it');
await g.finish();
await g.browser.close();
