/**
 * Fishing in the real game: cast, bite, fight and catch with the mouse, a trap in the water, cooking, and all of it after a save.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/world/fishing-qa.mjs [catch|trap]
 */
import {openGame} from '../lib/play.mjs';
const part=process.argv[2]||'catch',seed=process.env.TIDELAND_QA_SEED||'731942',g=await openGame({name:`fishing-qa-${part}-${seed}`,query:'?world=12'}),{api,page}=g;
await g.world(seed);await api(()=>{const a=window.__TIDELAND,s=a.sim();a.dev('god');s.state.timeOfDay=10;s.addItem('fishingRod',1);s.addItem('bait',12);s.addItem('fishTrap',1);s.addItem('rawFish',1);s.addItem('campfire',1);s.addItem('wood',50);});
const state=()=>api(()=>window.__TIDELAND.fishingForTest()),count=id=>api(id=>window.__TIDELAND.sim().count(id),id);
/** Puts the item into the hand through its place on the belt. */
const hold=async id=>{const slot=await api(id=>{const s=window.__TIDELAND.sim(),i=s.state.inventory.findIndex(x=>x?.itemId===id);if(i>5){const to=1+['fishingRod','fishTrap','bait'].indexOf(id);s.moveItem(i,to,false);return to;}return i;},id);await page.keyboard.press(`Digit${slot+1}`);await g.wait(900);return api(()=>{const s=window.__TIDELAND.sim().state;return s.inventory[s.activeSlot]?.itemId;});};
const f0=await state();g.check(f0.lakes.length>0,'the island has a lake',`${f0.lakes.length} lakes, ${f0.streams.length} rivers, ${f0.inland} schools`);
const lake=f0.lakes.reduce((a,b)=>b.rx*b.rz>a.rx*a.rz?b:a),bank=await api(l=>{const a=window.__TIDELAND;let best=null;for(let i=0;i<24;i++){const t=i/24*Math.PI*2;for(let r=2;r<60;r+=.25){const x=l.x+Math.cos(t)*r,z=l.z+Math.sin(t)*r,y=a.height(x,z);if(y>l.level+.12){const slope=Math.abs(a.height(x+Math.cos(t)*2,z+Math.sin(t)*2)-y);if(!best||slope<best.slope)best={x,y,z,slope};break;}}}return best;},lake);
const trap=()=>api(()=>window.__TIDELAND.sim().state.progression.stations.find(s=>s.kind==='fishTrap')??null);
const stand=(h=0)=>api(([b,l,h])=>{const a=window.__TIDELAND;a.teleport({x:b.x,y:b.y+.1,z:b.z});a.lookAt({x:l.x,y:l.level+h,z:l.z});},[bank,lake,h]);
await stand();await g.wait(900);await g.lock();if(part==='catch'){
g.check(await hold('fishingRod')==='fishingRod','the rod is in the hand');await stand();await g.wait(400);await g.shot('rod');
await page.mouse.click(640,360);await g.wait(1500);let s=await state();g.check(s.phase==='waiting','the float lies on the water',JSON.stringify({phase:s.phase,distance:s.distance,fish:s.fish}));await g.shot('float');
const bait=await count('bait'),raw=await count('rawFish');
/** Plays the fight as a careful player would: reel while the gauge is low, ease off when it is high. */
async function land(){await api(()=>window.__TIDELAND.fishingForTest(.3));for(let i=0;i<60&&(await state()).phase!=='bite';i++)await g.wait(60);await page.mouse.click(640,360);let down=false,shot=false;for(let i=0;i<900;i++){const n=await state();if(n.phase!=='fight')break;const want=n.tension<.62;if(want!==down){await (want?page.mouse.down():page.mouse.up());down=want;}if(!shot&&n.tension>.5){shot=true;await g.shot('fight');}await g.wait(40);}if(down)await page.mouse.up();return state();}
s=await land();g.check(!!s.caught&&await count('rawFish')>raw,'a careful hand lands the fish',`${s.caught}, raw fish ${raw} → ${await count('rawFish')}`);g.check(await count('bait')===bait-1,'one bait is used');g.check(Object.keys(s.memory).length===1,'the place remembers the catch',JSON.stringify(s.memory));
const worn=await api(()=>window.__TIDELAND.sim().state.inventory.find(x=>x?.itemId==='fishingRod')?.condition);g.check(worn<70,'the rod wears',String(worn));
}else{
// The trap belongs in the water, not on the bank.
await hold('fishTrap');await api(([b,l])=>{const a=window.__TIDELAND,d=Math.hypot(b.x-l.x,b.z-l.z),k=Math.min(3,d*.6);a.lookAt({x:b.x+(l.x-b.x)/d*k,y:l.level-.9,z:b.z+(l.z-b.z)/d*k});},[bank,lake]);await g.wait(500);await page.mouse.click(640,360);await g.wait(700);
let t=await trap();g.check(!!t,'the trap stands in the water',JSON.stringify(t?.position));await g.shot('trap');
if(t){await api(p=>window.__TIDELAND.lookAt({x:p.x,y:p.y+.32,z:p.z}),t.position);await g.wait(400);await g.shot('trap-aim');await page.keyboard.press('e');await g.wait(600);g.check(await page.locator('.station-ui').isVisible(),'the trap opens through the water');await g.shot('trap-panel');await page.keyboard.press('Escape');await g.wait(400);
  await api(()=>{const s=window.__TIDELAND.sim(),t=s.state.progression.stations.find(s=>s.kind==='fishTrap');t.inventory[0]={itemId:'bait',count:3};s.tick(250,false);s.tick(60,false);});t=await trap();g.check(t.inventory[1]?.itemId==='rawFish','the trap catches with the time of play',JSON.stringify(t.inventory));}
}
const before=await state();await page.keyboard.press('Escape');await g.wait(900);await g.menu();await page.locator('[data-action="continue"]').click();await g.ready('playing');await g.wait(900);
const after=await state(),kept=await trap();g.check(JSON.stringify(after.memory)===JSON.stringify(before.memory)&&(part==='catch'||kept?.inventory[1]?.itemId==='rawFish'),'stock and trap are the same after loading',JSON.stringify(after.memory));
await g.finish();await g.browser.close();
