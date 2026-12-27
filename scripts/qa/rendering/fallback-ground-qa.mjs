/** The ground when its surface textures cannot be loaded: the painted fallback has to appear, in the colours of the island. Two pictures to compare: fallback and normal. */
import {openGame} from '../lib/play.mjs';
const shares={};
for(const blocked of [false,true]){
  const game=await openGame({name:'fallback-ground'}),{page,api}=game;if(blocked)await page.route(/ground-(albedo|surface)|textures-land/,route=>route.abort());
  await game.world();const active=await api(()=>window.__TIDELAND.rendererMemoryForTest?.()?.landscapeGround?.active??null);
  await api(()=>{const a=window.__TIDELAND;a.sim().state.timeOfDay=11;const s=a.world().spawn;a.lookAt({x:s.x+8,y:s.y-4,z:s.z-8});});await game.wait(2500);const file=blocked?'fallback':'normal';await game.shot(file);
  shares[file]=await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=64;c.height=36;const g=c.getContext('2d');g.drawImage(i,0,0,64,36);const d=g.getImageData(8,8,40,16).data;let r=0,gr=0,b=0,n=d.length/4;for(let k=0;k<d.length;k+=4){r+=d[k];gr+=d[k+1];b+=d[k+2];}return [r/n,gr/n,b/n].map(Math.round);},`data:image/png;base64,${(await page.screenshot()).toString('base64')}`);
  console.log(file,shares[file],'landscape active',active);
  if(blocked){const other=game.errors.filter(e=>!/Failed to load resource|ERR_FAILED/.test(e));game.check(other.length===0,'the game starts without its ground textures',other.join(' '));const [r,g,b]=shares.fallback;game.check(g>=b&&r+g+b>60&&r+g+b<600,'the painted ground is neither black nor white',`${r}, ${g}, ${b}`);}
  await game.browser.close();
}
console.log('QA PASS');
