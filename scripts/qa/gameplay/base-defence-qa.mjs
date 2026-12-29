// Barricade, trap, turret and a group of raiders in the real game.
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'base-defence'}),{page}=g;
await g.world();
const ok=(label,value)=>g.check(value,label);
const D=()=>page.evaluate(()=>window.__TIDELAND.defenceForTest());
const station=id=>page.evaluate(id=>window.__TIDELAND.snapshot().progression.stations.find(s=>s.id===id)??null,id);
const until=async(label,test,ms=45000)=>{const end=Date.now()+ms;let v;while(Date.now()<end){v=await test();if(v)return v;await page.waitForTimeout(200);}g.check(false,label);return null;};
// A claimed place on level ground, with a wall and a door towards the open side.
const base=await page.evaluate(()=>{
  const a=window.__TIDELAND,s=a.world().spawn;a.dev('god');a.setHourForTest(13);a.setWeatherForTest?.('clear');
  let best=null;for(let r=0;r<160;r+=8)for(let k=0;k<16;k++){const x=s.x+Math.cos(k*.3927)*r,z=s.z+Math.sin(k*.3927)*r,h=a.height(x,z);if(h<2)continue;let rough=0;for(let i=0;i<16;i++)for(const d of [4,8,12])rough=Math.max(rough,Math.abs(a.height(x+Math.cos(i*.3927)*d,z+Math.sin(i*.3927)*d)-h));if(!best||rough<best.rough)best={x,z,h,rough};}
  const at=(dx,dz)=>({x:best.x+dx,y:a.height(best.x+dx,best.z+dz)+.04,z:best.z+dz}),put=(k,dx,dz)=>a.stationPlace(k,at(dx,dz))?.id;
  a.teleport({...at(-3,-5)});
  return {...best,core:put('homesteadCore',0,0),generator:put('generator',4,-3),control:put('powerSwitch',2,-3),turret:put('autoTurret',0,4),trap:put('shotgunTrap',5,5),stakes:put('woodBarricade',-5,6)};
});
ok('Beacon, turret, trap and stakes stand',['core','generator','control','turret','trap','stakes'].every(k=>!!base[k]));
console.log('base',JSON.stringify(base));
const house=await page.evaluate(b=>{const a=window.__TIDELAND,g=a.sim(),p={x:b.x+7,y:b.h,z:b.z+11};g.addItem('wood',900);g.addItem('stone',900);g.state.player.position={x:p.x+3.5,y:b.h+.1,z:p.z};a.teleport(g.state.player.position);const f=a.placeAt('foundation',p).structure;if(!f)return 'no foundation: '+a.placeAt('foundation',p).candidate.reason;let n=0;for(const s of a.sockets(f))if(s.accepts.includes('wall')&&a.placeAt('wall',s.position).structure)n++;return n;},base);
ok(`A room of ${house} walls stands inside the claim`,Number(house)>0);
const live=()=>page.evaluate(b=>{const p=window.__TIDELAND.sim().state.progression.stations,f=id=>p.find(s=>s.id===id);f(b.generator).inventory[0]={itemId:'wood',count:40};f(b.generator).active=true;f(b.control).active=true;f(b.turret).inventory=[{itemId:'fieldSmg',count:1},{itemId:'pistolAmmo',count:90},null,null];f(b.trap).inventory[0]={itemId:'shotgunShells',count:10};for(const id of [b.turret,b.trap,b.stakes])f(id).rotation=0;},base);
// Without a gun and power it says so.
await page.evaluate(id=>window.__TIDELAND.stationOpen(id),base.turret);await page.waitForTimeout(300);
ok('An empty turret without power says what it lacks',/NO POWER|BEZ PROUDU|CHYBÍ PROUD/i.test(await page.locator('.survival-panel:not(.world-map)').innerText()));await g.shot('turret-panel');
await page.locator('.survival-panel:not(.world-map) [data-action="close"]').click();
await live();await page.waitForTimeout(1200);
await page.evaluate(b=>{const a=window.__TIDELAND;a.teleport({x:b.x-3,y:a.height(b.x-3,b.z+9)+.1,z:b.z+9});a.lookAt({x:b.x+1,y:b.h+.8,z:b.z+4});},base);await page.waitForTimeout(1500);await g.shot('defence-day');
// Stakes hold and hurt the player.
await page.evaluate(b=>window.__TIDELAND.teleport({x:b.x-3,y:b.h+.1,z:b.z-5}),base);
ok('A group sets out',await page.evaluate(()=>window.__TIDELAND.raidForTest(0)));
const first=await until('raiders arrive',async()=>{const d=await D();return d.raiders.length?d:null;},20000);
if(first){ok('Two raiders come first, from outside the claim',first.raiders.length===2&&first.raiders.every(r=>Math.hypot(r.position.x-base.x,r.position.z-base.z)>45));console.log('raiders',JSON.stringify(first.raiders));}
const seen=await until('raiders come near',async()=>{const d=await D();return d.raiders.some(r=>Math.hypot(r.position.x-base.x,r.position.z-base.z)<27&&r.shown)?d:null;},60000);
if(seen){g.pass('They walk to the base by themselves');await page.evaluate(r=>window.__TIDELAND.lookAt({x:r.position.x,y:r.position.y+1,z:r.position.z}),seen.raiders[0]);await page.waitForTimeout(250);await g.shot('raid');}
const aimed=await until('turret aims',async()=>{const d=await D();return d.aims.some(a=>a.target?.startsWith('raider-'))?d:null;},30000);if(aimed)g.pass('The turret aims at a raider');
await until('raid beaten',async()=>!(await D()).raid,90000);
const after=await page.evaluate(b=>{const s=window.__TIDELAND.snapshot();return{turret:s.progression.stations.find(x=>x.id===b.turret),drops:s.drops.length,raids:s.progression.raids,left:Object.keys(s.nodeChanges).filter(k=>k.startsWith('raider-'))};},base);
console.log('after',JSON.stringify(after));
ok('It used its rounds and its gun wore',after.turret.inventory[1].count<90&&after.turret.inventory[0].condition>0);ok('Fallen raiders dropped something',after.drops>0);ok('The raid is counted and leaves nothing behind',after.raids.count===1&&after.left.length===0&&(await D()).raiders.length===0);
// The second group finds the turret off: trap and stakes alone.
await page.evaluate(b=>{const a=window.__TIDELAND,s=a.sim().state.progression.stations;s.find(x=>x.id===b.turret).active=false;s.find(x=>x.id===b.stakes).health=30;a.teleport({x:b.x-3,y:a.height(b.x-3,b.z-5)+.1,z:b.z-5});},base);
await page.evaluate(id=>window.__TIDELAND.stationOpen(id),base.stakes);await page.waitForTimeout(300);await g.shot('barricade-panel');
await page.evaluate(()=>window.__TIDELAND.sim().addItem('wood',50));await page.locator('[data-action="mend"]').click();await page.waitForTimeout(200);
ok('Wood mends a barricade',(await station(base.stakes)).health>30);await page.locator('.survival-panel:not(.world-map) [data-action="close"]').click();
// A raider set in front of the trap, another one in the stakes.
await page.evaluate(()=>window.__TIDELAND.raidForTest(0));const second=await until('second group',async()=>{const d=await D();return d.raiders.length?d:null;},8000);
if(second){await page.evaluate(({b,ids})=>{const a=window.__TIDELAND,put=(id,x,z)=>a.configureWildlifeForTest(id,{position:{x,y:a.height(x,z)+.05,z}});put(ids[0],b.x+5,b.z+8);put(ids[1],b.x-5,b.z+6.2);},{b:base,ids:second.raiders.map(r=>r.id)});
await until('the trap fires',async()=>(await station(base.trap)).inventory[0]?.count<10,8000);g.pass('The trap fires a shell at a raider in front of it');const after2=await D();g.check((after2.raiders.find(r=>r.id===second.raiders[1].id)?.health??0)<112,'Stakes hurt a raider');await g.shot('trap');}
const health=(await station(base.stakes)).health;await page.evaluate(()=>window.__TIDELAND.save());await page.waitForTimeout(400);
const kept=await station(base.stakes);ok('Condition of the barricade is written to the save',kept.health<=health&&kept.health>0);
await g.finish();
await g.browser.close();
