/** Snowfall on the Development Island by its own rules: clouds before flakes, cover that grows, dry rooms, melting, save and old weather.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/world/snowfall-qa.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'snowfall'});await g.island();await g.api(()=>{const t=window.__TIDELAND;t.dev('god');t.sim().state.timeOfDay=11;});
const stage=value=>g.api(v=>document.querySelector(`[data-development-tool="snow"][data-value="${v}"]`).click(),value),weather=()=>g.api(()=>{const t=window.__TIDELAND,w=t.sim().state.progression.weather,l=t.weatherForTest();return{kind:w.kind,blend:w.blend,flakes:w.flakes??0,spell:w.spell??0,mid:w.cover?.[10]??0,snow:l.snow,rain:l.rain};});
const stand=(x,z,lift,tx,tz)=>g.api(([x,z,lift,tx,tz])=>{const t=window.__TIDELAND;t.teleport({x,y:t.height(x,z)+lift,z});t.lookAt({x:tx,y:t.height(tx,tz)+1.5,z:tz});},[x,z,lift,tx,tz]);
/** Mean brightness and colour of a part of the picture, read from a screenshot. */
const patch=async(file,x,y,w,h)=>{const shot=await g.page.screenshot({path:`${g.out}/${file}.png`});return g.api(async([data,x,y,w,h])=>{const i=new Image();i.src=`data:image/png;base64,${data}`;await i.decode();const c=document.createElement('canvas');c.width=w;c.height=h;const q=c.getContext('2d');q.drawImage(i,-x,-y);const d=q.getImageData(0,0,w,h).data;let white=0;for(let k=0;k<d.length;k+=4)if(Math.min(d[k],d[k+1],d[k+2])>125)white++;return white/(w*h);},[shot.toString('base64'),x,y,w,h]);};
await stand(443,37,.1,432,27);await stage('normal');await g.wait(1500);const bare=await patch('1-before',250,450,220,90);
await stage('begin');await g.wait(4000);const early=await weather();g.check(early.blend>.02&&early.blend<.4&&early.flakes===0,'clouds come first and slowly',JSON.stringify(early));
await stage('light');await g.wait(2500);const light=await weather();await g.shot('2-light');g.check(light.snow>.2&&light.snow<.6,'light snowfall',light.snow.toFixed(2));
await stage('heavy');await g.wait(1500);const h1=await weather();await g.shot('3-heavy');await g.wait(6000);const h2=await weather();g.check(h2.mid>h1.mid,'snow gathers while it falls',`${h1.mid.toFixed(3)} to ${h2.mid.toFixed(3)}`);
await stage('covered');await g.wait(2500);const full=await patch('4-covered',250,450,220,90);g.check(full>.9&&bare<.1,'the ground turned white',`${(bare*100).toFixed(0)} % to ${(full*100).toFixed(0)} % light points`);
await stand(433,26,.7,432.6,26.2);await g.api(()=>{const t=window.__TIDELAND;t.lookAt({x:432.7,y:t.height(433,27)+.6,z:25.9});});await g.wait(1500);const floor=await patch('5-inside',420,150,440,200);g.check(floor<.05,'no snow lies in a room',`${(floor*100).toFixed(1)} % light points`);
await stand(443,37,.1,432,27);await stage('melting');await g.wait(1500);const m1=await weather();await g.shot('6-melting');await g.wait(6000);const m2=await weather();g.check(m2.mid<m1.mid,'snow melts',`${m1.mid.toFixed(3)} to ${m2.mid.toFixed(3)}`);
await stage('normal');await g.wait(1500);const after=await weather();g.check(after.kind==='clear'&&after.mid===0&&after.snow===0,'back to normal weather');
await g.finish();await g.browser.close();
