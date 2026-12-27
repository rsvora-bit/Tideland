/**
 * No visible jump in any change of weather: the mean colour of 12 parts of the picture is read four times a second while the weather
 * turns, by day and by night. Lightning is left out: a flash is a jump on purpose.
 */
import {openGame} from '../lib/play.mjs';
const LIMIT=9,game=await openGame({name:'weather-change',width:960,height:540}),{api,page}=game;await game.world();
await api(()=>{const a=window.__TIDELAND,s=a.world().spawn;a.settingsForTest({quality:'high',reducedFlashes:true});a.lookAt({x:s.x-60,y:s.y+8,z:s.z+40});});
// Messages and gauges would count as jumps of the picture.
await page.evaluate(()=>{const view=document.querySelector('canvas');for(const e of document.body.querySelectorAll('*'))if(e!==view&&!e.contains(view))e.style.visibility='hidden';});await page.addStyleTag({content:'body *:not(canvas){visibility:hidden!important}canvas{visibility:visible!important}'});
const lightning=()=>api(()=>window.__TIDELAND.weatherForTest().lightning);
const read=async()=>page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();const c=window.__probe??=Object.assign(document.createElement('canvas'),{width:4,height:3}),g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(i,0,40,960,330,0,0,4,3);return [...g.getImageData(0,0,4,3).data].filter((_,k)=>k%4<3);},`data:image/jpeg;base64,${(await page.screenshot({type:'jpeg',quality:70})).toString('base64')}`);
const set=kind=>api(kind=>{const w=window.__TIDELAND.sim().state.progression.weather;w.kind=kind;w.remaining=3600;},kind);
const rows=[];for(const hour of [12,23]){await api(h=>{window.__TIDELAND.sim().state.timeOfDay=h;},hour);await set('clear');await game.wait(9000);
  for(const kind of ['rain','storm','fog','clear','fog','rain','clear','storm','clear']){const before=await api(()=>window.__TIDELAND.sim().state.progression.weather.kind);await api(h=>{window.__TIDELAND.sim().state.timeOfDay=h;},hour);let last=await read(),lastAt=Date.now(),worst=0,skip=0;const start=last;await set(kind);
    for(let i=0;i<42;i++){await game.wait(130);const flash=await lightning()>.01,now=await read(),at=Date.now(),step=now.reduce((a,v,k)=>Math.max(a,Math.abs(v-last[k])),0)*Math.min(1,250/(at-lastAt));if(flash||await lightning()>.01)skip=2;if(skip>0)skip--;else worst=Math.max(worst,step);last=now;lastAt=at;}
    const whole=last.reduce((a,v,k)=>Math.max(a,Math.abs(v-start[k])),0);rows.push({hour,change:`${before} to ${kind}`,worst:Number(worst.toFixed(1)),whole});console.log(`${hour}:00 ${before} -> ${kind}: largest step in a quarter of a second ${worst.toFixed(1)} of 255, whole change ${whole}`);}}
for(const r of rows)game.check(r.worst<=LIMIT,`${r.hour}:00 ${r.change} comes without a jump`,`${r.worst}`);
await game.finish({rows});
