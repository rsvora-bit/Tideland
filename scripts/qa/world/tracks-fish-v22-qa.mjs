// Tracks of animals in snow, mud and wet sand, the baits and the kinds of fish on the line.   TIDELAND_QA_URL=… node scripts/qa/world/tracks-fish-v22-qa.mjs [tracks|fish]
import {openGame} from '../lib/play.mjs';
const part=process.argv[2]||process.env.TIDELAND_QA_PART||'tracks',game=await openGame({name:`${part}-v22`}),{page}=game;
try{
  await game.world();await game.api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setHourForTest(9.5);});await game.wait(600);
  if(part==='tracks'){
    // The nearest open, level place of every ground that keeps prints.
    const places=await game.api(()=>{const a=window.__TIDELAND,me=a.snapshot().player.position,out={},bare=(x,z)=>!a.nodesForTest||true;for(let r=20;r<900;r+=18)for(let k=0;k<24;k++){const x=me.x+Math.cos(k/24*6.283)*r,z=me.z+Math.sin(k/24*6.283)*r,b=a.biome(x,z),h=a.height(x,z),flat=Math.max(...[[2,0],[-2,0],[0,2],[0,-2]].map(([u,v])=>Math.abs(a.height(x+u,z+v)-h)));if(flat>.22||h<.35)continue;const g=/SNOW/.test(b)?'snow':/WETLAND/.test(b)?'mud':b==='COAST'&&h<1.1?'sand':null;if(g&&!out[g])out[g]={x,y:h,z};}return out;});
    console.log('PLACES',JSON.stringify(places));game.check(Object.keys(places).length>=2,'the island has ground that keeps prints',Object.keys(places).join());
    const kinds=['islandWolf','brownBear','islandDeer','islandHare','chicken','snake','crocodile','horse'];
    for(const [ground,p] of Object.entries(places)){
      await game.api(p=>{const a=window.__TIDELAND;a.teleport({x:p.x,y:p.y+.05,z:p.z+1.6});a.lookAt({x:p.x,y:p.y,z:p.z-.35});},p);await game.wait(900);
      const r=await game.api(({p,kinds})=>{const a=window.__TIDELAND;kinds.forEach((species,i)=>a.tracksForTest({species,from:{x:p.x-1.75+i*.5,y:0,z:p.z+1.2},to:{x:p.x-1.75+i*.5,y:0,z:p.z-2.6}}));return a.tracksForTest();},{p,kinds});
      game.check(r.ground===ground,`the ground is ${ground}`,String(r.ground));game.check(r.count>20&&r.count<=r.places&&r.shown,`prints lie in ${ground}`,`${r.count} of ${r.places}`);await game.wait(200);await game.shot(`tracks-${ground}`);
    }
    // Animals of the world leave them on their own.
    const before=(await game.api(()=>window.__TIDELAND.tracksForTest())).count,deer=await game.api(()=>{const a=window.__TIDELAND,w=a.wildlife().filter(w=>w.state!=='dead'&&w.species!=='shark'&&/SNOW|WETLAND/.test(a.biome(w.position.x,w.position.z)))[0];if(!w)return null;a.teleport({x:w.position.x+6,y:a.height(w.position.x+6,w.position.z)+.1,z:w.position.z});a.lookAt(w.position);return w.species;});
    if(deer){await game.wait(9000);const now=await game.api(()=>window.__TIDELAND.tracksForTest());game.check(now.count!==before&&now.near,`${deer} leaves its own tracks`,JSON.stringify([before,now.count,now.near?.species]));await game.shot('tracks-own');}
  }else{
    await game.api(()=>{const s=window.__TIDELAND.sim();s.addItem('fishingRod',1);s.addItem('bait',30);s.addItem('berries',5);s.addItem('rawMeat',5);});
    const f0=await game.api(()=>window.__TIDELAND.fishingForTest()),lake=f0.lakes.reduce((a,b)=>b.rx*b.rz>a.rx*a.rz?b:a);
    await game.api(l=>{const a=window.__TIDELAND;let best=null;for(let i=0;i<24;i++){const t=i/24*Math.PI*2;for(let r=2;r<60;r+=.25){const x=l.x+Math.cos(t)*r,z=l.z+Math.sin(t)*r,y=a.height(x,z);if(y>l.level+.12){const s=Math.abs(a.height(x+1,z)-y)+Math.abs(a.height(x,z+1)-y);if(!best||s<best.s)best={x,y,z,s};break;}}}a.teleport({x:best.x,y:best.y+.1,z:best.z});a.lookAt({x:l.x,y:l.level,z:l.z});const s=a.sim(),i=s.state.inventory.findIndex(x=>x?.itemId==='fishingRod');if(i>5)s.moveItem(i,1,false);},lake);
    const slot=await game.api(()=>window.__TIDELAND.sim().state.inventory.findIndex(x=>x?.itemId==='fishingRod'));await game.lock();await page.keyboard.press(`Digit${slot+1}`);await game.wait(700);
    const count=id=>game.api(id=>window.__TIDELAND.sim().count(id),id);
    await page.mouse.click(640,360,{button:'right'});await game.wait(250);await game.shot('bait');
    const kinds=(process.env.TIDELAND_QA_FISH||'perch,roach,trout,char,eel,pike,zander,flounder,mackerel,herring,bass,cod,redfish').split(',');
    for(const [n,fish] of kinds.entries()){
      const berries=await count('berries'),bait=await count('bait'),meat=await count('rawMeat');await page.mouse.click(640,360);await game.until(()=>window.__TIDELAND.fishingForTest().phase==='waiting',null,6000);await game.api(f=>window.__TIDELAND.fishingForTest(.15,f),fish);await game.until(()=>window.__TIDELAND.fishingForTest().phase==='bite',null,4000);await page.mouse.click(640,360);
      await game.wait(80);if(n===0){game.check(await count('berries')+await count('bait')+await count('rawMeat')===berries+bait+meat-1&&await count('bait')===bait,'the chosen bait is used, not the first one');
        // One whole fight by hand; the others are shortened.
        let down=false,shot=0;for(let i=0;i<700;i++){const s=await game.api(()=>window.__TIDELAND.fishingForTest());if(s.phase!=='fight')break;const want=s.tension<.6;if(want!==down){want?await page.mouse.down():await page.mouse.up();down=want;}if(i%25===24&&shot<4)await game.shot(`fight-${++shot}`);await game.wait(16);}if(down)await page.mouse.up();
      }else await game.api(()=>window.__TIDELAND.landFishForTest());
      await game.until(f=>window.__TIDELAND.fishingForTest().caught===f,fish,6000);await game.wait(620);await game.shot(`fish-${fish}`);if(n===0)game.pass('a whole fight ends with a fish');await game.api(()=>{window.__TIDELAND.sim().state.progression.fishing={};});await game.wait(150);
    }
    game.pass('every kind hangs from the rod',kinds.join());
  }
  await game.finish();
}catch(error){console.error('FAIL',error.message,game.errors.slice(0,3));await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
