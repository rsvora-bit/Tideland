/** Dry and wet pairs of the same view: walls of wood, stone and metal, stations, rock and tree. Pictures for the eye, and how much darker each part gets. */
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'wet-dry',width:1600,height:900}),{api,page}=game;await game.world();
const at=await api(()=>{const a=window.__TIDELAND,s=a.world().spawn;let best=null;for(let x=-60;x<=60;x+=4)for(let z=-60;z<=60;z+=4){let l=1e9,h=-1e9;for(let i=-6;i<=6;i++)for(let k=-3;k<=3;k++){const v=a.height(s.x+x+i,s.z+z+k);l=Math.min(l,v);h=Math.max(h,v);}if(l>2.5&&(!best||h-l<best.d))best={x:s.x+x,z:s.z+z,d:h-l};}
  const y=a.height(best.x,best.z)+.35,mk=(id,pieceType,grade,x,dz=0,dy=0)=>({id,pieceType,grade,position:{x:best.x+x,y:y+dy,z:best.z+dz},rotation:0,health:250,currentHealth:250,maxHealth:250,createdAt:0});
  ['wood','stone','metal'].forEach((g,i)=>{const x=-4+i*4;a.sim().state.structures.push(mk(`wd-f${i}`,'foundation',g,x),mk(`wd-w${i}`,'wall',g,x,-1.5));});a.damageStructure('wd-f0',1);
  ['storage','workbench2','furnace','recycler'].forEach((k,i)=>{const x=best.x-4.6+i*3,z=best.z+2.6;a.stationPlace(k,{x,y:a.height(x,z),z});});return best;});
const soaked=()=>api(()=>{const w=window.__TIDELAND.weatherForTest();return {soak:w.soak,pool:w.pool,rain:w.rain,walls:window.__TIDELAND.wallWetnessForTest?.()};});
const tone=async()=>{const out=[];for(const x of [-4,0,4]){const at2=await api(([b,x])=>{const c=window.__TIDELAND.project?.({x:b.x+x,y:window.__TIDELAND.height(b.x,b.z)+2.3,z:b.z-1.4});return c??null;},[at,x]);const cx=at2?.x??[622,806,990][out.length],cy=at2?.y??390;const png=(await page.screenshot({clip:{x:cx-40,y:cy-18,width:80,height:36}})).toString('base64');out.push(await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=80;c.height=36;const g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(0,0,80,36).data;let s=0;for(let k=0;k<d.length;k+=4)s+=.2126*(d[k]/255)**2.2+.7152*(d[k+1]/255)**2.2+.0722*(d[k+2]/255)**2.2;return s/(d.length/4);},`data:image/png;base64,${png}`));}return out;};
const view=async()=>{await api(b=>{const a=window.__TIDELAND,x=b.x+.3,z=b.z+8.4;a.teleport({x,y:a.height(x,z)+.1,z});a.lookAt({x:b.x,y:a.height(b.x,b.z)+1.1,z:b.z});},at);await game.wait(700);};
const sky=(o,h=11)=>api(([o,h])=>{const s=window.__TIDELAND.sim().state;Object.assign(s.progression.weather,{remaining:3600,...o});s.timeOfDay=h;},[o,h]);
await sky({kind:'clear',blend:0,storm:0,rain:0,mist:0});await view();await game.wait(3000);await game.shot('dry');const dry=await tone();
await sky({kind:'rain',blend:1,storm:0,rain:1,mist:0});await game.wait(55000);await sky({kind:'rain',rain:1});await view();await game.shot('rain');console.log(JSON.stringify(await soaked()));
await sky({kind:'clear',blend:0,storm:0,rain:0,mist:0});await view();await game.wait(1500);await game.shot('after-rain');
// Share of light left on each wall after the rain, in the same sun. Porous walls have to be clearly darker, metal may stay.
const wet=await tone();console.log(JSON.stringify({dry,wet}));const left=wet.map((v,i)=>v/dry[i]);
game.check(left[0]<.85,'wood is clearly darker after rain',left[0].toFixed(2));game.check(left[1]<.85,'stone is clearly darker after rain',left[1].toFixed(2));game.check(left[2]>.7,'metal is not blackened by rain',left[2].toFixed(2));
await game.finish({dry,wet});
