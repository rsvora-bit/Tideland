// Weapons, parts and armour of v0.21 with real mouse and keyboard: TIDELAND_QA_URL=<QA build> node scripts/qa/gameplay/weapons-qa.mjs [show]
// `show` only takes pictures of every weapon in the hand, at the hip and raised to the eye.
import {openGame} from '../lib/play.mjs';
const only=process.argv[2]??'all',g=await openGame({name:`weapons-${only}`}),{api,until,wait,page}=g;
const GUNS=['crossbow','pipeShotgun','pumpShotgun','semiAutoPistol','fieldSmg','semiAutoRifle','huntingRifle','assaultRifle'],AMMO={crossbow:'arrow',pipeShotgun:'shotgunShells',pumpShotgun:'shotgunShells',semiAutoPistol:'pistolAmmo',fieldSmg:'pistolAmmo',semiAutoRifle:'rifleAmmo',huntingRifle:'rifleAmmo',assaultRifle:'rifleAmmo'};
const take=async(itemId,extra={},spare=40)=>{await api(({itemId,extra,ammo,spare})=>{const a=window.__TIDELAND,inv=a.sim().state.inventory;inv[1]=null;a.selectSlot(1);inv[0]={itemId,count:1,...extra};inv[2]=spare?{itemId:ammo,count:spare}:null;a.selectSlot(0);},{itemId,extra,ammo:AMMO[itemId],spare});await until(id=>window.__TIDELAND.cameraState().viewmodel.active===id,itemId);await wait(700);};
const gun=()=>api(()=>window.__TIDELAND.firearm()),stack=()=>api(()=>window.__TIDELAND.snapshot().inventory[0]);
try{
  await g.world();await api(()=>{const a=window.__TIDELAND;a.dev('god');a.setHourForTest(11);a.setWeatherForTest('clear');const s=a.world().spawn;a.teleport({x:s.x,y:a.height(s.x,s.z)+.1,z:s.z});a.lookAt({x:s.x+20,y:a.height(s.x,s.z)+2.2,z:s.z+20});});await g.lock();
  if(only==='show'){
    for(const id of GUNS){const parts={crossbow:[],pipeShotgun:[],pumpShotgun:['holosight','weaponFlashlight'],huntingRifle:['silencer','weaponFlashlight']}[id]??['holosight','silencer','weaponFlashlight'];
      await take(id,{loadedAmmo:1});await g.shot(`${id}-hip`);if(id!=='huntingRifle'){await page.mouse.down({button:'right'});await wait(700);await g.shot(`${id}-aim`);await page.mouse.up({button:'right'});}
      if(parts.length){await take(id,{loadedAmmo:1,attachments:parts});await g.shot(`${id}-parts`);await page.mouse.down({button:'right'});await wait(700);await g.shot(`${id}-parts-aim`);await page.mouse.up({button:'right'});await wait(400);}}
  }else{
    // Shell by shell, and a shot in the middle of it.
    await take('pumpShotgun',{loadedAmmo:0});await page.keyboard.press('r');await until(()=>window.__TIDELAND.firearm().loaded===2,null,6000);const during=await gun();g.check(during.reloading,'The pump gun takes shells one by one',`${during.loaded} in, still loading`);
    await page.mouse.click(640,360);await wait(120);const shot=await gun();g.check(!shot.reloading&&shot.loaded===during.loaded-1,'A shot ends the loading at once',`${shot.loaded} left`);
    await take('semiAutoRifle',{loadedAmmo:3});await page.keyboard.press('r');await wait(400);await page.mouse.click(640,360);await wait(100);g.check((await gun()).loaded===3&&(await gun()).reloading,'A magazine cannot be fired while it is out');await until(()=>window.__TIDELAND.firearm().loaded===16,null,6000);g.pass('and is full afterwards');
    // Automatic fire.
    for(const id of ['fieldSmg','assaultRifle']){await take(id,{loadedAmmo:20});await page.mouse.down();await wait(900);await page.mouse.up();await wait(60);const first=await gun(),spent=20-first.loaded;await wait(400);const rest=await gun();g.check(spent>=4&&rest.loaded===first.loaded,`${id} fires while the button is held and stops with it`,`${spent} rounds in 0.9 s`);}
    await take('semiAutoRifle',{loadedAmmo:16});await page.mouse.down();await wait(900);await page.mouse.up();g.check((await gun()).loaded===15,'The repeating rifle fires once for each press');
    await take('fieldSmg',{loadedAmmo:2});await page.mouse.down();await wait(1000);await page.mouse.up();g.check((await gun()).loaded===0,'An empty weapon falls silent');
    // A bolt flies and can be picked up again.
    await take('crossbow',{loadedAmmo:1});const lying=()=>api(()=>JSON.stringify(window.__TIDELAND.snapshot().droppedItems??window.__TIDELAND.snapshot().drops??[]).split('"arrow"').length-1),before=await lying();await page.mouse.click(640,360);await wait(80);g.check((await gun()).loaded===0,'The crossbow lets its bolt go');await until(n=>JSON.stringify(window.__TIDELAND.snapshot().droppedItems??window.__TIDELAND.snapshot().drops??[]).split('"arrow"').length-1>n,before,9000);g.pass('The bolt lies where it fell');
    // Parts by the menu, their effect, and a save.
    await take('semiAutoRifle',{loadedAmmo:10});await api(()=>{const inv=window.__TIDELAND.sim().state.inventory;inv[8]={itemId:'silencer',count:1};inv[9]={itemId:'weaponFlashlight',count:1};inv[10]={itemId:'holosight',count:1};});
    const fov=()=>api(()=>window.__TIDELAND.cameraForTest?.().fov??window.__TIDELAND.cameraState().fov);
    await page.keyboard.press('Tab');await until(()=>window.__TIDELAND.getScreen()==='inventory');await wait(400);
    for(const slot of [8,9,10]){await page.locator(`.inventory-grid [data-slot="${slot}"]`).first().click({button:'right'});await page.locator('.desk-menu [data-desk="fitPart"]').click();await wait(200);}
    await page.locator('.inventory-grid [data-slot="0"]').first().hover();await wait(200);await g.shot('inventory');g.check((await stack()).attachments?.length===3,'Three parts go onto the rifle from the menu',(await stack()).attachments?.join(', '));
    await page.keyboard.press('Escape');await until(()=>window.__TIDELAND.getScreen()==='playing');await g.lock();await wait(600);
    const wide=await fov();await page.mouse.down({button:'right'});await wait(800);const close=await fov();await page.mouse.up({button:'right'});await wait(800);g.check(close<wide*.75&&Math.abs(await fov()-wide)<2,'Aiming brings the target closer and lets it go again',`${wide.toFixed(0)}° → ${close.toFixed(0)}°`);
    const worn=(await stack()).condition??210;await page.mouse.click(640,360);await wait(150);const after=await stack();g.check(Math.abs(worn-after.condition-1.25)<1e-6,'A silenced shot wears a quarter more',`${worn} → ${after.condition}`);
    await api(()=>window.__TIDELAND.setHourForTest(0));await wait(500);const lights=()=>api(()=>{const list=[];window.__TIDELAND.sceneForTest().traverse(o=>{if(o.isPointLight||o.isSpotLight)list.push(o.intensity);});return {count:list.length,on:list.filter(i=>i>0).length};}),dark=await lights();await page.keyboard.press('f');await wait(400);const lit=await lights();await g.shot('flashlight');g.check(lit.count===dark.count&&lit.on===dark.on+1,'F lights the flashlight without a new light in the world',`${lit.count} lights before and after`);await page.keyboard.press('f');await wait(200);g.check((await lights()).on===dark.on,'and puts it out');await api(()=>window.__TIDELAND.setHourForTest(11));
    // Armour.
    await api(()=>{const s=window.__TIDELAND.sim().state;s.inventory[8]={itemId:'hazmatSuit',count:1};s.inventory[9]={itemId:'boots',count:1};s.inventory[11]={itemId:'metalFacemask',count:1};s.inventory[12]={itemId:'roadsignKilt',count:1};s.inventory[13]={itemId:'coffeeCanHelmet',count:1};});
    await page.keyboard.press('Tab');await until(()=>window.__TIDELAND.getScreen()==='inventory');await wait(300);await page.locator('.inventory-grid [data-slot="8"]').first().dblclick();await wait(400);await g.shot('suit');
    const worn4=await api(()=>window.__TIDELAND.snapshot().player.equipment);g.check(['head','body','legs','feet'].every(p=>worn4[p]==='hazmatSuit'),'The suit takes all four places');await page.locator('.equipment-slot[data-worn="legs"] [data-action="takeOff"]').click();await wait(300);g.check(await api(()=>!Object.keys(window.__TIDELAND.snapshot().player.equipment).length&&window.__TIDELAND.snapshot().inventory.filter(s=>s?.itemId==='hazmatSuit').length===1),'and comes off as one');
    const suit=await api(()=>window.__TIDELAND.snapshot().inventory.findIndex(s=>s?.itemId==='hazmatSuit'));await wait(500);await page.locator(`.inventory-grid [data-slot="${suit}"]`).first().dblclick();await wait(300);await page.keyboard.press('Escape');await until(()=>window.__TIDELAND.getScreen()==='playing');
    const saved=await api(()=>{const a=window.__TIDELAND;a.save();return {gun:a.snapshot().inventory[0],worn:a.snapshot().player.equipment};});await g.ready('playing');await page.reload();await g.ready('menu');await page.locator('[data-action="continue"]').click();await g.ready('playing');
    const back=await api(()=>({gun:window.__TIDELAND.snapshot().inventory[0],worn:window.__TIDELAND.snapshot().player.equipment}));g.check(JSON.stringify(back)===JSON.stringify(saved),'Weapon, parts, rounds, wear and clothes come back after a reload',`${back.gun.itemId} with ${back.gun.attachments.length} parts`);
  }
  await g.finish();
}finally{await g.browser.close();}
