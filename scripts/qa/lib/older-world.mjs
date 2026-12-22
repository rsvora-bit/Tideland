/** Opens an island as players of v0.16 to v0.18 have it: a new world whose save is set back to world revision 6 and then continued. */
export async function openRevision6(page,base,seed='731942'){
  const menu=()=>page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:180000}),playing=()=>page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='playing'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:180000});
  await page.goto(base);await menu();await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill(seed);await page.locator('[data-save-action="new"][data-save-slot="1"]').click();await playing();
  const saved=await page.evaluate(()=>{window.__TIDELAND.save();const key=Object.keys(localStorage).find(key=>key.endsWith(':slot:1')),entry=JSON.parse(localStorage.getItem(key));entry.state.worldRevision=6;return{key,value:JSON.stringify(entry)};});
  // The game writes its own state while the page closes, so the older save goes in before the next page starts.
  await page.addInitScript(({key,value})=>{if(!sessionStorage.getItem('older-world')){sessionStorage.setItem('older-world','1');localStorage.setItem(key,value);}},saved);
  await page.reload();await menu();await page.locator('.menu-screen .continue-game').click();await playing();const revision=await page.evaluate(()=>window.__TIDELAND.world().revision);if(revision!==6)throw Error(`Expected world revision 6, got ${revision}`);
}
