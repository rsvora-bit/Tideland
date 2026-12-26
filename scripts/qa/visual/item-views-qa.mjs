/**
 * Every item as the player meets it: on the ground, in the hand and, when it can be placed, standing. Same world, place, hour and distance in every build,
 * so two runs can be put side by side. Pictures go to $TIDELAND_QA_DIR/<item>-<view>.webp.
 *   ITEMS=ore,rope (default: every item of the build that has a model) PLACED=rope:tarp
 */
import {openGame} from '../lib/play.mjs';import path from 'node:path';import sharp from 'sharp';
const g=await openGame({name:'item-views',width:2560,height:1440}),{page,api}=g,items=process.env.ITEMS.split(','),placed=new Set((process.env.PLACED??'').split(',').filter(Boolean));
await g.world();await page.addStyleTag({content:'.hud,.survival-hud,.notifications,.crosshair,#ui>*{opacity:0!important}'});
await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setWeatherForTest('clear');a.setHourForTest(10.5);});
// The most level open ground near the start.
const spot=await api(()=>{const a=window.__TIDELAND,s=a.world().spawn,trees=a.nodes();let best=null;for(let x=-90;x<=90;x+=5)for(let z=-90;z<=90;z+=5){const X=s.x+x,Z=s.z+z,h=a.height(X,Z);if(h<2||trees.some(n=>Math.hypot(n.position.x-X,n.position.z-Z)<7))continue;let e=0;for(let i=0;i<8;i++){const q=i*Math.PI/4;e=Math.max(e,Math.abs(a.height(X+6*Math.cos(q),Z+6*Math.sin(q))-h));}if(!best||e<best.e)best={e,x:X,z:Z};}return best;});
const shoot=async(name,crop)=>sharp(await page.screenshot()).extract(Object.fromEntries(Object.entries(crop).map(([k,v])=>[k,v*2]))).resize(480,360).webp({quality:86}).toFile(path.join(g.out,`${name}.webp`));
const at=async(d,up)=>{await api(([s,d,up])=>{const a=window.__TIDELAND;a.teleport({x:s.x,y:a.height(s.x,s.z+d)+.05,z:s.z+d});a.lookAt({x:s.x,y:a.height(s.x,s.z)+up,z:s.z});},[spot,d,up]);};
const missing=[],views=(process.env.VIEWS??'ground,hand,placed').split(',');
if(views.includes('ground'))for(const [i,id] of items.entries()){
  await api(([s,id])=>{const a=window.__TIDELAND,st=a.sim().state;st.drops=[];st.progression.stations=[];for(let k=0;k<6;k++)st.inventory[k]=null;a.dropForTest(id,{x:s.x,y:a.height(s.x,s.z)+.05,z:s.z});},[spot,id]);
  await at(1.05,.08);await page.keyboard.press('Digit6');await g.wait(1100);
  const there=await api(()=>window.__TIDELAND.sim().state.drops.length);if(!there)missing.push(id);
  await shoot(`${id}-ground`,placed.has(id)||/pickaxe|Pickaxe|bow|spear|Maul|Shotgun|rainCape|sheetMetal|wood$/.test(id)?{left:400,top:180,width:480,height:360}:{left:520,top:270,width:240,height:180});
  await api(([id,k])=>{const st=window.__TIDELAND.sim().state;st.drops=[];st.inventory[k]={itemId:id,count:1};},[id,i%2]);await api(s=>{const a=window.__TIDELAND;a.lookAt({x:s.x,y:a.height(s.x,s.z)+1.3,z:s.z-14});},spot);
  await page.keyboard.press(`Digit${i%2+1}`);await g.wait(850);await shoot(`${id}-hand`,{left:160,top:0,width:960,height:720});
}
// Stations come last: each new one takes the place of the one before.
for(const id of items.filter(id=>placed.has(id))){
  await api(([s,id])=>{const a=window.__TIDELAND,st=a.sim().state;for(let k=0;k<6;k++)st.inventory[k]=null;st.progression.stations=[];st.drops=[];st.drops=[];a.dropForTest('stone',{x:s.x+60,y:a.height(s.x+60,s.z)+.1,z:s.z});const y=a.height(s.x,s.z)+.02;a.stationPlace(id,{x:s.x,y,z:s.z});},[spot,id]);await page.keyboard.press('Digit6');await at(['windGenerator'].includes(id)?6.5:['largeFurnace','woodenLadder','workbench3'].includes(id)?4:2.7,['windGenerator'].includes(id)?2:.6);await g.wait(900);await shoot(`${id}-placed`,{left:160,top:0,width:960,height:720});
}
await g.finish({spot,missing});if(missing.length)console.log('gone from the ground:',missing.join(' '));
process.exit(0);
