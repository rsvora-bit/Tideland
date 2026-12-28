/** While the island is prepared behind the menu: progress stands in the lower left corner over nothing else, and no entry starts a world.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/ui/preparing-qa.mjs */
import {openGame} from '../lib/play.mjs';
for(const [width,height,saved] of [[1280,720],[1920,1080],[1024,640],[1280,720,true],[1024,640,true]]){
  const g=await openGame({name:`preparing-${width}${saved?'-saved':''}`,width,height}),{page}=g;if(saved)await g.world('731942');await page.goto(`${process.env.TIDELAND_QA_URL??'http://127.0.0.1:5143/'}`,{waitUntil:'domcontentloaded'});await page.waitForSelector('.tide-ui.preparing .menu-screen .ml',{timeout:30000});
  await page.waitForTimeout(250);
  const r=await page.evaluate(()=>{const root=document.querySelector('.tide-ui'),box=e=>{const b=e.getBoundingClientRect();return{l:b.left,t:b.top,r:b.right,b:b.bottom};},panel=box(document.querySelector('.loading-screen')),links=[...document.querySelectorAll('.menu-screen button')].filter(e=>e.offsetParent).map(e=>({action:e.dataset.action,off:e.getAttribute('aria-disabled'),...box(e)}));
    const over=links.filter(q=>q.l<panel.r&&q.r>panel.l&&q.t<panel.b&&q.b>panel.t).map(q=>q.action);document.querySelector('[data-action="developmentIsland"]').click();return{panel,over,continues:links.some(q=>q.action==='continue'),dev:links.find(q=>q.action==='developmentIsland')?.off,still:root.classList.contains('preparing'),screen:root.dataset.screen};});
  await g.shot(`menu-${width}${saved?'-saved':''}`);
  g.check(r.panel.l<innerLeft(width)&&r.panel.b>height*.85&&r.panel.b<=height&&!r.over.length&&r.continues===!!saved,`${width}${saved?' with a save':''}: progress is in the lower left corner and covers no button`,JSON.stringify(r));
  g.check(r.still&&r.dev==='true'&&r.screen==='menu','Development Island is locked');
  await page.waitForFunction(()=>!document.querySelector('.tide-ui').classList.contains('preparing'),null,{timeout:60000});await page.waitForTimeout(800);
  const after=await page.evaluate(()=>({screen:document.querySelector('.tide-ui').dataset.screen,dev:document.querySelector('[data-action="developmentIsland"]').getAttribute('aria-disabled')}));g.check(after.screen==='menu'&&!after.dev,'the click did not start it later, and the entry is free now',JSON.stringify(after));
  await g.finish();await g.browser.close();}
function innerLeft(width){return width*.2;}
