/** Fixed cameras on the edge of the sea: beach, along the beach, from above and in a storm. For looking, not a check. */
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'shoreline',width:1600,height:900}),{api}=game;await game.world();
const spots=await api(()=>{const a=window.__TIDELAND,s=a.world().spawn,out=[];for(let k=0;k<360&&out.length<3;k+=6){const dx=Math.cos(k*Math.PI/180),dz=Math.sin(k*Math.PI/180);let last=null;for(let r=5;r<420;r+=1){const x=s.x+dx*r,z=s.z+dz*r,h=a.height(x,z);if(h<-.12){if(last&&!out.some(o=>Math.hypot(o.x-last.x,o.z-last.z)<70)){const e=2,gx=a.height(last.x+e,last.z)-a.height(last.x-e,last.z),gz=a.height(last.x,last.z+e)-a.height(last.x,last.z-e),l=Math.hypot(gx,gz)||1;out.push({x:last.x,z:last.z,lx:gx/l,lz:gz/l});}break;}last={x,z};}}return out;});
const view=async(name,s,back,up,side,far=12)=>{await api(([s,back,up,side,far])=>{const a=window.__TIDELAND,x=s.x+s.lx*back-s.lz*side,z=s.z+s.lz*back+s.lx*side;a.teleport({x,y:Math.max(a.height(x,z),0)+up,z});a.lookAt({x:s.x-s.lx*far-s.lz*side*.2,y:-.2,z:s.z-s.lz*far+s.lx*side*.2});},[s,back,up,side,far]);await game.wait(450);await game.shot(name);};
const weather=(kind,storm,rain)=>api(([kind,storm,rain])=>Object.assign(window.__TIDELAND.sim().state.progression.weather,{kind,remaining:3600,blend:1,storm,rain,mist:0}),[kind,storm,rain]);
const hour=h=>api(h=>{window.__TIDELAND.sim().state.timeOfDay=h;},h);
await weather('clear',0,0);await hour(11);await game.wait(2500);
for(const [i,s] of spots.entries()){await view(`beach-${i}`,s,3.5,.1,0,5);await view(`along-${i}`,s,1.5,.1,14,1);}
await hour(18.4);await view('evening',spots[0],5,.1,3,9);await hour(11);await weather('storm',1,1);await game.wait(9000);await hour(11);await view('storm',spots[0],5,.1,2,8);
console.log(JSON.stringify(spots),game.errors);await game.browser.close();
