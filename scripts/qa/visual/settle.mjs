/** The production hands load in a QA build only with this query. Without it every picture shows the old sleeves. */
export const productionLook=url=>{const u=new URL(url);u.searchParams.set('viewmodel','production');return u.href;};
/**
 * Waits until nothing is loading and three samples in a row draw exactly the same amount. Returns false when the scene keeps
 * changing (animals, a falling tree), so the caller can record that instead of guessing with a fixed delay.
 */
export async function settle(page,{least=300,limit=12000,interval=150}={}){
  await page.waitForTimeout(least);let last='',same=0;const until=Date.now()+limit;
  while(same<3){if(Date.now()>until)return false;const now=await page.evaluate(()=>{const s=window.__TIDELAND.stats();return JSON.stringify([s.drawCalls,s.triangles,performance.getEntriesByType('resource').length]);});same=now===last?same+1:0;last=now;await page.waitForTimeout(interval);}
  return true;
}
